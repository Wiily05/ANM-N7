// Mục 2.8: Đóng gói, trao đổi, giải mã và xác minh email (tương thích mail.js gốc).
import { decryptHybrid, encryptHybrid } from './encryption.js';
import { computeEmailDigestHex, signEmail, verifyEmailSignature } from './signature.js';
import { bytesFromPem, validateEmail } from './utils.js';

export async function createMailPackage(message, recipientPublicPem, senderSigningPrivateKey) {
  // Quy trình Sign-then-Encrypt: ký nội dung trước, sau đó mã hóa cả nội dung và chữ ký.
  const timestamp = message.timestamp || new Date().toISOString();
  const normalizedMsg = { ...message, timestamp };
  const signature = senderSigningPrivateKey
    ? await signEmail(normalizedMsg, senderSigningPrivateKey)
    : null;
  return encryptHybrid({ ...normalizedMsg, signature }, recipientPublicPem);
}

export async function receiveMailPackage(packageText, recipientPrivateKey, trustedSenderPublicPem) {
  const payload = typeof packageText === 'string' ? parseMailInput(packageText) : packageText;
  const message = await decryptHybrid(payload, recipientPrivateKey, validateEmail);

  if (
    !message ||
    typeof message.from !== 'string' ||
    typeof message.to !== 'string' ||
    typeof message.subject !== 'string' ||
    typeof message.body !== 'string' ||
    !validateEmail(message.to) ||
    message.to.toLowerCase() !== String(payload.recipient || '').toLowerCase()
  ) {
    throw new Error('Nội dung thư sau giải mã không hợp lệ hoặc người nhận không khớp metadata.');
  }

  if (typeof message.signature !== 'string' || !message.signature) {
    return { message, verified: false, reason: 'Thư không có chữ ký số.' };
  }

  if (!trustedSenderPublicPem) {
    return { message, verified: false, reason: 'Thiếu khóa công khai của người gửi để xác minh.' };
  }

  const trustedSigningKey = await crypto.subtle.importKey(
    'spki',
    bytesFromPem(trustedSenderPublicPem, 'PUBLIC KEY'),
    { name: 'RSA-PSS', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const verified = await verifyEmailSignature(message, message.signature, trustedSigningKey);
  return { message, verified };
}

/**
 * Thực thi quy trình giải mã & xác minh chi tiết từng bước cho Inspector UI.
 */
export async function inspectAndDecryptMail(packageInput, recipientOaepPrivateKey, resolveSenderKey) {
  const steps = {
    unwrapKey: { status: 'pending', detail: 'Đang chờ giải mã khóa phiên RSA-OAEP' },
    decryptBody: { status: 'pending', detail: 'Đang chờ giải mã AES-256-GCM' },
    hashMatch: { status: 'pending', detail: 'Đang chờ tính hàm băm SHA-256' },
    verifySig: { status: 'pending', detail: 'Đang chờ xác minh chữ ký RSA-PSS' },
  };

  let payload;
  try {
    payload = typeof packageInput === 'string' ? parseMailInput(packageInput) : packageInput;
  } catch (err) {
    return {
      ok: false,
      error: err.message || 'Không thể phân tích cú pháp gói email.',
      steps,
    };
  }

  // Trường hợp thư thuần chưa mã hóa (demo / cảnh báo bảo mật)
  if (payload && payload.unencrypted === true) {
    return {
      ok: true,
      encrypted: false,
      payload,
      message: {
        from: payload.from,
        fromName: payload.fromName,
        to: payload.to,
        subject: payload.subject,
        body: payload.body,
        timestamp: payload.timestamp,
        attachments: payload.attachments || [],
        signature: payload.signature || null,
      },
      verified: false,
      missingKey: false,
      unencrypted: true,
      digestHex: await computeEmailDigestHex(payload),
      steps: {
        unwrapKey: { status: 'error', detail: 'Thư không sử dụng RSA-OAEP (gửi dạng văn bản rõ)' },
        decryptBody: { status: 'error', detail: 'Nội dung không được mã hóa AES-256-GCM' },
        hashMatch: { status: 'error', detail: 'Không thể đảm bảo toàn vẹn qua AEAD' },
        verifySig: { status: 'error', detail: 'Chữ ký số không hợp lệ hoặc bị giả mạo' },
      },
    };
  }

  if (!recipientOaepPrivateKey) {
    return {
      ok: false,
      error: 'Kho khóa riêng đang bị khóa. Vui lòng nhập mật khẩu mở khóa riêng cục bộ.',
      steps,
    };
  }

  let message;
  try {
    message = await decryptHybrid(payload, recipientOaepPrivateKey, validateEmail);
    steps.unwrapKey = { status: 'ok', detail: 'RSA-OAEP bằng khóa riêng của bạn' };
    steps.decryptBody = { status: 'ok', detail: 'AES-256-GCM, thẻ xác thực (Auth Tag & AAD) khớp' };
  } catch (err) {
    const msg = err.message || 'Giải mã thất bại.';
    if (msg.includes('RSA-OAEP')) {
      steps.unwrapKey = { status: 'error', detail: msg };
    } else {
      steps.unwrapKey = { status: 'ok', detail: 'RSA-OAEP giải mã khóa phiên thành công' };
      steps.decryptBody = { status: 'error', detail: msg };
    }
    return {
      ok: false,
      error: msg,
      payload,
      steps,
    };
  }

  if (
    !message ||
    typeof message.from !== 'string' ||
    typeof message.to !== 'string' ||
    typeof message.subject !== 'string' ||
    typeof message.body !== 'string' ||
    !validateEmail(message.to) ||
    message.to.toLowerCase() !== String(payload.recipient || '').toLowerCase()
  ) {
    steps.decryptBody = {
      status: 'error',
      detail: 'Nội dung thư sau giải mã không khớp metadata người nhận (to !== recipient).',
    };
    return {
      ok: false,
      error: 'Nội dung thư sau giải mã không hợp lệ hoặc người nhận không khớp metadata.',
      payload,
      steps,
    };
  }

  const digestHex = await computeEmailDigestHex(message);
  const senderEmail = message.from.toLowerCase();
  const senderContact = resolveSenderKey ? resolveSenderKey(senderEmail) : null;

  if (!message.signature) {
    steps.hashMatch = { status: 'warning', detail: `SHA-256: ${digestHex.slice(0, 16)}... (chưa ký số)` };
    steps.verifySig = { status: 'warning', detail: 'Người gửi không đính kèm chữ ký số RSA-PSS' };
    return {
      ok: true,
      encrypted: true,
      payload,
      message,
      digestHex,
      verified: false,
      missingKey: false,
      steps,
    };
  }

  if (!senderContact || !senderContact.sigPublicPem) {
    steps.hashMatch = { status: 'warning', detail: `SHA-256: ${digestHex.slice(0, 16)}...` };
    steps.verifySig = {
      status: 'warning',
      detail: `Thiếu khóa công khai của ${senderEmail} để xác minh chữ ký`,
    };
    return {
      ok: true,
      encrypted: true,
      payload,
      message,
      digestHex,
      verified: false,
      missingKey: true,
      steps,
    };
  }

  try {
    const trustedSigningKey = await crypto.subtle.importKey(
      'spki',
      bytesFromPem(senderContact.sigPublicPem, 'PUBLIC KEY'),
      { name: 'RSA-PSS', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const verified = await verifyEmailSignature(message, message.signature, trustedSigningKey);
    if (verified) {
      const trustedLabel =
        senderContact.trust === 'trusted'
          ? `RSA-PSS khớp khóa tin cậy của ${senderContact.name}`
          : `RSA-PSS khớp khóa của ${senderContact.name} (chưa xác nhận tin cậy)`;
      steps.hashMatch = { status: 'ok', detail: 'SHA-256 trùng khớp hoàn toàn với bản gốc đã ký' };
      steps.verifySig = {
        status: senderContact.trust === 'trusted' ? 'ok' : 'warning',
        detail: trustedLabel,
      };
      return {
        ok: true,
        encrypted: true,
        payload,
        message,
        digestHex,
        verified: true,
        untrustedContact: senderContact.trust !== 'trusted',
        senderContact,
        missingKey: false,
        steps,
      };
    } else {
      steps.hashMatch = { status: 'error', detail: 'SHA-256 không khớp với chữ ký đính kèm' };
      steps.verifySig = { status: 'error', detail: 'Chữ ký RSA-PSS KHÔNG HỢP LỆ (nội dung hoặc khóa sai)' };
      return {
        ok: true,
        encrypted: true,
        payload,
        message,
        digestHex,
        verified: false,
        senderContact,
        missingKey: false,
        steps,
      };
    }
  } catch (err) {
    steps.hashMatch = { status: 'error', detail: 'Lỗi kiểm tra hàm băm SHA-256' };
    steps.verifySig = { status: 'error', detail: err.message || 'Lỗi xác minh khóa RSA-PSS' };
    return {
      ok: true,
      encrypted: true,
      payload,
      message,
      digestHex,
      verified: false,
      senderContact,
      missingKey: false,
      steps,
    };
  }
}

export function formatPackageAsArmor(pkg) {
  const jsonB64 = btoa(unescape(encodeURIComponent(JSON.stringify(pkg))));
  const lines = jsonB64.match(/.{1,68}/g) || [];
  return [
    '-----BEGIN ANM-N7 HYBRID MESSAGE-----',
    `Sender: ${pkg.sender || 'unknown'} (Fingerprint: ${pkg.senderFingerprint || 'N/A'})`,
    `Recipient: ${pkg.recipient || 'unknown'}`,
    `Alg-Key: ${pkg.algKey || 'RSA-OAEP-256'} | Alg-Body: ${pkg.algBody || 'AES-256-GCM'} | Sig: ${pkg.algSig || 'RSA-PSS-SHA256'}`,
    '',
    ...lines,
    '-----END ANM-N7 HYBRID MESSAGE-----',
  ].join('\n');
}

export function parseMailInput(text) {
  const raw = (text || '').trim();
  if (!raw) throw new Error('Dữ liệu đầu vào đang trống.');

  if (raw.startsWith('{')) {
    return JSON.parse(raw);
  }

  const begin = '-----BEGIN ANM-N7 HYBRID MESSAGE-----';
  const end = '-----END ANM-N7 HYBRID MESSAGE-----';
  if (raw.includes(begin) && raw.includes(end)) {
    const inner = raw.slice(raw.indexOf(begin) + begin.length, raw.indexOf(end)).trim();
    const lines = inner.split(/\r?\n/);
    // Bỏ phần header (Sender:, Recipient:, Alg-Key:) tới dòng trống hoặc base64 thuần
    const bodyStartIdx = lines.findIndex((l) => l.trim() === '');
    const payloadLines = bodyStartIdx >= 0 ? lines.slice(bodyStartIdx + 1) : lines.filter((l) => !l.includes(': '));
    const b64 = payloadLines.join('').trim();
    const jsonText = decodeURIComponent(escape(atob(b64)));
    return JSON.parse(jsonText);
  }

  throw new Error('Định dạng không hỗ trợ. Vui lòng cung cấp gói JSON hoặc khối -----BEGIN ANM-N7 HYBRID MESSAGE-----.');
}
