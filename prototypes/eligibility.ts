// Pawport · eligibility 决策引擎原型
// ================================================
// 输入：用户行程 (origin / destination / 物种 / 体重 / 箱尺寸 / 是否占座)
//      × 航司政策 (Airtable Table 1 schema v1.3)
// 输出：该航司是否能办客舱宠物 + 不能办的精确原因
//
// 这份代码是 Pawport "决策智能层" 的核心 —— UI / Skill / 飞猪接入
// 都共用同一个 isEligible() 函数。修改 schema 时改这里，前端文案
// 直接消费 EligibilityResult 的 status enum 即可。
//
// 运行：npx ts-node prototypes/eligibility.ts
//      （需先 `npm i -D ts-node typescript` 一次）

// =====================================================================
// 1. Schema 类型定义（对应 specs/03-data-pipeline-guide.md Table 1 v1.3）
// =====================================================================

export type CoverageType =
  | 'origin_whitelist' // HU/MU/MF/CZ/JD：限定始发机场白名单
  | 'route_table' // HO/9C：逐条航线列举
  | 'blanket_disallowed'; // CA/3U/GJ：全网禁猫狗客舱

export type WeightConstraintType =
  | 'explicit_kg' // 硬约束：有明文 kg 数字（如 HU 7kg 含箱）
  | 'advisory_kg' // 软约束：有 kg 数字但措辞"建议不超过"（如 MU 10/18kg）
  | 'by_carrier_size_only' // 无明文重量，箱装得下就行（JD/MF）
  | 'by_box_plus_kg'; // 双限：箱尺寸 + 重量都卡

export type FlightRoutingAllowed =
  | 'direct_only' // MF：仅直达
  | 'direct_plus_domestic_stopover' // HU/JD：直达 + 国内经停，禁中转/国际经停
  | 'unrestricted';

export type Species = 'dog' | 'cat' | 'rabbit' | 'turtle' | 'bird';

export interface CarrierDim {
  w: number; // cm
  d: number;
  h: number;
}

export interface AirlinePolicy {
  airline_code: string; // IATA: HU/JD/CZ/MF...
  airline_name: string;
  cabin_allowed: boolean;

  // 航线覆盖
  coverage_type: CoverageType;
  origins: string[]; // IATA airport codes（"适用航点"清单 = 始发机场白名单）
  // v1.3 修正（2026-05-27）：4 家原文都只规定 origin 白名单，destination 默认不限。
  //   - CZ "始发的境内航线"（_index 第 305 行 audit 明确说 destination 无独立限制）
  //   - MF "destination 端无独立白名单"（03-cabin-policy-text.md L28 明确）
  //   - HU "适用航点 38 城" + 别处用"重点机场始发航线"（无 destination 明文）
  //   - JD origin-only（早已确认）
  // 个别 destination 排除走 destination_exclusions（如 CZ 排除成都）。
  destination_exclusions: ExclusionRule[];
  route_table_origins?: string[]; // route_table 型才用

  // 重量
  cabin_weight_max_kg: number | null; // null = 无明文限制
  weight_constraint_type: WeightConstraintType;

  // 箱尺寸
  cabin_carrier_unstowed_max: CarrierDim; // 不占座（前排座椅下）
  cabin_carrier_stowed_max: CarrierDim | null; // 占座（旁边座位）

  // 航班路由 + 物种
  flight_routing_allowed: FlightRoutingAllowed;
  cabin_species_accepted: Species[];

  // 容量
  cabin_pets_per_passenger: number;

  // 元数据
  policy_source_url?: string;
  notes?: string;
}

// destination_exclusions 在 Airtable 是 long text；这里建模成结构化形式
// 让 eligibility 函数能精确匹配（避免对自由文本做模糊解析）
export interface ExclusionRule {
  excluded_destination_airports: string[]; // e.g. ['CTU', 'TFU'] 或 ['PVG'] 或 ['DLU']
  reason: string; // 给前端文案用
}

