import { useMemo, useState } from 'react';
import { Badge } from '../components/Badge.jsx';
import { buildPublicBundle, parsePublicBundle } from '../crypto/keys.js';
import { useMailStore } from '../store/useMailStore.jsx';

export function KeyManagerView() {
  const {
    identity,
    contacts,
    globalSearch,
    upsertContactKey,
    setContactTrust,
    deleteContact,
    setActiveView,
  } = useMailStore();

  const [showImportModal, setShowImportModal] = useState(false);
  const [showMyPublicModal, setShowMyPublicModal] = useState(false);
  const [viewingContact, setViewingContact] = useState(null);

  const [importName, setImportName] = useState('');
  const [importEmail, setImportEmail] = useState('');
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [copiedBundle, setCopiedBundle] = useState(false);

  const filteredContacts = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter((c) =>
      [c.name, c.email, c.sigFingerprint || '', c.encFingerprint || '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [contacts, globalSearch]);

  const myPublicBundleJson = useMemo(() => {
    if (!identity) return '';
    return buildPublicBundle(identity);
  }, [identity]);

  const openImportForContact = (contact = null) => {
    setImportError('');
    setImportName(contact?.name || '');
    setImportEmail(contact?.email || '');
    if (contact?.availableSamplePublicBundle) {
      setImportText(buildPublicBundle(contact.availableSamplePublicBundle));
    } else {
      setImportText('');
    }
    setShowImportModal(true);
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    setImportError('');
    try {
      const parsed = await parsePublicBundle(importText);
      const finalEmail = (importEmail || parsed.email).trim().toLowerCase();
      if (!finalEmail || !finalEmail.includes('@')) {
        throw new Error('Vui lòng nhập địa chỉ email của chủ sở hữu khóa.');
      }
      upsertContactKey({
        name: importName.trim() || parsed.displayName || finalEmail.split('@')[0],
        email: finalEmail,
        encPublicPem: parsed.encPublicPem,
        sigPublicPem: parsed.sigPublicPem,
        encFingerprint: parsed.encFingerprint,
        sigFingerprint: parsed.sigFingerprint,
        trust: 'trusted',
      });
      setShowImportModal(false);
    } catch (err) {
      setImportError(err.message || 'Khóa công khai không hợp lệ.');
    }
  };

  const handleDownloadMyPublic = () => {
    if (!identity) return;
    const blob = new Blob([myPublicBundleJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${identity.email.split('@')[0]}-public-key.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyMyPublic = async () => {
    await navigator.clipboard.writeText(myPublicBundleJson);
    setCopiedBundle(true);
    setTimeout(() => setCopiedBundle(false), 2000);
  };

  return (
    <main className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-lg flex-1">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Quản lý khóa
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Quản lý cặp khóa cá nhân và mức độ tin cậy khóa công khai của liên hệ.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openImportForContact(null)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container whitespace-nowrap cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            add_circle
          </span>
          <span>Nhập khóa công khai</span>
        </button>
      </header>

      {/* My Personal Key Card */}
      {identity && (
        <article className="bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Khóa của tôi · RSA-{identity.modulusLength}
              </h2>
              <Badge variant="success" icon="verified_user">
                Đang hoạt động
              </Badge>
            </div>
            <p className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {identity.sigFingerprint}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Tạo ngày {identity.createdAt} · Khóa riêng nằm trên thiết bị này
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setShowMyPublicModal(true)}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low cursor-pointer"
            >
              <span>Xuất khóa công khai</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('backup')}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low cursor-pointer"
            >
              <span>Sao lưu khóa riêng</span>
            </button>
          </div>
        </article>
      )}

      {/* Contacts' Public Keys Table */}
      <section aria-label="Khóa công khai của liên hệ" className="flex flex-col gap-gutter-sm">
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Khóa công khai của liên hệ
        </h2>

        <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md overflow-hidden shadow-sm">
          <div className="hidden md:grid md:grid-cols-[160px_180px_1fr_148px_120px] gap-gutter-md px-gutter-lg py-gutter-sm bg-light-surface dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant">Liên hệ</span>
            <span className="font-label text-label-sm text-light-on-surface-variant">Email</span>
            <span className="font-label text-label-sm text-light-on-surface-variant">Dấu vân tay khóa</span>
            <span className="font-label text-label-sm text-light-on-surface-variant">Tin cậy</span>
            <span className="font-label text-label-sm text-light-on-surface-variant text-right">Thao tác</span>
          </div>

          <ul className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {filteredContacts.length === 0 && (
              <li className="px-gutter-lg py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
                Chưa có liên hệ nào. Nhấn <strong>Nhập khóa công khai</strong> để thêm khóa người nhận/người gửi.
              </li>
            )}
            {filteredContacts.map((contact) => {
              const hasKey = Boolean(contact.sigPublicPem || contact.encPublicPem);
              return (
                <li
                  key={contact.id}
                  className="grid grid-cols-1 md:grid-cols-[160px_180px_1fr_148px_120px] items-center gap-gutter-md px-gutter-lg py-gutter-md"
                >
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {contact.name}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {contact.email}
                  </span>
                  {hasKey ? (
                    <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums break-all">
                      {contact.sigFingerprint || contact.encFingerprint}
                    </span>
                  ) : (
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Chưa có khóa công khai
                    </span>
                  )}

                  <div>
                    {!hasKey ? (
                      <Badge variant="warning" icon="key_off">
                        Thiếu khóa
                      </Badge>
                    ) : contact.trust === 'trusted' ? (
                      <Badge variant="success" icon="verified">
                        Đã tin cậy
                      </Badge>
                    ) : (
                      <Badge variant="info" icon="help">
                        Chưa xác minh
                      </Badge>
                    )}
                  </div>

                  <div className="flex justify-end gap-gutter-xs">
                    {hasKey ? (
                      <button
                        type="button"
                        onClick={() => setViewingContact(contact)}
                        className="px-gutter-md py-gutter-xs rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer"
                      >
                        Xem
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openImportForContact(contact)}
                        className="px-gutter-md py-gutter-xs rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container-low cursor-pointer"
                      >
                        Nhập
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Modal: Export My Public Key */}
      {showMyPublicModal && identity && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-gutter-md">
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant rounded-md w-full max-w-xl p-gutter-lg flex flex-col gap-gutter-md shadow-lg">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md">Gói khóa công khai của bạn ({identity.email})</h3>
              <button
                type="button"
                onClick={() => setShowMyPublicModal(false)}
                className="p-1 text-light-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Chia sẻ khóa công khai này cho người khác để họ gửi thư mã hóa và xác minh chữ ký của bạn.
            </p>
            <textarea
              readOnly
              rows={10}
              value={myPublicBundleJson}
              className="w-full p-gutter-sm rounded-DEFAULT bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant font-mono text-mono-sm"
            />
            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={handleCopyMyPublic}
                className="px-gutter-md py-gutter-xs rounded-DEFAULT border border-light-outline-variant font-label text-label-sm cursor-pointer"
              >
                {copiedBundle ? 'Đã sao chép!' : 'Sao chép JSON'}
              </button>
              <button
                type="button"
                onClick={handleDownloadMyPublic}
                className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
              >
                Tải tệp .json
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Import Contact Public Key */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-gutter-md">
          <form
            onSubmit={handleImportSubmit}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant rounded-md w-full max-w-xl p-gutter-lg flex flex-col gap-gutter-md shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md">Nhập khóa công khai liên hệ</h3>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="p-1 text-light-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {importError && (
              <div className="px-gutter-sm py-gutter-xs rounded-DEFAULT bg-light-error-container text-light-on-error-container font-body text-body-sm">
                {importError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm">Tên liên hệ</span>
                <input
                  type="text"
                  value={importName}
                  onChange={(e) => setImportName(e.target.value)}
                  placeholder="Dũng Phạm"
                  className="px-gutter-sm py-gutter-xs rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container font-body text-body-sm"
                />
              </label>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm">Email liên hệ</span>
                <input
                  type="email"
                  value={importEmail}
                  onChange={(e) => setImportEmail(e.target.value)}
                  placeholder="dung@anm.vn"
                  className="px-gutter-sm py-gutter-xs rounded-DEFAULT border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container font-body text-body-sm"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm">
                Nội dung khóa công khai
              </span>
              <textarea
                rows={8}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='Dán JSON khóa công khai hoặc PEM tại đây...'
                className="w-full p-gutter-sm rounded-DEFAULT bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant font-mono text-mono-sm"
              />
            </label>

            <div className="flex justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-gutter-md py-gutter-xs rounded-DEFAULT border border-light-outline-variant font-label text-label-sm cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
              >
                Xác minh &amp; lưu khóa
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: View Contact Key Details */}
      {viewingContact && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-gutter-md">
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant rounded-md w-full max-w-xl p-gutter-lg flex flex-col gap-gutter-md shadow-lg">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-title-md">
                Chi tiết khóa: {viewingContact.name} ({viewingContact.email})
              </h3>
              <button
                type="button"
                onClick={() => setViewingContact(null)}
                className="p-1 text-light-on-surface-variant cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-gutter-sm rounded-DEFAULT bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Vân tay khóa ký số
              </span>
              <span className="font-mono text-mono-sm tabular-nums">{viewingContact.sigFingerprint}</span>
              <span className="font-label text-label-sm text-light-on-surface-variant pt-1">
                Vân tay khóa mã hóa
              </span>
              <span className="font-mono text-mono-sm tabular-nums">{viewingContact.encFingerprint}</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  deleteContact(viewingContact.id);
                  setViewingContact(null);
                }}
                className="px-gutter-sm py-gutter-xs rounded-DEFAULT text-light-error border border-light-error/30 font-label text-label-sm cursor-pointer"
              >
                Xóa liên hệ
              </button>
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => {
                    const nextTrust = viewingContact.trust === 'trusted' ? 'unverified' : 'trusted';
                    setContactTrust(viewingContact.id, nextTrust);
                    setViewingContact((c) => ({ ...c, trust: nextTrust }));
                  }}
                  className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                >
                  {viewingContact.trust === 'trusted' ? 'Đánh dấu chưa xác minh' : 'Xác nhận tin cậy'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
