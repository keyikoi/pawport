const modesEl = document.querySelector('#modes');
const titleEl = document.querySelector('#resultTitle');
const metaEl = document.querySelector('#resultMeta');
const updatedEl = document.querySelector('#updated');
const petCellEl = document.querySelector('#petCell');
const distanceCellEl = document.querySelector('#distanceCell');
const dateCellEl = document.querySelector('#dateCell');
const recNameEl = document.querySelector('#recName');
const recReasonEl = document.querySelector('#recReason');

let currentModes = [];
let activeMode = null;
let currentParams = new URLSearchParams(location.search);

const statusLabel = { ok: 'OK', cond: 'COND', no: 'NO' };
const speciesLabel = { dog: '狗', cat: '猫' };
const destinations = {
  PEK: { name: '北京', distance_km: 1246 },
  SHA: { name: '上海', distance_km: 176 },
  CAN: { name: '广州', distance_km: 1250 },
  SZX: { name: '深圳', distance_km: 1290 },
  CTU: { name: '成都', distance_km: 1858 },
  DLI: { name: '大理', distance_km: 2350 },
};

function destinationFromParams(params) {
  const code = params.get('dest') || 'PEK';
  return { code, ...(destinations[code] || destinations.PEK) };
}

function money(value) {
  return value === null || value === undefined ? '—' : `¥${Math.round(value).toLocaleString('zh-CN')}`;
}

function time(value) {
  if (value === null || value === undefined) return '—';
  const totalMinutes = Math.round(value * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes ? `${hours}h${minutes}m` : `${hours}h`;
}

function shortDate(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[2]}/${match[3]}` : PawportDate.shortLabel(PawportDate.defaultISO());
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function chipHtml(chips) {
  return chips.map((chip) => `<span>${escapeHtml(chip)}</span>`).join('');
}

function renderModes(modes) {
  modesEl.innerHTML = modes.map((mode) => `
    <button class="row ${mode.status} ${mode.mode === activeMode ? 'active' : ''}" data-mode="${mode.mode}">
      <div class="row-head">
        <div class="l">
          <span class="pill ${mode.status}">${statusLabel[mode.status]}</span>
          <span class="mode-name">${escapeHtml(mode.title)}</span>
        </div>
        <div class="r">
          <span class="cost">${money(mode.cost)}</span>
          <span class="eta">${time(mode.eta_h)}</span>
        </div>
      </div>
      <div class="detail">${escapeHtml(mode.detail)}</div>
      <div class="chips">${chipHtml(mode.chips)}</div>
    </button>
  `).join('');

  document.querySelectorAll('.row').forEach((row) => {
    row.addEventListener('click', () => {
      location.href = `/detail-${row.dataset.mode}.html?${currentParams.toString()}`;
    });
  });
}

function updateRecommend() {
  const mode = currentModes.find((item) => item.mode === activeMode);
  recNameEl.textContent = mode?.title || '—';
  recReasonEl.textContent = mode?.mode === 'flight'
    ? '最快，且可陪同'
    : mode?.mode === 'drive'
      ? '全程可陪同'
      : '可托运，需分离';
}

function fallbackRecommendation(params) {
  const species = params.get('species') || 'dog';
  const weight = Number(params.get('weight') || 5);
  const destination = destinationFromParams(params);
  return {
    origin: { code: 'HGH', name: '杭州' },
    destination,
    pet: { species, weight_kg: weight },
    updated_at: new Date().toISOString(),
    recommend: 'flight',
    modes: [
      {
        mode: 'flight',
        status: 'ok',
        title: '飞机客舱',
        cost: 1819,
        eta_h: 2.3,
        accompany: true,
        detail: '政策支持客舱携带，毛孩子全程在身边。可选航司：南航/厦航/首航/海航',
        chips: ['人票约 ¥520', '宠物费 ¥1299 起', '需按航司要求申请'],
        next_actions: ['跳转飞猪预订人票', '查看航司政策原文', '准备软箱和检疫证明'],
      },
      {
        mode: 'rail',
        status: 'cond',
        title: '高铁托运',
        cost: 1104,
        eta_h: 6.7,
        accompany: false,
        detail: '可办理宠物托运，毛孩子在行李车厢，不能陪同。G2558/G824',
        chips: ['人票约 ¥644', '托运 ¥460', '提前预约'],
        next_actions: ['去 12306 查询宠物仓位', '准备动物检疫合格证明', '开车前 2h 到站办理'],
      },
      {
        mode: 'drive',
        status: 'ok',
        title: '自驾',
        cost: destination.code === 'SHA' ? 86 : 624,
        eta_h: destination.code === 'SHA' ? 2.6 : 12.8,
        accompany: true,
        detail: `${destination.distance_km}km，毛孩子全程在身边。费用只计高德实测过路费，油/电另计。`,
        chips: [`${destination.distance_km}km`, '过路费估算', '油/电另计'],
        next_actions: ['规划休息点', '准备固定箱/安全带', '每 90-120 分钟休息一次'],
      },
    ],
  };
}

function renderRecommendation(payload, params, options = {}) {
  currentModes = payload.modes;
  activeMode = payload.recommend || payload.modes[0]?.mode;
  titleEl.textContent = `${payload.origin.name} → ${payload.destination.name}`;
  const petText = `${payload.pet.weight_kg}kg ${speciesLabel[payload.pet.species]}`;
  metaEl.textContent = `${petText} · ${payload.modes.length} 种方式`;
  petCellEl.textContent = petText;
  dateCellEl.textContent = shortDate(params.get('date'));
  distanceCellEl.textContent = payload.destination.distance_km ? `${payload.destination.distance_km}km` : '—';
  updatedEl.textContent = options.fallback
    ? 'Demo'
    : new Date(payload.updated_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  renderModes(currentModes);
  updateRecommend();
}

async function loadRecommendation() {
  modesEl.innerHTML = '<div class="empty">正在读取 Airtable 和本地交通数据…</div>';
  const params = new URLSearchParams(location.search);
  if (!params.has('dest')) params.set('dest', 'PEK');
  if (!params.has('species')) params.set('species', 'dog');
  if (!params.has('weight')) params.set('weight', '5');
  params.set('date', PawportDate.normalize(params.get('date')));
  currentParams = params;

  try {
    const res = await fetch(`/recommend.json?${params.toString()}`);
    const payload = await res.json();
    if (!res.ok) throw new Error(payload.error || '读取失败');
    renderRecommendation(payload, params);
  } catch (err) {
    renderRecommendation(fallbackRecommendation(params), params, { fallback: true });
  }
}

loadRecommendation();
