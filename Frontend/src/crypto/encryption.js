// Mục 2.7: Mã hóa lai AES-256-GCM (với Nonce 96-bit, AAD, Auth Tag) và bọc khóa bằng RSA-OAEP.
import { base64ToBytes, bytesFromPem, bytesToBase64, bytesToUtf8, utf8ToBytes } from './utils.js';

export function buildAadString(meta) {
  return JSON.stringify({
    version: meta.version || '1.0',
    format: meta.format || 'ANM-N7-HYBRID',
    sender: String(meta.sender || '').trim().toLowerCase(),
    recipient: String(meta.recipient || '').trim().toLowerCase(),
    timestamp: String(meta.timestamp || ''),
    algKey: meta.algKey || 'RSA-OAEP-256',
    algBody: meta.algBody || 'AES-256-GCM',
    algSig: meta.algSig || 'RSA-PSS-SHA256',
  });
}

export async function encryptHybrid(plainPayload, recipientPublicPem) {
  // 1. Sinh khóa phiên AES-256 ngẫu nhiên cho email hiện tại
  const aesKey = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );

  // 2. Sinh Nonce 96-bit (12 bytes) duy nhất
  const nonce = crypto.getRandomValues(new Uint8Array(12));

  // 3. Tạo AAD để xác thực metadata
  const timestamp = plainPayload.timestamp || new Date().toISOString();
  const metadata = {
    version: '1.0',
    format: 'ANM-N7-HYBRID',
    sender: String(plainPayload.from || '').trim().toLowerCase(),
    recipient: String(plainPayload.to || '').trim().toLowerCase(),
    timestamp,
    algKey: 'RSA-OAEP-256',
    algBody: 'AES-256-GCM',
    algSig: plainPayload.signature ? 'RSA-PSS-SHA256' : 'NONE',
  };
  const aadBytes = utf8ToBytes(buildAadString(metadata));

  // 4. Mã hóa nội dung + chữ ký số bằng AES-256-GCM
  const plaintextBytes = utf8ToBytes(JSON.stringify({ ...plainPayload, timestamp }));
  const encryptedBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: nonce,
      additionalData: aadBytes,
      tagLength: 128,
    },
    aesKey,
    plaintextBytes
  );

  const encryptedBytes = new Uint8Array(encryptedBuffer);
  // 16 byte cuối là Authentication Tag trong Web Crypto AES-GCM
  const cipherOnly = encryptedBytes.slice(0, encryptedBytes.length - 16);
  const authTag = encryptedBytes.slice(encryptedBytes.length - 16);

  // 5. Bọc khóa AES-256 bằng khóa công khai RSA-OAEP của người nhận
  const rawAesKey = await crypto.subtle.exportKey('raw', aesKey);
  const recipientRsaKey = await crypto.subtle.importKey(
    'spki',
    bytesFromPem(recipientPublicPem, 'PUBLIC KEY'),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );
  const wrappedKeyBuf = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    recipientRsaKey,
    rawAesKey
  );

  return {
    ...metadata,
    senderFingerprint: plainPayload.senderFingerprint || '',
    encryptedKey: bytesToBase64(new Uint8Array(wrappedKeyBuf)),
    nonce: bytesToBase64(nonce),
    ciphertext: bytesToBase64(cipherOnly),
    authTag: bytesToBase64(authTag),
  };
}

export async function decryptHybrid(payload, recipientPrivateKey, validateEmailFn) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Gói dữ liệu email không phải JSON hợp lệ.');
  }
  if (!payload.encryptedKey || !payload.nonce || !payload.ciphertext || !payload.authTag) {
    throw new Error('Gói email thiếu thành phần mật mã bắt buộc (encryptedKey, nonce, ciphertext, authTag).');
  }
  if (validateEmailFn && (!payload.recipient || !validateEmailFn(payload.recipient))) {
    throw new Error('Metadata người nhận trong gói email không hợp lệ.');
  }

  // 1. Giải mã khóa phiên AES bằng RSA-OAEP
  let rawAesKey;
  try {
    rawAesKey = await crypto.subtle.decrypt(
      { name: 'RSA-OAEP' },
      recipientPrivateKey,
      base64ToBytes(payload.encryptedKey)
    );
  } catch {
    throw new Error('Không thể giải mã khóa phiên AES bằng khóa riêng RSA-OAEP hiện tại (sai khóa người nhận).');
  }

  const aesKey = await crypto.subtle.importKey(
    'raw',
    rawAesKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  // 2. Ghép lại ciphertext || authTag và xác thực AAD khi giải mã AES-256-GCM
  const cipherBytes = base64ToBytes(payload.ciphertext);
  const tagBytes = base64ToBytes(payload.authTag);
  const combined = new Uint8Array(cipherBytes.length + tagBytes.length);
  combined.set(cipherBytes, 0);
  combined.set(tagBytes, cipherBytes.length);

  const aadBytes = utf8ToBytes(buildAadString(payload));
  let decryptedBuf;
  try {
    decryptedBuf = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: base64ToBytes(payload.nonce),
        additionalData: aadBytes,
        tagLength: 128,
      },
      aesKey,
      combined
    );
  } catch {
    throw new Error('Xác thực AES-256-GCM thất bại: bản mã, nonce, authTag hoặc metadata AAD đã bị chỉnh sửa.');
  }

  const plaintext = bytesToUtf8(new Uint8Array(decryptedBuf));
  return JSON.parse(plaintext);
}
