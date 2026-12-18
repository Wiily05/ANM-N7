import { useState } from 'react';
import { formatPackageAsArmor } from '../crypto/mail.js';
import { bytesToBase64, formatBytes } from '../crypto/utils.js';
import { useMailStore } from '../store/useMailStore.jsx';

export function ComposeView() {
  const {
    identity,
    contacts,
    composeDraft,
    resolveSenderContact,
    sendSecureMail,
    saveDraftMail,
    setActiveView,
    setActiveFolder,
  } = useMailStore();

  const [to, setTo] = useState(composeDraft?.to || contacts.find((c) => c.encPublicPem)?.email || 'binh@anm.vn');
  const [subject, setSubject] = useState(composeDraft?.subject || 'Phản hồi báo cáo Q4');
  const [body, setBody] = useState(
    composeDraft?.body ||
      'Chào Bình, mình đã xem báo cáo bảo mật Q4 và đối chiếu các khuyến nghị về vòng đời khóa phiên. Mình sẽ cập nhật lại quy trình xoay vòng khóa trong tuần này.'
  );
  const [enableEncrypt, setEnableEncrypt] = useState(true);
  const [enableSign, setEnableSign] = useState(true);
  const [attachments, setAttachments] = useState([]);
  const [customRecipientPem, setCustomRecipientPem] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentResult, setSentResult] = useState(null);
  const [draftNotice, setDraftNotice] = useState('');
  const [copiedType, setCopiedType] = useState('');

  const recipientContact = resolveSenderContact(to);
  const hasRecipientKey = Boolean(recipientContact?.encPublicPem || customRecipientPem.trim());

  const handleAttachFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const loaded = await Promise.all(
      files.map(async (f) => {
        const buf = await f.arrayBuffer();
        return {
          name: f.name,
          size: f.size,
          type: f.type || 'application/octet-stream',
          dataBase64: bytesToBase64(new Uint8Array(buf)),
        };
      })
    );
    setAttachments((prev) => [...prev, ...loaded]);
    e.target.value = '';
  };

  const handleSend = async (e) => {
    e.preventDefault();
    setError('');
    setDraftNotice('');
    setBusy(true);
    try {
      const res = await sendSecureMail({
        to,
        subject,
        body,
        attachments,
        enableEncrypt,
        enableSign,
        recipientPublicPemOverride: customRecipientPem,
      });
      setSentResult(res);
    } catch (err) {
      setError(err.message || 'Không thể mã hóa và gửi thư.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = () => {
    saveDraftMail({ to, subject, body });
    setDraftNotice('Đã lưu thư vào mục Thư nháp.');
  };

  const copyPayload = async (mode) => {
    if (!sentResult?.packageData) return;
    const text =
      mode === 'armor'
        ? formatPackageAsArmor(sentResult.packageData)
        : JSON.stringify(sentResult.packageData, null, 2);
    await navigator.clipboard.writeText(text);
    setCopiedType(mode);
    setTimeout(() => setCopiedType(''), 2000);
  };

  const downloadJsonPackage = () => {
    if (!sentResult?.packageData) return;
    const blob = new Blob([JSON.stringify(sentResult.packageData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `anm-n7-mail-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="bg-light-surface dark:bg-dark-surface p-gutter-lg flex flex-col gap-gutter-lg flex-1">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Soạn thư mới
          </h1>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-error-container text-light-on-error-container font-body text-body-sm flex items-center gap-gutter-sm"
        >
          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
            error
          </span>
          <span>{error}</span>
        </div>
      )}

      {draftNotice && (
        <div
          role="status"
          className="px-gutter-md py-gutter-sm rounded-DEFAULT bg-info-container text-on-info-container font-body text-body-sm flex items-center justify-between gap-gutter-sm"
        >
          <span>{draftNotice}</span>
          <button
            type="button"
            onClick={() => {
              setActiveFolder('drafts');
              setActiveView('inbox');
            }}
            className="font-label text-label-sm underline cursor-pointer"
          >
            Xem Thư nháp
          </button>
        </div>
      )}

      {sentResult && (
        <section className="bg-success-container text-on-success-container rounded-md p-gutter-md flex flex-col gap-gutter-sm border border-success/20">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                check_circle
              </span>
              <span className="font-label text-label-lg">
                Đã đóng gói {enableEncrypt ? 'AES-256-GCM + RSA-OAEP' : 'văn bản'}
                {enableSign ? ' & ký số RSA-PSS' : ''} gửi tới {sentResult.sentRecord.to}
                {sentResult.sentRecord.to === identity?.email ? ' (Đã giao vào Hộp thư đến của bạn)' : ''}.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <button
                type="button"
                onClick={() => copyPayload('json')}
                className="px-gutter-sm py-gutter-xs rounded-DEFAULT bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm border border-light-outline-variant cursor-pointer"
              >
                {copiedType === 'json' ? 'Đã sao chép JSON!' : 'Sao chép gói JSON'}
              </button>
              <button
                type="button"
                onClick={() => copyPayload('armor')}
                className="px-gutter-sm py-gutter-xs rounded-DEFAULT bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm border border-light-outline-variant cursor-pointer"
              >
                {copiedType === 'armor' ? 'Đã sao chép .asc!' : 'Sao chép khối .asc'}
              </button>
              <button
                type="button"
                onClick={downloadJsonPackage}
                className="px-gutter-sm py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
              >
                Tải gói .json
              </button>
            </div>
          </div>
          <pre className="p-gutter-sm rounded-DEFAULT bg-light-surface-container-lowest text-light-on-surface font-mono text-mono-sm overflow-x-auto max-h-48">
            {JSON.stringify(sentResult.packageData, null, 2)}
          </pre>
        </section>
      )}

      <div className="w-full flex-1 flex flex-col">
        <form
          onSubmit={handleSend}
          className="w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md shadow-sm"
        >
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="compose-to" className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
              Đến
            </label>
            <input
              id="compose-to"
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="nguoinhan@anm.vn"
              className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Chọn nhanh:
              </span>
              {identity && (
                <button
                  type="button"
                  onClick={() => setTo(identity.email)}
                  className="px-gutter-sm py-0.5 rounded-full bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant text-label-sm hover:border-light-primary cursor-pointer"
                >
                  Chính tôi ({identity.email})
                </button>
              )}
              {contacts
                .filter((c) => c.encPublicPem)
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setTo(c.email)}
                    className="px-gutter-sm py-0.5 rounded-full bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant text-label-sm hover:border-light-primary cursor-pointer"
                  >
                    {c.name} ({c.email})
                  </button>
                ))}
            </div>
          </div>

          {enableEncrypt && !recipientContact?.encPublicPem && (
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-warning">
                Người nhận chưa có trong danh bạ — Dán khóa công khai RSA-OAEP (PEM) để mã hóa
              </span>
              <textarea
                rows={3}
                value={customRecipientPem}
                onChange={(e) => setCustomRecipientPem(e.target.value)}
                placeholder="-----BEGIN PUBLIC KEY-----&#10;...&#10;-----END PUBLIC KEY-----"
                className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT border border-light-outline-variant bg-light-surface font-mono text-mono-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
          )}

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">Tiêu đề</span>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">Nội dung</span>
            <textarea
              rows={11}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none resize-y"
            />
          </label>

          {attachments.length > 0 && (
            <div className="flex flex-col gap-gutter-xs">
              {attachments.map((att, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-gutter-sm py-gutter-xs rounded-DEFAULT bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant"
                >
                  <span className="font-body text-body-sm">
                    {att.name} ({formatBytes(att.size)})
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-light-error font-label text-label-sm cursor-pointer"
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex flex-wrap items-center gap-gutter-lg">
              <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableEncrypt}
                  onChange={(e) => setEnableEncrypt(e.target.checked)}
                  className="rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  Mã hóa lai (AES + RSA)
                </span>
              </label>

              <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableSign}
                  onChange={(e) => setEnableSign(e.target.checked)}
                  className="rounded-sm border-light-outline-variant text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  Ký số người gửi
                </span>
              </label>
            </div>

            <label className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-label text-label-sm cursor-pointer">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                attach_file
              </span>
              <span>Đính kèm tệp</span>
              <input type="file" multiple onChange={handleAttachFiles} className="hidden" />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                send
              </span>
              <span>{busy ? 'Đang ký & mã hóa...' : 'Mã hóa, ký & gửi'}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveDraft}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low cursor-pointer"
            >
              <span>Lưu nháp</span>
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
