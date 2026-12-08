const alphabet = ["$", "%", "+", "−", "▲", "▼", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function fieldCell(column: number, row: number) {
  const position = Math.imul(column + 1, 374761393) + Math.imul(row + 1, 668265263);
  const hash = Math.imul(position ^ (position >>> 13), 1274126177) >>> 0;
  const ripple = .7 * Math.sin(column * .5 + Math.cos(row * .51)) + .65 * Math.cos(column * .17 - row * .63);
  const bright = (hash % 100) / 100;
  return {
    glyph: ripple + bright > .72 ? alphabet[(hash >>> 7) % alphabet.length] : ripple > -.67 ? "/" : "·",
    opacity: .18 + Math.max(0, ripple + bright) * .16,
    phase: (hash % 628) / 100,
  };
}
