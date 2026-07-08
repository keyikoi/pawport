const form = document.querySelector('#queryForm');
const modesEl = document.querySelector('#modes');
const detailEl = document.querySelector('#detail');
const titleEl = document.querySelector('#resultTitle');
const metaEl = document.querySelector('#resultMeta');
const updatedEl = document.querySelector('#updated');
const petCellEl = document.querySelector('#petCell');
const recNameEl = document.querySelector('#recName');
const recReasonEl = document.querySelector('#recReason');

let currentModes = [];
let activeMode = null;

const modeLabel = {
  flight: '飞机客舱',
  rail: '高铁托运',
  drive: '自驾',
};

const statusLabel = {
  ok: 'OK',
  cond: 'COND',
  no: 'NO',
};

const speciesLabel = {
  dog: '狗',
  cat: '猫',
};

function money(value) {
  return value === null || value === undefined ? '—' : `¥${Math.round(value)}`;
}

function time(value) {
  return value === null || value === undefined ? '—' : `${value}h`;
}

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderModes(modes) {
  modesEl.innerHTML = modes.map((mode) => `
    <button class="mode ${mode.mode === activeMode ? 'active' : ''}" data-mode="${mode.mode}">
      <div class="mode-head">
        <div class="mode-left">
          <span class="pill ${mode.status}">${statusLabel[mode.status]}</span>
          <span class="mode-title">${mode.title || modeLabel[mode.mode]}</span>
        </div>
        <div class="mode-price">
          <span>${money(mode.cost)}</span>
          <span>${time(mode.eta_h)}</span>
        </div>
      </div>
      <p class="mode-detail">${escapeHtml(mode.detail)}</p>
      <div class="chips">${mode.chips.map((chip) => `<span>${escapeHtml(chip)}</span>`).join('')}</div>
    </button>
  `).join('');

  document.querySelectorAll('.mode').forEach((button) => {
    button.addEventListener('click', () => {
      activeMode = button.dataset.mode;
      renderModes(currentModes);
      renderDetail(currentModes.find((mode) => mode.mode === activeMode));
    });
  });
}

function renderDetail(mode) {
  if (!mode) {
    detailEl.innerHTML = '<div class="empty">选择一种方式查看办理清单。</div>';
    return;
  }

  const airlineHtml = mode.carriers?.length ? `
    <div class="airlines">
      ${mode.carriers.map((carrier) => `
        <div class="airline">
          <b>${escapeHtml(carrier.code)} ${escapeHtml(carrier.name)}</b>
          · 宠物费 ${carrier.pet_fee === null ? '待确认' : `¥${carrier.pet_fee}`}
          · 软箱 ${carrier.carrier.w}×${carrier.carrier.d}×${carrier.carrier.h}cm
          ${carrier.source_url ? ` · <a href="${carrier.source_url}" target="_blank" rel="noreferrer">政策原文</a>` : ''}
        </div>
      `).join('')}
    </div>
  ` : '';

  detailEl.innerHTML = `
    <h2>${escapeHtml(mode.title || modeLabel[mode.mode])} · 下一步</h2>
    <ul class="actions">
      ${mode.next_actions.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
    </ul>
    ${airlineHtml}
  `;
}

function setLoading() {
  modesEl.innerHTML = '<div class="empty">正在读取 Airtable 和本地交通数据…</div>';
  detailEl.innerHTML = '';
}

async function loadRecommendation() {
  const data = new FormData(form);
  const params = new URLSearchParams(data);
  setLoading();

  try {
    const res = await fetch(`/recommend.json?${params.toString()}`);
    const payload = await res.json();
    if (!res.ok) throw new Error(payload.error || '读取失败');

    currentModes = payload.modes;
    activeMode = payload.recommend || payload.modes[0]?.mode;
    titleEl.textContent = `${payload.origin.name} → ${payload.destination.name}`;
    metaEl.textContent = `${payload.pet.weight_kg}kg ${speciesLabel[payload.pet.species]} · ${payload.modes.length} 种方式`;
    petCellEl.textContent = `${payload.pet.weight_kg}kg ${speciesLabel[payload.pet.species]}`;
    const recommended = payload.modes.find((mode) => mode.mode === activeMode);
    recNameEl.textContent = recommended?.title || '—';
    recReasonEl.textContent = recommended?.mode === 'flight'
      ? '最快，且可陪同'
      : recommended?.mode === 'drive'
        ? '全程可陪同'
        : '可托运，需分离';
    updatedEl.textContent = new Date(payload.updated_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    renderModes(currentModes);
    renderDetail(currentModes.find((mode) => mode.mode === activeMode));
  } catch (err) {
    modesEl.innerHTML = `<div class="error">${escapeHtml(err.message || err)}</div>`;
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  loadRecommendation();
});

loadRecommendation();
