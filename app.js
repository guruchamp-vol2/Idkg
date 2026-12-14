"use strict";

const RESOLUTION_MM = 0.5;
const FONT_FAMILIES = {
  sans: "Arial, Helvetica, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'Courier New', monospace",
};

const elements = {
  form: document.querySelector("#plate-form"),
  name: document.querySelector("#plate-name"),
  characterCount: document.querySelector("#character-count"),
  width: document.querySelector("#plate-width"),
  height: document.querySelector("#plate-height"),
  font: document.querySelector("#plate-font"),
  base: document.querySelector("#base-depth"),
  letters: document.querySelector("#letter-depth"),
  widthValue: document.querySelector("#width-value"),
  heightValue: document.querySelector("#height-value"),
  baseValue: document.querySelector("#base-value"),
  letterValue: document.querySelector("#letter-value"),
  previewFace: document.querySelector("#plate-face"),
  previewEdge: document.querySelector("#plate-edge"),
  previewText: document.querySelector("#preview-text"),
  previewMeasure: document.querySelector("#preview-measure"),
  factWidth: document.querySelector("#fact-width"),
  factHeight: document.querySelector("#fact-height"),
  factDepth: document.querySelector("#fact-depth"),
  download: document.querySelector("#download-button"),
  status: document.querySelector("#download-status"),
};

function getSettings() {
  return {
    name: elements.name.value.trim().slice(0, 16),
    width: Number(elements.width.value),
    height: Number(elements.height.value),
    font: elements.font.value,
    base: Number(elements.base.value),
    letters: Number(elements.letters.value),
  };
}

