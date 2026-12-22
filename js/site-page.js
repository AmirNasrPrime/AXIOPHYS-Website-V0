import { initPageNavigation } from './sections/nav.js?v=shared-footer-1';
const hasContents = document.body.hasAttribute('data-page-contents');
initPageNavigation({ offsetAnchors: !hasContents });
if (/\/news(?:\.html)?$/.test(location.pathname) && ['#publications','#guided-waves','#cube-video-title'].includes(location.hash)) {
  const target = location.protocol === 'file:' ? 'research.html' : 'research';
  location.replace(target + location.search + (location.hash === '#publications' ? '#demo' : location.hash));
}
