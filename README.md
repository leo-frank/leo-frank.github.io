# Wenyu Li · 李问宇

Personal homepage for computer vision and 3D reconstruction research. Open [index.html](index.html) directly or serve this directory with `python3 -m http.server 8000 --bind 127.0.0.1` and visit [localhost](http://127.0.0.1:8000/). No build or external runtime is needed.

## Editing the homepage

- The profile, contact links, experience timeline and publications live in `index.html`. List the most recent role first in `#experience`.
- To add a publication, copy a standard `article.publication` in `#papers`. Use a unique ID and update `data-year`, the venue, title, authors, links and preview. The search index and year filters are built from the articles.
- Add `data-first-author` to the publication article for first or shared first authorship. This filter combines with the year and search query. Keep the equal-contribution marks in the author list.
- Add `data-featured` to the three articles to show in Selected work. Their order, titles, venues and previews come from the full list. The text before the first colon in each title becomes the project name.
- The figure link points to the full image. Its nested image can use a smaller thumbnail. For a rendering and a depth map from the same view, follow the LocusGS example and keep the two images aligned.
- `css/home.css` controls layout and themes. The dark theme is the default. The browser remembers the last theme selected. `js/home.js` handles the filters, viewer, preferences and navigation. The full publication list remains available without scripts.

## Research Playground

The viewer in `js/playground.js` projects the 65,536 Gaussian centers with a software point renderer. Select an input photo to use its camera pose. Drag or use the arrow keys to orbit, +/− to zoom and Home to reset. RGB shows the exported colors. Depth uses the distance along the camera axis. Token ID assigns a color per token. Click a point or press Enter to inspect the center of the view, then Escape to clear. Each token owns 64 centers. The circular inset enlarges dense groups of visible points. This illustrates the geometry without simulating the learned covariance and opacity of a full Gaussian renderer.

The scene scripts in `images/home/playground/` load on demand. Each stores four camera poses, intrinsics and a base64 payload of little-endian uint16 XYZ triples followed by uint8 RGB triples, grouped by token. The scene list and corresponding four-photo strips are in `js/playground.js`.

## GitHub stars

`js/stars.js` reads public GitHub repository links in the paper list, deduplicates API requests and updates both the Code links and featured cards. It refreshes nearby counts about every five minutes while the tab is visible. Hover over a star to see when it was checked. On an API error the last successful count stays in place, with a dated snapshot for first-time visitors. No access token is required.

## Name background

`js/relief.js` draws a sampled 3D surface behind the name using Canvas 2D. Moving the mouse over the name shifts the rows according to depth. The effect stays still for touch input and for visitors who prefer reduced motion. The page uses no external graphics libraries or model downloads.

## Assets and credits

- The interactive data and four input views for Glass façade (00014), City square (00009) and Winter garden (00001) come from the [LocusGS viewer](https://leo-frank.github.io/LocusGS_viewer/) and its [DL3DV scene list](https://leo-frank.github.io/LocusGS_viewer/assets/viewer/LocusGS_radius/manifest.json).
- The paper texture in `images/home/grain.webp` is tiled noise.
- Publication previews include results from [LocusGS, Fig. 4](https://arxiv.org/pdf/2608.12825), [IRIS, Fig. 6](https://arxiv.org/pdf/2609.18034) and the Arc de Triomphe photo and corresponding PCA feature map from [Muskie, Fig. 11](https://arxiv.org/pdf/2511.18115#page=14). The original figures remain accessible in the viewer.
- The [AbsGS project](https://ty424.github.io/AbsGS.github.io/) supplies the bicycle [rendering](https://ty424.github.io/AbsGS.github.io/resources/image/bicycle1/ours.jpg) and [point cloud](https://ty424.github.io/AbsGS.github.io/resources/image/bicycle_pts1/ours.jpg) shown in the comparison.
- Inter, Newsreader and the Chinese heading subset of Noto Serif CJK are self-hosted under the respective SIL Open Font Licenses in [fonts](fonts/).
- This site originally adapted [Xiuming Zhang's homepage](https://xiuming.info/) and the [Read Only template](https://html5up.net/read-only) by [HTML5 UP](https://html5up.net/), licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Keep those credits with reused template material. See [LICENSE.txt](LICENSE.txt).
