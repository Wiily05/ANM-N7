// Khởi tạo dữ liệu mẫu thực tế bằng Web Crypto API để toàn bộ quy trình mã hóa/ký/xác minh hoạt động thật.
import { generateIdentityKeyPairs, importRsaPssPrivateKey } from '../crypto/keys.js';
import { createMailPackage } from '../crypto/mail.js';
import { bytesToBase64, utf8ToBytes } from '../crypto/utils.js';

export async function createDemoWorkspace(passphrase = 'anm-n7-secure-key', modulusLength = 2048) {
  // Tạo cặp khóa thật cho An (chủ tài khoản) và các liên hệ mẫu
  const [anKeys, binhKeys, chiKeys, dungKeys, haKeys] = await Promise.all([
    generateIdentityKeyPairs(modulusLength),
    generateIdentityKeyPairs(2048),
    generateIdentityKeyPairs(2048),
    generateIdentityKeyPairs(2048),
    generateIdentityKeyPairs(2048),
  ]);

  const nowIso = new Date().toISOString();

  const identity = {
    email: 'an@anm.vn',
    displayName: 'An Nguyễn',
    modulusLength,
    createdAt: '18/12/2026',
    createdIso: nowIso,
    encPublicPem: anKeys.encPublicPem,
    sigPublicPem: anKeys.sigPublicPem,
    encFingerprint: anKeys.encFingerprint,
    sigFingerprint: anKeys.sigFingerprint,
  };

  const privateKeys = {
    encPrivatePem: anKeys.encPrivatePem,
    sigPrivatePem: anKeys.sigPrivatePem,
  };

  const contacts = [
    {
      id: 'contact-binh',
      name: 'Bình Trần',
      email: 'binh@anm.vn',
      encPublicPem: binhKeys.encPublicPem,
      sigPublicPem: binhKeys.sigPublicPem,
      encFingerprint: binhKeys.encFingerprint,
      sigFingerprint: binhKeys.sigFingerprint,
      trust: 'trusted',
    },
    {
      id: 'contact-chi',
      name: 'Chi Lê',
      email: 'chi@anm.vn',
      encPublicPem: chiKeys.encPublicPem,
      sigPublicPem: chiKeys.sigPublicPem,
      encFingerprint: chiKeys.encFingerprint,
      sigFingerprint: chiKeys.sigFingerprint,
      trust: 'trusted',
    },
    {
      id: 'contact-dung',
      name: 'Dũng Phạm',
      email: 'dung@anm.vn',
      encPublicPem: null,
      sigPublicPem: null,
      encFingerprint: null,
      sigFingerprint: null,
      trust: 'missing',
      // Lưu dự phòng khóa công khai mẫu để người dùng thử tính năng "Nhập khóa" nhanh
      availableSamplePublicBundle: {
        email: 'dung@anm.vn',
        displayName: 'Dũng Phạm',
        modulusLength: 2048,
        encPublicPem: dungKeys.encPublicPem,
        sigPublicPem: dungKeys.sigPublicPem,
        encFingerprint: dungKeys.encFingerprint,
        sigFingerprint: dungKeys.sigFingerprint,
      },
    },
    {
      id: 'contact-ha',
      name: 'Hà Vũ',
      email: 'ha@anm.vn',
      encPublicPem: haKeys.encPublicPem,
      sigPublicPem: haKeys.sigPublicPem,
      encFingerprint: haKeys.encFingerprint,
      sigFingerprint: haKeys.sigFingerprint,
      trust: 'trusted',
    },
  ];

  // Import signing private keys của các liên hệ mẫu để ký thư gửi đến An
  const [binhSigPriv, chiSigPriv, dungSigPriv, haSigPriv] = await Promise.all([
    importRsaPssPrivateKey(binhKeys.sigPrivatePem),
    importRsaPssPrivateKey(chiKeys.sigPrivatePem),
    importRsaPssPrivateKey(dungKeys.sigPrivatePem),
    importRsaPssPrivateKey(haKeys.sigPrivatePem),
  ]);

  const sampleAttachmentContent = utf8ToBytes(
    'BAO CAO KIEM THU BAO MAT Q4 - ANM-N7\n' +
      '1. AES-256-GCM: Dat (kiem tra Auth Tag & AAD)\n' +
      '2. RSA-OAEP-256: Dat (boc khoa phien ngau nhien)\n' +
      '3. RSA-PSS-SHA256: Dat (xac thuc nguoi gui)\n'
  );

  const pkgBinh = await createMailPackage(
    {
      from: 'binh@anm.vn',
      fromName: 'Bình Trần',
      to: 'an@anm.vn',
      subject: 'Báo cáo bảo mật Q4',
      body:
        'Chào An,\n\n' +
        'Mình gửi bản tóm tắt kết quả kiểm thử bảo mật quý 4. Phần chi tiết nằm trong tệp đính kèm, đã được mã hóa cùng nội dung thư bằng khóa phiên AES-256-GCM.\n\n' +
        'Bình',
      timestamp: '2026-12-18T09:12:00.000Z',
      senderFingerprint: binhKeys.sigFingerprint,
      attachments: [
        {
          name: 'baocao-q4.pdf',
          size: 1248576,
          type: 'application/pdf',
          dataBase64: bytesToBase64(sampleAttachmentContent),
        },
      ],
    },
    anKeys.encPublicPem,
    binhSigPriv
  );

  const pkgChi = await createMailPackage(
    {
      from: 'chi@anm.vn',
      fromName: 'Chi Lê',
      to: 'an@anm.vn',
      subject: 'Hợp đồng bản thảo',
      body:
        'Chào An,\n\n' +
        'Mình gửi bạn bản thảo hợp đồng dự án ANM-N7 đã rà soát. Thư này đã được ký bằng khóa RSA-PSS của mình để đảm bảo toàn vẹn nội dung.\n\n' +
        'Trân trọng,\nChi',
      timestamp: '2026-12-17T16:45:00.000Z',
      senderFingerprint: chiKeys.sigFingerprint,
      attachments: [],
    },
    anKeys.encPublicPem,
    chiSigPriv
  );

  const pkgDung = await createMailPackage(
    {
      from: 'dung@anm.vn',
      fromName: 'Dũng Phạm',
      to: 'an@anm.vn',
      subject: 'Họp nhóm ANM',
      body:
        'Chào An,\n\n' +
        'Nhắc lịch họp nhóm đồ án An toàn & Bảo mật thông tin lúc 14h00 thứ Năm để kiểm thử các kịch bản tấn công sửa đổi bản mã và AAD.\n\n' +
        'Dũng',
      timestamp: '2026-12-15T10:30:00.000Z',
      senderFingerprint: dungKeys.sigFingerprint,
      attachments: [],
    },
    anKeys.encPublicPem,
    dungSigPriv
  );

  const pkgHa = await createMailPackage(
    {
      from: 'ha@anm.vn',
      fromName: 'Hà Vũ',
      to: 'an@anm.vn',
      subject: 'Tài liệu ôn tập',
      body:
        'Chào An,\n\n' +
        'Mình chia sẻ bộ câu hỏi ôn tập chương AES-GCM, RSA-OAEP và RSA-PSS. Bạn mở xem và xác thực chữ ký giúp mình nhé.\n\n' +
        'Hà',
      timestamp: '2026-12-14T20:15:00.000Z',
      senderFingerprint: haKeys.sigFingerprint,
      attachments: [],
    },
    anKeys.encPublicPem,
    haSigPriv
  );

  const pkgSpoofed = {
    unencrypted: true,
    version: '1.0',
    format: 'PLAIN-UNVERIFIED',
    from: 'security@unknown.net',
    fromName: 'security@unknown.net',
    to: 'an@anm.vn',
    subject: 'Xác minh tài khoản gấp',
    body:
      'CẢNH BÁO KHẨN CẤP:\n\n' +
      'Tài khoản của bạn sắp bị khóa. Vui lòng gửi ngay mật khẩu mở khóa riêng về địa chỉ này để xác minh.\n\n' +
      '(Thư này KHÔNG được mã hóa và chữ ký số KHÔNG hợp lệ — có dấu hiệu giả mạo Phishing).',
    timestamp: '2026-12-17T11:05:00.000Z',
    signature: 'FAKE_INVALID_SIGNATURE',
  };

  const messages = [
    {
      id: 'mail-binh-q4',
      folder: 'inbox',
      displayTime: '09:12',
      from: 'binh@anm.vn',
      fromName: 'Bình Trần',
      to: 'an@anm.vn',
      subject: 'Báo cáo bảo mật Q4',
      packageData: pkgBinh,
      unread: true,
    },
    {
      id: 'mail-chi-hd',
      folder: 'inbox',
      displayTime: 'Hôm qua',
      from: 'chi@anm.vn',
      fromName: 'Chi Lê',
      to: 'an@anm.vn',
      subject: 'Hợp đồng bản thảo',
      packageData: pkgChi,
      unread: false,
    },
    {
      id: 'mail-unknown-phish',
      folder: 'inbox',
      displayTime: 'Hôm qua',
      from: 'security@unknown.net',
      fromName: 'security@unknown.net',
      to: 'an@anm.vn',
      subject: 'Xác minh tài khoản gấp',
      packageData: pkgSpoofed,
      unread: true,
    },
    {
      id: 'mail-dung-hop',
      folder: 'inbox',
      displayTime: 'Thứ Ba',
      from: 'dung@anm.vn',
      fromName: 'Dũng Phạm',
      to: 'an@anm.vn',
      subject: 'Họp nhóm ANM',
      packageData: pkgDung,
      unread: false,
    },
    {
      id: 'mail-ha-ontap',
      folder: 'inbox',
      displayTime: '14/12',
      from: 'ha@anm.vn',
      fromName: 'Hà Vũ',
      to: 'an@anm.vn',
      subject: 'Tài liệu ôn tập',
      packageData: pkgHa,
      unread: false,
    },
  ];

  return {
    identity,
    privateKeys,
    contacts,
    messages,
    passphrase,
  };
}
