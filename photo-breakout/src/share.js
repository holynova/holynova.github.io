import {downloadBlob} from './download.js';
import {getLang, t} from './i18n.js';

const url = document.querySelector('link[rel=canonical]').href;
const card = {
  url,
  brand: '#294b35',
  qr: new URL('../share-qr.png', import.meta.url).href,
};
function cardText() {
  return {
    title: t('cardTitle'),
    description: t('cardDescription'),
    heading: t('cardHeading'),
    scan: t('scanToOpen'),
    steps: [
      {image: 'snow.jpg', title: t('cardStep1Title'), lines: [t('cardStep1Line1'), t('cardStep1Line2')]},
      {image: 'guide-mask.webp', title: t('cardStep2Title'), lines: [t('cardStep2Line1'), t('cardStep2Line2')]},
      {image: 'guide-result.webp', title: t('cardStep3Title'), lines: [t('cardStep3Line1'), t('cardStep3Line2')]},
    ],
  };
}
const dialog = document.getElementById('share-dialog');
const canvas = dialog.querySelector('canvas');
const download = dialog.querySelector('[data-share=download]');
const native = dialog.querySelector('[data-share=native]');
const input = dialog.querySelector('input');
const status = dialog.querySelector('[role=status]');
let blob;
let blobLang;
let pending;
input.value = card.url;

function track(event) {
  window.umami?.track?.(event, {scope: 'site', format: 'png'});
}
function text(ctx, value, size, weight, color, x, y) {
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(value, x, y);
}
async function loadImage(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}
async function makeCard() {
  const copy = cardText();
  const [qr, pictures] = await Promise.all([
    loadImage(card.qr),
    Promise.all(copy.steps.map(step => loadImage(new URL('../sample/' + step.image, import.meta.url)))),
    document.fonts.ready,
  ]);
  const ctx = canvas.getContext('2d');
  const ink = '#203126';
  const muted = '#4f6254';
  ctx.fillStyle = '#e8eee4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fffef9';
  ctx.fillRect(36, 36, 1008, 1088);
  ctx.fillStyle = card.brand;
  ctx.fillRect(36, 36, 1008, 238);

  text(ctx, copy.title, 102, 760, '#fffef9', 76, 161);
  text(ctx, copy.description, 42, 620, '#e7f0df', 81, 226);
  text(ctx, copy.heading, 40, 720, ink, 76, 346);

  const imageSize = 288;
  for (const [index, step] of copy.steps.entries()) {
    const x = 76 + index * 320;
    ctx.drawImage(pictures[index], x, 382, imageSize, imageSize);
    text(ctx, step.title, 34, 700, ink, x, 729);
    for (const [line, label] of step.lines.entries()) {
      text(ctx, label, 26, 450, muted, x, 779 + line * 35);
    }
  }

  ctx.fillStyle = '#e4eddf';
  ctx.fillRect(36, 854, 1008, 270);
  text(ctx, copy.scan, 44, 720, ink, 76, 965);
  text(ctx, card.url, 31, 500, muted, 76, 1025);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, 758, 875, 228, 228);
  const output = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!output) throw new Error('Could not render share card');
  return output;
}

export async function openShare() {
  dialog.showModal();
  track('share_card_open');
  if (blob && blobLang === getLang()) {
    status.textContent = '';
    return;
  }
  blob = undefined;
  canvas.hidden = true;
  download.disabled = true;
  native.hidden = true;
  status.textContent = t('cardGenerating');
  try {
    const lang = getLang();
    if (!pending || pending.lang !== lang) pending = {lang, promise: makeCard()};
    blob = await pending.promise;
    blobLang = pending.lang;
    canvas.hidden = false;
    download.disabled = false;
    const file = new File([blob], t('shareFilename'), {type: 'image/png'});
    native.hidden = !(navigator.share && navigator.canShare?.({files: [file]}));
    status.textContent = '';
  } catch {
    pending = undefined;
    status.textContent = t('cardFailed');
  }
}

dialog.addEventListener('click', async event => {
  if (event.target === dialog) {
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    return;
  }
  switch (event.target.closest('[data-share]')?.dataset.share) {
    case 'download':
      if (!blob) return;
      downloadBlob(blob, t('shareFilename'));
      track('share_card_download');
      status.textContent = t('cardDownloaded');
      break;
    case 'copy':
      try {
        await navigator.clipboard.writeText(card.url);
        track('share_link_copy');
        status.textContent = t('linkCopied');
      } catch {
        input.focus();
        input.select();
        status.textContent = t('copySelected');
      }
      break;
    case 'native':
      if (!blob) return;
      try {
        await navigator.share({title: t('cardTitle'), text: t('cardDescription'), url: card.url, files: [new File([blob], t('shareFilename'), {type: 'image/png'})]});
        track('share_card_native');
        status.textContent = t('shared');
      } catch (error) {
        if (error.name !== 'AbortError') status.textContent = t('shareFallback');
      }
      break;
  }
});
