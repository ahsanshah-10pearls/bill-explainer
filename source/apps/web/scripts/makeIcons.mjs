// Generates the PWA icons from an inline SVG: node scripts/makeIcons.mjs
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#047857"/>
<path d="M144 96h168l72 72v248a16 16 0 0 1-16 16H144a16 16 0 0 1-16-16V112a16 16 0 0 1 16-16z" fill="#fff"/>
<path d="M312 96v72h72z" fill="#a7f3d0"/>
<path d="M280 192l-72 112h48l-16 80 72-112h-48z" fill="#047857"/>
</svg>`;
const out = (n) => fileURLToPath(new URL(`../public/${n}`, import.meta.url));
for (const s of [192, 512]) await sharp(Buffer.from(svg)).resize(s, s).png().toFile(out(`icon-${s}.png`));
