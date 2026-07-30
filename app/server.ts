import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import {
  type AirlinePolicy,
  type CarrierDim,
  type CoverageType,
  type ExclusionRule,
  type FlightRoutingAllowed,
  type Species,
  type WeightConstraintType,
  eligibleAirlines,
} from './lib/eligibility';
import {
  AIRLINE_TABLE,
  type AirtableRecord,
  fetchAllRecords,
  loadDotEnv,
  readAirtableEnv,
} from './lib/airtable';
import {
  DRIVE_6OD,
  FLIGHT_HAS_DIRECT,
  RAIL_6OD,
  type DestCode,
} from './lib/rail-drive-6od';

loadDotEnv();

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const publicDir = join(__dirname, 'public');
const airlineSnapshotPath = join(__dirname, 'data', 'airline-policies.snapshot.json');
const port = Number(process.env.PORT ?? 4321);
const host = process.env.HOST ?? '0.0.0.0';
const execFileAsync = promisify(execFile);

function addDaysISO(value: string, days: number): string {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function defaultDepartDate(value?: string | null): string {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const max = addDaysISO(today, 60);
  const fallback = addDaysISO(today, 30);
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= today && value <= max
    ? value
    : fallback;
}

type ModeStatus = 'ok' | 'cond' | 'no';
type TransportMode = 'flight' | 'rail' | 'drive';

interface ModeResult {
  mode: TransportMode;
  status: ModeStatus;
  title: string;
  cost: number | null;
  eta_h: number | null;
  accompany: boolean;
  detail: string;
  chips: string[];
  next_actions: string[];
  carriers?: AirlineView[];
}

const AIRLINE_SHORT_NAME: Record<string, string> = {
  CZ: '南航',
  MF: '厦航',
  JD: '首航',
  HU: '海航',
};

interface AirlineView {
  code: string;
  name: string;
  pet_fee: number | null;
  price_detail?: string;
  source_url?: string;
  carrier: CarrierDim;
}

interface SkillRecommendRequest {
  origin?: string;
  destination?: string;
  depart_date?: string;
  pet?: {
    species?: Species;
    breed?: string;
    weight_kg?: number;
    is_brachycephalic?: boolean;
  };
}

function unsupportedSkillResponse(input: SkillRecommendRequest, reason: string) {
  const origin = (input.origin ?? 'HGH').toUpperCase();
  const dest = (input.destination ?? 'PEK').toUpperCase();
  const species = input.pet?.species ?? 'dog';
  const weight = input.pet?.weight_kg ?? 5;
  return {
    query: {
      origin,
      destination: dest,
      od_label: `${origin === 'HGH' ? '杭州' : origin} → ${dest}`,
      depart_date: input.depart_date ?? null,
      pet: {
        species,
        breed: input.pet?.breed ?? null,
        weight_kg: weight,
        is_brachycephalic: input.pet?.is_brachycephalic ?? null,
      },
    },
    summary: {
      headline: '这条路线 Pawport v1 暂未覆盖',
      recommended_mode: null,
      reason,
    },
    modes: [],
    next_actions: [
      '先用 FlyAI / OTA 查询实时航班或火车候选',
      '不要把 Pawport 未覆盖路线判断为可行或不可行',
      '可记录这条路线，作为后续扩城和补数对象',
    ],
    data_meta: {
      policy_source: 'Pawport v1 scope guard',
      rail_source: 'not evaluated',
      drive_source: 'not evaluated',
      served_by: 'POST /api/pawport/recommend',
      coverage_status: 'unsupported_route',
      supported_destinations: DEST_CODES,
      last_verified_at: new Date().toISOString(),
    },
  };
}

interface FlightSearchResult {
  source: 'flyai' | 'fallback';
  flights: FlightOption[];
}

interface FlightOption {
  airline_code: string;
  airline_name: string;
  flight_no: string;
  dep_time: string;
  arr_time: string;
  dep_airport: string;
  arr_airport: string;
  dep_terminal: string;
  arr_terminal: string;
  duration_min: number;
  ticket_price: number | null;
  booking_url: string | null;
}

const DEST: Record<DestCode, { name: string; airport: string; trainFare: number; flightFare: number; flightEta: number }> = {
  SHA: { name: '上海', airport: 'PVG', trainFare: 73, flightFare: 0, flightEta: 0 },
  PEK: { name: '北京', airport: 'PKX', trainFare: 644, flightFare: 520, flightEta: 2.3 },
  CTU: { name: '成都', airport: 'TFU', trainFare: 0, flightFare: 750, flightEta: 3 },
  DLI: { name: '大理', airport: 'DLU', trainFare: 0, flightFare: 1100, flightEta: 3 },
  CAN: { name: '广州', airport: 'CAN', trainFare: 580, flightFare: 900, flightEta: 2.2 },
  SZX: { name: '深圳', airport: 'SZX', trainFare: 0, flightFare: 920, flightEta: 2.2 },
};

const DEST_CODES = Object.keys(DEST) as DestCode[];

let airlineCache: { at: number; records: AirtableRecord[] } | null = null;
const CACHE_MS = 30 * 60 * 1000;

function parseDestinationExclusions(text: unknown): ExclusionRule[] {
  if (typeof text !== 'string' || !text.trim()) return [];
  const idx = text.indexOf(':');
  if (idx === -1) return [];
  const airports = text
    .slice(0, idx)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return [{ excluded_destination_airports: airports, reason: text.slice(idx + 1).trim() }];
}

function num(v: unknown): number | undefined {
  return typeof v === 'number' ? v : undefined;
}

function carrierDim(w: unknown, d: unknown, h: unknown): CarrierDim | null {
  const W = num(w), D = num(d), H = num(h);
  if (W === undefined || D === undefined || H === undefined) return null;
  return { w: W, d: D, h: H };
}

function recordToAirline(r: AirtableRecord): AirlinePolicy {
  const f = r.fields;
  const unstowed = carrierDim(f.cabin_carrier_w_cm, f.cabin_carrier_d_cm, f.cabin_carrier_h_cm);
  if (!unstowed) throw new Error(`${String(f.airline_code)} 缺 cabin carrier 尺寸`);

  return {
    airline_code: String(f.airline_code),
    airline_name: String(f.airline_name),
    cabin_allowed: Boolean(f.cabin_allowed),
    coverage_type: f.coverage_type as CoverageType,
    origins: (f.origins as string[] | undefined) ?? [],
    destination_exclusions: parseDestinationExclusions(f.destination_exclusions),
    cabin_weight_max_kg: typeof f.cabin_weight_max_kg === 'number' ? f.cabin_weight_max_kg : null,
    weight_constraint_type: f.weight_constraint_type as WeightConstraintType,
    cabin_carrier_unstowed_max: unstowed,
    cabin_carrier_stowed_max: carrierDim(
      f.cabin_carrier_stowed_w_cm,
      f.cabin_carrier_stowed_d_cm,
      f.cabin_carrier_stowed_h_cm,
    ),
    flight_routing_allowed: f.flight_routing_allowed as FlightRoutingAllowed,
    cabin_species_accepted: ((f.cabin_species_accepted as string[] | undefined) ?? []) as Species[],
    cabin_pets_per_passenger: num(f.cabin_pets_per_passenger) ?? 1,
    policy_source_url: typeof f.policy_source_url === 'string' ? f.policy_source_url : undefined,
    notes: typeof f.notes === 'string' ? f.notes : undefined,
  };
}

function petFeeFromRecord(r: AirtableRecord): number | null {
  const f = r.fields;
  if (typeof f.cabin_price_base === 'number') return f.cabin_price_base;
  const detail = typeof f.cabin_price_detail === 'string' ? f.cabin_price_detail : '';
  const match = detail.match(/(\d{3,4})\s*元/);
  return match ? Number(match[1]) : null;
}

async function loadAirlines(): Promise<{ policies: AirlinePolicy[]; records: AirtableRecord[] }> {
  if (airlineCache && Date.now() - airlineCache.at < CACHE_MS) {
    return { records: airlineCache.records, policies: airlineCache.records.map(recordToAirline) };
  }
  const dataSource = process.env.PAWPORT_DATA_SOURCE;
  if (dataSource === 'snapshot' || !process.env.AIRTABLE_TOKEN || !process.env.AIRTABLE_BASE_ID) {
    const records = JSON.parse(await readFile(airlineSnapshotPath, 'utf8')) as AirtableRecord[];
    airlineCache = { at: Date.now(), records };
    return { records, policies: records.map(recordToAirline) };
  }
  const { token, baseId } = readAirtableEnv();
  const records = await fetchAllRecords(baseId, token, AIRLINE_TABLE);
  airlineCache = { at: Date.now(), records };
  return { records, policies: records.map(recordToAirline) };
}

function flightMode(dest: DestCode, species: Species, kg: number, policies: AirlinePolicy[], records: AirtableRecord[]): ModeResult {
  const info = DEST[dest];
  if (!FLIGHT_HAS_DIRECT[dest]) {
    return {
      mode: 'flight',
      status: 'no',
      title: '飞机',
      cost: null,
      eta_h: null,
      accompany: true,
      detail: '这条线暂无合适的客舱直达方案。',
      chips: ['客舱不可用'],
      next_actions: ['查看高铁托运', '查看自驾'],
    };
  }

  const trip = {
    origin: 'HGH',
    destination: info.airport,
    species,
    pet_weight_kg: kg,
    carrier_weight_kg: 1.5,
    carrier_dim_cm: { w: 35, d: 28, h: 24 },
    needs_stowed_seat: false,
    flight_routing: 'direct' as const,
  };
  const eligible = eligibleAirlines(policies, trip);
  if (!eligible.length) {
    return {
      mode: 'flight',
      status: 'no',
      title: '飞机',
      cost: null,
      eta_h: null,
      accompany: true,
      detail: '当前宠物信息不满足客舱规则。',
      chips: ['体重/箱尺寸需复核'],
      next_actions: ['查看高铁或自驾'],
    };
  }

  const recordByCode = new Map(records.map((r) => [String(r.fields.airline_code), r]));
  const carriers: AirlineView[] = eligible
    .map((a) => {
      const record = recordByCode.get(a.airline_code);
      return {
        code: a.airline_code,
        name: a.airline_name,
        pet_fee: record ? petFeeFromRecord(record) : null,
        price_detail: typeof record?.fields.cabin_price_detail === 'string' ? record.fields.cabin_price_detail : undefined,
        source_url: a.policy_source_url,
        carrier: a.cabin_carrier_unstowed_max,
      };
    })
    .sort((a, b) => (a.pet_fee ?? 99999) - (b.pet_fee ?? 99999));
  const petFee = carriers.find((c) => c.pet_fee !== null)?.pet_fee ?? null;
  const total = petFee === null ? info.flightFare : info.flightFare + petFee;

  return {
    mode: 'flight',
    status: 'ok',
    title: '飞机客舱',
    cost: total,
    eta_h: info.flightEta,
    accompany: true,
    detail: `政策支持客舱携带，毛孩子全程在身边。可选航司：${carriers.map((c) => AIRLINE_SHORT_NAME[c.code] ?? c.name).join('/')}`,
    chips: [`人票约 ¥${info.flightFare}`, petFee === null ? '宠物费待确认' : `宠物费 ¥${petFee} 起`, '需按航司要求申请'],
    next_actions: ['跳转飞猪预订人票', '查看航司政策原文', '准备软箱和检疫证明'],
    carriers,
  };
}

function railMode(dest: DestCode): ModeResult {
  const r = RAIL_6OD[dest];
  const trainFare = DEST[dest].trainFare;
  if (!r.pet_service) {
    return {
      mode: 'rail',
      status: 'no',
      title: '高铁托运',
      cost: null,
      eta_h: null,
      accompany: false,
      detail: r.note ?? '暂无可托运宠物的车次。',
      chips: ['不能陪同'],
      next_actions: ['查看飞机或自驾'],
    };
  }
  return {
    mode: 'rail',
    status: 'cond',
    title: '高铁托运',
    cost: trainFare + (r.pet_fare ?? 0),
    eta_h: r.eta_h,
    accompany: false,
    detail: `可办理宠物托运，毛孩子在行李车厢，不能陪同。${r.note ?? r.pet_trains.join('/')}`,
    chips: [`人票约 ¥${trainFare}`, `托运 ¥${r.pet_fare}`, '提前预约'],
    next_actions: ['去 12306 查询宠物仓位', '准备动物检疫合格证明', '开车前 2h 到站办理'],
  };
}

function driveMode(dest: DestCode): ModeResult {
  const d = DRIVE_6OD[dest];
  return {
    mode: 'drive',
    status: 'ok',
    title: '自驾',
    cost: d.toll,
    eta_h: d.eta_h,
    accompany: true,
    detail: `${d.km}km，毛孩子全程在身边。费用只计高德实测过路费，油/电另计。`,
    chips: [`过路 ¥${d.toll}`, `${d.km}km`, '油/电另计'],
    next_actions: ['规划休息点', '准备固定箱/安全带', '每 90-120 分钟休息一次'],
  };
}

function rank(modes: ModeResult[]): ModeResult[] {
  return modes.sort((a, b) => {
    if (a.status === 'no' && b.status !== 'no') return 1;
    if (a.status !== 'no' && b.status === 'no') return -1;
    if (a.mode === 'flight' && b.mode !== 'flight') return -1;
    if (a.mode !== 'flight' && b.mode === 'flight') return 1;
    return (a.eta_h ?? 99) - (b.eta_h ?? 99);
  });
}

function flightCode(transportNo: unknown): string | null {
  if (typeof transportNo !== 'string') return null;
  return transportNo.match(/^[A-Z]{2}/)?.[0] ?? null;
}

function fallbackFlights(dest: DestCode): FlightSearchResult {
  if (dest !== 'PEK') return { source: 'fallback', flights: [] };
  return {
    source: 'fallback',
    flights: [
      {
        airline_code: 'HU',
        airline_name: '海航',
        flight_no: 'HU7378',
        dep_time: '07:30',
        arr_time: '09:45',
        dep_airport: '杭州萧山 T3',
        arr_airport: '北京首都 T2',
        dep_terminal: 'T3',
        arr_terminal: 'T2',
        duration_min: 135,
        ticket_price: 400,
        booking_url: 'https://a.feizhu.com/08QPEh',
      },
      {
        airline_code: 'MF',
        airline_name: '厦航',
        flight_no: 'MF8129',
        dep_time: '07:50',
        arr_time: '10:05',
        dep_airport: '杭州萧山 T3',
        arr_airport: '北京大兴',
        dep_terminal: 'T3',
        arr_terminal: '',
        duration_min: 135,
        ticket_price: 440,
        booking_url: 'https://a.feizhu.com/0uRbFb',
      },
      {
        airline_code: 'HU',
        airline_name: '海航',
        flight_no: 'HU7578',
        dep_time: '10:30',
        arr_time: '12:40',
        dep_airport: '杭州萧山 T3',
        arr_airport: '北京首都 T2',
        dep_terminal: 'T3',
        arr_terminal: 'T2',
        duration_min: 130,
        ticket_price: 440,
        booking_url: 'https://a.feizhu.com/1EcwJ7',
      },
    ],
  };
}

function timeOf(dateTime: unknown): string {
  return typeof dateTime === 'string' ? dateTime.slice(11, 16) : '';
}

function minutesOf(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return hours * 60 + minutes;
}

function airportLabel(city: string, station: unknown, terminal: string): string {
  const stationName = String(station ?? '').trim();
  const fullName = stationName && !stationName.includes(city) ? `${city}${stationName}` : stationName || city;
  return terminal ? `${fullName} ${terminal}` : fullName;
}

function rankPetTravelFlights(flights: FlightOption[]): FlightOption[] {
  return flights.sort((a, b) => {
    const aTime = minutesOf(a.dep_time);
    const bTime = minutesOf(b.dep_time);
    const aComfort = aTime >= 10 * 60 ? 0 : 1;
    const bComfort = bTime >= 10 * 60 ? 0 : 1;
    return aComfort - bComfort || aTime - bTime;
  });
}

async function searchFlights(url: URL): Promise<FlightSearchResult> {
  const dest = (url.searchParams.get('dest') ?? 'PEK').toUpperCase() as DestCode;
  const species = (url.searchParams.get('species') ?? 'dog') as Species;
  const weight = Number(url.searchParams.get('weight') ?? '5');
  const depDate = defaultDepartDate(url.searchParams.get('date') ?? url.searchParams.get('dep_date'));
  if (!DEST_CODES.includes(dest)) throw new Error(`暂不支持目的地：${dest}`);

  const { policies, records } = await loadAirlines();
  const flight = flightMode(dest, species, weight, policies, records);
  const allowedCodes = new Set((flight.carriers ?? []).map((carrier) => carrier.code));
  if (!allowedCodes.size) return { source: 'flyai', flights: [] };

  try {
    const { stdout } = await execFileAsync('flyai', [
      'search-flight',
      '--origin', '杭州',
      '--destination', DEST[dest].name,
      '--dep-date', depDate,
      '--journey-type', '1',
      '--seat-class-name', 'economy',
      '--sort-type', '2',
    ], { timeout: 12000, maxBuffer: 1024 * 1024 });
    const parsed = JSON.parse(stdout);
    const items = Array.isArray(parsed?.data?.itemList) ? parsed.data.itemList : [];
    const flights: FlightOption[] = items
      .map((item: any) => {
        const segment = item?.journeys?.[0]?.segments?.[0];
        const code = flightCode(segment?.marketingTransportNo);
        if (!segment || !code || !allowedCodes.has(code)) return null;
        const airlineName = AIRLINE_SHORT_NAME[code] ?? String(segment.marketingTransportName ?? code).split('|').at(-1) ?? code;
        const depTerm = String(segment.depTerm ?? '');
        const arrTerm = String(segment.arrTerm ?? '');
        return {
          airline_code: code,
          airline_name: airlineName,
          flight_no: String(segment.marketingTransportNo),
          dep_time: timeOf(segment.depDateTime),
          arr_time: timeOf(segment.arrDateTime),
          dep_airport: airportLabel('杭州', segment.depStationShortName ?? segment.depStationName ?? '萧山', depTerm),
          arr_airport: airportLabel(DEST[dest].name, segment.arrStationShortName ?? segment.arrStationName, arrTerm),
          dep_terminal: depTerm,
          arr_terminal: arrTerm,
          duration_min: Number(segment.duration ?? item.totalDuration ?? 0),
          ticket_price: item.ticketPrice ? Number(item.ticketPrice) : null,
          booking_url: typeof item.jumpUrl === 'string' ? item.jumpUrl : null,
        } satisfies FlightOption;
      })
      .filter(Boolean);
    rankPetTravelFlights(flights);
    flights.splice(5);
    return { source: 'flyai', flights };
  } catch {
    return fallbackFlights(dest);
  }
}

async function recommend(url: URL) {
  const dest = (url.searchParams.get('dest') ?? 'PEK').toUpperCase() as DestCode;
  const species = (url.searchParams.get('species') ?? 'dog') as Species;
  const weight = Number(url.searchParams.get('weight') ?? '5');
  if (!DEST_CODES.includes(dest)) throw new Error(`暂不支持目的地：${dest}`);
  if (!['dog', 'cat'].includes(species)) throw new Error('v1 仅支持猫/狗');
  const { policies, records } = await loadAirlines();
  const modes = rank([flightMode(dest, species, weight, policies, records), railMode(dest), driveMode(dest)]);
  return {
    origin: { code: 'HGH', name: '杭州' },
    destination: { code: dest, name: DEST[dest].name, distance_km: DRIVE_6OD[dest].km },
    pet: { species, weight_kg: weight },
    updated_at: new Date().toISOString(),
    recommend: modes.find((m) => m.status !== 'no')?.mode ?? null,
    modes,
  };
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (!text) return {};
  return JSON.parse(text);
}

async function skillRecommend(input: SkillRecommendRequest) {
  const origin = (input.origin ?? 'HGH').toUpperCase();
  if (origin !== 'HGH') {
    return unsupportedSkillResponse(input, `Pawport v1 目前只覆盖杭州出发，还没有覆盖 ${origin} 出发。`);
  }

  const dest = (input.destination ?? 'PEK').toUpperCase();
  if (!DEST_CODES.includes(dest as DestCode)) {
    return unsupportedSkillResponse(input, `Pawport v1 目前覆盖 ${DEST_CODES.join('/')}，还没有覆盖 ${dest}。`);
  }
  const species = input.pet?.species ?? 'dog';
  const weight = input.pet?.weight_kg ?? 5;
  const url = new URL('http://pawport.local/api/recommend');
  url.searchParams.set('dest', dest);
  url.searchParams.set('species', species);
  url.searchParams.set('weight', String(weight));

  const base = await recommend(url);
  const availableCount = base.modes.filter((m) => m.status !== 'no').length;
  const recommended = base.modes.find((m) => m.mode === base.recommend) ?? base.modes[0];

  return {
    query: {
      origin: 'HGH',
      destination: dest,
      od_label: `杭州 → ${base.destination.name}`,
      depart_date: input.depart_date ?? null,
      pet: {
        species,
        breed: input.pet?.breed ?? null,
        weight_kg: weight,
        is_brachycephalic: input.pet?.is_brachycephalic ?? null,
      },
    },
    summary: {
      headline: `杭州到${base.destination.name}，${weight}kg ${species === 'dog' ? '狗' : '猫'}有 ${availableCount} 种可行方式`,
      recommended_mode: base.recommend,
      reason: recommended?.detail ?? '请查看各交通方式详情。',
    },
    modes: base.modes.map((mode) => ({
      mode: mode.mode,
      title: mode.title,
      status: mode.status,
      cost_total: mode.cost,
      eta_minutes: mode.eta_h === null ? null : Math.round(mode.eta_h * 60),
      accompany: mode.accompany,
      detail: mode.detail,
      chips: mode.chips,
      next_actions: mode.next_actions,
      carriers: mode.carriers,
    })),
    data_meta: {
      policy_source: 'Airtable airline-policies',
      rail_source: '12306 App 手动核验',
      drive_source: '高德路线',
      served_by: 'POST /api/pawport/recommend',
      last_verified_at: new Date().toISOString(),
    },
  };
}

function send(
  res: ServerResponse,
  status: number,
  body: string | Buffer,
  type = 'text/plain; charset=utf-8',
  headers: Record<string, string> = {},
) {
  res.writeHead(status, {
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-origin': '*',
    'content-type': type,
    ...headers,
  });
  res.end(body);
}

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    if (req.method === 'OPTIONS') {
      send(res, 204, '');
      return;
    }

    if (url.pathname === '/health') {
      send(res, 200, JSON.stringify({ ok: true, service: 'pawport-skill', updated_at: new Date().toISOString() }), 'application/json; charset=utf-8');
      return;
    }

    if (url.pathname === '/api/recommend' || url.pathname === '/recommend.json') {
      const data = await recommend(url);
      send(res, 200, JSON.stringify(data, null, 2), 'application/json; charset=utf-8');
      return;
    }

    if (url.pathname === '/api/flights' || url.pathname === '/flight-search.json') {
      const data = await searchFlights(url);
      send(res, 200, JSON.stringify(data, null, 2), 'application/json; charset=utf-8');
      return;
    }

    if (url.pathname === '/api/pawport/recommend' || url.pathname === '/pawport-recommend.json') {
      if (req.method !== 'POST') {
        send(res, 405, JSON.stringify({ error: 'Use POST /api/pawport/recommend' }, null, 2), 'application/json; charset=utf-8');
        return;
      }
      const input = (await readJson(req)) as SkillRecommendRequest;
      const data = await skillRecommend(input);
      send(res, 200, JSON.stringify(data, null, 2), 'application/json; charset=utf-8');
      return;
    }

    const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
    const safePath = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
    const filePath = join(publicDir, safePath);
    const data = await readFile(filePath);
    const extension = extname(filePath);
    const cacheControl = pathname.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : extension === '.html'
        ? 'no-store'
        : 'public, max-age=3600';
    send(
      res,
      200,
      data,
      contentTypes[extension] ?? 'application/octet-stream',
      { 'cache-control': cacheControl },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('ENOENT')) {
      send(res, 404, 'Not found');
    } else {
      send(res, 500, JSON.stringify({ error: message }, null, 2), 'application/json; charset=utf-8');
    }
  }
}).listen(port, host, () => {
  const localUrl = host === '0.0.0.0' ? `http://127.0.0.1:${port}` : `http://${host}:${port}`;
  console.log(`Pawport app running: ${localUrl}`);
});
