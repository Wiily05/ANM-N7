import { useMemo, useState } from 'react';
import { Badge } from '../components/Badge.jsx';
import { base64ToBytes, formatBytes, getInitials } from '../crypto/utils.js';
import { useMailStore } from '../store/useMailStore.jsx';

const FOLDER_TITLES = {
  inbox: 'Hộp thư đến',
  drafts: 'Thư nháp',
  sent: 'Đã gửi',
  archive: 'Lưu trữ',
  spam: 'Thư rác',
};

export function InboxView() {
  const {
    identity,
    messages,
    inspectedMap,
    activeFolder,
    selectedMailId,
    setSelectedMailId,
    globalSearch,
    setActiveView,
    setComposeDraft,
    moveMailToFolder,
    resolveSenderContact,
  } = useMailStore();

  const [filterTab, setFilterTab] = useState('all');

  const folderMessages = useMemo(
    () => messages.filter((m) => m.folder === activeFolder),
    [messages, activeFolder]
  );

  const filteredMessages = useMemo(() => {
    const query = globalSearch.trim().toLowerCase();
    return folderMessages.filter((mail) => {
      const inspected = inspectedMap[mail.id];
      const statusCategory =
        inspected?.verified && inspected?.encrypted ? 'verified' : 'attention';
      const matchesTab = filterTab === 'all' || statusCategory === filterTab;
      if (!matchesTab) return false;
      if (!query) return true;
      const contact = resolveSenderContact(mail.from);
      const haystack = [
        mail.from,
        mail.fromName,
        mail.to,
        mail.subject,
        contact?.sigFingerprint || '',
        mail.packageData?.senderFingerprint || '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [filterTab, folderMessages, globalSearch, inspectedMap, resolveSenderContact]);

  const selectedMail =
    filteredMessages.find((m) => m.id === selectedMailId) ||
    filteredMessages[0] ||
    null;

  const selectedInspected = selectedMail ? inspectedMap[selectedMail.id] : null;
  const decodedMsg = selectedInspected?.message || selectedMail?.plainPreview;

  const getCardStatus = (mail) => {
    if (mail.folder === 'sent' || mail.folder === 'drafts') {
      return {
        encrypted: mail.encrypted !== false,
        sigVariant: mail.signed !== false ? 'success' : 'warning',
        sigIcon: mail.signed !== false ? 'verified' : 'edit_note',
        sigLabel: mail.folder === 'drafts' ? 'Bản nháp' : mail.signed !== false ? 'Đã ký số' : 'Chưa ký',
      };
    }
    const res = inspectedMap[mail.id];
    if (!res) {
      return { encrypted: true, sigVariant: 'info', sigIcon: 'hourglass_top', sigLabel: 'Đang kiểm tra' };
    }
    if (res.unencrypted) {
      return { encrypted: false, sigVariant: 'error', sigIcon: 'gpp_bad', sigLabel: 'Không hợp lệ' };
    }
    if (res.missingKey) {
      return { encrypted: true, sigVariant: 'warning', sigIcon: 'key_off', sigLabel: 'Thiếu khóa' };
    }
    if (res.verified && res.encrypted) {
      return { encrypted: true, sigVariant: 'success', sigIcon: 'verified', sigLabel: 'Hợp lệ' };
    }
    return { encrypted: Boolean(res.encrypted), sigVariant: 'error', sigIcon: 'gpp_bad', sigLabel: 'Không hợp lệ' };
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

  const handleReply = () => {
    if (!selectedMail) return;
    setComposeDraft({
      to: selectedMail.from,
      subject: selectedMail.subject.startsWith('Re:') ? selectedMail.subject : `Re: ${selectedMail.subject}`,
      body: `\n\n--- Thư gốc từ ${selectedMail.fromName || selectedMail.from} ---\n${decodedMsg?.body || ''}`,
    });
    setActiveView('compose');
  };

  const handleForward = () => {
    if (!selectedMail) return;
    setComposeDraft({
      to: '',
      subject: selectedMail.subject.startsWith('Fwd:') ? selectedMail.subject : `Fwd: ${selectedMail.subject}`,
      body: `\n\n--- Chuyển tiếp thư từ ${selectedMail.fromName || selectedMail.from} ---\n${decodedMsg?.body || ''}`,
    });
    setActiveView('compose');
  };

  const openInspector = () => {
    if (!selectedMail) return;
    setSelectedMailId(selectedMail.id);
    setActiveView('reader');
  };

  return (
    <div className="flex-1 grid grid-cols-1 xl:grid-cols-[360px_1fr]">
      {/* 3. Message List Pane (Thunderbird Cards View) */}
      <section
        aria-label="Danh sách thư"
        className="bg-light-surface dark:bg-dark-surface border-r border-light-outline-variant dark:border-dark-outline-variant flex flex-col"
      >
        <header className="px-gutter-md py-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-baseline gap-gutter-sm">
              <h1 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {FOLDER_TITLES[activeFolder] || 'Hộp thư'}
              </h1>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {filteredMessages.length} thư
              </span>
            </div>
            <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary dark:text-dark-primary">
              <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                tune
              </span>
              Lọc nhanh
            </span>
          </div>

          <div role="tablist" aria-label="Lọc nhanh" className="flex items-center gap-gutter-xs">
            {[
              { id: 'all', label: 'Tất cả' },
              { id: 'verified', label: 'Hợp lệ' },
              { id: 'attention', label: 'Cảnh báo' },
            ].map((tab) => {
              const selected = filterTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setFilterTab(tab.id)}
                  className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm cursor-pointer transition-colors ${
                    selected
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </header>

        <ul id="inbox-list" className="p-gutter-sm flex flex-col gap-gutter-xs">
          {filteredMessages.length === 0 && (
            <li className="p-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Không có thư nào trong mục này.
            </li>
          )}
          {filteredMessages.map((mail) => {
            const isSelected = selectedMail?.id === mail.id;
            const st = getCardStatus(mail);
            const isErrorSubject = st.sigVariant === 'error';
            return (
              <li key={mail.id}>
                <button
                  type="button"
                  onClick={() => setSelectedMailId(mail.id)}
                  className={`w-full text-left p-gutter-sm rounded-DEFAULT border flex flex-col gap-gutter-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-light-secondary-container dark:bg-dark-secondary-container border-light-primary dark:border-dark-primary'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <div className="flex items-center justify-between gap-gutter-sm w-full">
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                      {mail.folder === 'sent' ? `Đến: ${mail.to}` : mail.fromName || mail.from}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                      {mail.displayTime}
                    </span>
                  </div>
                  <span
                    className={`truncate w-full ${
                      isSelected
                        ? 'font-label text-label-lg text-light-primary dark:text-dark-primary'
                        : isErrorSubject
                        ? 'font-body text-body-md text-light-error dark:text-dark-error'
                        : 'font-body text-body-md text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {mail.subject}
                  </span>
                  <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs">
                    {st.encrypted ? (
                      <Badge variant="info" icon="lock">
                        Đã mã hóa
                      </Badge>
                    ) : (
                      <Badge variant="warning" icon="lock_open">
                        Không mã hóa
                      </Badge>
                    )}
                    <Badge variant={st.sigVariant} icon={st.sigIcon}>
                      {st.sigLabel}
                    </Badge>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 4. Message Reading Pane */}
      <main className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-lg">
        {!selectedMail ? (
          <div className="my-auto text-center flex flex-col items-center gap-gutter-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="material-symbols-outlined text-display-lg" aria-hidden="true">
              mark_email_read
            </span>
            <p className="font-body text-body-md">Chọn một email từ danh sách để giải mã và xác minh chữ ký số.</p>
          </div>
        ) : (
          <>
            <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex items-center gap-gutter-sm">
                <span className="w-10 h-10 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center font-label text-label-sm shrink-0">
                  {getInitials(selectedMail.fromName || selectedMail.from)}
                </span>
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {selectedMail.fromName ? `${selectedMail.fromName} <${selectedMail.from}>` : selectedMail.from}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Đến: {selectedMail.to === identity?.email ? `Tôi (${identity.email})` : selectedMail.to} · {selectedMail.displayTime}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={handleReply}
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    reply
                  </span>
                  <span>Trả lời</span>
                </button>
                <button
                  type="button"
                  onClick={handleForward}
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    forward
                  </span>
                  <span>Chuyển tiếp</span>
                </button>
                {selectedMail.folder !== 'archive' && (
                  <button
                    type="button"
                    onClick={() => moveMailToFolder(selectedMail.id, 'archive')}
                    className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      archive
                    </span>
                    <span>Lưu trữ</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={openInspector}
                  className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm hover:bg-light-primary-container cursor-pointer"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    verified_user
                  </span>
                  <span>Chi tiết xác thực</span>
                </button>
              </div>
            </header>

            <div className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                {selectedMail.subject}
              </h2>

              {/* Thunderbird Security Status Strip */}
              {selectedMail.folder === 'sent' || selectedMail.folder === 'drafts' ? (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-info-container text-on-info-container"
                >
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                      {selectedMail.encrypted !== false ? 'lock' : 'drafts'}
                    </span>
                    <span className="font-label text-label-sm">
                      {selectedMail.folder === 'drafts'
                        ? 'Thư nháp chưa gửi'
                        : selectedMail.encrypted !== false
                        ? 'Đã mã hóa AES-256-GCM + RSA-OAEP & ký số RSA-PSS trước khi gửi'
                        : 'Thư gửi không bật mã hóa'}
                    </span>
                  </div>
                </div>
              ) : selectedInspected?.verified && selectedInspected?.encrypted ? (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-success-container text-on-success-container"
                >
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                      verified_user
                    </span>
                    <span className="font-label text-label-sm">
                      Đã giải mã AES-256-GCM · Chữ ký số RSA-PSS hợp lệ
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm tabular-nums">
                    {selectedInspected?.senderContact?.sigFingerprint || selectedMail.packageData?.senderFingerprint}
                  </span>
                </div>
              ) : selectedInspected?.missingKey ? (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-warning-container text-on-warning-container"
                >
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                      key_off
                    </span>
                    <span className="font-label text-label-sm">
                      Đã giải mã AES-256-GCM nhưng thiếu khóa công khai của {selectedMail.from} để xác minh chữ ký số.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveView('keys')}
                    className="font-label text-label-sm underline cursor-pointer"
                  >
                    Mở Quản lý khóa
                  </button>
                </div>
              ) : (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-error-container text-light-on-error-container"
                >
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                      gpp_bad
                    </span>
                    <span className="font-label text-label-sm">
                      {selectedInspected?.unencrypted
                        ? 'Cảnh báo: Thư không được mã hóa và chữ ký số KHÔNG hợp lệ!'
                        : selectedInspected?.error || 'Xác minh bảo mật thất bại.'}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-gutter-md max-w-prose pt-gutter-sm">
                {(decodedMsg?.body || '').split('\n').map((line, idx) => (
                  <p
                    key={idx}
                    className={`font-body text-body-lg text-light-on-surface dark:text-dark-on-surface text-pretty ${
                      line.trim() === '' ? 'h-2' : ''
                    }`}
                  >
                    {line}
                  </p>
                ))}
              </div>

              {/* Decrypted Attachments */}
              {Array.isArray(decodedMsg?.attachments) && decodedMsg.attachments.length > 0 && (
                <div className="flex flex-col gap-gutter-sm pt-gutter-sm">
                  {decodedMsg.attachments.map((att, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md rounded-DEFAULT bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                    >
                      <div className="flex items-center gap-gutter-sm">
                        <span className="material-symbols-outlined text-headline-md text-light-primary dark:text-dark-primary" aria-hidden="true">
                          {att.name?.endsWith('.pdf') ? 'picture_as_pdf' : 'description'}
                        </span>
                        <div className="flex flex-col">
                          <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                            {att.name}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {formatBytes(att.size)} · {selectedMail.packageData?.unencrypted ? 'chưa mã hóa' : 'đã giải mã'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDownloadAttachment(att)}
                        className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer"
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
            </div>
          </>
        )}
      </main>
    </div>
  );
}
