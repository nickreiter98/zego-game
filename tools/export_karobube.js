// Rendert den handgezeichneten Karo-Buben aus der Prototyp-Seite als PNG.
// Aufruf: node tools/export_karobube.js
const fs = require("fs"), path = require("path"), zlib = require("zlib"), vm = require("vm");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "prototype/karobube_original.html"), "utf8");
const script = html.slice(html.indexOf("<script>") + 8, html.indexOf("</script>"));

const W = 160, H = 300, pixels = Buffer.alloc(W * H * 4);
const ctx = {
  fillStyle: "",
  fillRect(x, y) {
    const n = parseInt(this.fillStyle.slice(1), 16);
    pixels.set([n >> 16, (n >> 8) & 255, n & 255, 255], (y * W + x) * 4);
  },
  clearRect(x, y) { pixels.fill(0, (y * W + x) * 4, (y * W + x) * 4 + 4); },
};
vm.runInNewContext(script, { document: { getElementById: () => ({ getContext: () => ctx }) } });

const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function chunk(kind, body) {
  const data = Buffer.concat([Buffer.from(kind), body]), head = Buffer.alloc(4), tail = Buffer.alloc(4);
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  head.writeUInt32BE(body.length);
  tail.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([head, data, tail]);
}
const header = Buffer.alloc(13);
header.writeUInt32BE(W, 0);
header.writeUInt32BE(H, 4);
header.set([8, 6], 8);
const raw = Buffer.concat(Array.from({ length: H }, (_, y) => Buffer.concat([Buffer.from([0]), pixels.subarray(y * W * 4, (y + 1) * W * 4)])));
fs.writeFileSync(path.join(root, "assets/pixel_cards/KaroBube.png"), Buffer.concat([
  Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", header), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
]));
console.log("KaroBube.png exportiert");
