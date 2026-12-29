# Magic Woods site (design mockup)

A static redesign mockup of [magic-woods.net](https://www.magic-woods.net/): a scrolling 3D forest walk
(three.js r128 from cdnjs) leading to the Magic Woods podcasts and books.

No build step. Plain HTML, CSS and JS, served as-is by GitHub Pages from `main` (root).

| File | What |
|---|---|
| `index.html` | Page content |
| `style.css` | Styles |
| `forest.js` | three.js forest scene |
| `walk.js` | Scroll-driven camera walk |
| `img/` | Author photo, podcast art, book covers |

## Make targets

- `make serve`: serve locally at http://localhost:8000
- `make pages`: enable GitHub Pages (main, root) on the repo
- `make pages-status`: show the Pages URL and build status
