import { initPageNavigation } from './sections/nav.js?v=shared-footer-1';
const hasContents = document.body.hasAttribute('data-page-contents');
initPageNavigation({ offsetAnchors: !hasContents });
if (location.pathname.endsWith('/news.html') && ['#publications','#guided-waves','#cube-video-title'].includes(location.hash)) {
  location.replace('research.html' + (location.hash === '#publications' ? '#demo' : location.hash));
}
