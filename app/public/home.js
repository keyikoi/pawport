const app = document.querySelector('#app');
const form = document.querySelector('#homeForm');
const petName = document.querySelector('#petName');
const petMeta = document.querySelector('#petMeta');
const speciesInput = document.querySelector('#speciesInput');
const weightInput = document.querySelector('#weightInput');
const destInput = document.querySelector('#destInput');
const destLabel = document.querySelector('#destLabel');
const dateInput = document.querySelector('#dateInput');
const dateLabel = document.querySelector('#dateLabel');
const dateSub = document.querySelector('#dateSub');
const datePicker = document.querySelector('#datePicker');
const confirmDate = document.querySelector('#confirmDate');
const stateButtons = Array.from(document.querySelectorAll('[data-state-btn]'));

const speciesText = { dog: '狗', cat: '猫' };
const demoPet = { name: '比熊', species: 'dog', weight: '5' };
const shortNoseDogs = new Set(['法斗', '法国斗牛犬', '英国斗牛犬', '巴哥', '西施', '北京犬']);

function daysUntil(dateText) {
  const target = new Date(`${dateText}T00:00:00`);
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.ceil((target - start) / 86400000);
}

function dateSubText(dateText, weekday) {
  const days = daysUntil(dateText);
  if (days > 0) return `${weekday} · 还有 ${days} 天`;
  if (days === 0) return `${weekday} · 今天`;
  return `${weekday} · 已过 ${Math.abs(days)} 天`;
}

function openSheet(id) {
  const sheet = document.querySelector(`#${id}`);
  if (sheet) sheet.hidden = false;
}

function closeSheet(node) {
  const sheet = node.closest('.sheet');
  if (sheet) sheet.hidden = true;
}

function syncStateButtons(state) {
  stateButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.stateBtn === state);
  });
}

function setState(state) {
  app.dataset.state = state;
  syncStateButtons(state);
}

function setPet({ name, species, weight }, options = {}) {
  const displaySpecies = speciesText[species] || speciesText.dog;
  const displayName = name || displaySpecies;
  const noseLabel = species === 'dog' && shortNoseDogs.has(displayName) ? '短鼻' : '非短鼻';

  speciesInput.value = species;
  weightInput.value = weight;
  petName.innerHTML = `${displayName} <span>· ${displaySpecies}</span>`;
  petMeta.textContent = `${weight} kg · ${noseLabel}`;

  if (!options.skipStore) {
    localStorage.setItem('pawportPet', JSON.stringify({ name, species, weight }));
  }
  setState('returning');
}

function restorePet() {
  const raw = localStorage.getItem('pawportPet');
  if (!raw) {
    syncStateButtons(app.dataset.state || 'new');
    return;
  }
  try {
    const pet = JSON.parse(raw);
    if (pet?.species && pet?.weight) {
      setPet(pet, { skipStore: true });
    }
  } catch {
    localStorage.removeItem('pawportPet');
    syncStateButtons(app.dataset.state || 'new');
  }
}

document.querySelectorAll('[data-open]').forEach((button) => {
  button.addEventListener('click', () => openSheet(button.dataset.open));
});

document.querySelectorAll('[data-pet-edit]').forEach((button) => {
  button.addEventListener('click', () => {
    location.href = '/pet-info.html';
  });
});

document.querySelectorAll('[data-close]').forEach((button) => {
  button.addEventListener('click', () => closeSheet(button));
});

document.querySelectorAll('.sheet').forEach((sheet) => {
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet) sheet.hidden = true;
  });
});

document.querySelectorAll('[data-city]').forEach((button) => {
  button.addEventListener('click', () => {
    destInput.value = button.dataset.city;
    destLabel.textContent = button.dataset.label;
    closeSheet(button);
  });
});

function setDepartDate(value) {
  const normalized = PawportDate.normalize(value);
  const weekday = PawportDate.weekdayLabel(normalized);
  dateInput.value = normalized;
  datePicker.value = normalized;
  dateLabel.textContent = PawportDate.formatLabel(normalized);
  dateSub.textContent = dateSubText(normalized, weekday);
}

confirmDate.addEventListener('click', () => {
  setDepartDate(datePicker.value);
  closeSheet(confirmDate);
});

stateButtons.forEach((button) => {
  button.addEventListener('click', () => {
    if (button.dataset.stateBtn === 'returning' && (!speciesInput.value || !weightInput.value)) {
      setPet(demoPet, { skipStore: true });
      return;
    }
    if (button.dataset.stateBtn === 'new') {
      speciesInput.value = '';
      weightInput.value = '';
    }
    setState(button.dataset.stateBtn);
  });
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!speciesInput.value || !weightInput.value) {
    location.href = '/pet-info.html';
    return;
  }
  const params = new URLSearchParams(new FormData(form));
  location.href = `/results.html?${params.toString()}`;
});

restorePet();
datePicker.min = PawportDate.todayISO();
datePicker.max = PawportDate.maxISO();
setDepartDate(PawportDate.defaultISO());
