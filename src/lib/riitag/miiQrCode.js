import crypto from 'node:crypto';
import Canvas from 'canvas';
import jsQR from 'jsqr';

// The key is the same on every console
const MII_KEY = Buffer.from('59fc817e6446ea6190347b20e9bdce52', 'hex');

const ID_OFFSET = 12;
const ID_SIZE = 8;
const TAG_SIZE = 16;
const MII_SIZE = 96;

const MAX_IMAGE_PIXELS = 24_000_000;
// Bigger photos are scaled down: searching them takes long and finds no more
const SEARCH_SIZES = [1000, 500];

/** Decrypts the content of a QR code, and returns the Mii as Base64 */
export function decodeMiiCode(code) {
  // Newer consoles and games append their own data, which isn't needed here
  if (code.length < MII_SIZE + TAG_SIZE) {
    throw new Error('This QR code does not contain a Mii.');
  }
  const id = code.subarray(0, ID_SIZE);
  const nonce = Buffer.concat([id, Buffer.alloc(4)]);

  // The console encrypts 96 bytes, but leaves the last 8 out of the code. They
  // are zeros, and part of the checksum, so it has to be calculated again.
  const counter = Buffer.from([2, ...nonce, 0, 0, 1]);
  const decipher = crypto.createDecipheriv('aes-128-ctr', MII_KEY, counter);
  const content = Buffer.concat([
    decipher.update(code.subarray(ID_SIZE, MII_SIZE)),
    Buffer.alloc(ID_SIZE),
  ]);

  const cipher = crypto.createCipheriv('aes-128-ccm', MII_KEY, nonce, {
    authTagLength: TAG_SIZE,
  });
  cipher.update(content);
  cipher.final();
  const tag = code.subarray(MII_SIZE, MII_SIZE + TAG_SIZE);
  if (!cipher.getAuthTag().equals(tag)) {
    throw new Error('This QR code does not contain a Mii.');
  }

  return Buffer.concat([
    content.subarray(0, ID_OFFSET),
    id,
    content.subarray(ID_OFFSET, MII_SIZE - ID_SIZE),
  ]).toString('base64');
}

/** Reads the size from the header, as decoding a huge image fills the memory */
function countPixels(jpeg) {
  let at = 2;
  while (at + 9 <= jpeg.length && jpeg[at] === 0xff) {
    const marker = jpeg[at + 1];
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      ![0xc4, 0xc8, 0xcc].includes(marker)
    ) {
      return jpeg.readUInt16BE(at + 5) * jpeg.readUInt16BE(at + 7);
    }
    at += marker === 0xff ? 1 : 2 + jpeg.readUInt16BE(at + 2);
  }
  throw new Error('This is not a JPEG image.');
}

/** Finds the QR code in a JPEG image, and returns the Mii in it as Base64 */
export async function getMiiFromQrImage(data) {
  if (countPixels(data) > MAX_IMAGE_PIXELS) {
    throw new Error('The image is too big.');
  }

  const image = await Canvas.loadImage(data);
  for (const size of SEARCH_SIZES) {
    const scale = Math.min(1, size / Math.max(image.width, image.height));
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const context = Canvas.createCanvas(width, height).getContext('2d');
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height);
    const code = jsQR(pixels.data, width, height);
    if (code) {
      return decodeMiiCode(Buffer.from(code.binaryData));
    }
  }
  throw new Error('No QR code found.');
}
