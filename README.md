# Event Image Batch Processor

**Add your university and society logos to all your event photos in one go.**

Free, no sign up, and fully private: everything runs inside your browser, so your photos are never uploaded to a server.

## Live demo

**[Open the tool](https://shahzeb-dataengineer.github.io/Event-image-Processor/)**

No photos handy? Click **Try with sample photos** on the page and test the whole flow in under a minute.

## What it does

Event coverage usually means hundreds of photos that all need the same two logos in the corners. Editing them one by one takes hours. This tool does the whole batch at once:

1. Add your photos (drag and drop, file picker, or a ZIP full of photos)
2. Add one or two logos and choose a corner, size, opacity and edge distance for each
3. See a live preview on your first photo while you adjust
4. Download every branded photo as one ZIP, keeping the original filenames

## Features

- **Flexible input:** drag and drop or browse; JPG, PNG and WebP photos; a ZIP containing photos also works; add more photos at any time
- **Thumbnail grid:** see everything you loaded, with photo count and total size; remove single photos or clear all
- **Two logo slots:** each logo is optional (one is enough), with its own position (any corner), size slider, opacity slider and edge-distance slider
- **Live preview:** your first photo updates in real time as you move the sliders, so there are no surprises
- **Output your way:** JPG (quality slider, 90% default) for small shareable files, or PNG for maximum quality; original filenames are kept
- **Built for big batches:** progress bar with a live count, photos processed one at a time so the tab stays responsive even with 100+ photos
- **Honest reporting:** damaged or unreadable files are skipped and reported with the reason, everything else still processes
- **Phone photos handled:** EXIF orientation is respected, so portrait photos from your phone come out the right way up
- **Transparent logos stay transparent:** PNG logos blend cleanly into the photo
- **Private by design:** 100% client-side. Photos and logos never leave your device and nothing is stored after you close the tab
- **Works everywhere:** responsive design for laptop, tablet and phone; no installation, no build step

## How to use (for students)

1. Open the [live demo](https://shahzeb-dataengineer.github.io/Event-image-Processor/).
2. **Step 1, Add your photos.** Drag your event photos into the box, click the box to browse, or drop a ZIP file containing the photos. Thumbnails appear so you can check the list. Click the cross on any thumbnail to remove that photo.
3. **Step 2, Add your logos.** Click Logo 1 and choose your university logo. Click Logo 2 and choose your society or chapter logo. Only have one logo? Fill one slot only, that is fine.
4. **Place the logos.** For each logo, pick a corner and adjust size, opacity and distance from the edge. Around 12% of the photo width is a good size to start with.
5. **Step 3, Check the preview.** Your first photo shows exactly how the result will look. Make sure the logos are readable and not covering faces.
6. **Step 4, Process and download.** JPG is best for social media. Click **Process photos**, watch the progress bar, then download `branded-images.zip`. All your branded photos are inside with their original filenames.
7. Share the branded photos with your society pages. Done.

### Tips

- **Use transparent PNG logos.** A JPG logo shows as a solid box on the photo. A transparent PNG blends in cleanly.
- **Classic placement:** university logo top-left, society logo top-right. Bottom corners work better when the top of your photos is busy.
- **Do not oversize the logo.** If the logo is the first thing people notice, it is too big.
- **JPG for sharing, PNG for printing.** JPG files are far smaller and look nearly identical on screen.
- **Large batches:** 100+ photos work fine. Keep the tab open while processing. Very large photos (over 8000 pixels on the longest side) are scaled down slightly to protect browser memory.

## FAQ

**Is it free?**
Yes, completely free. No sign up, no watermark, no photo limit.

**Are my photos uploaded anywhere?**
No. The tool runs entirely in your browser on your own device. Nothing is sent to a server and nothing is stored.

**What formats can I use?**
Photos: JPG, PNG or WebP, added individually, in bulk, or inside a ZIP. Logos: any image, transparent PNG recommended. Output: JPG or PNG inside a ZIP.

**How many photos can I process at once?**
As many as your device can handle. Batches of 100 or more are normal; processing is sequential with a progress bar so the page does not freeze.

**Why were some photos skipped?**
Damaged files or files that are not really images are skipped and reported by name with the reason. The rest of the batch still completes.

**Can I use it on my phone?**
Yes. Small batches work well on a phone; a laptop is faster for very large batches.

## Tech stack

- Plain HTML, CSS and JavaScript. No framework, no build step, works opened as a file or hosted anywhere static.
- [JSZip](https://stuk.github.io/jszip/) for reading photo ZIPs and creating the output ZIP.
- [FileSaver.js](https://github.com/eligrey/FileSaver.js/) for the download.
- Canvas API with `createImageBitmap` (EXIF orientation aware) for compositing.

## Run it locally

```bash
git clone https://github.com/Shahzeb-DataEngineer/Event-image-Processor.git
cd Event-image-Processor
```

Then open `index.html` in your browser. That is all. If you prefer a local server:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Project structure

```
Event-image-Processor/
├── index.html   # Page structure and content
├── style.css    # Styling, responsive layout
├── script.js    # All tool logic (input, preview, processing, demo mode)
├── README.md    # This file
├── LICENSE      # MIT License
└── shahzeb.png  # Developer photo
```

## Changelog

### v2.0 (2026)

A full rebuild as a polished product:

- New step-by-step interface: Add photos, Add logos, Adjust and preview, Process and download
- Drag and drop plus file picker; multiple photos directly (JPG, PNG, WebP) as well as ZIP input
- Thumbnail grid with count, total size, per-photo removal and clear all
- Two optional logo slots, each with corner position picker, size, opacity and edge-distance sliders, and logo previews
- Live preview of the first photo that updates as you adjust settings
- JPG output with quality slider (new default) or PNG; original filenames kept; single ZIP download named `branded-images.zip`
- Progress bar with live count; sequential processing so large batches do not freeze the tab
- Unreadable files are skipped and reported with reasons instead of failing silently
- EXIF orientation respected for phone photos; aspect ratios preserved; very large images capped safely
- Demo mode: try the tool instantly with generated sample photos and logos
- On-page usage guide, tips and FAQ written for non-technical students
- Modern responsive dark design; removed unused libraries (JSZip Utils, Pica)

### v1.0 (2024)

- Upload a ZIP of images plus a university logo and a chapter logo
- Both logos overlaid top-left and top-right at 10% width
- Downloaded a ZIP of PNGs

## Contributing

Issues and pull requests are welcome. If you use this for your society events and something could be smoother, open an issue and say what happened.

## Author

**Shahzeb Ali**, Data Engineer, Lahore, Pakistan.

- GitHub: [github.com/Shahzeb-DataEngineer](https://github.com/Shahzeb-DataEngineer)
- LinkedIn: [linkedin.com/in/shahzeb2001](https://linkedin.com/in/shahzeb2001)
- Website: [shahzeb-dataengineer.github.io/Portfolio](https://shahzeb-dataengineer.github.io/Portfolio/)

## License

MIT License. See [LICENSE](LICENSE) for details.
