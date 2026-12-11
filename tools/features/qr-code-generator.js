import { setStatus } from '../shared/clipboard.js';
import { encodeQr } from '../shared/qr.js';

const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('qr-input'));
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('qr-canvas'));
const placeholder = /** @type {HTMLElement} */ (document.getElementById('qr-placeholder'));
const status = /** @type {HTMLElement} */ (document.getElementById('qr-status'));
const sizeSelect = /** @type {HTMLSelectElement} */ (document.getElementById('qr-size'));
const typeSelect = /** @type {HTMLSelectElement} */ (document.getElementById('qr-type'));
const foregroundInput = /** @type {HTMLInputElement} */ (document.getElementById('qr-foreground'));
const backgroundInput = /** @type {HTMLInputElement} */ (document.getElementById('qr-background'));
const limit = /** @type {HTMLElement} */ (document.getElementById('qr-limit'));
const contrastNote = /** @type {HTMLElement} */ (document.getElementById('qr-contrast-note'));
const downloadButton = /** @type {HTMLButtonElement} */ (document.getElementById('download-qr'));
const BARCODE_ENGINE_URLS = ['/vendor/bwip-js.min.js', '/node_modules/bwip-js/dist/bwip-js-min.js'];
const barcodeTypes = new Set(['code128', 'code39', 'ean13', 'ean8', 'upca']);
let generated = false;
let barcodeEnginePromise = null;
let renderSequence = 0;

function relativeLuminance(hex) {
  const components = hex
    .slice(1)
    .match(/.{2}/gu)
    .map(value => parseInt(value, 16) / 255)
    .map(value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2));
  return components[0] * 0.2126 + components[1] * 0.7152 + components[2] * 0.0722;
}

function updateContrastNote() {
  const foreground = relativeLuminance(foregroundInput.value);
  const background = relativeLuminance(backgroundInput.value);
  const ratio =
    (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  const darkOnLight = foreground < background;
  const warning = ratio < 4.5 || !darkOnLight;
  contrastNote.dataset.state = warning ? 'warning' : 'good';
  contrastNote.textContent = warning
    ? `Contrast is ${ratio.toFixed(1)}:1. Dark code on light backgrounds scans more reliably.`
    : 'Contrast is strong. Dark code on a light background scans most reliably.';
}

function updateTypeHelp() {
  const help = {
    qrcode: 'Standard QR · up to 106 UTF-8 bytes',
    microqrcode: 'Micro QR · compact symbol; capacity depends on content',
    code128: 'Code 128 · general-purpose barcode',
    code39: 'Code 39 · letters, digits, and a limited symbol set',
    ean13: 'EAN-13 · enter 12 digits or a valid 13-digit code',
    ean8: 'EAN-8 · enter 7 digits or a valid 8-digit code',
    upca: 'UPC-A · enter 11 digits or a valid 12-digit code',
  };
  limit.textContent = help[typeSelect.value] ?? 'Enter content for the selected code type.';
}

function hideGeneratedCode() {
  renderSequence += 1;
  generated = false;
  canvas.hidden = true;
  placeholder.hidden = false;
  downloadButton.disabled = true;
}

function paintStandardQr(matrix, requestedSize) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw a QR code.');
  const quietZone = 4;
  const moduleCount = matrix.length + quietZone * 2;
  canvas.width = requestedSize;
  canvas.height = requestedSize;
  context.imageSmoothingEnabled = false;
  context.fillStyle = backgroundInput.value;
  context.fillRect(0, 0, requestedSize, requestedSize);
  context.fillStyle = foregroundInput.value;
  for (let row = 0; row < matrix.length; row += 1) {
    for (let column = 0; column < matrix.length; column += 1) {
      if (!matrix[row][column]) continue;
      const left = Math.round(((column + quietZone) * requestedSize) / moduleCount);
      const top = Math.round(((row + quietZone) * requestedSize) / moduleCount);
      const right = Math.round(((column + quietZone + 1) * requestedSize) / moduleCount);
      const bottom = Math.round(((row + quietZone + 1) * requestedSize) / moduleCount);
      context.fillRect(left, top, right - left, bottom - top);
    }
  }
}