// =====================================================================
// 2. 输入：用户的具体行程
// =====================================================================

export interface PetTrip {
  origin: string; // IATA airport (HGH = 杭州萧山)
  destination: string; // IATA airport
  species: Species;
  pet_weight_kg: number; // 不含箱
  carrier_weight_kg: number; // 箱本身重量
  carrier_dim_cm: CarrierDim;
  needs_stowed_seat: boolean; // 用户是否计划买占座票
  flight_routing: 'direct' | 'domestic_stopover' | 'international_stopover' | 'transfer';
}

// =====================================================================
// 3. 输出：判定结果
// =====================================================================

export type EligibilityStatus =
  | 'allowed'
  | 'not_supported_blanket' // 全网禁
  | 'origin_not_supported' // 始发机场不在白名单
  | 'destination_excluded' // 目的地被明文排除
  | 'route_not_in_table' // route_table 型没有这条航线
  | 'over_weight'
  | 'over_carrier_size'
  | 'species_not_accepted'
  | 'routing_not_allowed' // 中转/经停被禁
  | 'cabin_not_allowed'; // 该航司根本不办客舱宠物

export type EligibilityWarning = 'exceeds_advisory_weight'; // 软约束超出，不阻断但提示

export interface EligibilityResult {
  airline: string;
  status: EligibilityStatus;
  warnings?: EligibilityWarning[];
  // 失败/警告时附加上下文，前端用来生成"差什么"提示
  details?: {
    max_kg?: number;
    advisory_kg?: number;
    max_carrier?: CarrierDim;
    accepted_species?: Species[];
    exclusion_reason?: string;
  };
}

// =====================================================================
// 4. 核心判定函数
// =====================================================================

export function isEligible(airline: AirlinePolicy, trip: PetTrip): EligibilityResult {
  // 0. 基础布尔
  if (!airline.cabin_allowed) {
    return { airline: airline.airline_code, status: 'cabin_not_allowed' };
  }

  // 1. 航线覆盖判定
  switch (airline.coverage_type) {
    case 'blanket_disallowed':
      return { airline: airline.airline_code, status: 'not_supported_blanket' };

    case 'origin_whitelist':
      if (!airline.origins.includes(trip.origin)) {
        return { airline: airline.airline_code, status: 'origin_not_supported' };
      }
      // destination 默认不限，仅 destination_exclusions 显式排除（如 CZ 排除成都）
      for (const rule of airline.destination_exclusions) {
        if (rule.excluded_destination_airports.includes(trip.destination)) {
          return {
            airline: airline.airline_code,
            status: 'destination_excluded',
            details: { exclusion_reason: rule.reason },
          };
        }
      }
      break;

    case 'route_table':
      // v1 简化版：仅检查 origin 是否在 route_table_origins 里
      // v2 拆子表后会查具体航段
      if (!airline.route_table_origins?.includes(trip.origin)) {
        return { airline: airline.airline_code, status: 'route_not_in_table' };
      }
      break;
  }

  // 2. 物种判定
  if (!airline.cabin_species_accepted.includes(trip.species)) {
    return {
      airline: airline.airline_code,
      status: 'species_not_accepted',
      details: { accepted_species: airline.cabin_species_accepted },
    };
  }

  // 3. 路由判定（直达/经停/中转）
  if (!isRoutingAllowed(airline.flight_routing_allowed, trip.flight_routing)) {
    return { airline: airline.airline_code, status: 'routing_not_allowed' };
  }

  // 4. 重量判定（v1.3 关键：null + enum 联合处理）
  const warnings: EligibilityWarning[] = [];
  const totalWeight = trip.pet_weight_kg + trip.carrier_weight_kg;

  switch (airline.weight_constraint_type) {
    case 'explicit_kg':
    case 'by_box_plus_kg':
      // 硬约束：超重 = 不能办
      if (airline.cabin_weight_max_kg !== null && totalWeight > airline.cabin_weight_max_kg) {
        return {
          airline: airline.airline_code,
          status: 'over_weight',
          details: { max_kg: airline.cabin_weight_max_kg },
        };
      }
      break;

    case 'advisory_kg':
      // 软约束：超出 advisory 不阻断 eligibility，但加 warning 让前端显示
      if (airline.cabin_weight_max_kg !== null && totalWeight > airline.cabin_weight_max_kg) {
        warnings.push('exceeds_advisory_weight');
      }
      break;

    case 'by_carrier_size_only':
      // 不验重量，只验箱尺寸（下方统一判）
      break;
  }

  // 5. 箱尺寸判定（所有航司都要过）
  const maxCarrier = trip.needs_stowed_seat
    ? airline.cabin_carrier_stowed_max ?? airline.cabin_carrier_unstowed_max
    : airline.cabin_carrier_unstowed_max;

  if (!fitsCarrier(trip.carrier_dim_cm, maxCarrier)) {
    return {
      airline: airline.airline_code,
      status: 'over_carrier_size',
      details: { max_carrier: maxCarrier },
    };
  }

  return {
    airline: airline.airline_code,
    status: 'allowed',
    ...(warnings.length > 0 && {
      warnings,
      details: { advisory_kg: airline.cabin_weight_max_kg ?? undefined },
    }),
  };
}

