# AXIOPHYS Website V0

AXIOPHYS Inc. company website, based on the existing PRIME-CAE website implementation. PRIME-CAE remains the product name.

## Preview

Run `python3 -m http.server 8080` and open the local server. Run `python3 build.py` after editing JavaScript source modules.

The original engineering canvases, product graphics, hero footage, navigation, responsive styles and reduced-motion support are preserved. The company identity, About introduction and footer identify AXIOPHYS Inc. as the company behind PRIME-CAE.

No custom domain is configured. Publish only after design approval; do not reuse the PRIME-CAE CNAME.

## Site header

The Home header lives in [js/site-header.js](js/site-header.js). Home and the other public pages load it at the start of the body with `<script src="js/site-header.js"></script>`. Add that same include to new pages and use the standard stylesheets and font link from Home. Adjust the script path to the site’s `js` directory if the page lives in a subdirectory.

Edit the links and logo in the shared script. The mobile menu is generated from the same links, and the script resolves destinations from the site root and marks the current page automatically.

## Site footer

The Home footer lives in [js/site-footer.js](js/site-footer.js). Include `<script src="js/site-footer.js"></script>` once where the footer belongs on each new page. Use the standard stylesheets and font link from Home, and adjust the script path if the page is in a subdirectory.

Edit the footer’s links, logo or copy in the shared script. It resolves destinations from the site root and displays the current year.
