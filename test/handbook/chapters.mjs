import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const root = join(import.meta.dirname, "../..");
export const book = join(root, "../tsonic/docs/handbook");
const index = readFileSync(join(book, "README.md"), "utf8");
export const chapters = [...index.matchAll(/^- \[[^\]]+\]\(([^)]+)\.md\)/gm)].map(row => row[1]);

const files = readdirSync(book, { recursive: true }).filter(name => name.endsWith(".md") && name !== "README.md");
assert.deepEqual(chapters.toSorted(), files.map(name => name.slice(0, -3).replaceAll("\\", "/")).sort());
