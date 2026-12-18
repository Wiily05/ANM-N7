// Mục 2.5: Sinh và quản lý hai cặp khóa RSA tách biệt mục đích: RSA-OAEP (mã hóa) & RSA-PSS (ký số).
import { bytesFromPem, computeKeyFingerprint, pemFromBytes } from './utils.js';

export async function generateIdentityKeyPairs(modulusLength = 2048) {
  const encPair = await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt']
  );

  const sigPair = await crypto.subtle.generateKey(
    {
      name: 'RSA-PSS',
      modulusLength,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify']
  );

  const [encPubBuf, encPrivBuf, sigPubBuf, sigPrivBuf] = await Promise.all([
    crypto.subtle.exportKey('spki', encPair.publicKey),
    crypto.subtle.exportKey('pkcs8', encPair.privateKey),
    crypto.subtle.exportKey('spki', sigPair.publicKey),
    crypto.subtle.exportKey('pkcs8', sigPair.privateKey),
  ]);

  const encPublicPem = pemFromBytes(new Uint8Array(encPubBuf), 'PUBLIC KEY');
  const encPrivatePem = pemFromBytes(new Uint8Array(encPrivBuf), 'PRIVATE KEY');
  const sigPublicPem = pemFromBytes(new Uint8Array(sigPubBuf), 'PUBLIC KEY');
  const sigPrivatePem = pemFromBytes(new Uint8Array(sigPrivBuf), 'PRIVATE KEY');

  const [encFingerprint, sigFingerprint] = await Promise.all([
    computeKeyFingerprint(new Uint8Array(encPubBuf), 12),
    computeKeyFingerprint(new Uint8Array(sigPubBuf), 12),
  ]);

  return {
    modulusLength,
    encPublicPem,
    encPrivatePem,
    sigPublicPem,
    sigPrivatePem,
    encFingerprint,
    sigFingerprint,
  };
}

export async function importRsaOaepPublicKey(pem) {
  return crypto.subtle.importKey(
    'spki',
    bytesFromPem(pem, 'PUBLIC KEY'),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );
}

export async function importRsaOaepPrivateKey(pem) {
  return crypto.subtle.importKey(
    'pkcs8',
    bytesFromPem(pem, 'PRIVATE KEY'),
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt']
  );
}

export async function importRsaPssPublicKey(pem) {
  return crypto.subtle.importKey(
    'spki',
    bytesFromPem(pem, 'PUBLIC KEY'),
    { name: 'RSA-PSS', hash: 'SHA-256' },
    false,
    ['verify']
  );
}

