import { initNav } from './sections/nav.js?v=page-contents';
const hasContents = document.body.hasAttribute('data-page-contents');
initNav({ autoHide: !hasContents || document.body.matches('.invest-page, .part-page'), offsetAnchors: !hasContents });
if (location.pathname.endsWith('/news.html') && ['#publications','#guided-waves','#cube-video-title'].includes(location.hash)) {
  location.replace('research.html' + (location.hash === '#publications' ? '#demo' : location.hash));
}
