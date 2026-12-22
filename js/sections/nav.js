import { on, scrollToSection } from '../core/dom.js';

export function initPageNavigation({ offsetAnchors = true } = {}) {
  if (!offsetAnchors) return;

  on(document, 'click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.hasAttribute('data-open-access')) return;
    const id = link.getAttribute('href').slice(1);
    if (!id) return;
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    scrollToSection(target);
  });
}