export async function importRsaPssPrivateKey(pem) {
  return crypto.subtle.importKey(
    'pkcs8',
    bytesFromPem(pem, 'PRIVATE KEY'),
    { name: 'RSA-PSS', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

export async function derivePublicFromPrivatePem(privatePem, algorithmName) {
  const privKey = await crypto.subtle.importKey(
    'pkcs8',
    bytesFromPem(privatePem, 'PRIVATE KEY'),
    { name: algorithmName, hash: 'SHA-256' },
    true,
    [algorithmName === 'RSA-OAEP' ? 'decrypt' : 'sign']
  );
  const jwk = await crypto.subtle.exportKey('jwk', privKey);
  const pubKey = await crypto.subtle.importKey(
    'jwk',
    { kty: jwk.kty, n: jwk.n, e: jwk.e, ext: true },
    { name: algorithmName, hash: 'SHA-256' },
    true,
    [algorithmName === 'RSA-OAEP' ? 'encrypt' : 'verify']
  );
  const spki = await crypto.subtle.exportKey('spki', pubKey);
  const publicPem = pemFromBytes(new Uint8Array(spki), 'PUBLIC KEY');
  const fingerprint = await computeKeyFingerprint(publicPem, 12);
  // Ước lượng độ dài modulus từ chuỗi base64url jwk.n
  const modBytes = Math.ceil((jwk.n.length * 3) / 4);
  const modulusLength = modBytes >= 370 ? 3072 : 2048;
  return { publicPem, fingerprint, modulusLength };
}

export async function importPrivatePemBundle(pemText) {
  const matches = (pemText || '').match(/-----BEGIN PRIVATE KEY-----[\s\S]*?-----END PRIVATE KEY-----/g);
  if (!matches || matches.length === 0) {
    throw new Error('Tệp này không phải khóa riêng hợp lệ (thiếu khối -----BEGIN PRIVATE KEY-----).');
  }
  const encPrivatePem = matches[0];
  const sigPrivatePem = matches[1] || matches[0];
  const [encDerived, sigDerived] = await Promise.all([
    derivePublicFromPrivatePem(encPrivatePem, 'RSA-OAEP'),
    derivePublicFromPrivatePem(sigPrivatePem, 'RSA-PSS'),
  ]);
  return {
    modulusLength: encDerived.modulusLength,
    encPrivatePem,
    sigPrivatePem,
    encPublicPem: encDerived.publicPem,
    sigPublicPem: sigDerived.publicPem,
    encFingerprint: encDerived.fingerprint,
    sigFingerprint: sigDerived.fingerprint,
  };
}

export function buildPublicBundle({ email, displayName, modulusLength, encPublicPem, sigPublicPem, encFingerprint, sigFingerprint }) {
  return JSON.stringify(
    {
      format: 'ANM-N7-PUBLIC-KEY',
      version: '1.0',
      email,
      displayName: displayName || email.split('@')[0],
      modulusLength,
      encFingerprint,
      sigFingerprint,
      encPublicPem,
      sigPublicPem,
    },
    null,
    2
  );
}

export async function parsePublicBundle(text) {
  const trimmed = (text || '').trim();
  if (!trimmed) {
    throw new Error('Nội dung khóa công khai đang trống.');
  }
  if (trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    if (!parsed.encPublicPem && !parsed.sigPublicPem) {
      throw new Error('JSON thiếu trường khóa công khai encPublicPem / sigPublicPem.');
    }
    const encPublicPem = parsed.encPublicPem || parsed.sigPublicPem;
    const sigPublicPem = parsed.sigPublicPem || parsed.encPublicPem;
    // Validate imports
    await Promise.all([importRsaOaepPublicKey(encPublicPem), importRsaPssPublicKey(sigPublicPem)]);
    const [encFp, sigFp] = await Promise.all([
      computeKeyFingerprint(encPublicPem, 12),
      computeKeyFingerprint(sigPublicPem, 12),
    ]);
    return {
      email: parsed.email || '',
      displayName: parsed.displayName || '',
      modulusLength: parsed.modulusLength || 2048,
      encPublicPem,
      sigPublicPem,
      encFingerprint: encFp,
      sigFingerprint: sigFp,
    };
  }

  // Raw PEM fallback (single public key or two concatenated PEM blocks)
  const pemMatches = trimmed.match(/-----BEGIN PUBLIC KEY-----[\s\S]*?-----END PUBLIC KEY-----/g);
  if (!pemMatches || pemMatches.length === 0) {
    throw new Error('Không tìm thấy khối -----BEGIN PUBLIC KEY----- hợp lệ.');
  }
  const encPublicPem = pemMatches[0];
  const sigPublicPem = pemMatches[1] || pemMatches[0];
  await Promise.all([importRsaOaepPublicKey(encPublicPem), importRsaPssPublicKey(sigPublicPem)]);
  const [encFp, sigFp] = await Promise.all([
    computeKeyFingerprint(encPublicPem, 12),
    computeKeyFingerprint(sigPublicPem, 12),
  ]);
  return {
    email: '',
    displayName: '',
    modulusLength: 2048,
    encPublicPem,
    sigPublicPem,
    encFingerprint: encFp,
    sigFingerprint: sigFp,
  };
}
