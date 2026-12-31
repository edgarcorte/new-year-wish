/**
 * Stateless tamper-protected codec for Anto's New Year 2027 Wish site.
 * Works everywhere: file:// double-click, http://localhost, GitHub Pages, and Node.js CLI.
 * Supports { n: name, m: message, p: optionalPhotoSlug } (backward compatible with v1 { n, m } links).
 */
(function (root) {
  const SALT = "AntoNewYear2027::FortKochiMidnight::v1"; // Kept intact for v1 link backward compatibility
  const SENDER_NAME = "Anto";
  const MAX_NAME_LEN = 40;
  const MAX_MSG_LEN = 140;
  const MAX_PHOTO_LEN = 80;

  function fnv24(str) {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 ^= c + Math.imul(i, 0x9e3779b9);
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
    }
    const mix = ((h1 ^ (h2 >>> 7)) >>> 0) & 0xffffff;
    return [(mix >>> 16) & 0xff, (mix >>> 8) & 0xff, mix & 0xff];
  }

  function keystreamByte(t0, t1, t2, idx) {
    let x = ((t0 << 16) | (t1 << 8) | t2) ^ Math.imul(idx + 1, 0x9e3779b1);
    x ^= x >>> 15;
    x = Math.imul(x, 0x2c1b3c6d) >>> 0;
    x ^= x >>> 12;
    return x & 0xff;
  }

  function toBase64Url(bytes) {
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function fromBase64Url(token) {
    if (!token || typeof token !== "string" || token.length < 6 || token.length > 560) return null;
    if (!/^[A-Za-z0-9_-]+$/.test(token)) return null;
    const b64 = token.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((token.length + 3) % 4);
    try {
      const bin = atob(b64);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      if (toBase64Url(out) !== token) return null;
      return out;
    } catch {
      return null;
    }
  }

  function sanitizeText(raw, maxLen) {
    if (!raw || typeof raw !== "string") return "";
    return raw
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f<>]/g, "")
      .replace(/\r?\n+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLen);
  }

  function sanitizeName(raw) {
    return sanitizeText(raw, MAX_NAME_LEN);
  }

  function sanitizeMessage(raw) {
    return sanitizeText(raw, MAX_MSG_LEN);
  }

  function sanitizePhoto(raw) {
    if (!raw || typeof raw !== "string") return "";
    return raw
      .split(",")
      .map((s) => s.trim().replace(/\.(jpe?g|png|webp)$/i, "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32))
      .filter(Boolean)
      .slice(0, 3)
      .join(",")
      .slice(0, MAX_PHOTO_LEN);
  }

  function encodeWish(rawName, rawMsg, rawPhoto) {
    const n = sanitizeName(rawName || "");
    const m = sanitizeMessage(rawMsg || "");
    const p = sanitizePhoto(rawPhoto || "");
    if (!n && !m && !p) return "";
    const obj = {};
    if (n) obj.n = n;
    if (m) obj.m = m;
    if (p) obj.p = p;
    const json = JSON.stringify(obj);
    const utf8 = new TextEncoder().encode(json);
    const [t0, t1, t2] = fnv24(SALT + "|" + json);
    const payload = new Uint8Array(3 + utf8.length);
    payload[0] = t0;
    payload[1] = t1;
    payload[2] = t2;
    for (let i = 0; i < utf8.length; i++) {
      payload[3 + i] = utf8[i] ^ keystreamByte(t0, t1, t2, i);
    }
    return toBase64Url(payload);
  }

  function decodeWish(token) {
    const raw = fromBase64Url(token);
    if (!raw || raw.length < 6) return null;
    const t0 = raw[0], t1 = raw[1], t2 = raw[2];
    const utf8 = new Uint8Array(raw.length - 3);
    for (let i = 0; i < utf8.length; i++) {
      utf8[i] = raw[3 + i] ^ keystreamByte(t0, t1, t2, i);
    }
    let json;
    try {
      json = new TextDecoder("utf-8", { fatal: true }).decode(utf8);
    } catch {
      return null;
    }
    const [e0, e1, e2] = fnv24(SALT + "|" + json);
    if (t0 !== e0 || t1 !== e1 || t2 !== e2) return null;
    let obj;
    try {
      obj = JSON.parse(json);
    } catch {
      return null;
    }
    if (!obj || typeof obj !== "object") return null;
    const name = sanitizeName(typeof obj.n === "string" ? obj.n : "");
    const message = sanitizeMessage(typeof obj.m === "string" ? obj.m : "");
    const photo = sanitizePhoto(typeof obj.p === "string" ? obj.p : "");
    if (!name && !message && !photo) return null;
    return { name, message, photo };
  }

  const api = {
    SENDER_NAME,
    MAX_NAME_LEN,
    MAX_MSG_LEN,
    MAX_PHOTO_LEN,
    sanitizeName,
    sanitizeMessage,
    sanitizePhoto,
    encodeWish,
    decodeWish,
  };
  root.WishCodec = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
