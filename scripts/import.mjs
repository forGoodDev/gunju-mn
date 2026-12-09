import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

const source = "https://gunju.mn";
const cdn = "https://cdn.zochil.shop";
const now = new Date();
const categories = new Map();

async function page(path) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(source + path, { signal: AbortSignal.timeout(24000) });
      assert.ok(response.ok && new URL(response.url).origin === source, `Source returned ${response.status} for ${path}`);
      const html = await response.text();
      const json = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/)?.[1];
      assert.ok(json, `Missing public listing for ${path}`);
      return {
        listing: JSON.parse(json).props.pageProps,
        links: new Map([...html.matchAll(/href="(\/products\/(?:\d+|null)\/(\d+))"/g)].map(([, href, id]) => [Number(id), href])),
      };
    } catch (error) {
      if (attempt === 2) throw error;
      await delay(650 * (attempt + 1));
    }
  }
}

function array(value) {
  if (Array.isArray(value)) return value;
  try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; } catch { return []; }
}

function image(value) {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    return url.origin === cdn && /^\/[a-z\d_-]+\.(?:png|jpe?g|webp|avif)$/i.test(url.pathname) && !url.search && !url.hash ? url.href : null;
  } catch { return null; }
}

function money(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function category(raw, parent = null) {
  if (raw.status !== "enabled" || !Number.isSafeInteger(raw.id) || !raw.name?.trim()) return;
  categories.set(raw.id, { id: raw.id, name: raw.name.trim(), parent, order: raw.ordering ?? 0 });
  for (const child of raw.children ?? []) category(child, raw.id);
}

function convert(raw, path) {
  const price = raw.hide_price ? null : money(raw.price);
  const start = raw.sale_start_at ? Date.parse(raw.sale_start_at) : null;
  const end = raw.sale_expire_at ? Date.parse(raw.sale_expire_at) : null;
  const offset = (start === null || start <= now.getTime()) && (end === null || end > now.getTime()) ? money(raw.sale_price) : null;
  return {
    id: raw.id,
    name: raw.name.trim(),
    path,
    categories: [...new Set([raw.category_id, ...array(raw.category_ids), ...array(raw.categories)].filter(Number.isSafeInteger))],
    price,
    sale: price && offset && offset < price ? offset : null,
    saleEnds: end !== null && Number.isFinite(end) ? raw.sale_expire_at : null,
    availability: raw.has_inventory && raw.total_stock === 0 ? "sold-out" : "available",
    sku: typeof raw.sku === "string" ? raw.sku.trim() : "",
    hasOptions: array(raw.variants).length > 0 || array(raw.options).length > 0,
    images: [...new Set([...array(raw.images).map((item) => item?.url ?? item), raw.image].map(image).filter(Boolean))],
  };
}

const listingPath = "/products?sort_field=id&sort_direction=desc";
const first = await page(listingPath);
const sourceTotal = Number(first.listing.totalCount);
assert.ok(Number.isSafeInteger(sourceTotal) && sourceTotal > 0 && first.listing.products.length);
const pageCount = Math.ceil(sourceTotal / first.listing.products.length);
const pages = [first];
for (let index = 2; index <= pageCount; index += 5) {
  pages.push(...await Promise.all(Array.from({ length: Math.min(5, pageCount - index + 1) },
    (_, offset) => page(`${listingPath}&page=${index + offset}`))));
}

const products = new Map();
for (const part of pages) {
  assert.equal(Number(part.listing.totalCount), sourceTotal, "Catalog changed during import. Retry.");
  part.listing.categories.forEach((row) => category(row));
  for (const raw of part.listing.products) {
    if (raw.status !== "enabled" || typeof raw.name !== "string" || !raw.name.trim()) continue;
    const path = part.links.get(raw.id) ?? `/products/${raw.category_id ?? "null"}/${raw.id}`;
    products.set(raw.id, convert(raw, path));
  }
}

const home = await page("/");
const bestsellerIds = (home.listing.bestsellerIds ?? []).map(Number).filter(Number.isSafeInteger);

const snapshot = {
  source,
  capturedAt: now.toISOString(),
  sourceTotal,
  pageCount,
  bestsellerIds,
  categories: [...categories.values()].sort((a, b) => a.order - b.order || a.id - b.id),
  products: [...products.values()],
};
const directory = new URL("../data/", import.meta.url);
await mkdir(directory, { recursive: true });
await writeFile(new URL("catalog.json", directory), JSON.stringify(snapshot, null, 2) + "\n");
console.log(`Matched ${products.size} public products across ${pageCount} pages and ${categories.size} category records.`);
