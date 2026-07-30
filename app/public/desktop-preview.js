const DESKTOP_QUERY = '(min-width: 601px) and (hover: hover) and (pointer: fine)';
const BASE_DEVICE_WIDTH = 375;
const BASE_DEVICE_HEIGHT = 812;
const MAX_PREVIEW_SCALE = 1.18;
const CONTENT_BOOST_THRESHOLD = 1.1;
const MIN_CONTENT_SCALE = 1.1;
const MAX_CONTENT_SCALE = 1.25;

function syncDesktopPreviewScale() {
  const device = document.querySelector('.device');
  const shell = document.querySelector('.shell') || document.body;
  if (!(device instanceof HTMLElement) || !(shell instanceof HTMLElement)) return;

  device.classList.remove('desktop-preview-scaled');
  device.classList.remove('desktop-content-boosted');
  device.style.removeProperty('--desktop-preview-scale');
  device.style.removeProperty('--desktop-content-scale');
  device.style.removeProperty('--desktop-content-width');
  device.style.removeProperty('--desktop-content-height');
  device.style.removeProperty('--desktop-content-padding-top');
  device.style.removeProperty('--desktop-content-padding-bottom');
  shell.classList.remove('has-desktop-preview-scale');

  if (!window.matchMedia(DESKTOP_QUERY).matches) return;

  const availableScale = Math.min(
    (window.innerWidth - 24) / BASE_DEVICE_WIDTH,
    (window.innerHeight - 32) / BASE_DEVICE_HEIGHT,
    MAX_PREVIEW_SCALE,
  );

  if (availableScale <= 1) return;

  device.style.setProperty('--desktop-preview-scale', availableScale.toFixed(4));
  device.classList.add('desktop-preview-scaled');

  if (availableScale >= CONTENT_BOOST_THRESHOLD) {
    const viewportAspect = window.innerWidth / window.innerHeight;
    const landscapeProgress = Math.min(1, Math.max(0, (viewportAspect - 1) / 0.5));
    const contentScale = MIN_CONTENT_SCALE
      + (MAX_CONTENT_SCALE - MIN_CONTENT_SCALE) * landscapeProgress;
    const inverseScale = 1 / contentScale;

    device.style.setProperty('--desktop-content-scale', contentScale.toFixed(4));
    device.style.setProperty('--desktop-content-width', `${(inverseScale * 100).toFixed(4)}%`);
    device.style.setProperty(
      '--desktop-content-height',
      `calc(${(inverseScale * 100).toFixed(4)}% + ${(63 * inverseScale).toFixed(4)}px)`,
    );
    device.style.setProperty('--desktop-content-padding-top', `${(43 * inverseScale).toFixed(4)}px`);
    device.style.setProperty('--desktop-content-padding-bottom', `${(20 * inverseScale).toFixed(4)}px`);
    device.classList.add('desktop-content-boosted');
  }

  shell.classList.add('has-desktop-preview-scale');
}

syncDesktopPreviewScale();
window.addEventListener('resize', syncDesktopPreviewScale, { passive: true });
window.addEventListener('pageshow', syncDesktopPreviewScale, { passive: true });
window.visualViewport?.addEventListener('resize', syncDesktopPreviewScale, { passive: true });
window.matchMedia(DESKTOP_QUERY).addEventListener('change', syncDesktopPreviewScale);
