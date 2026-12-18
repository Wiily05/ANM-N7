import { useState } from 'react';
import { VerificationInspector } from '../components/VerificationInspector.jsx';
import { createMailPackage, inspectAndDecryptMail, parseMailInput } from '../crypto/mail.js';
import { base64ToBytes, formatBytes } from '../crypto/utils.js';
import { useMailStore } from '../store/useMailStore.jsx';

export function DecryptView() {
  const {
    identity,
    oaepPrivKeyObj,
    pssPrivKeyObj,
    resolveSenderContact,
    importDecryptedMailToInbox,
    setActiveView,
  } = useMailStore();

  const [payloadText, setPayloadText] = useState('');
  const [result, setResult] = useState(null);
  const [parsedPkg, setParsedPkg] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleLoadSample = async (variant) => {
    if (!identity || !pssPrivKeyObj) return;
    const pkg = await createMailPackage(
      {
        from: identity.email,
        fromName: identity.displayName,
        to: identity.email,
        subject: 'Kiểm thử gói email mã hóa lai AES-256-GCM + RSA',
        body:
          'Đây là gói dữ liệu email thật được tạo bằng Web Crypto API để kiểm thử kịch bản giải mã và phát hiện giả mạo (Mục 3.3 Báo cáo ANM-N7).',
        timestamp: new Date().toISOString(),
        senderFingerprint: identity.sigFingerprint,
        attachments: [],
      },
      identity.encPublicPem,
      pssPrivKeyObj
    );

    if (variant === 'tamper-cipher') {
      // Sửa 2 ký tự cuối của ciphertext để kiểm thử lỗi GCM Authentication Tag
      pkg.ciphertext = pkg.ciphertext.slice(0, -2) + (pkg.ciphertext.endsWith('AA') ? 'BB' : 'AA');
    } else if (variant === 'tamper-aad') {
      // Sửa metadata người nhận ngoài AAD để kiểm thử bảo vệ AAD
      pkg.recipient = 'attacker@evil.net';
    }
    setPayloadText(JSON.stringify(pkg, null, 2));
    setResult(null);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setPayloadText(text);
    setResult(null);
  };

  const handleDecrypt = async () => {
    setBusy(true);
    try {
      const pkg = parseMailInput(payloadText);
      setParsedPkg(pkg);
      const res = await inspectAndDecryptMail(pkg, oaepPrivKeyObj, resolveSenderContact);
      setResult(res);
    } catch (err) {
      setResult({
        ok: false,
        error: err.message || 'Gói dữ liệu không hợp lệ.',
        steps: {
          unwrapKey: { status: 'error', detail: 'Không thể phân tích gói dữ liệu đầu vào' },
          decryptBody: { status: 'pending', detail: 'Đã dừng' },
          hashMatch: { status: 'pending', detail: 'Đã dừng' },
          verifySig: { status: 'pending', detail: 'Đã dừng' },
        },
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadAttachment = (att) => {
    const bytes = att.dataBase64 ? base64ToBytes(att.dataBase64) : new Uint8Array(0);
    const blob = new Blob([bytes], { type: att.type || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = att.name || 'attachment.bin';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="bg-light-surface dark:bg-dark-surface p-gutter-lg flex flex-col gap-gutter-lg flex-1">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Nhập &amp; giải mã email
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Nhập tệp thư mã hóa hoặc dán nội dung để giải mã và xác minh chữ ký số cục bộ.
          </p>
        </div>
      </header>

      <div className={result ? 'grid grid-cols-1 xl:grid-cols-2 gap-gutter-lg items-start' : 'w-full'}>
        {/* Left Column: Encrypted Payload Input */}
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Dữ liệu thư mã hóa
            </h2>
            <label className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT border border-light-outline-variant bg-light-surface dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer">
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                upload_file
              </span>
              <span>Chọn tệp .json / .asc</span>
              <input type="file" accept=".json,.asc,.eml,.txt" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant">Mẫu kiểm thử:</span>
            <button
              type="button"
              onClick={() => handleLoadSample('valid')}
              className="px-gutter-sm py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm cursor-pointer"
            >
              Gói hợp lệ
            </button>
            <button
              type="button"
              onClick={() => handleLoadSample('tamper-cipher')}
              className="px-gutter-sm py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm cursor-pointer"
            >
              Mẫu lỗi nội dung
            </button>
            <button
              type="button"
              onClick={() => handleLoadSample('tamper-aad')}
              className="px-gutter-sm py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm cursor-pointer"
            >
              Mẫu sai thông tin
            </button>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="encrypted-payload" className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              Nội dung thư mã hóa
            </label>
            <textarea
              id="encrypted-payload"
              rows={13}
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              placeholder='Dán JSON gói thư hoặc khối -----BEGIN ANM-N7 HYBRID MESSAGE----- tại đây...'
              className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT border border-light-outline dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-mono text-mono-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Khóa riêng của {identity?.email} đang sẵn sàng trong bộ nhớ phiên.
            </span>
            <button
              type="button"
              disabled={busy || !payloadText.trim()}
              onClick={handleDecrypt}
              className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                lock_open
              </span>
              <span>{busy ? 'Đang giải mã...' : 'Giải mã & xác minh'}</span>
            </button>
          </div>
        </section>

        {/* Right Column: Decrypted Output & Verification Status (shown after decrypting) */}
        {result && (
          <section className="flex flex-col gap-gutter-md">
              {result.ok && result.verified ? (
                <div className="bg-success-container text-on-success-container rounded-md px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                      verified_user
                    </span>
                    <span className="font-label text-label-lg">
                      Đã giải mã AES-256-GCM · Chữ ký số RSA-PSS hợp lệ
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm tabular-nums">SHA-256 OK</span>
                </div>
              ) : result.ok && result.missingKey ? (
                <div className="bg-warning-container text-on-warning-container rounded-md px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                      key_off
                    </span>
                    <span className="font-label text-label-lg">
                      Đã giải mã nội dung nhưng thiếu khóa công khai để xác minh chữ ký
                    </span>
                  </div>
                </div>
              ) : (
                <div className="bg-light-error-container text-light-on-error-container rounded-md px-gutter-md py-gutter-sm flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                    gpp_bad
                  </span>
                  <span className="font-label text-label-lg">{result.error || 'Xác minh thất bại!'}</span>
                </div>
              )}

              {result.ok && result.message && (
                <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md shadow-sm">
                  <div className="flex items-start justify-between gap-gutter-md pb-gutter-sm border-b border-light-outline-variant">
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {result.message.subject}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        Từ: {result.message.fromName || result.message.from} &lt;{result.message.from}&gt; · Đến: {result.message.to}
                      </span>
                    </div>
                    {parsedPkg && (
                      <button
                        type="button"
                        onClick={() => importDecryptedMailToInbox(parsedPkg, result)}
                        className="px-gutter-sm py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm shrink-0 cursor-pointer"
                      >
                        Lưu vào Hộp thư
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col gap-gutter-sm max-w-prose">
                    {result.message.body.split('\n').map((line, i) => (
                      <p key={i} className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty">
                        {line}
                      </p>
                    ))}
                  </div>

                  {Array.isArray(result.message.attachments) && result.message.attachments.length > 0 && (
                    <div className="flex flex-col gap-gutter-xs">
                      {result.message.attachments.map((att, idx) => (
                        <div
                          key={idx}
                          className="bg-light-surface border border-light-outline-variant rounded-DEFAULT p-gutter-sm flex items-center justify-between gap-gutter-md"
                        >
                          <div className="flex items-center gap-gutter-sm">
                            <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                              picture_as_pdf
                            </span>
                            <div className="flex flex-col">
                              <span className="font-label text-label-lg text-light-on-surface">{att.name}</span>
                              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                                {formatBytes(att.size)} · đã giải mã
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDownloadAttachment(att)}
                            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-body-sm">download</span>
                            <span>Tải tệp</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              )}

              <VerificationInspector
                result={result}
                senderName={result.message?.fromName || result.message?.from}
                senderFingerprint={result.senderContact?.sigFingerprint || parsedPkg?.senderFingerprint}
                onQuickImportKey={() => setActiveView('keys')}
              />
          </section>
        )}
      </div>
    </main>
  );
}
