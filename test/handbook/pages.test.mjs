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

test("the home page shows the first chapter and its navigation", () => {
    const main = path => /<main [^>]+>([^]*?)<\/main>/.exec(read(path))?.[1] ?? assert.fail(path);
    assert.equal(chapters[0], "start/overview");
    const home = main("index.html");
    assert.equal(home, main("handbook/start/overview/index.html"));
    assert.match(home, /<article>\s*<h2 id="install-tsonic">/);
    const first = /<pre[^>]*><code[^>]*>([^]*?)<\/code>/.exec(home);
    assert.equal(plain(first[1]).trim(), "npm init -y");
    const second = [...home.matchAll(/<pre[^>]*><code[^>]*>([^]*?)<\/code>/g)][1];
    assert.equal(plain(second[1]).trim(), [
        "npm install --save-dev tsonic @tsonic/javascript", "npx tsonic new js", "npx tsonic build"
    ].join("\n"));
    assert.ok(home.includes("node out/js/start.mjs"));
});

test("the four target guides use the same chapter order and titles", () => {
    const guide = ["build", "libraries", "first-library", "embedding", "limits"];
    const titles = ["Install and build", "Libraries and native files", "Export a function",
        "Call from the host", "Platform behaviour and refusals"];
    const installation = read("index.html").split('<h2 id="write-a-function">')[0];
    for (const target of ["javascript", "mojo", "csharp", "rust"]) {
        assert.ok(installation.includes(`npm install --save-dev @tsonic/${target}`), target);
        const pages = chapters.filter(chapter => chapter.startsWith(target + "/"));
        assert.deepEqual(pages, guide.map(page => target + "/" + page));
        assert.deepEqual(pages.map(page => /<h1>([^<]+)<\/h1>/.exec(read(`handbook/${page}/index.html`))[1]), titles);
    }
    assert.ok(chapters.includes("gpu/first"));
    assert.ok(chapters.includes("gpu/algorithms"));
});

test("the complete contents follow the handbook order and open the current group", () => {
    assert.ok(chapters.length > 100);
    for (const chapter of [null, ...chapters]) {
        const page = read(chapter ? `handbook/${chapter}/index.html` : "handbook/index.html");
        const nav = /<nav id="chapters"[^>]*>([^]*?)<\/nav>/.exec(page)?.[1] ?? assert.fail(chapter);
        const listed = [...nav.matchAll(/<a href="\/handbook\/([^"]+)\/"/g)].map(link => link[1]);
        assert.deepEqual(listed, chapters, chapter);
        if (!chapter) continue;
        const open = [...nav.matchAll(/<details open>([^]*?)<\/details>/g)];
        assert.equal(open.length, 1, chapter);
        const current = `href="/handbook/${chapter}/" aria-current="page"`;
        assert.ok(open[0][1].includes(current), chapter);
        assert.equal(nav.match(/aria-current="page"/g)?.length, 1, chapter);
        assert.ok(page.includes('class="anchor" href="#'), chapter);
        assert.ok(page.includes('class="source"'), chapter);
        assert.ok(page.includes("<h2>Specification</h2>"), chapter);
    }
    const home = read("index.html");
    for (const chapter of chapters) assert.ok(home.includes(`href="/handbook/${chapter}/"`), chapter);
});

test("previous and next lead through all chapters", () => {
    for (const [index, chapter] of chapters.entries()) {
        const page = read(`handbook/${chapter}/index.html`);
        const previous = /<a rel="prev" href="\/handbook\/([^"]+)\/">/.exec(page)?.[1];
        const next = /<a rel="next" href="\/handbook\/([^"]+)\/">/.exec(page)?.[1];
        assert.equal(previous, chapters[index - 1], chapter);
        assert.equal(next, chapters[index + 1], chapter);
    }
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

// Published chapter addresses before and after the introduction of subject folders.
const previous = [
    "basics/absence", "basics/classes", "basics/control", "basics/functions", "basics/modules",
    "basics/numbers", "basics/regular-expressions", "basics/text", "basics/variables",
    "collections/arrays", "collections/lists", "collections/maps", "collections/slices",
    "compile-time/ast", "compile-time/code", "compile-time/comptime", "compile-time/static",
    "concurrency/async", "concurrency/locks", "concurrency/sequences", "concurrency/shared", "concurrency/threads",
    "failure/cleanup", "failure/errors-in-programs", "failure/finish",
    "libraries/embedding", "libraries/external", "libraries/packages",
    "modules/embedding", "start/first-library",
    "ownership/closures", "ownership/copying", "ownership/origins", "ownership/ownership",
    "ownership/partial", "ownership/places", "ownership/views",
    "reference/errors", "reference/library", "reference/targets", "reference/types",
    "start/from-typescript", "start/install", "start/restrictions",
    "types/generics", "types/interfaces", "types/operators", "types/overloads", "types/patterns",
    "types/records", "types/type-constructors", "types/unions"
];

