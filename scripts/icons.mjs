// Draws the app icons (pulse line on night blue). Run: node scripts/icons.mjs
import sharp from 'sharp'
const svg = (pad) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#0f1828"/>
<g transform="translate(${pad} ${pad}) scale(${(512-2*pad)/48})">
<path d="M4 26h9l4-11 7 22 6-16 3 5h11" fill="none" stroke="#e0545e" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
</g></svg>`)
const out = './public/'
await sharp(svg(64)).resize(192).png().toFile(out+'icon-192.png')
await sharp(svg(64)).resize(512).png().toFile(out+'icon-512.png')
await sharp(svg(120)).resize(512).png().toFile(out+'icon-maskable-512.png')
await sharp(svg(40)).resize(180).png().toFile(out+'apple-touch-icon.png')
await import('node:fs').then(fs=>fs.writeFileSync(out+'favicon.svg', svg(40)))
