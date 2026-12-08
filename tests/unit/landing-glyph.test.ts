import { expect, it } from "vitest";
import { fieldCell } from "../../apps/web/lib/landing-glyph";

it("seeds varied glyphs with fixed coordinates and bounded opacity", () => {
  const cells = Array.from({ length: 144 }, (_, i) => fieldCell(i % 12, Math.floor(i / 12)));
  expect(cells[15]).toEqual(fieldCell(3, 1));
  expect(new Set(cells.map(cell => cell.glyph)).size).toBeGreaterThan(5);
  expect(cells.every(cell => cell.opacity > 0 && cell.opacity < 1)).toBe(true);
});
