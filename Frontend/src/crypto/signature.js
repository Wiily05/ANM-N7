// Mục 2.6: Chuẩn hóa dữ liệu email, băm SHA-256 và tạo/xác minh chữ ký số RSA-PSS.
import { base64ToBytes, bytesToBase64, sha256Hex, utf8ToBytes } from './utils.js';

export function canonicalizeEmailPayload(message) {
  const attachmentsNormalized = Array.isArray(message.attachments)
    ? message.attachments.map((att) => ({
        name: String(att.name || ''),
        size: Number(att.size || 0),
        type: String(att.type || ''),
        dataBase64: String(att.dataBase64 || ''),
      }))
    : [];

  return JSON.stringify({
    from: String(message.from || '').trim().toLowerCase(),
    to: String(message.to || '').trim().toLowerCase(),
    subject: String(message.subject || ''),
    body: String(message.body || ''),
    timestamp: String(message.timestamp || ''),
    attachments: attachmentsNormalized,
  });
}

export async function computeEmailDigestHex(message) {
  const canonical = canonicalizeEmailPayload(message);
  return sha256Hex(canonical);
}

export async function signEmail(message, senderSigningPrivateKey) {
  const canonicalBytes = utf8ToBytes(canonicalizeEmailPayload(message));
  const signatureBuffer = await crypto.subtle.sign(
    {
      name: 'RSA-PSS',
      saltLength: 32,
    },
    senderSigningPrivateKey,
    canonicalBytes
  );
  return bytesToBase64(new Uint8Array(signatureBuffer));
}

export async function verifyEmailSignature(message, signatureB64, trustedSigningPublicKey) {
  const canonicalBytes = utf8ToBytes(canonicalizeEmailPayload(message));
  const signatureBytes = base64ToBytes(signatureB64);
  return crypto.subtle.verify(
    {
      name: 'RSA-PSS',
      saltLength: 32,
    },
    trustedSigningPublicKey,
    signatureBytes,
    canonicalBytes
  );
}
