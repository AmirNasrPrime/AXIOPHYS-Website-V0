/* Shared Home footer. Include this script once at the footer location. */
(() => {
  const script = document.currentScript;
  const root = new URL('../', script.src);
  const template = document.createElement('template');
  template.innerHTML = `
    <footer class="foot env" id="company" data-env="navy">
      <div class="shell foot__in">
        <div>
          <img class="foot__logo axiophys-logo" src="assets/brand/AXIOPHYS-logo-on-dark.svg" alt="AXIOPHYS" width="809" height="138">
          <p class="t-micro" style="margin-top:var(--s-4)">PRIME-CAE is a product of AXIOPHYS Inc.</p>
        </div>
        <nav class="foot__links" aria-label="Footer">
          <a href="about.html" target="_self">About</a>
          <a href="index.html#layer" target="_self">PRIME-CAE</a>
          <a href="news.html" target="_self">News</a>
          <a href="research.html" target="_self">Research</a>
          <a href="partnership.html" target="_self">Partnerships</a>
          <a href="contact.html" target="_self">Contact</a>
        </nav>
        <span class="t-micro">© <span id="year"></span> AXIOPHYS Inc.</span>
      </div>
    </footer>`;

  const content = template.content;
  for (const link of content.querySelectorAll('a')) {
    link.href = new URL(link.getAttribute('href'), root);
  }
  const logo = content.querySelector('.foot__logo');
  logo.src = new URL(logo.getAttribute('src'), root);
  content.querySelector('#year').textContent = String(new Date().getFullYear());
  script.before(content);
})();
