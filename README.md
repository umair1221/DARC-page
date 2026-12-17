<h1 align="center">DARC Project Page</h1>

<p align="center">
  <a href="https://openreview.net/forum?id=7lPelnWkM5"><img src="https://img.shields.io/badge/ICLR-2027-0F766E.svg" alt="Accepted at ICLR 2027"></a>
  <a href="https://umair1221.github.io/DARC-page/"><img src="https://img.shields.io/badge/Project-Page-126B74.svg" alt="Project page"></a>
  <a href="https://openreview.net/pdf?id=7lPelnWkM5"><img src="https://img.shields.io/badge/Paper-OpenReview-8C1B13.svg" alt="Paper on OpenReview"></a>
  <a href="https://github.com/umair1221/DARC"><img src="https://img.shields.io/badge/Code-GitHub-181717.svg?logo=github" alt="Code on GitHub"></a>
</p>

<p align="center">
  Source of the project page for<br>
  <b>Accelerating Video World Models at the Edge via Defect-Adaptive Reanchoring</b>
</p>

<p align="center">
  Umair Nawaz<sup>1</sup>, Ufaq Khan<sup>1</sup>, Abdelrahman M Shaker<sup>1</sup>, Muhammad Haris Khan<sup>1</sup>,
  Salman Khan<sup>1</sup>, Fahad Shahbaz Khan<sup>1,2</sup>
  <br>
  <sup>1</sup>Mohamed bin Zayed University of Artificial Intelligence &nbsp;&nbsp; <sup>2</sup>Linköping University
</p>

DARC is a training-free controller that lets a video world model predict its output at some denoising steps instead of
recomputing it, and decides when to call the model again by measuring how wrong its last prediction was. The page
presents the method, results on four world models and seven benchmarks, measurements on five GPU platforms and video
comparisons with prior caches. The code is available at [umair1221/DARC](https://github.com/umair1221/DARC).

## Contents

```
index.html        page content
css/              styles and font definitions
js/app.js         interactive figures, tables and video players
js/loop.js        animated method figure
assets/data/      results and video metadata
assets/videos/    teaser and comparison videos (H.264)
assets/posters/   video posters
assets/img/       figures and the link-preview image
assets/fonts/     IBM Plex Sans and IBM Plex Mono
tools/            local preview server and link checker
```

## Running locally

The page is static and has no build step or dependencies.

```bash
python tools/serve.py --port 8000      # then open http://localhost:8000
python tools/check_links.py            # checks that every referenced file exists
```

The preview server supports HTTP range requests, which Safari needs to play and seek the videos.

## Citation

```bibtex
@inproceedings{nawaz2027darc,
  title     = {Accelerating Video World Models at the Edge via Defect-Adaptive Reanchoring},
  author    = {Nawaz, Umair and Khan, Ufaq and Shaker, Abdelrahman M and Khan, Muhammad Haris and Khan, Salman and Khan, Fahad Shahbaz},
  booktitle = {International Conference on Learning Representations (ICLR)},
  year      = {2027},
  url       = {https://openreview.net/forum?id=7lPelnWkM5}
}
```

## Acknowledgements

The videos are generated with SANA-WM, Cosmos-Predict2.5, MiniWorld and Astra. The page uses the IBM Plex typefaces,
distributed under the SIL Open Font License 1.1 ([assets/fonts/OFL.txt](assets/fonts/OFL.txt)).
