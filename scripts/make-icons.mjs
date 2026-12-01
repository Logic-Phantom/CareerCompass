// 앱 아이콘 생성: 네이비 배경 + 골드 8방위 나침반 별 (사람 얼굴·토스 리소스 없음, 투명 배경 없음)
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

function star(cx, cy, long, short, base) {
  const out = [];
  for (let i = 0; i < 8; i++) {
    const major = i % 2 === 0;
    const a = (i * Math.PI) / 4;
    const L = major ? long : short;
    const p = (r, t) => `${(cx + r * Math.sin(t)).toFixed(2)} ${(cy - r * Math.cos(t)).toFixed(2)}`;
    out.push({ d: `M${cx} ${cy}L${p(L, a)}L${p(base, a - Math.PI / 4)}Z`, side: 0, major });
    out.push({ d: `M${cx} ${cy}L${p(L, a)}L${p(base, a + Math.PI / 4)}Z`, side: 1, major });
  }
  return out;
}

export function iconSvg(size = 1024, { padding = 0.2 } = {}) {
  const c = size / 2;
  const R = size * (0.5 - padding);
  const parts = star(c, c, R, R * 0.52, R * 0.15);
  const minor = parts.filter((x) => !x.major).map((x) => `<path d="${x.d}" fill="${x.side ? '#E9D3A6' : '#9C7A4A'}"/>`).join('');
  const major = parts.filter((x) => x.major).map((x) => `<path d="${x.d}" fill="${x.side ? '#F3E2BE' : '#C9A46A'}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs><radialGradient id="bg" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#1E2A3D"/><stop offset="1" stop-color="#121A27"/></radialGradient></defs>
  <rect width="${size}" height="${size}" fill="url(#bg)"/>
  <circle cx="${c}" cy="${c}" r="${R * 0.6}" fill="none" stroke="#D4B384" stroke-opacity="0.55" stroke-width="${size * 0.008}"/>
  <circle cx="${c}" cy="${c}" r="${R * 1.04}" fill="none" stroke="#D4B384" stroke-opacity="0.18" stroke-width="${size * 0.004}"/>
  ${minor}${major}
  <circle cx="${c}" cy="${c}" r="${size * 0.018}" fill="#F3E2BE"/>
</svg>`;
}

mkdirSync('public/icons', { recursive: true });
mkdirSync('store', { recursive: true });
const svg = iconSvg(1024);
writeFileSync('public/icons/icon.svg', svg);
for (const s of [180, 192, 512]) await sharp(Buffer.from(svg)).resize(s, s).png().toFile(`public/icons/icon-${s}.png`);
await sharp(Buffer.from(iconSvg(1024, { padding: 0.28 }))).resize(512, 512).png().toFile('public/icons/maskable-512.png');
// 앱인토스 앱 로고: 600×600 PNG, 정사각형, 배경색 있음, 모서리 라운드 없음
await sharp(Buffer.from(svg)).resize(600, 600).flatten({ background: '#121A27' }).png().toFile('store/toss-app-logo-600.png');
console.log('icons generated');
