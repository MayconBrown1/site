"use strict";
const menu = document.querySelector("[data-menu]");
if (menu) {
  const toggle = menu.querySelector("summary");
  document.addEventListener("click", (event) => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      event.preventDefault();
      menu.open = false;
      toggle.focus();
    }
  });
  menu.addEventListener("focusout", (event) => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
  });
}

const players = [...document.querySelectorAll("[data-player]")];
players.forEach((player) => {
  const video = player.querySelector("[data-video]");
  const cover = player.querySelector("[data-cover]");
  const play = player.querySelector("[data-play]");
  const label = video.getAttribute("aria-label").toLowerCase();
  const reveal = () => {
    cover.hidden = false;
    play.setAttribute("aria-label", (video.ended ? "Rever " : video.currentTime > 0 ? "Retomar " : "Reproduzir ") + label);
  };
  reveal();
  play.addEventListener("click", async () => {
    try {
      if (video.ended) video.currentTime = 0;
      await video.play();
    } catch {
      cover.hidden = true; // Leave the native player available if autoplay is blocked or loading fails.
      video.focus({preventScroll:true});
    }
  });
  video.addEventListener("play", () => {
    const hadFocus = document.activeElement === play;
    player.classList.add("has-started");
    cover.hidden = true;
    if (hadFocus) video.focus({preventScroll:true});
    players.forEach((other) => {
      if (other !== player) {
        const previous = other.querySelector("[data-video]");
        if (!previous.paused) previous.pause();
      }
    });
  });
  video.addEventListener("pause", reveal);
  video.addEventListener("ended", reveal);
});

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


/* Keep Ferramentas discoverable in both plain HTML and rebuilt catalog menus. */
(() => {
  const href = '/ferramentas/';
  const scan = () => {
    const path = location.pathname.toLowerCase();
    const admin = /(^|\/)(admin|painel)([/.\-]|$)|[-_]admin([/.\-]|$)/.test(path);
    const roots = document.querySelectorAll('header nav,header #mobile-menu,header [data-nav-links],footer nav');
    for (const nav of roots) {
      const at = [...nav.querySelectorAll('a[href]')];
      if (at.some(a => new URL(a.href).pathname === href)) continue;
      const target = admin
        ? at.find(a => /^(Contato|Mensagens)$/i.test(a.textContent.trim()))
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
  scan();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scan, {once:true});
  }
  window.addEventListener('load', scan, {once:true});
})();