function fitsCarrier(actual: CarrierDim, max: CarrierDim): boolean {
  return actual.w <= max.w && actual.d <= max.d && actual.h <= max.h;
}

function isRoutingAllowed(allowed: FlightRoutingAllowed, actual: PetTrip['flight_routing']): boolean {
  if (actual === 'transfer') return false; // 中转被所有航司禁
  if (actual === 'international_stopover') return false; // 国际经停被所有航司禁

  switch (allowed) {
    case 'direct_only':
      return actual === 'direct';
    case 'direct_plus_domestic_stopover':
      return actual === 'direct' || actual === 'domestic_stopover';
    case 'unrestricted':
      return true;
  }
}

// =====================================================================
// 5. 前端文案映射（status -> 用户能看懂的话）
// =====================================================================

export function statusToCopy(result: EligibilityResult, airline: AirlinePolicy): string {
  switch (result.status) {
    case 'allowed':
      if (result.warnings?.includes('exceeds_advisory_weight')) {
        return `⚠️ ${airline.airline_name}：政策允许，但超过该航司建议体重 ${result.details?.advisory_kg} kg（软约束，现场可能被拒）`;
      }
      return `✅ ${airline.airline_name}：政策允许，可以办客舱宠物`;
    case 'cabin_not_allowed':
    case 'not_supported_blanket':
      return `❌ ${airline.airline_name}：全网不接受普通宠物进客舱（仅辅助犬/导盲犬例外）`;
    case 'origin_not_supported':
      return `❌ ${airline.airline_name}：杭州萧山不在该航司客舱宠物始发机场白名单`;
    case 'destination_excluded':
      return `❌ ${airline.airline_name}：${result.details?.exclusion_reason ?? '该目的地被政策排除'}`;
    case 'route_not_in_table':
      return `❌ ${airline.airline_name}：该航段不在客舱宠物航线表内`;
    case 'over_weight':
      return `❌ ${airline.airline_name}：超过该航司限重 ${result.details?.max_kg} kg（含箱）`;
    case 'over_carrier_size': {
      const m = result.details?.max_carrier;
      return `❌ ${airline.airline_name}：箱子超过 ${m?.w}×${m?.d}×${m?.h} cm 上限`;
    }
    case 'species_not_accepted':
      return `❌ ${airline.airline_name}：该航司不接受这个物种（仅 ${result.details?.accepted_species?.join('/')}）`;
    case 'routing_not_allowed':
      return `❌ ${airline.airline_name}：所选航班的路由（中转/经停）该航司不办客舱宠物`;
  }
}

