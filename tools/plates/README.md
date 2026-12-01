# Plates

The profile artwork in `profile/homonin-*` is drawn here, in the language of the Homonin posters. Each plate is drawn on a canvas in headless Chromium, dithered with an 8×8 Bayer matrix in the house palette, and encoded to PNG or GIF by the small encoder in `engine.js`.

```sh
node tools/plates/render.js                    # all plates -> profile/
node tools/plates/render.js homonin-problem    # one plate
node tools/plates/render.js --preview          # key frame PNGs -> tools/plates/out/
node tools/plates/verify.js profile/homonin-corpus.gif 0,60
```

| Env | Default | What |
|---|---|---|
| `HOMONIN_MEDIA` | `../homonin-landing/apps/web/public/media` | engravings |
| `HOMONIN_FONTS` | `fonts/` | Cormorant Garamond, Jost and JetBrains Mono as woff2 |
| `HOMONIN_UIPLAN` | `../design/ui-plan` | anatomy and formats sample data (`figdata.js`) |
| `PLAYWRIGHT_PATH` | `playwright` | Playwright with Chromium |

| Plate | File | Subject |
|---|---|---|
| I | `homonin-corpus.gif` | Tabula corporis: every finding, placed on one body |
| II | `homonin-problem.gif` | Membra disiecta: records apart, then one body |
| III | `homonin-anatomy.gif` | Systems ringed around one body |
| IV | `homonin-formats.gif` | Four real samples on one specimen |
| | `homonin-abstract.png` | The homonin.com abstract (`abstract.html`, screenshotted) |
| | `homonin-link-*.png` | Link buttons |

`icons/` holds the site icons of the clinical software in plate II, drawn in the house palette. Each mark belongs to its owner.
