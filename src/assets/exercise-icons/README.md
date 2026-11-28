# Exercise icons

Drop one image per exercise here, named after the exercise id:

    bench.svg   pushup.png   curl.webp   hip-thrust.svg

SVG, PNG, WebP and JPG all work. Square, with a transparent or white background, works best (it sits in a 36-48 px tile).
No code change is needed: the app picks files up by name at build time. An exercise with no file here keeps its symbol icon.
The ids are in `src/utils/exercises.js`.
