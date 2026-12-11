/* Presentation only: keep original menu click handlers and add dismissal/ARIA. */
(() => {
  const legacyToggle = 'header.glass-nav button[onclick*="toggleMenu"],header[data-mb-compact] button[onclick*="toggleMenu"]';
  const legacyMenu = 'header.glass-nav #mobile-menu,header[data-mb-compact] #mobile-menu';
  const setLegacyState = () => {
    const button = document.querySelector(legacyToggle);
    const menu = document.querySelector(legacyMenu);
    if (!button || !menu) return;
    button.setAttribute('aria-label', 'Menu');
    button.setAttribute('aria-controls', menu.id);
    button.setAttribute('aria-expanded', String(!menu.classList.contains('hidden')));
  };
  setLegacyState();
  function closeMenus(target, escape = false) {
    const mobile = document.querySelector(legacyMenu + ':not(.hidden)');
    const legacy = document.querySelector(legacyMenu);
    const legacyButton = document.querySelector(legacyToggle);
    if (mobile && legacy && !legacy.classList.contains('hidden') && legacyButton &&
        (escape || (!legacy.contains(target) && !legacyButton.contains(target)))) {
      legacy.classList.add('hidden');
      setLegacyState();
      if (escape) legacyButton.focus();
    }
    const nav = document.querySelector('.site-header .nav-links.open');
    const button = document.querySelector('.site-header .menu-button');
    if (nav && button && (escape || (!nav.contains(target) && !button.contains(target)))) {
      nav.classList.remove('open');
      button.setAttribute('aria-expanded', 'false');
      if (escape) button.focus();
    }
  }
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest(legacyToggle)) setLegacyState();
    else closeMenus(event.target);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeMenus(event.target, true);
  });
})();

/* Shared product spotlight, only on public storefront pages. */
(() => {
  const path = location.pathname.toLowerCase();
  if (/(^|\/)(admin|login|painel)([/.\-]|$)|[-_]admin([/.\-]|$)/.test(path)) return;
  if (window.top !== window || document.querySelector('script[data-mb-product-spotlight]')) return;
  const spotlight = document.createElement('script');
  spotlight.type = 'module';
  spotlight.src = '/img/product-spotlight.js';
  spotlight.dataset.mbProductSpotlight = '';
  document.head.append(spotlight);
})();