function formatMillimeters(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function updatePreview() {
  const settings = getSettings();
  const totalDepth = settings.base + settings.letters;
  const svgText = settings.name || "YOUR NAME";
  const textWidth = Math.min(440, Math.max(130, (settings.width / 180) * 440));
  const textHeight = Math.min(150, Math.max(80, (settings.height / 55) * 150));
  const faceX = (600 - textWidth) / 2;
  const faceY = (360 - textHeight - 14) / 2;

  elements.characterCount.textContent = `${elements.name.value.length}/16`;
  elements.widthValue.innerHTML = `${settings.width} <small>mm</small>`;
  elements.heightValue.innerHTML = `${settings.height} <small>mm</small>`;
  elements.baseValue.innerHTML = `${formatMillimeters(settings.base)} <small>mm</small>`;
  elements.letterValue.innerHTML = `${formatMillimeters(settings.letters)} <small>mm</small>`;
  elements.previewFace.setAttribute("x", String(faceX));
  elements.previewFace.setAttribute("y", String(faceY));
  elements.previewFace.setAttribute("width", String(textWidth));
  elements.previewFace.setAttribute("height", String(textHeight));
  elements.previewFace.setAttribute("rx", String(Math.min(18, textHeight * 0.12)));
  elements.previewEdge.setAttribute("x", String(faceX));
  elements.previewEdge.setAttribute("y", String(faceY));
  elements.previewEdge.setAttribute("width", String(textWidth));
  elements.previewEdge.setAttribute("height", String(textHeight));
  elements.previewEdge.setAttribute("rx", String(Math.min(18, textHeight * 0.12)));
  elements.previewText.textContent = svgText;
  elements.previewText.setAttribute("y", String(faceY + textHeight / 2));
  elements.previewText.setAttribute("font-family", FONT_FAMILIES[settings.font]);
  elements.previewText.setAttribute("font-size", String(Math.min(29, Math.max(14, textHeight * 0.19))));
  elements.previewMeasure.setAttribute("y", String(faceY + textHeight + 34));
  elements.previewMeasure.textContent = `${settings.width} mm × ${settings.height} mm`;
  elements.factWidth.textContent = `${settings.width} mm`;
  elements.factHeight.textContent = `${settings.height} mm`;
  elements.factDepth.textContent = `${formatMillimeters(totalDepth)} mm`;
}

function createTextMask(settings, columns, rows) {
  const canvas = document.createElement("canvas");
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser cannot create a 2D canvas.");

  const fontPx = rows * 0.68;
  context.clearRect(0, 0, columns, rows);
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `700 ${fontPx}px ${FONT_FAMILIES[settings.font]}`;
  context.fillText(settings.name, columns / 2, rows / 2, columns * 0.82);

  const pixels = context.getImageData(0, 0, columns, rows).data;
  const mask = new Uint8Array(columns * rows);
  for (let i = 0; i < mask.length; i += 1) {
    mask[i] = pixels[i * 4 + 3] > 80 ? 1 : 0;
  }
  return mask;
}

function makeStl(settings) {
  const step = RESOLUTION_MM;
  const columns = Math.round(settings.width / step);
  const rows = Math.round(settings.height / step);
  const baseLayers = Math.max(1, Math.round(settings.base / step));
  const letterLayers = Math.max(1, Math.round(settings.letters / step));
  const layers = baseLayers + letterLayers;
  const mask = createTextMask(settings, columns, rows);
  const volume = new Uint8Array(columns * rows * layers);
  const layerSize = columns * rows;

  for (let z = 0; z < baseLayers; z += 1) {
    volume.fill(1, z * layerSize, (z + 1) * layerSize);
  }
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      if (mask[y * columns + x] === 1) {
        for (let z = baseLayers; z < layers; z += 1) {
          volume[z * layerSize + y * columns + x] = 1;
        }
      }
    }
  }

  const occupied = (x, y, z) =>
    x >= 0 && x < columns && y >= 0 && y < rows && z >= 0 && z < layers &&
    volume[z * layerSize + y * columns + x] === 1;
  let faceCount = 0;
  for (let z = 0; z < layers; z += 1) {
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        if (!occupied(x, y, z)) continue;
        if (!occupied(x - 1, y, z)) faceCount += 1;
        if (!occupied(x + 1, y, z)) faceCount += 1;
        if (!occupied(x, y - 1, z)) faceCount += 1;
        if (!occupied(x, y + 1, z)) faceCount += 1;
        if (!occupied(x, y, z - 1)) faceCount += 1;
        if (!occupied(x, y, z + 1)) faceCount += 1;
      }
    }
  }

  const triangleCount = faceCount * 2;
  const buffer = new ArrayBuffer(84 + triangleCount * 50);
  const view = new DataView(buffer);
  const header = new TextEncoder().encode("Plate Maker | 0.5 mm watertight nameplate");
  new Uint8Array(buffer, 0, header.length).set(header);
  view.setUint32(80, triangleCount, true);
  let offset = 84;

  const writeFloat = (value) => {
    view.setFloat32(offset, value, true);
    offset += 4;
  };
  const writeTriangle = (normal, a, b, c) => {
    for (const component of normal) writeFloat(component);
    for (const point of [a, b, c]) {
      writeFloat(point[0] * step);
      writeFloat(point[1] * step);
      writeFloat(point[2] * step);
    }
    view.setUint16(offset, 0, true);
    offset += 2;
  };
  const faces = [
    { delta: [-1, 0, 0], normal: [-1, 0, 0], corners: (x, y, z) => [[x, y, z], [x, y, z + 1], [x, y + 1, z + 1], [x, y + 1, z]] },
    { delta: [1, 0, 0], normal: [1, 0, 0], corners: (x, y, z) => [[x + 1, y, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x + 1, y, z + 1]] },
    { delta: [0, -1, 0], normal: [0, -1, 0], corners: (x, y, z) => [[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]] },
    { delta: [0, 1, 0], normal: [0, 1, 0], corners: (x, y, z) => [[x, y + 1, z], [x, y + 1, z + 1], [x + 1, y + 1, z + 1], [x + 1, y + 1, z]] },
    { delta: [0, 0, -1], normal: [0, 0, -1], corners: (x, y, z) => [[x, y, z], [x, y + 1, z], [x + 1, y + 1, z], [x + 1, y, z]] },
    { delta: [0, 0, 1], normal: [0, 0, 1], corners: (x, y, z) => [[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]] },
  ];

  for (let z = 0; z < layers; z += 1) {
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        if (!occupied(x, y, z)) continue;
        for (const face of faces) {
          if (!occupied(x + face.delta[0], y + face.delta[1], z + face.delta[2])) {
            const [a, b, c, d] = face.corners(x, y, z);
            writeTriangle(face.normal, a, b, c);
            writeTriangle(face.normal, a, c, d);
          }
        }
      }
    }
  }

  return new Blob([buffer], { type: "model/stl" });
}

function downloadStl() {
  const settings = getSettings();
  if (!settings.name) {
    elements.status.textContent = "Add a name before creating your STL.";
    elements.status.className = "download-status error";
    elements.name.focus();
    return;
  }

  elements.download.disabled = true;
  elements.status.textContent = "Building your print-ready file…";
  elements.status.className = "download-status";
  window.setTimeout(() => {
    try {
      const stl = makeStl(settings);
      const url = URL.createObjectURL(stl);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${settings.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "nameplate"}.stl`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      elements.status.textContent = `STL downloaded · ${formatMillimeters(settings.width)} × ${formatMillimeters(settings.height)} × ${formatMillimeters(settings.base + settings.letters)} mm`;
      elements.status.className = "download-status success";
    } catch (error) {
      console.error("Could not generate the nameplate STL:", error);
      elements.status.textContent = error instanceof Error ? error.message : "The STL could not be generated. Please try again.";
      elements.status.className = "download-status error";
    } finally {
      elements.download.disabled = false;
    }
  }, 20);
}

elements.form.addEventListener("input", updatePreview);
elements.form.addEventListener("change", updatePreview);
elements.download.addEventListener("click", downloadStl);
updatePreview();
