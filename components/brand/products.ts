/**
 * Canonical MenuWright identity — name, accent color, and docs path prefix.
 * The accent hex is the single source of truth for product-identity color in
 * the chrome (nav, nameplate, diagrams).
 */
export interface ProductIdentity {
  name: string;
  /**
   * Product accent hex — identity, not interaction. Must be a 6-digit hex
   * (e.g. "#BC321C"): consumers append alpha digits (`${accent}40`), so a
   * 3-digit hex would produce invalid CSS.
   */
  accent: string;
  /** Destination intent for product navigation. */
  destination: 'product-site' | 'docs';
  /** Marketing site or internal documentation destination. */
  href: string;
  /** Docs path prefix that marks this product active. */
  match: string;
}

export const PRODUCTS: ProductIdentity[] = [
  { name: 'MenuWright', accent: '#BC321C', destination: 'product-site', href: 'https://menuwright.com', match: '/menuwright' },
];

/**
 * Accent hex for a MenuWright reference, tolerant of casing and surrounding
 * whitespace. Returns undefined for non-product tags, which callers render
 * neutral.
 */
export function productAccent(tag: string): string | undefined {
  const wanted = tag.trim().toLowerCase();
  return PRODUCTS.find((product) => product.name.toLowerCase() === wanted)?.accent;
}