// =====================================================================
// 6. 多航司聚合（一行程查所有航司，给"哪家可以"列表）
// =====================================================================

export function checkAllAirlines(airlines: AirlinePolicy[], trip: PetTrip): EligibilityResult[] {
  return airlines.map((a) => isEligible(a, trip));
}

export function eligibleAirlines(airlines: AirlinePolicy[], trip: PetTrip): AirlinePolicy[] {
  return airlines.filter((a) => isEligible(a, trip).status === 'allowed');
}

// =====================================================================
// 7. v1 4 家航司 fixture（HU / JD / CZ / MF，schema v1.3 实例化）
//    数据源：research/airline-data-raw/{HU,JD,CZ,MF}-*/2026-05/
// =====================================================================

import { airlinesV1 } from './fixtures/airlines-v1';

// =====================================================================
// 8. 自测：杭州出发 × 6 城 × 不同物种/体重 的判定矩阵
// =====================================================================

export interface TestCase {
  name: string;
  trip: PetTrip;
  expectedAllowed: string[]; // 应该 allowed 的航司 code
}

// 注意：eligibility 仅判**政策层**，不判"实际是否有此航班"。后者由飞猪 list / flyai 验证。
// 所以下面 expectedAllowed 反映"政策允许的航司全集"，可能与 _index.md "实质候选"不一致
// （后者是 policy AND has_flight 双层判定的结果）。
export const TEST_CASES: TestCase[] = [
  // ⚠️ 注意：所有期望都是**政策层判定**（policy AND/OR has_flight 不在此处）。
  // 4 家原文均仅约束 origin（始发机场白名单），destination 默认不限。
  // 实际是否有 HGH→X 直飞由 flyai/飞猪 list 验证，与 policy 层无关。
  {
    name: '杭→蓉(TFU) 4kg 猫 不占座 直达',
    trip: {
      origin: 'HGH', destination: 'TFU', species: 'cat',
      pet_weight_kg: 4, carrier_weight_kg: 1.5,
      carrier_dim_cm: { w: 35, d: 28, h: 24 },
      needs_stowed_seat: false, flight_routing: 'direct',
    },
    // HU: HGH ∈ 38 ✓ → policy 允许（实际无 HU 杭→蓉直飞 = flight 层另算）
    // JD: HGH ∈ 33 ✓ → policy 允许
    // CZ: HGH ∈ origins ✓ but destination_exclusions=[CTU,TFU] → 显式排除
    // MF: HGH ∈ 20 ✓ → policy 允许
    expectedAllowed: ['HU', 'JD', 'MF'],
  },
  {
    name: '杭→大理(DLU) 5kg 猫 直达',
    trip: {
      origin: 'HGH', destination: 'DLU', species: 'cat',
      pet_weight_kg: 3.5, carrier_weight_kg: 1.5,
      carrier_dim_cm: { w: 35, d: 28, h: 24 },
      needs_stowed_seat: false, flight_routing: 'direct',
    },
    // 4 家 origin 都 ∈ 白名单 + destination 不限 → policy 全 ✓
    expectedAllowed: ['HU', 'JD', 'CZ', 'MF'],
  },
  {
    name: '杭→京(PKX) 8kg 狗 占座 直达',
    trip: {
      origin: 'HGH', destination: 'PKX', species: 'dog',
      pet_weight_kg: 6, carrier_weight_kg: 2,
      carrier_dim_cm: { w: 50, d: 28, h: 24 },
      needs_stowed_seat: true, flight_routing: 'direct',
    },
    // HU: HGH ∈ 38 ✓ but 8kg > 7kg 硬约束 → over_weight ✗
    // JD: HGH ∈ 33 ✓ + by_carrier_size_only + 占座箱 55 ≥ 50 ✓
    // CZ: HGH ∈ origins ✓ + 占座箱 null → 回退 unstowed 35 < 50 → over_carrier_size ✗
    // MF: HGH ∈ 20 ✓ + 占座箱 55 ≥ 50 ✓
    expectedAllowed: ['JD', 'MF'],
  },
  {
    name: '杭→深 2kg 兔 直达（兔子物种检查）',
    trip: {
      origin: 'HGH', destination: 'SZX', species: 'rabbit',
      pet_weight_kg: 2, carrier_weight_kg: 1,
      carrier_dim_cm: { w: 35, d: 28, h: 24 },
      needs_stowed_seat: false, flight_routing: 'direct',
    },
    // 仅 JD 物种白名单含 rabbit；HU/CZ/MF 都仅猫狗
    expectedAllowed: ['JD'],
  },
  {
    name: '杭→广 4kg 猫 国内经停（routing 检查）',
    trip: {
      origin: 'HGH', destination: 'CAN', species: 'cat',
      pet_weight_kg: 3, carrier_weight_kg: 1.5,
      carrier_dim_cm: { w: 35, d: 28, h: 24 },
      needs_stowed_seat: false, flight_routing: 'domestic_stopover',
    },
    // HU: HGH ∈ 38 ✓ + 经停 OK ✓ / JD: 同 / CZ: 同 / MF: HGH ∈ 20 ✓ but direct_only → routing_not_allowed ✗
    expectedAllowed: ['HU', 'JD', 'CZ'],
  },
  {
    name: '杭→沪(PVG) 4kg 猫 直达',
    trip: {
      origin: 'HGH', destination: 'PVG', species: 'cat',
      pet_weight_kg: 3, carrier_weight_kg: 1.5,
      carrier_dim_cm: { w: 35, d: 28, h: 24 },
      needs_stowed_seat: false, flight_routing: 'direct',
    },
    // 4 家 origin 都 ∈ 白名单 + destination 不限 → policy 全 ✓
    // 注意：杭沪短距离常识否决（HGH→SHA/PVG 全市场仅 MU6550）由 UI 层处理，policy 不参与
    expectedAllowed: ['HU', 'JD', 'CZ', 'MF'],
  },
  {
    name: '杭→沪(SHA 虹桥) 4kg 猫 直达',
    trip: {
      origin: 'HGH', destination: 'SHA', species: 'cat',
      pet_weight_kg: 3, carrier_weight_kg: 1.5,
      carrier_dim_cm: { w: 35, d: 28, h: 24 },
      needs_stowed_seat: false, flight_routing: 'direct',
    },
    // 4 家全 ✓（同上）
    expectedAllowed: ['HU', 'JD', 'CZ', 'MF'],
  },
];

