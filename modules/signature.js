// Mục 2.6: ký số và xác minh chữ ký RSA-PSS.
import { encoder, bytesToBase64, base64ToBytes } from "./utils.js";

// Chuẩn hóa các trường email trước khi ký/xác minh để hai phía dùng cùng dữ liệu.
export function makeSignedData(message) {
  return JSON.stringify({
    from: message.from,
    to: message.to,
    subject: message.subject,
    body: message.body
  });
}

export async function signEmail(message, signingPrivateKey) {
  const signature = await crypto.subtle.sign(
    { name: "RSA-PSS", saltLength: 32 },
    signingPrivateKey,
    encoder.encode(makeSignedData(message))
  );
  return bytesToBase64(new Uint8Array(signature));
}

export async function verifyEmailSignature(message, signatureBase64, trustedPublicKey) {
  return crypto.subtle.verify(
    { name: "RSA-PSS", saltLength: 32 },
    trustedPublicKey,
    base64ToBytes(signatureBase64),
    encoder.encode(makeSignedData(message))
  );
}
