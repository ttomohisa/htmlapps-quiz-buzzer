'use strict';
const assert = require('node:assert/strict');
const { builds, offer, enterName, connected, openRound, fits } = require('./quiz-browser.cjs');

// Replace only the camera source. Actual QR graphics go through a MediaStream,
// the video element, the embedded jsQR decoder and the normal signaling code.
function virtualCamera() {
  Object.defineProperty(window, 'BarcodeDetector', { value: undefined });
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 640, 480);
  navigator.mediaDevices.enumerateDevices = async () => [];
  navigator.mediaDevices.getUserMedia = async ({ video, audio }) => {
    if (!video || audio) throw new Error('Expected video only');
    const stream = canvas.captureStream(15);
    window.testTrack = stream.getVideoTracks()[0];
    return stream;
  };
  window.showFrame = async svg => {
    const image = new Image();
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await image.decode();
    ctx.fillRect(0, 0, 640, 480);
    ctx.drawImage(image, 110, 30, 420, 420);
  };
}

async function scan(sender, side, receiver) {
  const target = side === 'host' ? 'join' : 'host';
  await receiver.waitForFunction(() => window.testTrack?.readyState === 'live');
  await receiver.waitForSelector('[data-scan-video="' + target + '"]');
  const seen = new Set();
  let total = 0;
  const end = Date.now() + 24000;
  while (Date.now() < end && !await receiver.evaluate(() => window.testTrack.readyState === 'ended')) {
    const frame = await sender.evaluate(side => {
      const src = document.querySelector('[data-qr="' + side + '"] svg');
      if (!src) return null;
      const copy = src.cloneNode(true);
      copy.setAttribute('width', '420');
      copy.setAttribute('height', '420');
      const page = document.querySelector('[data-qr-progress="' + side + '"]').textContent;
      return { svg: new XMLSerializer().serializeToString(copy), page };
    }, side);
    if (!frame) break;
    const [index, count] = frame.page.split('/').map(Number);
    total = count;
    seen.add(index);
    await receiver.evaluate(svg => window.showFrame(svg), frame.svg);
    // Wait for a frame to cross the scanner's 180 ms decode throttle.
    await receiver.waitForFunction(() => window.testTrack.readyState === 'ended',
      null, { timeout: 310 }).catch(e => { if (e.name !== 'TimeoutError') throw e; });
  }
  assert.ok(total > 1 && seen.size === total, side + ' QR sequence');
  await receiver.waitForFunction(() => window.testTrack.readyState === 'ended', null, { timeout: 1500 });
  console.log('Decoded ' + total + ' rendered ' + side + ' QR frames and released video');
}

async function qrPair(visit, url) {
  const host = await visit({ init: virtualCamera, url });
  const phone = await visit({ width: 390, height: 844, init: virtualCamera, url: url || builds[1] });
  await offer(host);
  await enterName(phone, 'こはる', false);
  await fits(phone, 'camera');
  await scan(host, 'host', phone);
  await phone.waitForSelector('[data-join-prepare]');
  await host.click('[data-action="host-scan-answer"]');
  await phone.click('[data-action="join-create-answer"]');
  await phone.waitForSelector('[data-qr="join"] svg');
  await scan(phone, 'join', host);
  await connected(host, phone);
  await openRound(host, phone);
  await phone.tap('#buzzer');
  await host.waitForSelector('#judgeCorrect');
  assert.equal(await host.textContent('#result'), 'こはる');
  await host.close();
  await phone.close();
}

module.exports = { qrPair, virtualCamera };
