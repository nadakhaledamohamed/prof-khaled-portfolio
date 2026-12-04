import "server-only";

/**
 * Watermark drawn from a built-in 5×7 pixel font as plain SVG rectangles. It deliberately
 * does not use SVG <text>: serverless hosts ship no fonts, so text would render as empty boxes.
 */
const GLYPHS: Record<string, string> = {
  "0": "01110 10001 10011 10101 11001 10001 01110",
  "1": "00100 01100 00100 00100 00100 00100 01110",
  "2": "01110 10001 00001 00010 00100 01000 11111",
  "3": "11110 00001 00001 01110 00001 00001 11110",
  "4": "00010 00110 01010 10010 11111 00010 00010",
  "5": "11111 10000 11110 00001 00001 10001 01110",
  "6": "00110 01000 10000 11110 10001 10001 01110",
  "7": "11111 00001 00010 00100 01000 01000 01000",
  "8": "01110 10001 10001 01110 10001 10001 01110",
  "9": "01110 10001 10001 01111 00001 00010 01100",
  A: "01110 10001 10001 11111 10001 10001 10001",
  B: "11110 10001 10001 11110 10001 10001 11110",
  C: "01110 10001 10000 10000 10000 10001 01110",
  D: "11100 10010 10001 10001 10001 10010 11100",
  E: "11111 10000 10000 11110 10000 10000 11111",
  F: "11111 10000 10000 11110 10000 10000 10000",
  G: "01110 10001 10000 10111 10001 10001 01111",
  H: "10001 10001 10001 11111 10001 10001 10001",
  I: "01110 00100 00100 00100 00100 00100 01110",
  J: "00111 00010 00010 00010 00010 10010 01100",
  K: "10001 10010 10100 11000 10100 10010 10001",
  L: "10000 10000 10000 10000 10000 10000 11111",
  M: "10001 11011 10101 10101 10001 10001 10001",
  N: "10001 10001 11001 10101 10011 10001 10001",
  O: "01110 10001 10001 10001 10001 10001 01110",
  P: "11110 10001 10001 11110 10000 10000 10000",
  Q: "01110 10001 10001 10001 10101 10010 01101",
  R: "11110 10001 10001 11110 10100 10010 10001",
  S: "01111 10000 10000 01110 00001 00001 11110",
  T: "11111 00100 00100 00100 00100 00100 00100",
  U: "10001 10001 10001 10001 10001 10001 01110",
  V: "10001 10001 10001 10001 10001 01010 00100",
  W: "10001 10001 10001 10101 10101 10101 01010",
  X: "10001 10001 01010 00100 01010 10001 10001",
  Y: "10001 10001 01010 00100 00100 00100 00100",
  Z: "11111 00001 00010 00100 01000 10000 11111",
  "-": "00000 00000 00000 11111 00000 00000 00000",
  ":": "00000 00100 00100 00000 00100 00100 00000",
  ".": "00000 00000 00000 00000 00000 01100 01100",
  "/": "00001 00001 00010 00100 01000 10000 10000",
};

/** Path data (in pixel-grid units, scaled by `px`) for one line of text. */
function textPath(text: string, px: number) {
  let d = "";
  let x = 0;
  for (const ch of text.toUpperCase()) {
    const rows = GLYPHS[ch]?.split(" ");
    if (rows) {
      rows.forEach((row, y) => {
        let run = -1;
        for (let i = 0; i <= 5; i++) {
          const on = row[i] === "1";
          if (on && run < 0) run = i;
          if (!on && run >= 0) {
            d += `M${(x + run) * px} ${y * px}h${(i - run) * px}v${px}h${-(i - run) * px}z`;
            run = -1;
          }
        }
      });
    }
    x += 6;
  }
  return { d, width: x * px };
}

/** A full-page SVG overlay: the label repeated diagonally, light and dark so it shows on any page. */
export function watermarkSvg(width: number, height: number, text: string) {
  const px = Math.max(2, Math.round(width / 330));
  const { d, width: textWidth } = textPath(text, px);
  const stepX = textWidth + px * 14;
  const stepY = px * 7 + px * 34;
  const diag = Math.hypot(width, height);
  const tiles: string[] = [];
  for (let row = -Math.ceil(diag / stepY); row <= Math.ceil(diag / stepY); row++) {
    const offset = (row % 2) * (stepX / 2);
    for (let col = -Math.ceil(diag / stepX) - 1; col <= Math.ceil(diag / stepX); col++) {
      tiles.push(`<use href="#t" x="${col * stepX + offset}" y="${row * stepY}"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs><path id="t" d="${d}"/></defs>
<g transform="translate(${width / 2} ${height / 2}) rotate(-32)">
<g fill="#fff" fill-opacity="0.35" transform="translate(${-px} ${-px})">${tiles.join("")}</g>
<g fill="#111" fill-opacity="0.2">${tiles.join("")}</g>
</g></svg>`;
}
