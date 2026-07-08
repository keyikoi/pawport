// v1 4 家航司政策实例化（schema v1.3）
// 数据源：research/airline-data-raw/{HU,JD,CZ,MF}-*/2026-05/
//
// 这份 fixture 是手填的，等 Airtable 数据稳定后会被 ai-pipeline 输出的 JSON 替代。
// origins 列表是"始发机场白名单"——4 家原文均仅约束 origin，destination 默认不限。
// 个别 destination 排除走 destination_exclusions（如 CZ 排除成都）。

import type { AirlinePolicy } from '../eligibility';

export const HU: AirlinePolicy = {
  airline_code: 'HU',
  airline_name: '海南航空',
  cabin_allowed: true,

  coverage_type: 'origin_whitelist',
  // 38 城适用航点（PDF page 1 "适用航点"，双向白名单）
  origins: [
    'HGH', 'CTU', 'LHW', 'HAK', 'XIY', 'PVG', 'SHA', 'SZX', 'XMN', 'CGO',
    'TYN', 'HFE', 'CSX', 'DLC', 'TAO', 'HRB', 'URC', 'CAN', 'WUH', 'INC',
    'TNA', 'PEK', // ← 北京首都，不含 PKX 大兴
    'CKG', 'ZUH', 'KHN', 'NGB', 'KMG', 'SHE', 'WNZ', 'NNG', 'JJN', 'XNN',
    'SJW', 'SYX', 'TSN', 'CGQ', 'NKG', 'HET',
  ],
  destination_exclusions: [],
  cabin_weight_max_kg: 7, // PDF 04.1 说 7kg 含箱
  weight_constraint_type: 'explicit_kg',
  cabin_carrier_unstowed_max: { w: 35, d: 28, h: 24 },
  cabin_carrier_stowed_max: { w: 55, d: 28, h: 24 },
  flight_routing_allowed: 'direct_plus_domestic_stopover',
  cabin_species_accepted: ['dog', 'cat'],
  cabin_pets_per_passenger: 2,

  policy_source_url: 'https://www.hnair.com/...',
  notes: '杭州萧山 X 光安检（不出箱）；占座产品需 95339 电话预约；犬类全程口套，猫豁免',
};

export const JD: AirlinePolicy = {
  airline_code: 'JD',
  airline_name: '首都航空',
  cabin_allowed: true,

  coverage_type: 'origin_whitelist',
  // 33 个出港机场
  origins: [
    'PKX', // ← 北京大兴（与 HU 镜像，HU 仅 PEK / JD 仅 PKX）
    'HAK', 'SHE', 'TAO', 'SJW', 'HRB', 'CGO', 'CKG', 'HFE', 'XIY',
    'PVG', // ← 上海仅浦东
    'URC', 'KMG', 'LJG', 'JHG', 'HGH', 'CAN', 'CSX', 'SYX', 'LHW',
    'SZX', 'TYN', 'TSN', 'TNA', 'KHN', 'INC', 'XMN', 'ZUH', 'XNN',
    'WUH', 'JJN', 'TFU', 'NNG', // ← 成都仅天府（不含双流 CTU）
  ],
  destination_exclusions: [],
  cabin_weight_max_kg: null, // 政策原文无重量数字
  weight_constraint_type: 'by_carrier_size_only',
  cabin_carrier_unstowed_max: { w: 35, d: 28, h: 24 },
  cabin_carrier_stowed_max: { w: 55, d: 28, h: 24 },
  flight_routing_allowed: 'direct_plus_domestic_stopover',
  cabin_species_accepted: ['dog', 'cat', 'rabbit', 'turtle', 'bird'], // ⭐ v1 唯一物种最宽
  cabin_pets_per_passenger: 2,

  policy_source_url: 'https://jdair.net/micro/main/help/6836d2389b38d44c7ad3c0c0',
  notes: 'v1 唯一接受兔/龟/鸟；下单走 HU 海航微信小程序',
};

export const CZ: AirlinePolicy = {
  airline_code: 'CZ',
  airline_name: '南方航空',
  cabin_allowed: true,

  coverage_type: 'origin_whitelist',
  // CZ 始发机场白名单 + 显式排除成都（[CTU, TFU]）
  // 完整 30+ 城清单等 Airtable seed 时填全；这里列 v1 6 城相关的核心机场
  origins: [
    'HGH', // 杭州
    'PEK', 'PKX', // 北京两个机场都飞
    'PVG', 'SHA', // 上海两个机场都飞
    'SZX', // 深圳
    'CAN', // 广州
    'DLU', // 大理（CZ 政策层允许，flyai 实测无直飞——属于政策 vs flight 错位）
    // CTU/TFU 通过 destination_exclusions 显式排除
    'CSX', 'SYX', 'CKG', 'WUH', 'XIY', 'KMG', 'URC', 'HAK',
  ],
  destination_exclusions: [
    {
      excluded_destination_airports: ['CTU', 'TFU'],
      reason: 'CZ 政策明文排除前往成都天府/双流',
    },
  ],
  cabin_weight_max_kg: null,
  weight_constraint_type: 'by_carrier_size_only',
  cabin_carrier_unstowed_max: { w: 35, d: 28, h: 24 },
  // CZ 唯一不升级占座尺寸：原文「放置于相邻座椅上的宠物箱（升级服务）：尺寸仍是 35×28×24 厘米」
  cabin_carrier_stowed_max: { w: 35, d: 28, h: 24 },
  flight_routing_allowed: 'direct_plus_domestic_stopover',
  cabin_species_accepted: ['dog', 'cat'],
  cabin_pets_per_passenger: 2,

  policy_source_url: 'https://www.csair.com/...',
  notes: '价格按里程分档：1299 <2000km / 1499 ≥2000km；升级到旁座 +400/+600（仅柜台）；占座不放大箱尺寸',
};

export const MF: AirlinePolicy = {
  airline_code: 'MF',
  airline_name: '厦门航空',
  cabin_allowed: true,

  coverage_type: 'origin_whitelist',
  // 20 个出港机场（上海仅 SHA 不含 PVG，与 JD 反向镜像）
  origins: [
    'XMN', 'FOC', 'HGH', 'PEK', 'PKX',
    'SHA', // ← 仅虹桥；与 JD 仅 PVG 形成上海机场反向镜像
    'CSX', 'TSN', 'JJN', 'CKG', 'HSN', 'NGB', 'URC', 'KWE', 'DLC',
    'SIA', 'ZUH', 'HAK', 'TYN', 'SZX', 'INC',
    // 注意：CTU/TFU/DLU/CAN 都不在 20 城内（仅约束 origin，destination 默认不限）
  ],
  destination_exclusions: [],
  cabin_weight_max_kg: null,
  weight_constraint_type: 'by_carrier_size_only',
  cabin_carrier_unstowed_max: { w: 35, d: 28, h: 24 },
  cabin_carrier_stowed_max: { w: 55, d: 28, h: 24 },
  flight_routing_allowed: 'direct_only', // ⭐ MF 比 JD 严：仅直达，禁经停
  cabin_species_accepted: ['dog', 'cat'],
  cabin_pets_per_passenger: 1, // MF subagent 报告 "1 只/人"

  policy_source_url: 'https://www.xiamenair.com/brandnew_CN/raw-content-page/98427.html',
  notes: '仅直达不接经停；出港 20 城（上海仅虹桥）；不接受兔/龟/鸟',
};

export const airlinesV1: AirlinePolicy[] = [HU, JD, CZ, MF];
