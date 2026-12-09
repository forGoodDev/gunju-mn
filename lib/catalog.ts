import catalogData from "@/data/catalog.json";

export interface Category {
  id: number;
  name: string;
  parent: number | null;
  order: number;
}

export interface Product {
  id: number;
  name: string;
  path: string;
  categories: number[];
  price: number | null;
  sale: number | null;
  saleEnds: string | null;
  availability: "available" | "sold-out" | "unknown";
  sku: string;
  hasOptions: boolean;
  images: string[];
}

export interface CatalogSnapshot {
  source: string;
  capturedAt: string;
  sourceTotal: number;
  pageCount: number;
  bestsellerIds: number[];
  categories: Category[];
  products: Product[];
}

export const catalog = catalogData as CatalogSnapshot;

export const topCategories: Category[] = catalog.categories.filter(
  (c) => c.parent === null
);

export const bestsellers: Product[] = catalog.bestsellerIds
  .map((id) => catalog.products.find((p) => p.id === id))
  .filter((p): p is Product => Boolean(p && p.images.length > 0));

export const saleProducts: Product[] = catalog.products.filter(
  (p) => p.sale !== null && p.price !== null && p.sale < p.price
);

export function effectivePrice(p: Product): number {
  return p.sale ?? p.price ?? 0;
}

export function discountPercent(p: Product): number | null {
  if (!p.price || !p.sale || p.sale >= p.price) return null;
  return Math.round(((p.price - p.sale) / p.price) * 100);
}

export function formatMnt(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) return "Үнэ лавлах";
  return `${amount.toLocaleString("en-US")} ₮`;
}

export function productUrl(p: Product): string {
  return `${catalog.source}${p.path}`;
}

export function categoryName(id: number): string {
  return catalog.categories.find((c) => c.id === id)?.name ?? "";
}
