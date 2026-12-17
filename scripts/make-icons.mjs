// Draws the app icons from the logo's "i": a lime sign with a round hole on a black stem.
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';

const sign = (bg, pad = 0) => {
  const s = 512, k = (s - 2 * pad) / 512, o = pad;
  const t = (x) => o + x * k;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}">
  ${bg ? `<rect width="${s}" height="${s}" rx="${pad ? 0 : 112}" fill="${bg}"/>` : ''}
  <rect x="${t(206)}" y="${t(300)}" width="${100 * k}" height="${120 * k}" rx="${14 * k}" fill="#000"/>
  <g transform="rotate(-5 ${t(256)} ${t(222)})">
    <rect x="${t(120)}" y="${t(96)}" width="${272 * k}" height="${236 * k}" rx="${16 * k}" fill="#a6d13a"/>
    <circle cx="${t(256)}" cy="${t(214)}" r="${64 * k}" fill="#fff"/>
  </g>
</svg>`;
};
writeFileSync('public/icons/icon.svg', sign('#ffffff'));
const png = (svg, size, file) => sharp(Buffer.from(svg)).resize(size, size).png().toFile(`public/icons/${file}`);
await png(sign('#ffffff'), 192, 'icon-192.png');
await png(sign('#ffffff'), 512, 'icon-512.png');
await png(sign('#ffffff', 70), 512, 'icon-maskable-512.png');
await png(sign('#ffffff', 40).replace('rx="0"', 'rx="0"'), 180, 'apple-touch-icon.png');
// Monochrome badge for the Android status bar: the shape only, in white.
const badge = sign(null).replaceAll('#a6d13a', '#fff').replaceAll('#000', '#fff').replace('fill="#fff"/>\n  </g>', 'fill="#000" fill-opacity="0"/>\n  </g>');
await png(badge, 96, 'badge-96.png');
console.log('icons written');
