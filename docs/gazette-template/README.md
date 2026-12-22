# Science Gazette publication template

The editable article uses the same navy masthead, byline and lead-figure layout as the published whirl-flutter paper. The same HTML prints to a searchable PDF using [print.css](print.css). [sample.pdf](sample.pdf) shows the print layout with example copy and figures.

## Prepare a publication

1. Copy `_pages/docs/gazette-template/article.html.in` to `_pages/your-publication-slug.html.in`. Remove the preview-only `<base href="../../">` so assets resolve from the new article. Run `python3 build_pages.py` after editing the source to render `your-publication-slug.html` at the site root.
2. Replace the title, date, byline, summary, body, figure paths and dimensions, alt text, captions, and references. Both example figures are from the whirl-flutter paper and should be replaced. Use the shared masthead and existing article classes so both layouts stay consistent.
3. Place the publication assets in `assets/gazette/your-publication-slug/`. Point the article’s **Download the paper (PDF)** link to the new PDF in that directory. Update its Back link if the article belongs in a Research category other than Demo.
4. Open the article in Chrome and use **Print → Save as PDF**. Use Letter, 100% scale, default margins, and turn off Chrome's own headers and footers. Enable background graphics to preserve the masthead. Save the PDF at the path linked in the article. Check that the text is selectable, figures are legible, and the later-page header and page numbers render correctly.
5. Follow the [publishing guide](../gazette-publishing.md) for release approval, the Research listing and direct download, article metadata, and sitemap. Remove the article's preview-only `noindex` once it is ready to publish. Check the web layout at desktop and phone widths.

Keep future edits in the article HTML and regenerate the PDF after content changes.
