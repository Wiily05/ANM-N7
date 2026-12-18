// Tiện ích mã hóa cơ bản, chuyển đổi PEM/Base64/Hex, tính vân tay khóa và kiểm tra định dạng email.

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email) {
  return typeof email === 'string' && EMAIL_REGEX.test(email.trim());
}

export function utf8ToBytes(str) {
  return new TextEncoder().encode(str);
}

export function bytesToUtf8(bytes) {
  return new TextDecoder().decode(bytes);
}

export function bytesToBase64(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < arr.length; i += chunkSize) {
    binary += String.fromCharCode(...arr.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToBytes(b64) {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToHex(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
}

export function pemFromBytes(bytes, label = 'PUBLIC KEY') {
  const b64 = bytesToBase64(bytes);
  const lines = b64.match(/.{1,64}/g) || [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`;
}

export function bytesFromPem(pem, label = 'PUBLIC KEY') {
  if (typeof pem !== 'string' || !pem.trim()) {
    throw new Error(`Chuỗi PEM (${label}) không hợp lệ hoặc trống.`);
  }
  const beginMarker = `-----BEGIN ${label}-----`;
  const endMarker = `-----END ${label}-----`;
  let body = pem.trim();
  if (body.includes(beginMarker) && body.includes(endMarker)) {
    body = body.slice(body.indexOf(beginMarker) + beginMarker.length, body.indexOf(endMarker));
  } else {
    body = body.replace(/-----BEGIN [^-]+-----/g, '').replace(/-----END [^-]+-----/g, '');
  }
  return base64ToBytes(body);
}

export async function sha256Bytes(data) {
  const input = typeof data === 'string' ? utf8ToBytes(data) : data;
  const hashBuf = await crypto.subtle.digest('SHA-256', input);
  return new Uint8Array(hashBuf);
}

export async function sha256Hex(data) {
  const hash = await sha256Bytes(data);
  return bytesToHex(hash);
}

export async function computeKeyFingerprint(pemOrBytes, bytePairs = 12) {
  const bytes = typeof pemOrBytes === 'string' ? bytesFromPem(pemOrBytes, 'PUBLIC KEY') : pemOrBytes;
  const hash = await sha256Bytes(bytes);
  const pairs = [];
  const count = Math.min(bytePairs, hash.length);
  for (let i = 0; i < count; i++) {
    pairs.push(hash[i].toString(16).padStart(2, '0').toUpperCase());
  }
  return pairs.join(':');
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function getInitials(nameOrEmail) {
  const clean = (nameOrEmail || '?').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[words.length - 1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}
