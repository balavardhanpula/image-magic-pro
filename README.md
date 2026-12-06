# Image Magic Pro

Compress, resize, crop and convert images right in the browser. Nothing is uploaded: every file is decoded, edited and encoded on your own device.

## What it does

- **Compress** by quality, or to a target size ("under 50 KB"), with a before/after slider
- **Resize** by percent, width, height, exact size or fit-inside, without upscaling by accident
- **Crop** with free or fixed shapes, including Indian form-photo (3.5 × 4.5) and signature (7:3) ratios
- **Convert** between JPEG, PNG, WebP and AVIF; opens iPhone HEIC photos
- **Rotate and flip**
- **Privacy**: shows the hidden details in each photo (camera, date, GPS location) and removes them all on save
- **Batch**: work on many images at once, rename them with a pattern, download one file or a ZIP
- Quick starts for common jobs: web images, form photos, signatures, Instagram posts, HEIC to JPEG

## Tech

- Next.js (App Router, static) with React and TypeScript
- Canvas for drawing and resizing; WebAssembly AVIF encoder (`@jsquash/avif`)
- `heic2any` for HEIC, `upng-js` for palette PNGs, `exifr` for reading metadata, `jszip` for ZIP downloads
- Vitest for the geometry and naming helpers

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run build      # production build
```
