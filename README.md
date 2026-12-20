# Namesake

Every name has exactly one wallpaper. Type yours.

It starts as a sheet of plain silk. Your first letter picks one of 26 starting pieces: silk, nested arches, light through ribbed glass, cut paper, an aurora, crossing planes of light, a flower or an eclipse, each with its own colors. The second letter can change the shape and the third the colors, so Anna and Arjun look nothing alike. Every letter after that morphs it and turns its hue. The same name always builds the same picture, so a link like `#nipun` opens the same wallpaper anywhere. Names never leave the browser.

- **Type** and watch it morph. Delete and it goes back.
- **Shuffle**, or tap the picture, for a random name.
- **Save** as Phone (1320×2868), Desktop (5120×2880), or Post (1080×1350 with the name on it).

## Run it

Plain static files, no build step. Any local server works:

```bash
python3 -m http.server 8000
```

## Publish on GitHub Pages

Push this folder to a repo, then Settings → Pages → Deploy from a branch → `main`, `/ (root)`.

`index.html` assumes the address `https://nipun24.github.io/namesake/`. If yours differs, change it in the `canonical`, `og:url` and `og:image` tags, or link previews won't show an image.

## How it works

`engine.js` has three parts:

- `PIECES` is the table of starting pieces, one per letter: a shape and five colors, paired by hand. Any other character borrows one.
- `letter()` hashes a letter into a character: where it pulls each of eight properties (position, light, softness, depth, tilt, detail and so on), and how hard. `describe()` chooses the shape from the first two letters and the colors from the first three, then applies the rest in order. They reshape the piece and never add to it, so long names stay as clean as short ones.
- The shaders draw the eight shapes. Each reads the same eight properties in its own way. Flower and Eclipse have four layouts each, and the first two letters choose which.

`app.js` morphs by blending those numbers. When the shape itself changes, the new one dissolves in.

Once the site is public, treat the hash, the pieces and the ranges as frozen: changing them changes everyone's wallpaper.

## License

The code is licensed under the [GNU General Public License v3.0](LICENSE). Copyright (C) 2026 Nipun Haldar.

The wallpapers are yours: use the ones you make however you like, including commercially.

The [Geist](https://github.com/vercel/geist-font) font has its own license, the [SIL Open Font License 1.1](fonts/OFL.txt).
