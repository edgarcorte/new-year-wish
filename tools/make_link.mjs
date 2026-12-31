#!/usr/bin/env node
/**
 * CLI link generator for Anto's New Year 2027 Wish site.
 * Usage:
 *   node tools/make_link.mjs "Toney" "Anna|Wishing you the brightest 2027!"
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { encodeWish, decodeWish } = require("../site/codec.js");

const BASE = process.env.WISH_BASE_URL || "https://edgarcorte.github.io/new-year-wish";
const entries = process.argv.slice(2);

if (!entries.length) {
  console.log('Usage: node tools/make_link.mjs "Toney" "Anna|Wishing you the brightest 2027!"');
  process.exit(0);
}

for (const raw of entries) {
  const parts = raw.split("|");
  const name = parts[0] || "";
  const msg = parts[1] || "";
  const photo = parts[2] || "";
  const tok = encodeWish(name, msg, photo);
  const dec = decodeWish(tok);
  console.log(
    `${(dec.name || "—").padEnd(18)} -> ${BASE}/?w=${tok}` +
    `${dec.message ? `  ("${dec.message}")` : ""}` +
    `${dec.photo ? `  [photo: ${dec.photo}.jpg]` : ""}`
  );
}
