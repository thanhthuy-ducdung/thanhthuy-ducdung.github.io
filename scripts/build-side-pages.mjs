// Run after changing index.html to refresh the two GitHub Pages entry points.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const template = await readFile(new URL('index.html', root), 'utf8');
const invitations = { nhatrai: 'Lễ Thành Hôn', nhagai: 'Lễ Vu Quy', 'thiep-nhatrai': 'Lễ Thành Hôn', 'thiep-nhagai': 'Lễ Vu Quy' };

for (const [slug, title] of Object.entries(invitations)) {
  const path = new URL(slug + '/', root);
  const html = template
    .replace(/\b(href|src|srcset)="((?:assets|css|js|lich)\/|config\.js)/g, '$1="../$2')
    .replace('<title>', '<title>' + title + ' · ')
    .replace('<span></span> Thiệp mời lễ cưới <span></span>',
      '<span></span> Trân trọng kính mời <span></span></p>\n        <p class="hero-ceremony">' + title)
    .replace('<p class="opening-label">Thiệp mời cưới</p>',
      '<p class="opening-label invite-salutation">Trân trọng kính mời</p>\n      <p class="opening-ceremony">' + title + '</p>')
    .replace('property="og:title" content="', 'property="og:title" content="' + title + ' · ')
    .replace('property="og:url" content="https://thanhthuy-ducdung.github.io/"', 'property="og:url" content="https://thanhthuy-ducdung.github.io/' + slug + '/"');

  const page = title === invitations.nhatrai
    ? html
      .replace('<title>Lễ Thành Hôn · Thanh Thúy & Đức Dũng', '<title>Lễ Thành Hôn · Đức Dũng &amp; Thanh Thúy')
      .replace('Thiệp cưới Thanh Thúy & Đức Dũng">', 'Thiệp cưới Đức Dũng &amp; Thanh Thúy">')
      .replace('Thanh Thúy<br><span>&amp;</span><br>Đức Dũng', 'Đức Dũng<br><span>&amp;</span><br>Thanh Thúy')
      .replace('Thanh Thúy <em>&amp;</em> Đức Dũng', 'Đức Dũng <em>&amp;</em> Thanh Thúy')
      .replace('placeholder="Viết đôi lời cho Thanh Thúy và Đức Dũng..."', 'placeholder="Viết đôi lời cho Đức Dũng và Thanh Thúy..."')
      .replace(/Thanh Thúy <i>&amp;<\/i> Đức Dũng/g, 'Đức Dũng <i>&amp;</i> Thanh Thúy')
    : html;
  await mkdir(path, { recursive: true });
  await writeFile(new URL('index.html', path), page);
}
