// Renders public/demo/receipt-sample.jpg: a fictional receipt ($84.00 at "Pizza Palace")
// drawn from an SVG with sharp, so the demo image is ours. Run: node scripts/make-sample-receipt.mjs
import sharp from "sharp";
import { mkdirSync } from "node:fs";

const W = 640;
const rows = [
  ["2 large margherita", "26.00"],
  ["1 large pepperoni", "17.00"],
  ["1 garlic knots", "7.50"],
  ["1 house salad", "9.00"],
  ["4 sodas", "10.00"],
];
const subtotal = 69.5;
const tax = 6.17;
const tip = 8.33;
const total = 84.0;
if (Math.abs(subtotal + tax + tip - total) > 0.001) throw new Error("receipt math is off");

const mono = "font-family=\"DejaVu Sans Mono, Consolas, Courier New, monospace\"";
const line = (y, left, right, size = 26, weight = "normal") =>
  `<text x="48" y="${y}" ${mono} font-size="${size}" font-weight="${weight}">${left}</text>` +
  (right ? `<text x="${W - 48}" y="${y}" ${mono} font-size="${size}" font-weight="${weight}" text-anchor="end">${right}</text>` : "");
const rule = (y) => `<line x1="48" x2="${W - 48}" y1="${y}" y2="${y}" stroke="#222" stroke-width="2" stroke-dasharray="8 6"/>`;

let y = 120;
const body = [];
body.push(`<text x="${W / 2}" y="${y}" ${mono} font-size="46" font-weight="bold" text-anchor="middle">PIZZA PALACE</text>`);
y += 40;
body.push(`<text x="${W / 2}" y="${y}" ${mono} font-size="22" text-anchor="middle">412 Maple Lane, Springfield</text>`);
y += 30;
body.push(`<text x="${W / 2}" y="${y}" ${mono} font-size="22" text-anchor="middle">tel 555-0142</text>`);
y += 44;
body.push(rule(y));
y += 40;
body.push(line(y, "Date: 2026-10-12", "19:42"));
y += 34;
body.push(line(y, "Table 7", "Server: Dana"));
y += 24;
body.push(rule(y));
y += 42;
for (const [name, price] of rows) {
  body.push(line(y, name, price));
  y += 40;
}
body.push(rule(y));
y += 40;
body.push(line(y, "Subtotal", subtotal.toFixed(2)));
y += 38;
body.push(line(y, "Tax 8.9%", tax.toFixed(2)));
y += 38;
body.push(line(y, "Tip", tip.toFixed(2)));
y += 22;
body.push(rule(y));
y += 56;
body.push(line(y, "TOTAL USD", "$" + total.toFixed(2), 34, "bold"));
y += 44;
body.push(line(y, "VISA ****4417", "paid"));
y += 70;
body.push(`<text x="${W / 2}" y="${y}" ${mono} font-size="24" text-anchor="middle">thank you, come again!</text>`);
y += 60;
const H = y;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="100%" height="100%" fill="#f4f1ea"/>
<g fill="#1b1b1b">${body.join("\n")}</g>
</svg>`;

mkdirSync("public/demo", { recursive: true });
await sharp(Buffer.from(svg)).flatten({ background: "#f4f1ea" }).jpeg({ quality: 88 }).toFile("public/demo/receipt-sample.jpg");
console.log("wrote public/demo/receipt-sample.jpg", W, "x", H);
