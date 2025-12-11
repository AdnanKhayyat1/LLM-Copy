# Images

## Icon

For publishing, you need to convert `icon.svg` to `icon.png` (128x128 or 256x256 pixels).

You can do this with:

```bash
# Using ImageMagick
convert icon.svg -resize 128x128 icon.png

# Or using Inkscape
inkscape -w 128 -h 128 icon.svg -o icon.png

# Or use any online SVG to PNG converter
```

The PNG icon is required by the VS Code Marketplace.

