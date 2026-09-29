# content/

Everything the site says lives here. `tools/build.py` turns it into `public/`.

```
order.txt          the projects, in display order, one slug per line
projects/<slug>.html   one project: front matter, then its markup
parts/*.html       the blocks shared across pages
```

## Adding a project

1. Put its images in `public/assets/`.
2. Copy an existing file in `projects/` and edit it. The filename is the URL:
   `projects/ladder-climber.html` is served at `/work/ladder-climber`.
3. Add the slug to `order.txt` wherever it should appear.
4. `python3 tools/build.py`

The build refuses to run if a project has no line in `order.txt`, if
`order.txt` names a file that does not exist, or if front matter is missing a
field — so a project cannot quietly go unlinked.

## Front matter

```
---
title: Ladder Climber
description: One sentence, used for search results and link previews.
thumb: assets/p11-1.webp
---
```

The course label is not repeated here: the build reads it from the
`project__course` span in the markup, so there is one place to change it.

## Reordering

Reorder the lines in `order.txt`. Project numbers, the index, and the
previous/next pager all follow from it. Nothing else needs touching.

## Reverting

The site as it stood before this directory existed is on the `stable-v1`
branch, and every deploy can be rolled back from the Vercel dashboard.
