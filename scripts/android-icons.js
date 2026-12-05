// Erzeugt Android-Icons, Android-TV-Banner und Splash aus build/icon.png.
// Nur nötig, wenn sich das Icon ändert. Einmalig: npm i --no-save sharp && node scripts/android-icons.js
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');

const root = path.join(__dirname, '..');
const res = path.join(root, 'android/app/src/main/res');
const icon = path.join(root, 'build/icon.png');
const BG = '#05070b';   // Hintergrundfarbe des Icons
const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

(async () => {
  for (const [d, k] of Object.entries(DENS)) {
    const dir = path.join(res, 'mipmap-' + d);
    fs.mkdirSync(dir, { recursive: true });
    const legacy = Math.round(48 * k);
    await sharp(icon).resize(legacy, legacy).png().toFile(path.join(dir, 'ic_launcher.png'));
    const circle = Buffer.from(`<svg width="${legacy}" height="${legacy}"><circle cx="${legacy / 2}" cy="${legacy / 2}" r="${legacy / 2}"/></svg>`);
    await sharp({ create: { width: legacy, height: legacy, channels: 4, background: BG } })
      .composite([{ input: await sharp(icon).resize(Math.round(legacy * 0.86)).png().toBuffer(), gravity: 'center' }, { input: circle, blend: 'dest-in' }])
      .png().toFile(path.join(dir, 'ic_launcher_round.png'));
    // Adaptive Icon: 108 dp, sichtbarer Bereich ≈ 66 dp
    const fg = Math.round(108 * k), inner = Math.round(70 * k);
    await sharp({ create: { width: fg, height: fg, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: await sharp(icon).resize(inner, inner).png().toBuffer(), gravity: 'center' }])
      .png().toFile(path.join(dir, 'ic_launcher_foreground.png'));
  }
  // Android-TV-Banner 320×180 dp (xhdpi = 640×360)
  const W = 640, H = 360;
  const text = Buffer.from(`<svg width="${W}" height="${H}">
    <text x="300" y="168" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="54" fill="#ffffff" letter-spacing="3">THE WALL</text>
    <text x="300" y="232" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="54" fill="#00e5ff" letter-spacing="3">CONTROL</text>
  </svg>`);
  fs.mkdirSync(path.join(res, 'drawable-xhdpi'), { recursive: true });
  await sharp({ create: { width: W, height: H, channels: 4, background: BG } })
    .composite([{ input: await sharp(icon).resize(240, 240).png().toBuffer(), left: 36, top: 60 }, { input: text, left: 0, top: 0 }])
    .png().toFile(path.join(res, 'drawable-xhdpi', 'banner.png'));
  console.log('Android-Icons + TV-Banner erzeugt.');
})();
