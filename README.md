# AXIOPHYS Website V0

AXIOPHYS Inc. company website, based on the existing PRIME-CAE website implementation. PRIME-CAE remains the product name.

## Preview

Run `python3 build.py` to build the JavaScript bundle and render the pages, then serve the repository with `python3 preview.py 8080`. Use `python3 build_pages.py` for page-only changes.

The original engineering canvases, product graphics, hero footage, navigation, responsive styles and reduced-motion support are preserved. The company identity, About introduction and footer identify AXIOPHYS Inc. as the company behind PRIME-CAE.

GitHub Pages publishes the root of `main` to `axiophys.com`. Use `/` for Home and paths such as `/about` in public links, canonical URLs and the sitemap. Omit the trailing slash on individual pages. Keep the generated `.html` files in Git so both the clean paths and existing bookmarks load. The shared template updates old addresses in the browser and preserves query strings and fragments. The local preview server supports the same paths.

## Site pages

[docs/base-page.html](docs/base-page.html) is the shared layout and a browser preview. The editable page sources are in [`_pages/`](_pages). Build the site after a template or source edit and commit the generated HTML with the source changes. Use `python3 build_pages.py --check` to verify that the published HTML is current.

For a new page, create `_pages/your-page.html.in` with a `<head>` and `<body>`. In the head, use `<!-- site:head -->` to load the base styles and add the page title, description and metadata. Put the content in the body. The generator supplies the shared header and footer automatically and renders `your-page.html`.

For a custom layout, use `<!-- site:header -->` and `<!-- site:footer -->` together to place the components. Those pages supply their own page-specific scripts. Existing pages retain their individual metadata, styles and script order. Standalone engineering viewers and the legacy Invest redirect keep their existing entry points.

## Shared header and footer

Edit the header and footer in **[docs/base-page.html](docs/base-page.html)**. Its `base:header` and `base:footer` blocks are the only sources for these elements. Desktop and mobile use one list of primary links. Run `python3 build_pages.py` to update all pages, including Home.

The builder marks the active primary link with `aria-current="page"` using the output path. For a page within a section, use a body attribute such as `data-nav-section="research"` to mark its parent with `aria-current="location"`. Use root-relative paths in the template. The builder resolves them for nested pages.

[css/site-frame.css](css/site-frame.css) owns the layout and active marker. [js/site-frame.js](js/site-frame.js) handles the mobile button, scrolling and copyright year. The builder versions the two files together and keeps page links free of cache keys.