test("both published addresses reach the same chapter in at most one redirect", () => {
    const config = readFileSync(join(root, "netlify.toml"), "utf8");
    const redirects = new Map();
    for (const rule of config.split(/^\s*\[\[redirects\]\]\s*$/m).slice(1)) {
        const from = /^\s*from\s*=\s*"([^"]+)"/m.exec(rule)?.[1];
        if (!from?.startsWith("/handbook/")) continue;
        const to = /^\s*to\s*=\s*"([^"]+)"/m.exec(rule)?.[1];
        assert.ok(to && existsSync(join(site, to, "index.html")), from);
        assert.match(rule, /^\s*status\s*=\s*301\s*$/m, from);
        if (existsSync(join(site, from, "index.html"))) assert.match(rule, /^\s*force\s*=\s*true\s*$/m, from);
        assert.ok(!redirects.has(from), from);
        redirects.set(from, to);
    }
    const active = new Set(chapters.map(name => `/handbook/${name}/`));
    for (const [from, to] of redirects) {
        assert.ok(!active.has(from), from);
        assert.ok(active.has(to), to);
    }
    const aliases = { "failure/errors-in-programs": "failure", "types/type-constructors": "hkt" };
    for (const chapter of previous) {
        const old = `/handbook/${chapter}/`;
        const early = `/handbook/${aliases[chapter] ?? chapter.split("/").at(-1)}/`;
        assert.equal(redirects.get(early), active.has(old) ? old : redirects.get(old), early);
        assert.ok(active.has(redirects.get(early)), early);
    }
    assert.equal(redirects.get("/handbook/failure/"), "/handbook/errors/throwing/");
    assert.equal(redirects.get("/handbook/ownership/"), "/handbook/ownership/ownership/");
    assert.equal(redirects.get("/handbook/types/"), "/handbook/reference/types/");
    assert.equal(redirects.get("/handbook/library/"), "/handbook/reference/names/");
});

function plain(html) {
    return html.replace(/<[^>]+>/g, "").replaceAll("&lt;", "<").replaceAll("&gt;", ">")
        .replaceAll("&quot;", '"').replaceAll("&apos;", "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
        .replaceAll("&amp;", "&");
}

test("example headers identify files within projects and copy uses the complete source", () => {
    for (const chapter of chapters) {
        const source = readFileSync(join(book, chapter + ".md"), "utf8");
        const page = read(`handbook/${chapter}/index.html`);
        const blocks = [...source.matchAll(/^```([^\n]+)\n([^]*?)^```$/gm)];
        const examples = blocks.filter(([, info]) => info !== "errors");
        const rendered = [...page.matchAll(/<figure class="example">([^]*?)<\/figure>/g)];
        assert.equal(rendered.length, examples.length, chapter);
        for (const [i, [, info, code]] of examples.entries()) {
            const [, figure] = rendered[i];
            const where = chapter + " " + info;
            const unescaped = info.replace(/\\([\x21-\x2f\x3a-\x40\x5b-\x60\x7b-\x7e])/g, "$1");
            const attributesOf = [...unescaped.matchAll(/(\w+)=(?:"([^"]*)"|'([^']*)')/g)];
            const fields = Object.fromEntries(attributesOf.map(([, key, first, second]) => [key, first ?? second]));
            const { file, project, call, gives, throws, prints, refused, result } = fields;
            const caption = /<figcaption>([^]*?)<\/figcaption>/.exec(figure)?.[1] ?? assert.fail(where);
            const language = info.split(" ")[0].toUpperCase();
            const labels = [language, ...(project && file ? [file] : []), "Copy"];
            assert.deepEqual(plain(caption).trim().split(/\s+/), labels, where);
            assert.equal(caption.match(/<button /g)?.length, 1, where);
            assert.ok(caption.includes("data-copy"), where);
            const displayed = /<pre\b[^>]*><code\b[^>]*>([^]*?)<\/code><\/pre>/.exec(figure)?.[1] ?? assert.fail(where);
            assert.doesNotMatch(code, /^\/\/ ---$/m, where);
            assert.equal(plain(displayed), code, where);
            if (call) {
                assert.equal(plain(/<code>([^]*?)<\/code>/.exec(figure)?.[1] ?? ""), call, where);
                assert.ok(figure.includes(throws === undefined ? "<span>gives</span>" : "<span>throws</span>"), where);
            }
            const value = gives ?? throws ?? (prints === "" ? "nothing" : prints?.replaceAll("\\n", "\n"));
            if (value !== undefined) assert.equal(plain(/<samp>([^]*?)<\/samp>/.exec(figure)?.[1] ?? ""), value, where);
            if (result) assert.ok(figure.includes("Compiles"), where);
            if (refused) assert.ok(figure.includes(`Refused <samp>${refused}</samp>`), where);
        }
        const errors = blocks.filter(([, info]) => info === "errors").map(([, , text]) => text.trimEnd());
        assert.equal(errors.length, examples.filter(([, info]) => /\brefused=/.test(info)).length, chapter);
        const shown = [...page.matchAll(/<div class="diagnostic"><strong>[^]*?Compiler error<\/strong><pre[^>]*>([^]*?)<\/pre>/g)];
        assert.deepEqual(shown.map(match => plain(match[1])), errors, chapter);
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
        assert.equal(built, now, "Build the site from the last committed handbook.");
        assert.deepEqual(different, [], "Rebuild public/ and commit it together with handbook.commit.");
    } finally {
        rmSync(fresh, { recursive: true, force: true });
    }
});

test("only files of this build are published", () => {
    const names = readdirSync(site, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile())
        .map(entry => relative(site, join(entry.parentPath, entry.name))).filter(name => !name.endsWith("index.html")).sort();
    assert.deepEqual(names, ["404.html", "favicon.svg", "search.js", "search.json", "sitemap.xml", "style.css"].filter(name => names.includes(name)).sort());
});
