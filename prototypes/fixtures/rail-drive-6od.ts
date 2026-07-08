// Pawport · 火车 + 自驾 6 城 fixture（杭州出发）
// 数据源：
//   火车 = research/rail-data-raw/{各OD}/  （12306 App 实测 2026-06-17）
//   自驾 = prototypes/amap/driving-6od.json（高德 driving API 2026-06-02，只存过路费）
// 人价/折扣由 flyai search-train 实时取，不进 fixture；这里只存"宠物层 + 慢变事实"。

export type DestCode = 'SHA' | 'PEK' | 'CTU' | 'DLI' | 'CAN' | 'SZX';

// 火车：rail_pilot_route 覆盖型（站点 + 是否有宠车次 + 托运费）
export interface RailRoute {
  pet_service: boolean; // 端到端能否托运
  pet_trains: string[]; // 典型宠车次（非穷举）
  pet_fare: number | null; // 宠物托运费（里程梯次七折，¥）
  eta_h: number; // 典型时长
  owner_can_accompany: false; // 火车永远不能陪同
  note?: string;
}

export const RAIL_6OD: Record<DestCode, RailRoute> = {
  SHA: { pet_service: true, pet_trains: ['G256', 'G202', 'G1302'], pet_fare: 360, eta_h: 1.2, owner_can_accompany: false, note: '三站全覆盖，当日≥9趟' },
  PEK: { pet_service: true, pet_trains: ['G2558', 'G824'], pet_fare: 460, eta_h: 6.7, owner_can_accompany: false },
  CAN: { pet_service: true, pet_trains: ['G1301'], pet_fare: 660, eta_h: 7.6, owner_can_accompany: false, note: '当日仅1趟，班次稀少' },
  SZX: { pet_service: false, pet_trains: [], pet_fare: null, eta_h: 7.3, owner_can_accompany: false, note: '无宠车次' },
  CTU: { pet_service: false, pet_trains: [], pet_fare: null, eta_h: 14.3, owner_can_accompany: false, note: '端到端不可托运(需上海虹桥换乘)+14h' },
  DLI: { pet_service: false, pet_trains: [], pet_fare: null, eta_h: 0, owner_can_accompany: false, note: '大理不在办理车站' },
};

// 自驾：恒可带，成本只算过路费（油/电因车而异，不入总价）
export interface DriveRoute {
  km: number;
  eta_h: number;
  toll: number; // 过路费，高德实测
}

export const DRIVE_6OD: Record<DestCode, DriveRoute> = {
  SHA: { km: 176, eta_h: 2.6, toll: 71 },
  PEK: { km: 1246, eta_h: 12.8, toll: 624 },
  CTU: { km: 1824, eta_h: 19.6, toll: 1092 },
  DLI: { km: 2449, eta_h: 25.6, toll: 1470 },
  CAN: { km: 1251, eta_h: 13.6, toll: 594 },
  SZX: { km: 1239, eta_h: 13.3, toll: 565 },
};

// 杭州→各城是否有飞机直飞（flyai 实测 2026-05-28，policy AND has_flight 的 flight 层）
export const FLIGHT_HAS_DIRECT: Record<DestCode, boolean> = {
  SHA: false, // 常识否决：太近，全市场仅 MU6550
  PEK: true,
  CTU: true,
  DLI: true,
  CAN: true,
  SZX: true,
};
