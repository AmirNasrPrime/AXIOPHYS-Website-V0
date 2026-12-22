# AXIOPHYS Science Gazette publishing

Research is served from `research.html`. Demo, Papers and PRIME-CAE Manuals are distinct categories selected by URL fragments (`#demo`, `#papers`, `#manuals`). Existing demonstrations remain at their original asset and article URLs.

## Start from the publication template

Use the [reusable web and PDF template](gazette-template/README.md) for new publications. The article HTML is also the source for the downloadable PDF.

## Publish a new entry

- Add each new publication as the first item in the Demo section, immediately below its section introduction. Keep previous Demo entries below it in reverse publication order. A formal paper can also be listed in Papers.
- Put the approved PRIME-CAE wordmark at the top left of every publication plot, including responsive, thumbnail, and PDF figure variants. Use the official color wordmark on light plots and the matching white wordmark on dark plots.
- Give the entry a permanent article URL, include it in the sitemap, and verify the live Demo listing after release. Keep public wording and graphics within the approved disclosure scope.

## Publication masthead

- Use both the official AXIOPHYS logo and the **Science Gazette** wordmark at the top of each public paper or demonstration. Apply the masthead to the article page and to its downloadable PDF, including revised editions of existing publications.
- Set **Science Gazette** in **UnifrakturMaguntia**, the face used on the [Research page](https://axiophys.com/research.html). Use the official light- or dark-background AXIOPHYS asset and the shared `assets/gazette/brand/paper-masthead.css` on the article page.
- Use the navy Science Gazette opening for the top half of the first PDF page and the start of each web article. Put the masthead across the top, followed by a byline, date, title and summary on the left, and a lead figure and caption on the right. Stack the two columns on narrow screens. Start the body below the opening and use the compact light running header with both marks on later PDF pages.
- Check the masthead on mobile and desktop and review the printed pages for legible marks, intact spacing, and searchable article text.

## Add a paper

1. Obtain approval for public release and confirm authors, affiliations, date, abstract, results, references, and PDF rights.
2. Create a permanent HTML page and individual searchable PDF. Publish the full abstract in the HTML and link the PDF with a crawlable anchor.
3. Add the entry to the Papers panel in `_pages/research.html.in` and rebuild the pages. Use real metadata only: `citation_title`, one `citation_author` per author, `citation_publication_date`, `citation_pdf_url`, and `citation_doi` only if assigned. Add canonical and Open Graph metadata.
4. Add the permanent article URL to `sitemap.xml`, check links, keyboard access, PDF text search, and mobile layout. Record revisions on the article page.

## Add a manual

1. Confirm the documented PRIME-CAE version and public release approval.
2. Create a versioned permanent HTML page and, if appropriate, a downloadable PDF.
3. Add a crawlable entry to the Manuals panel in `_pages/research.html.in` and rebuild the pages with version and revision date. Update the sitemap and verify links.

## Video assets

The approved 2560×1280, 192-second silent master remains at its supplied source location outside Git. The site uses optimized 1920×960 and 960×480 H.264 derivatives plus a poster in `media/gazette/`. Preserve duration and composition when re-encoding. Source image provenance was supplied in the brief and has not been independently verified.
