/* Event Image Batch Processor v2.0
   Everything runs locally in the browser. No photo ever leaves the device. */
(function () {
  "use strict";

  var MAX_DIMENSION = 8000; // longest side cap, protects browser memory on huge photos
  var IMAGE_EXT = /\.(jpe?g|png|webp)$/i;

  var state = {
    photos: [], // {id, name, blob, size, thumbUrl}
    logos: [
      { blob: null, bitmap: null, url: null, name: "", position: "top-left", size: 12, opacity: 100, margin: 2.5 },
      { blob: null, bitmap: null, url: null, name: "", position: "top-right", size: 12, opacity: 100, margin: 2.5 }
    ],
    format: "jpg",
    quality: 90,
    processing: false,
    resultBlob: null,
    nextId: 1
  };

  function $(id) { return document.getElementById(id); }

  var els = {
    dropZone: $("dropZone"),
    photoInput: $("photoInput"),
    photoMeta: $("photoMeta"),
    photoCount: $("photoCount"),
    thumbGrid: $("thumbGrid"),
    photoMessage: $("photoMessage"),
    clearPhotosBtn: $("clearPhotosBtn"),
    logoMessage: $("logoMessage"),
    previewCanvas: $("previewCanvas"),
    previewCaption: $("previewCaption"),
    processBtn: $("processBtn"),
    processHint: $("processHint"),
    progressWrap: $("progressWrap"),
    progressBar: $("progressBar"),
    progressText: $("progressText"),
    resultBox: $("resultBox"),
    resultText: $("resultText"),
    downloadBtn: $("downloadBtn"),
    formatJpg: $("formatJpg"),
    formatPng: $("formatPng"),
    qualityControl: $("qualityControl"),
    qualityRange: $("qualityRange"),
    qualityVal: $("qualityVal")
  };

  /* ---------- helpers ---------- */

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  function setMessage(el, text, kind) {
    el.textContent = text || "";
    el.className = "message" + (kind ? " " + kind : "");
  }

  function baseName(path) {
    var parts = String(path).split(/[\\/]/);
    return parts[parts.length - 1];
  }

  // Decode a blob to a drawable image, respecting EXIF orientation for phone photos.
  function decodeImage(blob) {
    if (window.createImageBitmap) {
      return createImageBitmap(blob, { imageOrientation: "from-image" })
        .catch(function () { return createImageBitmap(blob); })
        .catch(function () { return decodeWithImgTag(blob); });
    }
    return decodeWithImgTag(blob);
  }

  function decodeWithImgTag(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read this image file"));
      };
      img.src = url;
    });
  }

  function imageSize(img) {
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height
    };
  }

  // Draw photo plus logos onto a canvas sized w x h (photo scaled to fit exactly).
  function drawBranded(canvas, photoImg, photoW, photoH) {
    var scale = Math.min(1, MAX_DIMENSION / Math.max(photoW, photoH));
    var w = Math.max(1, Math.round(photoW * scale));
    var h = Math.max(1, Math.round(photoH * scale));
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(photoImg, 0, 0, w, h);

    state.logos.forEach(function (logo) {
      if (!logo.bitmap) return;
      var ls = imageSize(logo.bitmap);
      if (!ls.width || !ls.height) return;
      var logoW = w * (logo.size / 100);
      var logoH = logoW * (ls.height / ls.width);
      var margin = w * (logo.margin / 100);
      var x, y;
      if (logo.position === "top-left") { x = margin; y = margin; }
      else if (logo.position === "top-right") { x = w - logoW - margin; y = margin; }
      else if (logo.position === "bottom-left") { x = margin; y = h - logoH - margin; }
      else { x = w - logoW - margin; y = h - logoH - margin; }
      ctx.save();
      ctx.globalAlpha = logo.opacity / 100;
      ctx.drawImage(logo.bitmap, x, y, logoW, logoH);
      ctx.restore();
    });
    return { width: w, height: h, scaled: scale < 1 };
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) { resolve(blob); }, type, quality);
    });
  }

  function yieldToBrowser() {
    return new Promise(function (resolve) { setTimeout(resolve, 0); });
  }

  /* ---------- photos ---------- */

  function addPhoto(name, blob) {
    var photo = {
      id: state.nextId++,
      name: baseName(name) || "photo.jpg",
      blob: blob,
      size: blob.size,
      thumbUrl: URL.createObjectURL(blob)
    };
    state.photos.push(photo);
    return photo;
  }

  function renderThumbs() {
    els.thumbGrid.innerHTML = "";
    state.photos.forEach(function (photo) {
      var div = document.createElement("div");
      div.className = "thumb";
      var img = document.createElement("img");
      img.src = photo.thumbUrl;
      img.alt = photo.name;
      img.loading = "lazy";
      var label = document.createElement("div");
      label.className = "thumb-name";
      label.textContent = photo.name;
      label.title = photo.name;
      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "thumb-remove";
      remove.innerHTML = "&times;";
      remove.title = "Remove " + photo.name;
      remove.setAttribute("aria-label", "Remove " + photo.name);
      remove.addEventListener("click", function () { removePhoto(photo.id); });
      div.appendChild(img);
      div.appendChild(label);
      div.appendChild(remove);
      els.thumbGrid.appendChild(div);
    });

    if (state.photos.length > 0) {
      var total = state.photos.reduce(function (sum, p) { return sum + p.size; }, 0);
      els.photoCount.textContent =
        state.photos.length + (state.photos.length === 1 ? " photo" : " photos") +
        " ready (" + formatBytes(total) + " total)";
      els.photoMeta.hidden = false;
    } else {
      els.photoMeta.hidden = true;
    }
    updateProcessState();
    updatePreview();
  }

  function removePhoto(id) {
    var idx = state.photos.findIndex(function (p) { return p.id === id; });
    if (idx >= 0) {
      URL.revokeObjectURL(state.photos[idx].thumbUrl);
      state.photos.splice(idx, 1);
    }
    renderThumbs();
  }

  function clearPhotos() {
    state.photos.forEach(function (p) { URL.revokeObjectURL(p.thumbUrl); });
    state.photos = [];
    renderThumbs();
    setMessage(els.photoMessage, "", "");
  }

  async function handleFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!files.length) return;
    var added = 0;
    var skipped = [];

    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      var isZip = /\.zip$/i.test(file.name) || file.type === "application/zip" || file.type === "application/x-zip-compressed";
      if (isZip) {
        try {
          var zip = await JSZip.loadAsync(file);
          var entries = [];
          zip.forEach(function (path, entry) {
            if (entry.dir) return;
            if (path.indexOf("__MACOSX") !== -1) return;
            if (baseName(path).charAt(0) === ".") return;
            if (IMAGE_EXT.test(path)) entries.push(entry);
          });
          if (!entries.length) {
            skipped.push(file.name + " (no JPG, PNG or WebP photos inside)");
          }
          for (var j = 0; j < entries.length; j++) {
            var blob = await entries[j].async("blob");
            addPhoto(entries[j].name, blob);
            added++;
          }
        } catch (err) {
          skipped.push(file.name + " (could not open this ZIP file)");
        }
      } else if (IMAGE_EXT.test(file.name) || /^image\/(jpeg|png|webp)$/.test(file.type)) {
        addPhoto(file.name, file);
        added++;
      } else {
        skipped.push(file.name + " (not a JPG, PNG, WebP or ZIP file)");
      }
    }

    renderThumbs();
    if (added > 0 && skipped.length === 0) {
      setMessage(els.photoMessage, "Added " + added + (added === 1 ? " photo." : " photos."), "ok");
    } else if (added > 0) {
      setMessage(els.photoMessage,
        "Added " + added + (added === 1 ? " photo. " : " photos. ") +
        "Skipped " + skipped.length + ": " + skipped.join(", ") + ".", "info");
    } else {
      setMessage(els.photoMessage,
        "Nothing was added. Skipped: " + skipped.join(", ") + ". Please choose JPG, PNG or WebP photos, or a ZIP containing them.", "error");
    }
  }

  /* ---------- logos ---------- */

  async function setLogo(index, blob, name) {
    var logo = state.logos[index];
    try {
      var bitmap = await decodeImage(blob);
      if (logo.url) URL.revokeObjectURL(logo.url);
      logo.blob = blob;
      logo.bitmap = bitmap;
      logo.name = name || "";
      logo.url = URL.createObjectURL(blob);
      var img = document.querySelector('[data-logo-img="' + index + '"]');
      var text = document.querySelector('[data-picker-text="' + index + '"]');
      var removeBtn = document.querySelector('[data-logo-remove="' + index + '"]');
      img.src = logo.url;
      img.alt = "Logo " + (index + 1) + " preview";
      img.hidden = false;
      text.hidden = true;
      removeBtn.hidden = false;
      setMessage(els.logoMessage, "", "");
    } catch (err) {
      setMessage(els.logoMessage,
        "Logo " + (index + 1) + " could not be read. Please choose a valid image file, ideally a transparent PNG.", "error");
    }
    updateProcessState();
    updatePreview();
  }

  function clearLogo(index) {
    var logo = state.logos[index];
    if (logo.url) URL.revokeObjectURL(logo.url);
    logo.blob = null;
    logo.bitmap = null;
    logo.url = null;
    logo.name = "";
    var img = document.querySelector('[data-logo-img="' + index + '"]');
    var text = document.querySelector('[data-picker-text="' + index + '"]');
    var removeBtn = document.querySelector('[data-logo-remove="' + index + '"]');
    img.hidden = true;
    img.removeAttribute("src");
    text.hidden = false;
    removeBtn.hidden = true;
    $("logoInput" + index).value = "";
    updateProcessState();
    updatePreview();
  }

  function hasLogo() {
    return state.logos.some(function (l) { return !!l.bitmap; });
  }

  /* ---------- preview ---------- */

  var previewToken = 0;
  async function updatePreview() {
    var box = els.previewCanvas.parentElement;
    if (!state.photos.length || !hasLogo()) {
      box.classList.remove("has-preview");
      els.previewCaption.textContent = "";
      return;
    }
    var token = ++previewToken;
    var photo = state.photos[0];
    try {
      var img = await decodeImage(photo.blob);
      if (token !== previewToken) return; // a newer update superseded this one
      var size = imageSize(img);
      // Render at a preview-friendly resolution, keeping proportions identical.
      var previewScale = Math.min(1, 1100 / Math.max(size.width, size.height));
      var tmp = document.createElement("canvas");
      drawBranded(tmp, img, size.width, size.height);
      els.previewCanvas.width = Math.max(1, Math.round(tmp.width * previewScale));
      els.previewCanvas.height = Math.max(1, Math.round(tmp.height * previewScale));
      var ctx = els.previewCanvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(tmp, 0, 0, els.previewCanvas.width, els.previewCanvas.height);
      box.classList.add("has-preview");
      els.previewCaption.textContent =
        "Previewing " + photo.name + " (" + size.width + " x " + size.height + " pixels). " +
        "All " + state.photos.length + (state.photos.length === 1 ? " photo" : " photos") +
        " will be branded the same way at full quality.";
    } catch (err) {
      box.classList.remove("has-preview");
      els.previewCaption.textContent =
        "The first photo (" + photo.name + ") could not be read for preview. It will be skipped during processing if it is damaged.";
    }
  }

  /* ---------- processing ---------- */

  function updateProcessState() {
    if (state.processing) return;
    var ready = state.photos.length > 0 && hasLogo();
    els.processBtn.disabled = !ready;
    if (!state.photos.length && !hasLogo()) {
      setMessage(els.processHint, "Add at least one photo (Step 1) and one logo (Step 2) to enable processing.", "info");
    } else if (!state.photos.length) {
      setMessage(els.processHint, "Add at least one photo in Step 1 to enable processing.", "info");
    } else if (!hasLogo()) {
      setMessage(els.processHint, "Add at least one logo in Step 2 to enable processing.", "info");
    } else {
      setMessage(els.processHint,
        "Ready: " + state.photos.length + (state.photos.length === 1 ? " photo" : " photos") +
        " will be branded and downloaded as one ZIP" +
        (state.photos.length === 1 ? " (even a single photo comes in the ZIP, so filenames stay tidy)" : "") + ".", "ok");
    }
  }

  function outputName(originalName, ext, usedNames) {
    var stem = originalName.replace(/\.[^.]+$/, "") || "photo";
    var name = stem + "." + ext;
    var counter = 1;
    while (usedNames[name.toLowerCase()]) {
      counter++;
      name = stem + " (" + counter + ")." + ext;
    }
    usedNames[name.toLowerCase()] = true;
    return name;
  }

  async function processPhotos() {
    if (state.processing || !state.photos.length || !hasLogo()) return;
    state.processing = true;
    state.resultBlob = null;
    els.resultBox.hidden = true;
    els.processBtn.disabled = true;
    els.processBtn.textContent = "Processing...";
    els.progressWrap.hidden = false;

    var zip = new JSZip();
    var usedNames = {};
    var done = 0;
    var skipped = [];
    var scaledCount = 0;
    var total = state.photos.length;
    var mime = state.format === "jpg" ? "image/jpeg" : "image/png";
    var ext = state.format === "jpg" ? "jpg" : "png";
    var quality = state.format === "jpg" ? state.quality / 100 : undefined;

    function showProgress() {
      var pct = total ? Math.round((done / total) * 100) : 100;
      els.progressBar.style.width = pct + "%";
      els.progressText.textContent = "Processing " + done + " of " + total + " photos (" + pct + "%)";
    }
    showProgress();

    for (var i = 0; i < state.photos.length; i++) {
      var photo = state.photos[i];
      try {
        var img = await decodeImage(photo.blob);
        var size = imageSize(img);
        if (!size.width || !size.height) throw new Error("empty image");
        var canvas = document.createElement("canvas");
        var result = drawBranded(canvas, img, size.width, size.height);
        if (result.scaled) scaledCount++;
        var blob = await canvasToBlob(canvas, mime, quality);
        if (!blob) throw new Error("could not encode output");
        zip.file(outputName(photo.name, ext, usedNames), blob);
        if (img.close) img.close();
      } catch (err) {
        skipped.push(photo.name + " (" + (err && err.message ? err.message : "unreadable file") + ")");
      }
      done++;
      showProgress();
      await yieldToBrowser(); // keep the tab responsive on large batches
    }

    var succeeded = total - skipped.length;
    if (succeeded > 0) {
      els.progressText.textContent = "Creating your ZIP file...";
      await yieldToBrowser();
      state.resultBlob = await zip.generateAsync(
        { type: "blob", compression: "STORE" },
        function (meta) {
          els.progressBar.style.width = Math.round(meta.percent) + "%";
        }
      );
      var msg = "Done! " + succeeded + (succeeded === 1 ? " photo" : " photos") +
        " branded and packed into branded-images.zip (" + formatBytes(state.resultBlob.size) + ").";
      if (skipped.length) {
        msg += " Skipped " + skipped.length + ": " + skipped.join(", ") + ".";
      }
      if (scaledCount) {
        msg += " " + scaledCount + (scaledCount === 1 ? " very large photo was" : " very large photos were") +
          " scaled to " + MAX_DIMENSION + " pixels on the longest side to protect browser memory.";
      }
      els.resultText.textContent = msg;
      els.resultBox.hidden = false;
      els.progressText.textContent = "Processing complete.";
      // Start the download right away, and keep the button for anyone who missed it.
      saveAs(state.resultBlob, "branded-images.zip");
    } else {
      els.progressText.textContent = "Processing finished, but no photos could be processed.";
      setMessage(els.processHint,
        "All " + total + " photos were skipped: " + skipped.join(", ") +
        ". Please check the files and try again.", "error");
    }

    state.processing = false;
    els.processBtn.textContent = "Process photos";
    updateProcessState();
  }

  /* ---------- demo mode ---------- */

  function makeSamplePhoto(index, w, h, colors, title, subtitle) {
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    var grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(1, colors[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // simple scene shapes so it feels like an event photo backdrop
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    for (var i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc((w / 7) * i + 60, h * 0.72, 46 + (i % 3) * 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "700 " + Math.round(w / 18) + "px Arial, sans-serif";
    ctx.fillText(title, w / 2, h * 0.46);
    ctx.font = "400 " + Math.round(w / 34) + "px Arial, sans-serif";
    ctx.fillText(subtitle, w / 2, h * 0.46 + w / 22);
    ctx.font = "600 " + Math.round(w / 40) + "px Arial, sans-serif";
    ctx.fillText("Sample photo " + index + " - replace with your real event photos", w / 2, h * 0.9);
    return canvasToBlob(canvas, "image/jpeg", 0.92);
  }

  function makeSampleLogo(lines, bg, fg) {
    var canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 600;
    var ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 600, 600);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(300, 300, 272, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = fg;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(300, 300, 238, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.font = "800 118px Arial, sans-serif";
    ctx.fillText(lines[0], 300, 300);
    ctx.font = "700 52px Arial, sans-serif";
    ctx.fillText(lines[1], 300, 382);
    ctx.font = "400 40px Arial, sans-serif";
    ctx.fillText(lines[2], 300, 440);
    return canvasToBlob(canvas, "image/png");
  }

  async function loadDemo() {
    var scenes = [
      ["#1d4ed8", "#7c3aed", "Annual Tech Fest 2026", "Opening ceremony"],
      ["#047857", "#0ea5e9", "Hackathon Finals", "Team presentations"],
      ["#b45309", "#dc2626", "Cultural Night", "Main stage performances"],
      ["#334155", "#0f766e", "Graduation Dinner", "Class of 2026"]
    ];
    for (var i = 0; i < scenes.length; i++) {
      var blob = await makeSamplePhoto(i + 1, 1600, 1000, [scenes[i][0], scenes[i][1]], scenes[i][2], scenes[i][3]);
      addPhoto("sample-event-photo-" + (i + 1) + ".jpg", blob);
    }
    var logo1 = await makeSampleLogo(["UNI", "UNIVERSITY", "EST. 1882"], "#123524", "#ffd166");
    var logo2 = await makeSampleLogo(["CS", "SOCIETY", "CHAPTER"], "#6d5cff", "#ffffff");
    await setLogo(0, logo1, "sample-university-logo.png");
    await setLogo(1, logo2, "sample-society-logo.png");
    renderThumbs();
    setMessage(els.photoMessage,
      "Sample photos and logos loaded. Move the sliders in Step 2, watch the preview, then process in Step 4. Add your real photos any time, or remove the samples first.", "ok");
    document.getElementById("step3").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- wiring ---------- */

  els.dropZone.addEventListener("click", function () { els.photoInput.click(); });
  els.dropZone.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); els.photoInput.click(); }
  });
  els.photoInput.addEventListener("change", function () {
    handleFiles(els.photoInput.files);
    els.photoInput.value = "";
  });
  ["dragenter", "dragover"].forEach(function (evt) {
    els.dropZone.addEventListener(evt, function (e) {
      e.preventDefault();
      els.dropZone.classList.add("dragging");
    });
  });
  ["dragleave", "drop"].forEach(function (evt) {
    els.dropZone.addEventListener(evt, function (e) {
      e.preventDefault();
      els.dropZone.classList.remove("dragging");
    });
  });
  els.dropZone.addEventListener("drop", function (e) {
    if (e.dataTransfer) handleFiles(e.dataTransfer.files);
  });
  // Stop the browser opening dropped files when dropped outside the zone.
  ["dragover", "drop"].forEach(function (evt) {
    window.addEventListener(evt, function (e) { e.preventDefault(); });
  });

  els.clearPhotosBtn.addEventListener("click", clearPhotos);

  [0, 1].forEach(function (index) {
    var picker = document.querySelector('[data-picker="' + index + '"]');
    var input = $("logoInput" + index);
    picker.addEventListener("click", function () { input.click(); });
    picker.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); }
    });
    input.addEventListener("change", function () {
      if (input.files && input.files[0]) setLogo(index, input.files[0], input.files[0].name);
    });
    document.querySelector('[data-logo-remove="' + index + '"]').addEventListener("click", function () {
      clearLogo(index);
    });

    var posPicker = document.querySelector('[data-pos-picker="' + index + '"]');
    posPicker.querySelectorAll(".pos-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        posPicker.querySelectorAll(".pos-btn").forEach(function (b) { b.classList.remove("selected"); });
        btn.classList.add("selected");
        state.logos[index].position = btn.getAttribute("data-pos");
        updatePreview();
      });
    });

    var size = $("logoSize" + index);
    var sizeVal = $("logoSizeVal" + index);
    size.addEventListener("input", function () {
      state.logos[index].size = Number(size.value);
      sizeVal.textContent = size.value + "% of photo width";
      updatePreview();
    });

    var opacity = $("logoOpacity" + index);
    var opacityVal = $("logoOpacityVal" + index);
    opacity.addEventListener("input", function () {
      state.logos[index].opacity = Number(opacity.value);
      opacityVal.textContent = opacity.value + "%";
      updatePreview();
    });

    var margin = $("logoMargin" + index);
    var marginVal = $("logoMarginVal" + index);
    margin.addEventListener("input", function () {
      state.logos[index].margin = Number(margin.value);
      marginVal.textContent = margin.value + "% of photo width";
      updatePreview();
    });
  });

  function setFormat(format) {
    state.format = format;
    els.formatJpg.classList.toggle("selected", format === "jpg");
    els.formatPng.classList.toggle("selected", format === "png");
    els.formatJpg.setAttribute("aria-pressed", format === "jpg" ? "true" : "false");
    els.formatPng.setAttribute("aria-pressed", format === "png" ? "true" : "false");
    els.qualityControl.style.display = format === "jpg" ? "" : "none";
  }
  els.formatJpg.addEventListener("click", function () { setFormat("jpg"); });
  els.formatPng.addEventListener("click", function () { setFormat("png"); });
  els.qualityRange.addEventListener("input", function () {
    state.quality = Number(els.qualityRange.value);
    els.qualityVal.textContent = els.qualityRange.value + "%";
  });

  els.processBtn.addEventListener("click", processPhotos);
  els.downloadBtn.addEventListener("click", function () {
    if (state.resultBlob) saveAs(state.resultBlob, "branded-images.zip");
  });

  $("demoBtnTop").addEventListener("click", loadDemo);
  $("demoBtnPreview").addEventListener("click", loadDemo);

  updateProcessState();
})();
