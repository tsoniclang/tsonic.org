import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { test } from "node:test";

import { book, chapters, root } from "./chapters.mjs";
const site = join(root, "public");
const read = path => readFileSync(join(site, path), "utf8");
const pages = readdirSync(site, { recursive: true }).filter(name => name.endsWith(".html"));

test("every chapter is a page and is in the contents", () => {
    assert.ok(chapters.length > 40);
    const redirects = readFileSync(join(root, "netlify.toml"), "utf8");
    const previous = new Map([["failure/errors-in-programs", "failure"], ["types/type-constructors", "hkt"]]);
    for (const chapter of chapters) {
        const old = previous.get(chapter) ?? chapter.split("/").at(-1);
        assert.ok(redirects.includes(`from = "/handbook/${old}/"\n  to = "/handbook/${chapter}/"\n  status = 301`), chapter);
    }
    for (const place of ["index.html", "handbook/index.html"]) {
        const contents = read(place);
        for (const chapter of chapters) assert.ok(contents.includes(`href="/handbook/${chapter}/"`), `${place}: ${chapter}`);
    }
    for (const chapter of chapters) assert.match(read(`handbook/${chapter}/index.html`), /<b aria-current="page">/);
});

test("previous and next lead through all chapters", () => {
    const seen = [];
    let next = chapters[0];
    while (next !== undefined) {
        assert.ok(!seen.includes(next), next);
        const page = read(`handbook/${next}/index.html`);
        assert.equal(/Previous: <a href="\/handbook\/([^"]+)\/">/.exec(page)?.[1], seen.at(-1), next);
        seen.push(next);
        next = /Next: <a href="\/handbook\/([^"]+)\/">/.exec(page)?.[1];
    }
    assert.deepEqual(seen, chapters);
});

test("every link inside the site leads to a page and a heading", () => {
    const missing = [];
    for (const page of pages) {
        for (const [, link] of read(page).matchAll(/(?:href|src)="([^"]+)"/g)) {
            const url = new URL(link, "https://tsonic.org/" + page.replace(/index\.html$/, ""));
            if (url.host !== "tsonic.org") continue;
            const file = join(site, url.pathname, url.pathname.endsWith("/") ? "index.html" : "");
            if (!existsSync(file)) missing.push(`${page}: ${link}`);
            else if (url.hash !== "" && !readFileSync(file, "utf8").includes(`id="${decodeURIComponent(url.hash.slice(1))}"`)) missing.push(`${page}: ${link}`);
        }
    }
    assert.deepEqual(missing, []);
});

test("a generated subject page cannot hide a permanent redirect from an old chapter", () => {
    const config = readFileSync(join(root, "netlify.toml"), "utf8");
    const redirects = new Map();
    for (const rule of config.split(/^\s*\[\[redirects\]\]\s*$/m).slice(1)) {
        const from = /^\s*from\s*=\s*"([^"]+)"/m.exec(rule)?.[1];
        if (!from?.startsWith("/handbook/")) continue;
        const to = /^\s*to\s*=\s*"([^"]+)"/m.exec(rule)?.[1];
        assert.ok(to && existsSync(join(site, to, "index.html")), from);
        assert.match(rule, /^\s*status\s*=\s*301\s*$/m, from);
        if (existsSync(join(site, from, "index.html"))) assert.match(rule, /^\s*force\s*=\s*true\s*$/m, from);
        redirects.set(from, to);
    }
    assert.equal(redirects.get("/handbook/failure/"), "/handbook/failure/errors-in-programs/");
    assert.equal(redirects.get("/handbook/ownership/"), "/handbook/ownership/ownership/");
    assert.equal(redirects.get("/handbook/types/"), "/handbook/reference/types/");
});

test("samples hide their declarations and refused ones show the error", () => {
    for (const page of pages) assert.doesNotMatch(read(page), /\/\/ ---<\/span>/, page);
    for (const chapter of chapters) {
        const refused = readFileSync(join(book, chapter + ".md"), "utf8").match(/^```ts fails/gm)?.length ?? 0;
        assert.equal(read(`handbook/${chapter}/index.html`).match(/<pre class="said">/g)?.length ?? 0, refused, chapter);
    }
});

test("the search file has every chapter", () => {
    const urls = JSON.parse(read("search.json")).map(page => page.url);
    for (const chapter of chapters) assert.ok(urls.includes(`/handbook/${chapter}/`), chapter);
});

// Netlify publishes the committed files, so they have to be those of the handbook beside this repository.
test("public/ is what a new build gives", () => {
    const fresh = mkdtempSync(join(tmpdir(), "site-"));
    try {
        execFileSync("bash", [join(root, "scripts/build.sh"), fresh], { stdio: ["ignore", "ignore", "inherit"] });
        const files = folder => readdirSync(folder, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile())
            .map(entry => relative(folder, join(entry.parentPath, entry.name)));
        const different = [...new Set([...files(site), ...files(fresh)])].sort().filter(name => !existsSync(join(site, name))
            || !existsSync(join(fresh, name)) || !readFileSync(join(site, name)).equals(readFileSync(join(fresh, name))));
        const built = readFileSync(join(root, "handbook.commit"), "utf8").trim();
        const now = execFileSync("git", ["-C", book, "log", "-1", "--format=%H", "--", "."], { encoding: "utf8" }).trim();
        const reason = built === now ? "The handbook has the same commit, so the first page, the layouts or Tsumo differ."
            : `public/ was built from the handbook at ${built}. ../tsonic has the handbook at ${now}.`;
        assert.deepEqual(different, [], `${reason} Run npm run build and commit public/ and handbook.commit. Different: ${different.join(", ")}`);
    } finally {
        rmSync(fresh, { recursive: true, force: true });
    }
});

test("only files of this build are published", () => {
    const names = readdirSync(site, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile())
        .map(entry => relative(site, join(entry.parentPath, entry.name))).filter(name => !name.endsWith("index.html")).sort();
    assert.deepEqual(names, ["404.html", "favicon.svg", "search.js", "search.json", "sitemap.xml", "style.css"].filter(name => names.includes(name)).sort());
});