export function runTests(airlines: AirlinePolicy[], label = 'eligibility v1.3') {
  console.log(`=== Pawport ${label} 自测 ===\n`);
  let pass = 0;
  let fail = 0;

  for (const tc of TEST_CASES) {
    console.log(`【${tc.name}】`);
    const results = checkAllAirlines(airlines, tc.trip);
    const allowed = results.filter((r) => r.status === 'allowed').map((r) => r.airline);
    const expectedSet = new Set(tc.expectedAllowed);
    const actualSet = new Set(allowed);

    const isPass =
      allowed.length === tc.expectedAllowed.length &&
      allowed.every((a) => expectedSet.has(a));

    for (const r of results) {
      const airline = airlines.find((a) => a.airline_code === r.airline)!;
      console.log(`  ${statusToCopy(r, airline)}`);
    }
    console.log(
      `  → 实际 allowed: [${[...actualSet].join(', ')}] / 预期: [${[...expectedSet].join(', ')}] ${isPass ? '✅' : '❌'}\n`,
    );

    if (isPass) pass++;
    else fail++;
  }

  console.log(`\n=== ${pass}/${TEST_CASES.length} 通过, ${fail} 失败 ===`);
  return { pass, fail, total: TEST_CASES.length };
}

// 仅在直接运行此文件时执行测试（不影响作为模块被 import 时）
if (require.main === module) {
  runTests(airlinesV1, 'eligibility v1.3 (hardcoded fixture)');
}
