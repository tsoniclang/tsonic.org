# tsonic.org

The source of [tsonic.org](https://tsonic.org). The site has the first page
(`docs/home`) and the handbook of the language, which is in the `tsonic`
repository in `docs/handbook`.

## Build

The site is made with [Tsumo](https://github.com/tsoniclang/tsumo). Put the
repositories `tsonic` and `tsumo` beside this one and build Tsumo first:

```sh
cd ../tsumo && npm install && npm run build
cd ../tsonic.org && npm run build && npm test
```

`TSUMO` names another folder for Tsumo. To see changes while writing:

```sh
node ../tsumo/out/js/start.mjs server
```

| File | Contents |
| --- | --- |
| `docs/home/README.md` | the first page |
| `layouts/` | the templates |
| `static/` | style, search and icon |
| `tsumo.docs.json` | the folders with documents |
| `public/` | the result, committed |
| `handbook.commit` | the commit of `tsonic` with the handbook that is in `public/` |

## Samples

`npm run samples` compiles and runs the samples of the first page.
`TSONIC_JS` names the compiler, as for `scripts/handbook.mjs` in `tsonic`,
which does the same for the handbook. With `--write` it replaces the error
messages in the text.

A template removes the lines above `// ---` from a sample.

## Deployment

Netlify publishes the committed `public/` folder and builds nothing. After a
change of the handbook the site has to be built again. `npm test` builds it
into an empty folder, compares every file with `public/`, and names both
commits if the committed site has an older handbook.
