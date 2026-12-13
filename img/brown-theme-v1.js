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
  spotlight.src = '/img/product-spotlight.js?v=visibilidade-1';
  spotlight.dataset.mbProductSpotlight = '';
  document.head.append(spotlight);
})();


/* Keep Ferramentas and Cursos discoverable in legacy storefront menus. */
(() => {

  const scan = () => {
    const path = location.pathname.toLowerCase();
    const admin = /(^|\/)(admin|painel)([/.\-]|$)|[-_]admin([/.\-]|$)/.test(path);
    const href = admin ? '/admin/ferramentas.html' : '/ferramentas/';
    const roots = document.querySelectorAll('header nav,header #mobile-menu,header [data-nav-links],footer nav');
    for (const nav of roots) {
      const at = [...nav.querySelectorAll('a[href]')];
      if (at.some(a => new URL(a.href).pathname === href)) continue;
      const target = admin
        ? at.find(a => /^Cursos?$/i.test(a.textContent.trim())) || at.find(a => /^(Contato|Mensagens)$/i.test(a.textContent.trim()))
        : at.find(a => /^Cursos?$/i.test(a.textContent.trim()));
      const after = !target && !admin && at.find(a => a.textContent.trim() === 'Formatação');
      if (!target && !after) continue;
      const anchor = (target || after).cloneNode(false);
      anchor.removeAttribute('id');
      anchor.removeAttribute('aria-current');
      anchor.href = href;
      anchor.textContent = 'Ferramentas';
      if (path === href) anchor.setAttribute('aria-current','page');
      if (target) (target.closest('.nav-contato-wrapper') || target).before(anchor);
      else after.after(anchor);
    }
  };
  const scanCourses = () => {
    const path = location.pathname.toLowerCase();
    const admin = /(^|\/)(admin|painel)([/\.\-]|$)|[-_]admin([/\.\-]|$)/.test(path);
    const course = admin ? '/admin/cursos.html' : '/curso/';
    const tools = admin ? '/admin/ferramentas.html' : '/ferramentas/';
    const getPath = (anchor) => {
      const url = new URL(anchor.href);
      return url.origin === location.origin ? url.pathname : '';
    };
    for (const nav of document.querySelectorAll('header nav,header #mobile-menu,header [data-nav-links]')) {
      const links = [...nav.querySelectorAll('a[href]')];
      const exists = links.some(a => getPath(a) === course || (!admin && getPath(a) === '/curso/index.html'));
      if (exists || !links.some(a => /^(Softwares?|Matrizes)$/i.test(a.textContent.trim()))) continue;
      const toolsLink = links.find(a => getPath(a) === tools);
      const contact = links.find(a => /^(Contato|Mensagens)$/i.test(a.textContent.trim()));
      const from = toolsLink || contact;
      if (!from) continue;
      const anchor = from.cloneNode(false);
      anchor.removeAttribute('id');
      anchor.removeAttribute('aria-current');
      anchor.href = course;
      anchor.textContent = admin ? 'Cursos' : 'Curso';
      if (path === course || (!admin && path === '/curso/index.html')) anchor.setAttribute('aria-current', 'page');
      if (toolsLink) toolsLink.after(anchor);
      else (contact.closest('.nav-contato-wrapper') || contact).before(anchor);
    }
  };
  const completeMenus = () => {
    scan();
    scanCourses();
  };
  completeMenus();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', completeMenus, {once:true});
  }
  window.addEventListener('load', completeMenus, {once:true});
})();
