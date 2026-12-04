import path from 'node:path';
import sharp from 'sharp';

const assetsDirectory = path.resolve('src/assets');
const sourcePath = path.join(assetsDirectory, 'hireloop-mark.png');
const foregroundPath = path.join(assetsDirectory, 'android-icon-foreground.png');
const backgroundPath = path.join(assetsDirectory, 'android-icon-background.png');
const monochromePath = path.join(assetsDirectory, 'android-icon-monochrome.png');
const legacyIconPath = path.join(assetsDirectory, 'icon.png');

const {data, info} = await sharp(sourcePath)
  .ensureAlpha()
  .resize(1024, 1024, {
    fit: 'fill',
    kernel: sharp.kernel.lanczos3,
  })
  .raw()
  .toBuffer({resolveWithObject: true});

for (let offset = 0; offset < data.length; offset += 4) {
  const alpha = data[offset + 3];

  if (alpha <= 96) {
    data[offset + 3] = 0;
    continue;
  }

  if (alpha < 192) {
    data[offset + 3] = Math.round(((alpha - 96) / 96) * 255);
  }
}

const cleanedMark = await sharp(data, {
  raw: {
    width: info.width,
    height: info.height,
    channels: 4,
  },
})
  .png({compressionLevel: 9, adaptiveFiltering: true})
  .toBuffer();

await sharp(cleanedMark)
  .png({compressionLevel: 9, adaptiveFiltering: true})
  .toFile(sourcePath);

await sharp(cleanedMark)
  .png({compressionLevel: 9, adaptiveFiltering: true})
  .toFile(foregroundPath);

await sharp({
  create: {
    width: 1024,
    height: 1024,
    channels: 4,
    background: '#FFFFFF',
  },
})
  .png({compressionLevel: 9, adaptiveFiltering: true})
  .toFile(backgroundPath);

await sharp({
  create: {
    width: 1024,
    height: 1024,
    channels: 4,
    background: '#FFFFFF',
  },
})
  .composite([{input: cleanedMark}])
  .png({compressionLevel: 9, adaptiveFiltering: true})
  .toFile(legacyIconPath);

const {data: monochromeData, info: monochromeInfo} = await sharp(cleanedMark)
  .ensureAlpha()
  .raw()
  .toBuffer({resolveWithObject: true});

for (let offset = 0; offset < monochromeData.length; offset += 4) {
  monochromeData[offset] = 255;
  monochromeData[offset + 1] = 255;
  monochromeData[offset + 2] = 255;
  monochromeData[offset + 3] = monochromeData[offset + 3] >= 128 ? 255 : 0;
}

await sharp(monochromeData, {
  raw: {
    width: monochromeInfo.width,
    height: monochromeInfo.height,
    channels: 4,
  },
})
  .png({compressionLevel: 9, adaptiveFiltering: true})
  .toFile(monochromePath);

sharp.cache(false);

