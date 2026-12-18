// Mục 2.8: đóng gói, trao đổi, giải mã và xác minh email.
import { encryptHybrid, decryptHybrid } from "./encryption.js";
import { signEmail, verifyEmailSignature } from "./signature.js";
import { bytesFromPem, validateEmail } from "./utils.js";

export async function createMailPackage(message, recipientPublicPem, senderSigningPrivateKey) {
  // Quy trình Sign-then-Encrypt: ký nội dung trước, sau đó mã hóa cả nội dung và chữ ký.
  const signature = await signEmail(message, senderSigningPrivateKey);
  return encryptHybrid({ ...message, signature }, recipientPublicPem);
}

export async function receiveMailPackage(packageText, recipientPrivateKey, trustedSenderPublicPem) {
  const payload = typeof packageText === "string" ? JSON.parse(packageText) : packageText;
  const message = await decryptHybrid(payload, recipientPrivateKey, validateEmail);
  if (!message || typeof message.signature !== "string" || typeof message.from !== "string" ||
      typeof message.to !== "string" || typeof message.subject !== "string" || typeof message.body !== "string" ||
      !validateEmail(message.to) || message.to.toLowerCase() !== payload.recipient.toLowerCase()) {
    throw new Error("Nội dung thư sau giải mã không hợp lệ hoặc người nhận không khớp metadata.");
  }
  const trustedSigningKey = await crypto.subtle.importKey(
    "spki", bytesFromPem(trustedSenderPublicPem, "PUBLIC KEY"),
    { name: "RSA-PSS", hash: "SHA-256" }, false, ["verify"]
  );
  const verified = await verifyEmailSignature(message, message.signature, trustedSigningKey);
  return { message, verified };
}
