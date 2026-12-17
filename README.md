# zoegraceyu.com

Static site. No build step or dependencies.

- `index.html`: the About tab
- `work/index.html`: the Work tab, one line per piece
- `styles.css`: font, type size, line height and column width are variables at the top
- `shelf.js`: the books and albums, with their real sizes in millimetres, then `settings` for its size, spacing and angle
- `assets/fonts/`: Inter, used for CD spines on non-Apple devices
- `assets/shelf/`: front covers, and book spines made from each cover's own lettering

Run locally with `python3 -m http.server 4173`, then open http://localhost:4173.

## Changing the shelf

- Album: add `<id>.webp` (square, 560px) to `assets/shelf` and a line to `albums`.
- Book: add `<id>.webp` (4.5px per mm) and `<id>-spine.webp` (5px per mm) and a line to `books`.

## Before launching off Squarespace

Adobe Caslon Pro loads from the Squarespace site's Adobe Fonts kit, which is
licensed through that subscription. Create a kit at https://fonts.adobe.com
(regular, italic and bold) and replace the `use.typekit.net` script in `index.html`.
