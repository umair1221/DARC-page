# DARC project page

Static project page for *Accelerating Video World Models at the Edge via Defect-Adaptive Reanchoring* (DARC).
Plain HTML, CSS and JavaScript with no build step and no framework. Everything is local, including the fonts, so the page makes no outside requests.

```
index.html            page content (the author and link block is marked near the top)
css/style.css         styles. Light theme by default, dark only when the visitor picks it with the toggle
css/fonts.css         @font-face rules for the self-hosted fonts
js/app.js             interactive parts: compare slider, logged schedule, routing and ablation,
                      paper Tables 1, 3 and 9, matched-speed results, video explorer, gallery, long rollouts, Aether
js/loop.js            the animated method figure ("One sampling run, step by step")
assets/data/data.js   all data of the page (see below)
assets/videos/        teaser.mp4 (the hero, same file as DARC/assets/teaser.mp4) and 17 H.264 clips
                      (yuv420p, faststart, no audio), about 39 MB in total
assets/posters/       one WebP poster per clip
assets/img/           favicon, Figure 4 of the paper (paper_fig4.webp), the street frame of the method figure (loop_frame.webp),
                      the link-preview image (share.jpg, the teaser's title frame)
assets/fonts/         IBM Plex Sans (400, 400 italic, 500, 600, 700) and IBM Plex Mono (500, 600), Latin, Latin Extended
                      and Greek subsets as WOFF2, with their SIL Open Font License (OFL.txt)
tools/                local preview server and link checker (not needed to serve the page)
```

## Where the numbers come from

Every result on the page is taken from the paper and lives in `assets/data/data.js` under `paper`.

| Key | Paper | Shown in |
| :--- | :--- | :--- |
| `table1_full` | Table 1, quality and efficiency on an H200 | Results |
| `table3`, `table3_marks` | Table 3, efficiency across four GPUs | Across hardware |
| `table4` | Table 4, cumulative ablation | Why it works |
| `routing` | Figure 5 and Table 14, routing-signal alignment | Why it works |
| `table9` | Tables 2 and 9, fidelity at matched speed, with DARC's speed per benchmark | At matched speed (cards and Table 9), video labels |
| `table20` | Table 20, deviation along the rollout | Over long rollouts |
| `table12` | Table 12, Aether-5B on WorldScore | Against published results |

Two parts of `data.js` are not paper tables. `site.schedule` is the schedule DARC logged on one SANA-Bench video (the
street scene of the slider), and `loop` is the toy 24-step run drawn by the method figure. The numbers under the
comparison videos are benchmark averages from Table 9, not per-clip scores.

`bold` and `underlined` in Tables 1 and 3 follow the marks printed in the paper. Table 9 marks the best and second best
value of each column, which is the rule the paper states for it and gives the same marks.

## Preview locally

```bash
cd website
python tools/serve.py --port 8000
# open http://localhost:8000
python tools/check_links.py      # every local file the page references exists
```

`tools/serve.py` is the standard library server plus HTTP Range support. Plain `python -m http.server` also serves the
page, but Safari will not play the videos from it and other browsers cannot seek them. GitHub Pages supports Range
requests, so the deployed site needs nothing extra.

Opening `index.html` straight from disk also works, because the data is bundled in `assets/data/data.js`.

## Before publishing

* Fill in the arXiv button in `index.html` (marked `TODO` in the author and link block). Paper and Code are linked.
* The page URL (https://umair1221.github.io/DARC-page/) is set in `index.html` (canonical link, `og:url`, `og:image`). Change all three if the
  repository gets another name.

## Deploy to GitHub Pages

1. Copy the contents of this folder to the root of the repository `umair1221/DARC-page`. The `tools/` folder can be
   left out.
2. In the repository settings, open *Pages*, choose *Deploy from a branch*, and pick the branch and folder.
3. The page is served at https://umair1221.github.io/DARC-page/. All paths are relative, so no configuration is needed.
