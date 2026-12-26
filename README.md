# tsonic.org

[Tsonic.org](https://tsonic.org) displays the language handbook from
`tsonic/docs/handbook`. The home page uses the same `start/overview.md` as
the first chapter. Both start with npm installation and the choice of backend.

## Handbook navigation

The contents in `docs/handbook/README.md` of the compiler repository set the
groups and order. A source file `SUBJECT/CHAPTER.md` becomes
`/handbook/SUBJECT/CHAPTER/`. Its title, introduction and specification
links come from the front matter. The current group stays open in the
chapter list. Previous and next links follow the contents across groups.

When moving a chapter, update `netlify.toml` so both its original short
address and its previous address point straight to the new one. If a
generated subject page occupies an old address, set `force = true` on the
redirect. The tests check the original addresses, their destinations,
chapter order, search results and links within the site.

## Build

Put `tsonic` and [Tsumo](https://github.com/tsoniclang/tsumo) beside this
repository. Build Tsumo first. Set `TSUMO` to its repository folder to use
a build from another location.

```sh
cd ../tsumo && npm install && npm run build
cd ../tsonic.org && npm run build && npm test
```

To see changes while writing, run the server from the site repository.

```sh
node ../tsumo/out/js/start.mjs server
```

| File | Contents |
| --- | --- |
| `layouts/` | Page templates and rendering of examples |
| `static/` | Style sheet, browser script and icon |
| `tsumo.docs.json` | Handbook location and search settings |
| `test/handbook/chapters.mjs` | Chapter inventory and contents order |
| `test/handbook/pages.test.mjs` | Navigation, links, redirects, samples, search and reproducibility |
| `netlify.toml` | Hosting settings and permanent redirects |
| `public/` | Committed site |
| `handbook.commit` | Last compiler repository commit that changed the handbook used for this build |

## Examples

Set `TSONIC_JS` to `dist/start.mjs` in a built `tsonic-js`. Run
`npm run samples` for the overview. To check the full handbook, put
`node-js`, `globals-js` and `libs` beside `tsonic` or point
`TSONIC_NODE_JS`, `TSONIC_GLOBALS_JS`, `TSONIC_JSON` and `TSONIC_GPU` at their
package folders. The default folders for JSON and GPU are `../libs/json`
and `../libs/gpu`.

Run `node --test test/handbook/examples.test.mjs` in the compiler repository
to check the 75-column limit and braced control flow. The limit uses the
code width at a 1280-pixel desktop viewport. Compiler diagnostics wrap
separately.

```sh
node ../tsonic/scripts/handbook.mjs
```

Copy uses the complete source shown in the example. Examples with several
files show their file names so that imports refer to the right file. A
refused example shows the compiler message below it. Run the
checker with `--write` to update the messages after confirming the expected
codes.

## Deployment

Netlify serves the committed `public/` folder. After a handbook change,
rebuild the site and commit `public/` and `handbook.commit` together.
`npm test` builds into an empty folder and compares every file.
