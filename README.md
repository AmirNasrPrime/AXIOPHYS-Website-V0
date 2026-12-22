# AXIOPHYS Website V0

AXIOPHYS Inc. company website, based on the existing PRIME-CAE website implementation. PRIME-CAE remains the product name.

## Preview

Run `python3 -m http.server 8080` and open the local server. Run `python3 build.py` after editing JavaScript source modules.

The original engineering canvases, product graphics, hero footage, navigation, responsive styles and reduced-motion support are preserved. The company identity, About introduction and footer identify AXIOPHYS Inc. as the company behind PRIME-CAE.

GitHub Pages publishes the root of `main` to `axiophys.com`.

## New pages

Start from [docs/base-page.html](docs/base-page.html). Copy it to the new page’s path, then replace the title, description and contents of `<main>`. Remove the template’s `noindex` directive when publishing the finished page. The base page already includes the shared header, footer and site styles. The includes resolve from the site root, so the same template works for top-level pages and pages in subdirectories when served from the website root.

## Site header

The Home header lives in [js/site-header.js](js/site-header.js). Home and the other public pages load it at the start of the body with `<script src="js/site-header.js"></script>`.

Edit the links and logo in the shared script. The mobile menu is generated from the same links, and the script resolves destinations from the site root and marks the current page automatically.

## Site footer

The Home footer lives in [js/site-footer.js](js/site-footer.js).

Edit the footer’s links, logo or copy in the shared script. It resolves destinations from the site root and displays the current year.
