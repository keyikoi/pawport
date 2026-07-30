(() => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const DEFAULT_OFFSET_DAYS = 30;
  const MAX_OFFSET_DAYS = 60;
  const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  function localMidnight(date = new Date()) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function addDays(date, days) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
  }

  function toISO(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function parseISO(value) {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (
      Number.isNaN(date.getTime())
      || date.getFullYear() !== Number(match[1])
      || date.getMonth() !== Number(match[2]) - 1
      || date.getDate() !== Number(match[3])
    ) return null;
    return date;
  }

  function defaultISO() {
    return toISO(addDays(localMidnight(), DEFAULT_OFFSET_DAYS));
  }

  function maxISO() {
    return toISO(addDays(localMidnight(), MAX_OFFSET_DAYS));
  }

  function normalize(value) {
    const date = parseISO(value);
    const min = localMidnight();
    const max = addDays(min, MAX_OFFSET_DAYS);
    if (!date || date < min || date > max) return defaultISO();
    return toISO(date);
  }

  function formatLabel(value) {
    const date = parseISO(value) || parseISO(defaultISO());
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }

  function weekdayLabel(value) {
    const date = parseISO(value) || parseISO(defaultISO());
    return WEEKDAYS[date.getDay()];
  }

  function shortLabel(value) {
    const date = parseISO(value) || parseISO(defaultISO());
    return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`;
  }

  window.PawportDate = Object.freeze({
    DAY_MS,
    DEFAULT_OFFSET_DAYS,
    MAX_OFFSET_DAYS,
    todayISO: () => toISO(localMidnight()),
    defaultISO,
    maxISO,
    normalize,
    parseISO,
    formatLabel,
    weekdayLabel,
    shortLabel,
  });
})();
