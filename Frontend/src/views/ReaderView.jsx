import { useState } from 'react';
import { Badge } from '../components/Badge.jsx';
import { VerificationInspector } from '../components/VerificationInspector.jsx';
import { base64ToBytes, formatBytes, getInitials } from '../crypto/utils.js';
import { useMailStore } from '../store/useMailStore.jsx';

export function ReaderView() {
  const {
    messages,
    inspectedMap,
    selectedMailId,
    setActiveView,
    setComposeDraft,
  } = useMailStore();

  const [showRawJson, setShowRawJson] = useState(false);

  const mail = messages.find((m) => m.id === selectedMailId) || messages[0] || null;
  if (!mail) {
    return (
      <main className="p-gutter-lg">
        <button
          type="button"
          onClick={() => setActiveView('inbox')}
          className="inline-flex items-center gap-gutter-xs text-light-primary font-label text-label-sm cursor-pointer"
        >
          <span className="material-symbols-outlined">arrow_back</span>
          Quay lại hộp thư đến
        </button>
      </main>
    );
  }

  const inspected = inspectedMap[mail.id];
  const decodedMsg = inspected?.message || mail.plainPreview;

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

  const handleReply = () => {
    setComposeDraft({
      to: mail.from,
      subject: mail.subject.startsWith('Re:') ? mail.subject : `Re: ${mail.subject}`,
      body: `\n\n--- Thư gốc từ ${mail.fromName || mail.from} ---\n${decodedMsg?.body || ''}`,
    });
    setActiveView('compose');
  };

  return (
    <main className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-lg flex-1">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => setActiveView('inbox')}
            aria-label="Quay lại hộp thư đến"
            className="inline-flex items-center justify-center p-gutter-sm rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low cursor-pointer"
          >
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              arrow_back
            </span>
          </button>
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              {mail.subject}
            </h1>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {inspected?.encrypted ? (
                <Badge variant="info" icon="lock">
                  Đã mã hóa
                </Badge>
              ) : (
                <Badge variant="warning" icon="lock_open">
                  Không mã hóa
                </Badge>
              )}
              {inspected?.verified ? (
                <Badge variant="success" icon="verified">
                  Chữ ký hợp lệ
                </Badge>
              ) : inspected?.missingKey ? (
                <Badge variant="warning" icon="key_off">
                  Thiếu khóa xác minh
                </Badge>
              ) : (
                <Badge variant="error" icon="gpp_bad">
                  Chữ ký không hợp lệ
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setShowRawJson((v) => !v)}
            className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              code
            </span>
            <span>{showRawJson ? 'Ẩn gói JSON' : 'Xem gói JSON'}</span>
          </button>
          <button
            type="button"
            onClick={handleReply}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              reply
            </span>
            <span>Trả lời bảo mật</span>
          </button>
        </div>
      </header>

      {inspected?.verified && inspected?.encrypted ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-DEFAULT bg-success-container text-on-success-container"
        >
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
              verified_user
            </span>
            <p className="font-body text-body-sm">
              Thư đã được giải mã bằng khóa riêng của bạn và xác thực chữ ký số hợp lệ của{' '}
              <strong>{mail.fromName || mail.from}</strong>.
            </p>
          </div>
          <span className="font-mono text-mono-sm tabular-nums whitespace-nowrap">SHA-256 · Hợp lệ</span>
        </div>
      ) : inspected?.missingKey ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-DEFAULT bg-warning-container text-on-warning-container"
        >
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
              key_off
            </span>
            <p className="font-body text-body-sm">
              Thư đã được giải mã nội dung AES-256-GCM, nhưng chưa có khóa công khai RSA-PSS của {mail.from} trong danh bạ.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveView('keys')}
            className="font-label text-label-sm underline cursor-pointer"
          >
            Nhập khóa ngay
          </button>
        </div>
      ) : (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-error-container text-light-on-error-container"
        >
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
              gpp_bad
            </span>
            <p className="font-body text-body-sm">
              {inspected?.unencrypted
                ? 'Cảnh báo bảo mật: Thư này không được mã hóa lai và không có chữ ký số hợp lệ.'
                : inspected?.error || 'Cảnh báo: Chữ ký số hoặc thẻ xác thực không khớp!'}
            </p>
          </div>
        </div>
      )}

      {showRawJson && mail.packageData && (
        <pre className="p-gutter-md rounded-md bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm overflow-x-auto max-h-72">
          {JSON.stringify(mail.packageData, null, 2)}
        </pre>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-gutter-lg items-start">
        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-lg shadow-sm">
          <header className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-sm shrink-0">
                {getInitials(mail.fromName || mail.from)}
              </span>
              <div className="flex flex-col">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {mail.fromName ? `${mail.fromName} <${mail.from}>` : mail.from}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Đến: {mail.to}
                </span>
              </div>
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {mail.displayTime}
            </span>
          </header>

          <div className="flex flex-col gap-gutter-md max-w-prose">
            {(decodedMsg?.body || '').split('\n').map((line, idx) => (
              <p key={idx} className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface text-pretty">
                {line}
              </p>
            ))}
          </div>

          {Array.isArray(decodedMsg?.attachments) && decodedMsg.attachments.length > 0 && (
            <div className="flex flex-col gap-gutter-sm">
              {decodedMsg.attachments.map((att, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                >
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-headline-md text-light-primary" aria-hidden="true">
                      picture_as_pdf
                    </span>
                    <div className="flex flex-col">
                      <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                        {att.name}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                        {formatBytes(att.size)} · đã giải mã
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadAttachment(att)}
                    className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      download
                    </span>
                    <span>Tải tệp</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </article>

        <VerificationInspector
          result={inspected}
          senderName={mail.fromName || mail.from}
          senderFingerprint={inspected?.senderContact?.sigFingerprint || mail.packageData?.senderFingerprint}
          onQuickImportKey={() => setActiveView('keys')}
        />
      </div>
    </main>
  );
}
