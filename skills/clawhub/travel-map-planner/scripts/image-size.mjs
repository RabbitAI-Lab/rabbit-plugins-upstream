// 图片尺寸：纯 JS 严格头解析，零依赖、跨平台、只读前几十字节。
// 为什么必须多格式：高德 CDN 会返回 PNG（实测 1edd67cf… 是 665×374 的 PNG，412KB）。
// 旧实现只认 JPEG 却对 PNG 字节流照扫 FF C0/C2，扫进 zlib 像素流撞出 56959×60119 这种乱数。
const MAX_DIM = 16384;
const ok = (w, h) => (Number.isInteger(w) && Number.isInteger(h) && w >= 1 && h >= 1 && w <= MAX_DIM && h <= MAX_DIM) ? { w, h } : null;

function png(b) {
  if (b.length < 24) return null;
  if (b.readUInt32BE(0) !== 0x89504e47 || b.readUInt32BE(4) !== 0x0d0a1a0a) return null;
  if (b.toString("ascii", 12, 16) !== "IHDR") return null;
  return ok(b.readUInt32BE(16), b.readUInt32BE(20));
}

function gif(b) {
  if (b.length < 10) return null;
  const sig = b.toString("ascii", 0, 6);
  if (sig !== "GIF87a" && sig !== "GIF89a") return null;
  return ok(b.readUInt16LE(6), b.readUInt16LE(8));
}

function webp(b) {
  if (b.length < 30) return null;
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") return null;
  const fmt = b.toString("ascii", 12, 16);
  if (fmt === "VP8 ") {
    // 有损：起始码 9d 01 2a 后跟 14 位宽高
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    return ok(b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff);
  }
  if (fmt === "VP8L") {
    if (b[20] !== 0x2f) return null;
    const bits = b.readUInt32LE(21);
    return ok((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1);
  }
  if (fmt === "VP8X") {
    const w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
    const h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
    return ok(w, h);
  }
  return null;
}

function jpeg(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 8 < b.length) {
    // 段间只允许 0xFF 填充；出现非 0xFF 说明段长已失步，不再重扫（重扫就会撞进熵区）
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }             // 连续 0xFF 填充
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    if (m === 0xda || m === 0xd9) return null;     // SOS 进入熵区 / EOI 结束，都不再扫
    const len = b.readUInt16BE(i + 2);
    if (len < 2) return null;
    // SOF0..SOF3（排除 C4 DHT / C8 JPG / CC DAC）；段长须容得下精度+宽高
    if (m >= 0xc0 && m <= 0xc3) {
      if (len < 7) return null;
      const precision = b[i + 4];
      if (precision !== 8 && precision !== 12) return null;
      return ok(b.readUInt16BE(i + 7), b.readUInt16BE(i + 5));
    }
    i += 2 + len;
  }
  return null;
}

// 返回 {w,h} 或 null（未知）。未知绝不猜、绝不当大值用。
export function imageSize(buf) {
  // 各格式自判所需长度（GIF 最小 10 字节即含宽高），全局不设粗守卫
  if (!buf || buf.length < 4) return null;
  return png(buf) || gif(buf) || webp(buf) || jpeg(buf);
}

export function imageFormat(buf) {
  if (!buf || buf.length < 6) return null;
  if (buf.length >= 8 && buf.readUInt32BE(0) === 0x89504e47) return "png";
  const s = buf.toString("ascii", 0, 6);
  if (s === "GIF87a" || s === "GIF89a") return "gif";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (buf[0] === 0xff && buf[1] === 0xd8) return "jpeg";
  return null;
}