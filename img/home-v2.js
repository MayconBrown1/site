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
  spotlight.src = '/img/product-spotlight.js';
  spotlight.dataset.mbProductSpotlight = '';
  document.head.append(spotlight);
})();
