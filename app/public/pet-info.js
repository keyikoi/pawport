const form = document.querySelector('#petInfoForm');
const speciesInput = document.querySelector('#petSpecies');
const breedInput = document.querySelector('#petBreed');
const weightInput = document.querySelector('#petWeight');
const speciesButtons = Array.from(document.querySelectorAll('[data-species]'));
const breedChips = document.querySelector('#breedChips');
const sizeResult = document.querySelector('#sizeResult');
const snubText = document.querySelector('#snubText');

const breedPresets = {
  dog: ['比熊', '泰迪', '柴犬', '边牧', '拉布拉多', '法斗', '腊肠', '柯基', '雪纳瑞', '西高地'],
  cat: ['英短', '美短', '布偶', '暹罗', '狸花猫'],
};

const shortNoseDogs = new Set(['法斗', '英国斗牛犬', '巴哥', '西施', '北京犬']);

function speciesLabel(species) {
  return species === 'cat' ? '猫' : '狗';
}

function sizeLabel(species, weight) {
  if (species === 'cat') return weight <= 8 ? ['普通猫', '8kg 以内'] : ['大体重猫', '需重点复核'];
  if (weight <= 10) return ['小型犬', '10kg 以内'];
  if (weight <= 20) return ['中型犬', '10-20kg'];
  return ['大型犬', '20kg 以上'];
}

function setActive(buttons, activeValue, attr) {
  buttons.forEach((button) => {
    button.classList.toggle('active', button.dataset[attr] === activeValue);
  });
}

function renderBreedChips(species, activeBreed) {
  breedChips.innerHTML = breedPresets[species]
    .map((breed) => `<button type="button" ${breed === activeBreed ? 'class="active"' : ''} data-breed="${breed}">${breed}</button>`)
    .join('');
}

function updateDerived() {
  const species = speciesInput.value;
  const weight = Number(weightInput.value || 0);
  const breed = breedInput.value.trim() || (species === 'cat' ? '猫' : '狗');
  const [size, desc] = sizeLabel(species, weight);
  sizeResult.innerHTML = `<span class="size-badge">${size}</span><span>${desc}</span>`;

  if (species === 'cat') {
    snubText.textContent = `${breed}会按猫咪规则处理；如果航司原文有品种限制，详情页会继续提示。`;
    return;
  }
  if (shortNoseDogs.has(breed)) {
    snubText.textContent = `${breed}可能触发短鼻犬限制，客舱方案需要重点复核。`;
    return;
  }
  snubText.textContent = `${breed}通常不属于短鼻犬，会按普通犬处理。`;
}

function setSpecies(species, options = {}) {
  speciesInput.value = species;
  setActive(speciesButtons, species, 'species');
  const defaultBreed = options.keepBreed ? breedInput.value : breedPresets[species][0];
  breedInput.value = defaultBreed;
  renderBreedChips(species, defaultBreed);
  updateDerived();
}

function restorePet() {
  const raw = localStorage.getItem('pawportPet');
  if (!raw) {
    renderBreedChips('dog', '比熊');
    updateDerived();
    return;
  }
  try {
    const pet = JSON.parse(raw);
    const species = pet?.species === 'cat' ? 'cat' : 'dog';
    speciesInput.value = species;
    setActive(speciesButtons, species, 'species');
    breedInput.value = pet?.name || breedPresets[species][0];
    weightInput.value = pet?.weight || '5';
    renderBreedChips(species, breedInput.value);
    updateDerived();
  } catch {
    localStorage.removeItem('pawportPet');
    renderBreedChips('dog', '比熊');
    updateDerived();
  }
}

speciesButtons.forEach((button) => {
  button.addEventListener('click', () => setSpecies(button.dataset.species));
});

breedChips.addEventListener('click', (event) => {
  const button = event.target.closest('[data-breed]');
  if (!button) return;
  breedInput.value = button.dataset.breed;
  setActive(Array.from(breedChips.querySelectorAll('[data-breed]')), button.dataset.breed, 'breed');
  updateDerived();
});

document.querySelectorAll('[data-weight]').forEach((button) => {
  button.addEventListener('click', () => {
    weightInput.value = button.dataset.weight;
    setActive(Array.from(document.querySelectorAll('[data-weight]')), button.dataset.weight, 'weight');
    updateDerived();
  });
});

breedInput.addEventListener('input', updateDerived);
weightInput.addEventListener('input', updateDerived);

document.querySelector('[data-back]').addEventListener('click', () => {
  location.href = '/';
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const species = speciesInput.value === 'cat' ? 'cat' : 'dog';
  const weight = String(weightInput.value || '5');
  const name = breedInput.value.trim() || breedPresets[species][0];
  localStorage.setItem('pawportPet', JSON.stringify({ name, species, weight }));
  location.href = '/';
});

restorePet();
