// Mục 2.5.3 - 2.5.5: Bảo vệ khóa riêng bằng PBKDF2 + AES-256-GCM, xuất và khôi phục gói sao lưu danh tính.
import { importRsaOaepPrivateKey, importRsaPssPrivateKey } from './keys.js';
import { base64ToBytes, bytesToBase64, bytesToUtf8, sha256Hex, utf8ToBytes } from './utils.js';

const PBKDF2_ITERATIONS = 120000;

async function deriveKeyFromPassphrase(passphrase, saltBytes) {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    utf8ToBytes(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptPrivateKeysVault(privateData, passphrase) {
  if (!passphrase || passphrase.length < 4) {
    throw new Error('Mật khẩu bảo vệ khóa phải có ít nhất 4 ký tự.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const aesKey = await deriveKeyFromPassphrase(passphrase, salt);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    aesKey,
    utf8ToBytes(JSON.stringify(privateData))
  );
  return {
    kdf: 'PBKDF2-SHA256',
    iterations: PBKDF2_ITERATIONS,
    cipher: 'AES-256-GCM',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
  };
}

export async function decryptPrivateKeysVault(vault, passphrase) {
  if (!vault || !vault.salt || !vault.iv || !vault.ciphertext) {
    throw new Error('Kho khóa mã hóa không hợp lệ.');
  }
  const aesKey = await deriveKeyFromPassphrase(passphrase, base64ToBytes(vault.salt));
  let plainBuf;
  try {
    plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(vault.iv), tagLength: 128 },
      aesKey,
      base64ToBytes(vault.ciphertext)
    );
  } catch {
    throw new Error('Mật khẩu không chính xác hoặc dữ liệu khóa riêng đã bị thay đổi.');
  }
  return JSON.parse(bytesToUtf8(new Uint8Array(plainBuf)));
}

export async function exportIdentityBackup({
  identity,
  privateKeys,
  contacts,
  includePrivate = true,
  includePublic = true,
  includeContacts = true,
  passphrase,
  format = 'anmkey',
}) {
  if (includePrivate && !privateKeys) {
    throw new Error('Vui lòng mở khóa khóa riêng trước khi sao lưu.');
  }

  const secretSection = {
    encPrivatePem: includePrivate ? privateKeys.encPrivatePem : null,
    sigPrivatePem: includePrivate ? privateKeys.sigPrivatePem : null,
  };
  const encryptedVault = includePrivate ? await encryptPrivateKeysVault(secretSection, passphrase) : null;

  const body = {
    format: 'ANM-N7-IDENTITY-BACKUP',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    identity: {
      email: identity.email,
      displayName: identity.displayName,
      modulusLength: identity.modulusLength,
      createdAt: identity.createdAt,
      encFingerprint: identity.encFingerprint,
      sigFingerprint: identity.sigFingerprint,
      encPublicPem: includePublic ? identity.encPublicPem : null,
      sigPublicPem: includePublic ? identity.sigPublicPem : null,
    },
    encryptedPrivateVault: encryptedVault,
    contacts: includeContacts ? contacts : [],
  };

  const sha256Checksum = await sha256Hex(JSON.stringify(body));
  const fullPackage = { ...body, sha256Checksum };

  if (format === 'asc') {
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(fullPackage))));
    const lines = b64.match(/.{1,68}/g) || [];
    return {
      filename: `anm-n7-backup-${identity.email.split('@')[0]}-${new Date().toISOString().slice(0, 10)}.asc`,
      content: [
        '-----BEGIN ANM-N7 IDENTITY BACKUP-----',
        `Identity: ${identity.email}`,
        `Checksum-SHA256: ${sha256Checksum}`,
        '',
        ...lines,
        '-----END ANM-N7 IDENTITY BACKUP-----',
      ].join('\n'),
      checksum: sha256Checksum,
    };
  }

  return {
    filename: `anm-n7-backup-${identity.email.split('@')[0]}-${new Date().toISOString().slice(0, 10)}.anmkey`,
    content: JSON.stringify(fullPackage, null, 2),
    checksum: sha256Checksum,
  };
}

export async function importIdentityBackup(rawText, passphrase) {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new Error('Nội dung tệp sao lưu đang trống.');
  }

  let pkg;
  if (trimmed.startsWith('{')) {
    pkg = JSON.parse(trimmed);
  } else if (trimmed.includes('-----BEGIN ANM-N7 IDENTITY BACKUP-----')) {
    const begin = '-----BEGIN ANM-N7 IDENTITY BACKUP-----';
    const end = '-----END ANM-N7 IDENTITY BACKUP-----';
    const inner = trimmed.slice(trimmed.indexOf(begin) + begin.length, trimmed.indexOf(end)).trim();
    const lines = inner.split(/\r?\n/);
    const idx = lines.findIndex((l) => l.trim() === '');
    const b64 = (idx >= 0 ? lines.slice(idx + 1) : lines).join('').trim();
    pkg = JSON.parse(decodeURIComponent(escape(atob(b64))));
  } else {
    throw new Error('Định dạng tệp sao lưu không hợp lệ (.anmkey hoặc .asc).');
  }

  if (pkg.format !== 'ANM-N7-IDENTITY-BACKUP' || !pkg.identity) {
    throw new Error('Tệp không phải gói sao lưu danh tính ANM-N7.');
  }

  // Kiểm tra tính toàn vẹn checksum SHA-256
  const { sha256Checksum, ...rest } = pkg;
  if (sha256Checksum) {
    const expected = await sha256Hex(JSON.stringify(rest));
    if (expected !== sha256Checksum) {
      throw new Error('Cảnh báo: Checksum SHA-256 của bản sao lưu không khớp. Tệp có thể đã bị chỉnh sửa!');
    }
  }

  let privateKeys = null;
  if (pkg.encryptedPrivateVault) {
    if (!passphrase) {
      throw new Error('Vui lòng nhập mật khẩu để giải mã khóa riêng trong bản sao lưu.');
    }
    const decrypted = await decryptPrivateKeysVault(pkg.encryptedPrivateVault, passphrase);
    if (!decrypted.encPrivatePem || !decrypted.sigPrivatePem) {
      throw new Error('Dữ liệu khóa riêng trong bản sao lưu bị thiếu.');
    }
    // Xác minh khóa hợp lệ qua Web Crypto API
    await Promise.all([
      importRsaOaepPrivateKey(decrypted.encPrivatePem),
      importRsaPssPrivateKey(decrypted.sigPrivatePem),
    ]);
    privateKeys = decrypted;
  }

  return {
    identity: pkg.identity,
    privateKeys,
    contacts: Array.isArray(pkg.contacts) ? pkg.contacts : [],
  };
}
