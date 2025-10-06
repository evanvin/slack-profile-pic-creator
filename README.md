# Slack Profile Pic Creator

A simple static tool to load any image, position a square crop with a 3×3 dashed grid, and export a 512×512 PNG suitable for Slack profile photos.

## Usage

1. Open `index.html` in your browser.
2. Click "Choose Image…" and select a photo.
3. Drag the square crop to move it. Use the circular handles to resize. The crop stays square and constrained to the image.
4. Click "Convert to 512×512" to download the cropped PNG.
5. Use "Reset" to clear the current image.

## Notes

- Export uses high-quality canvas scaling.
- Works fully offline.
- The overlay shows a slightly opaque dashed 3×3 grid to help align composition.
