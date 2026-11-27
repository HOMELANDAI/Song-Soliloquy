// App branding layer. The registry keeps its historical "Poetic Pictionary"
// values verbatim; user-facing surfaces display the product name instead.
export const BRAND_NAME = 'Poetic Piction';
const HISTORICAL = /Poetic Pictionary/g;

/** Display form of any registry-derived string. Never write this back to data. */
export function brandDisplay(text: string): string {
  return text.replace(HISTORICAL, BRAND_NAME);
}