function loadBarcodeEngine() {
  if (window.bwipjs?.toCanvas) return Promise.resolve(window.bwipjs);
  if (barcodeEnginePromise) return barcodeEnginePromise;

  barcodeEnginePromise = (async () => {
    for (const url of BARCODE_ENGINE_URLS) {
      try {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = url;
          script.dataset.bwipJs = 'true';
          script.onload = () => {
            if (window.bwipjs?.toCanvas) resolve();
            else reject(new Error('The local barcode encoder could not be initialized.'));
          };
          script.onerror = () =>
            reject(new Error('The local barcode encoder could not be loaded.'));
          document.head.append(script);
        });
        return window.bwipjs;
      } catch {
        // A source dev server may not yet know about the generated /vendor route.
      }
    }
    throw new Error(
      'The local barcode encoder could not be loaded. Reinstall project dependencies and rebuild.',
    );
  })().catch(error => {
    barcodeEnginePromise = null;
    throw error;
  });
  return barcodeEnginePromise;
}

async function generateCode() {
  const sequence = ++renderSequence;
  const type = typeSelect.value;
  const content = input.value;
  if (!content.trim()) {
    hideGeneratedCode();
    setStatus(status, 'Enter content to make a code.', 'error');
    return;
  }
  if (barcodeTypes.has(type) && content.length > 250) {
    hideGeneratedCode();
    setStatus(status, 'Keep barcode content to 250 characters or fewer.', 'error');
    return;
  }

  try {
    const requestedSize = Number(sizeSelect.value);
    if (type === 'qrcode') {
      const matrix = encodeQr(content);
      if (sequence !== renderSequence) return;
      paintStandardQr(matrix, requestedSize);
    } else {
      setStatus(status, 'Preparing the local code encoder…');
      const encoder = await loadBarcodeEngine();
      if (sequence !== renderSequence) return;
      const isQr = type === 'microqrcode';
      const scale = Math.max(2, Math.round(requestedSize / (isQr ? 38 : 88)));
      encoder.toCanvas(canvas, {
        bcid: type,
        text: content,
        scale,
        padding: isQr ? 4 : 8,
        barcolor: foregroundInput.value.slice(1),
        backgroundcolor: backgroundInput.value.slice(1),
        includetext: barcodeTypes.has(type),
        textxalign: 'center',
      });
    }

    if (sequence !== renderSequence) return;
    canvas.hidden = false;
    canvas.setAttribute(
      'aria-label',
      `Generated ${typeSelect.options[typeSelect.selectedIndex].text} image`,
    );
    placeholder.hidden = true;
    generated = true;
    downloadButton.disabled = false;
    const byteCount = new TextEncoder().encode(content).length;
    setStatus(
      status,
      `${typeSelect.options[typeSelect.selectedIndex].text} ready · ${byteCount} UTF-8 bytes.`,
      'success',
    );
  } catch (error) {
    if (sequence !== renderSequence) return;
    hideGeneratedCode();
    setStatus(
      status,
      error instanceof Error ? error.message : String(error) || 'Could not generate this code.',
      'error',
    );
  }
}

function regenerateIfCurrent() {
  if (generated) void generateCode();
}

document.getElementById('generate-qr').addEventListener('click', () => {
  void generateCode();
});

input.addEventListener('input', hideGeneratedCode);
typeSelect.addEventListener('change', () => {
  updateTypeHelp();
  hideGeneratedCode();
});
sizeSelect.addEventListener('change', regenerateIfCurrent);
foregroundInput.addEventListener('input', () => {
  updateContrastNote();
  regenerateIfCurrent();
});
backgroundInput.addEventListener('input', () => {
  updateContrastNote();
  regenerateIfCurrent();
});
document.getElementById('load-qr-example').addEventListener('click', () => {
  typeSelect.value = 'qrcode';
  updateTypeHelp();
  input.value = 'https://example.com';
  void generateCode();
  input.focus();
});
document.getElementById('clear-qr').addEventListener('click', () => {
  input.value = '';
  hideGeneratedCode();
  setStatus(status, 'Input cleared.');
  input.focus();
});

downloadButton.addEventListener('click', () => {
  if (!generated) return;
  canvas.toBlob(blob => {
    if (!blob) {
      setStatus(status, 'The image could not be created. Try again.', 'error');
      return;
    }
    const type = typeSelect.value;
    const prefix =
      type === 'qrcode' ? 'qr-code' : type === 'microqrcode' ? 'micro-qr-code' : `${type}-barcode`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${prefix}.png`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(status, `Downloaded ${prefix}.png.`, 'success');
  }, 'image/png');
});

updateTypeHelp();
updateContrastNote();
