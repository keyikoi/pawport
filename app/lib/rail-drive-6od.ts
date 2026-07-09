export type DestCode = 'SHA' | 'PEK' | 'CTU' | 'DLI' | 'CAN' | 'SZX';

export interface RailRoute {
  pet_service: boolean;
  pet_trains: string[];
  pet_fare: number | null;
  eta_h: number;
  owner_can_accompany: false;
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

export interface DriveRoute {
  km: number;
  eta_h: number;
  toll: number;
}

export const DRIVE_6OD: Record<DestCode, DriveRoute> = {
  SHA: { km: 176, eta_h: 2.6, toll: 71 },
  PEK: { km: 1246, eta_h: 12.8, toll: 624 },
  CTU: { km: 1824, eta_h: 19.6, toll: 1092 },
  DLI: { km: 2449, eta_h: 25.6, toll: 1470 },
  CAN: { km: 1251, eta_h: 13.6, toll: 594 },
  SZX: { km: 1239, eta_h: 13.3, toll: 565 },
};

export const FLIGHT_HAS_DIRECT: Record<DestCode, boolean> = {
  SHA: false,
  PEK: true,
  CTU: true,
  DLI: true,
  CAN: true,
  SZX: true,
};
