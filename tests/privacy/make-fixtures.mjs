// Makes every file in tests/privacy/fixtures/. Run again only to change them:
//   node tests/privacy/make-fixtures.mjs
// The two photos are the reference samples (boats: Getty Open Content, coffee: Rachel Michetti, CC0),
// tinted so a test can tell by colour which one is standing in the box.
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import sharp from 'sharp';

const here = name => new URL(`fixtures/${name}`, import.meta.url);
const secrets = JSON.parse(readFileSync(here('secrets.json'), 'utf8'));
const [n, d] = secrets.gpsSeconds;

async function photo(from, to, scale) {
  await sharp(new URL(`../../reference/${from}`, import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/, ''))
    .resize({ width: 480, height: 480, fit: 'inside' })
    .linear(scale.map(s => s[0]), scale.map(s => s[1]))
    .jpeg({ quality: 70 })
    .withExif({
      IFD0: { ImageDescription: secrets.marker, Artist: secrets.marker },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: `27/1 59/1 ${n}/${d}`, GPSLongitudeRef: 'E', GPSLongitude: `86/1 55/1 ${n}/${d}` },
    })
    .toFile(here(to).pathname.replace(/^\/(?=[A-Za-z]:)/, ''));
}

await photo('boats.jpg', secrets.files.green, [[0.35, 0], [0.6, 100], [0.35, 0]]);
await photo('coffee.jpg', secrets.files.magenta, [[0.6, 100], [0.35, 0], [0.6, 100]]);

writeFileSync(here(secrets.files.svg), `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" onload="window.svgScriptRan = true">
<script>window.svgScriptRan = true; (window.top || window).svgScriptRan = true;</script>
<rect width="400" height="300" fill="#e33"/>
</svg>
`);
writeFileSync(here(secrets.files.text), 'Milk, eggs, flour. This is a text file with a photo name.\n');
writeFileSync(here(secrets.files.empty), '');

// A real, valid picture of 30000 x 30000 black dots: about 110 KB here, 3.6 GB once opened.
const side = 30000;
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]), size = Buffer.alloc(4), sum = Buffer.alloc(4);
  size.writeUInt32BE(data.length); sum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, sum]);
};
const head = Buffer.alloc(13);
head.writeUInt32BE(side, 0); head.writeUInt32BE(side, 4); head[8] = 1;
writeFileSync(here(secrets.files.huge), Buffer.concat([
  Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head),
  chunk('IDAT', deflateSync(Buffer.alloc(side * (1 + side / 8)), { level: 9 })), chunk('IEND', Buffer.alloc(0)),
]));
