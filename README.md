# AXIOPHYS Website V0

AXIOPHYS Inc. company website, based on the existing PRIME-CAE website implementation. PRIME-CAE remains the product name.

## Preview

Run `python3 build.py` to build the JavaScript bundle and render the pages, then serve the repository with `python3 -m http.server 8080`. Use `python3 build_pages.py` for page-only changes.

The original engineering canvases, product graphics, hero footage, navigation, responsive styles and reduced-motion support are preserved. The company identity, About introduction and footer identify AXIOPHYS Inc. as the company behind PRIME-CAE.

GitHub Pages publishes the root of `main` to `axiophys.com`.

## Site pages

[docs/base-page.html](docs/base-page.html) is the shared layout and a browser preview. The editable page sources are in [`_pages/`](_pages). Build the site after a template or source edit and commit the generated HTML with the source changes. Use `python3 build_pages.py --check` to verify that the published HTML is current.

For a new page, create `_pages/your-page.html.in` with a `<head>` and `<body>`. In the head, use `<!-- site:head -->` to load the base styles and add the page title, description and metadata. Put the content in the body. The generator supplies the shared header and footer automatically and renders `your-page.html`.

For a custom layout, use `<!-- site:header -->` and `<!-- site:footer -->` together to place the components. Those pages supply their own page-specific scripts. Existing pages retain their individual metadata, styles and script order. Standalone engineering viewers and the legacy Invest redirect keep their existing entry points.

## Site header

The Home header lives in [js/site-header.js](js/site-header.js). Home and the other public pages load it at the start of the body with `<script src="js/site-header.js"></script>`.

Edit the links and logo in the shared script. The mobile menu is generated from the same links, and the script resolves destinations from the site root and marks the current page automatically.

## Site footer

The Home footer lives in [js/site-footer.js](js/site-footer.js).

Edit the footer’s links, logo or copy in the shared script. It resolves destinations from the site root and displays the current year.
