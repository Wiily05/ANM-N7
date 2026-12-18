import { useState } from 'react';
import { Badge } from '../components/Badge.jsx';
import { formatBytes } from '../crypto/utils.js';
import { useMailStore } from '../store/useMailStore.jsx';

export function BackupRestoreView() {
  const {
    identity,
    contacts,
    lastBackupAt,
    createBackupPackage,
    restoreBackupPackage,
  } = useMailStore();

  // Backup state
  const [includePrivate, setIncludePrivate] = useState(true);
  const [includePublic, setIncludePublic] = useState(true);
  const [includeContacts, setIncludeContacts] = useState(true);
  const [backupFormat, setBackupFormat] = useState('anmkey');
  const [backupPass, setBackupPass] = useState('anm-n7-secure-key');
  const [backupStatus, setBackupStatus] = useState('');
  const [backupError, setBackupError] = useState('');

  // Restore state
  const [restoreFilename, setRestoreFilename] = useState('');
  const [restoreFileSize, setRestoreFileSize] = useState(0);
  const [restoreRawText, setRestoreRawText] = useState('');
  const [restorePass, setRestorePass] = useState('anm-n7-secure-key');
  const [restoreMode, setRestoreMode] = useState('merge');
  const [restoreStatus, setRestoreStatus] = useState('');
  const [restoreError, setRestoreError] = useState('');

  const trustedCount = contacts.filter((c) => c.sigPublicPem || c.encPublicPem).length;

  const handleCreateBackup = async () => {
    setBackupError('');
    setBackupStatus('');
    try {
      const res = await createBackupPackage({
        includePrivate,
        includePublic,
        includeContacts,
        passphrase: backupPass,
        format: backupFormat,
      });
      const blob = new Blob([res.content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
      setBackupStatus(`Đã đóng gói ${res.filename} (SHA-256: ${res.checksum.slice(0, 16)}... đã xác thực).`);
    } catch (err) {
      setBackupError(err.message || 'Tạo bản sao lưu thất bại.');
    }
  };

  const handlePickRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreFilename(file.name);
    setRestoreFileSize(file.size);
    const text = await file.text();
    setRestoreRawText(text);
    setRestoreStatus('');
    setRestoreError('');
  };

  const handleRestoreBackup = async () => {
    setRestoreError('');
    setRestoreStatus('');
    try {
      const restored = await restoreBackupPackage({
        rawText: restoreRawText,
        passphrase: restorePass,
        mode: restoreMode,
      });
      setRestoreStatus(
        `Khôi phục thành công danh tính ${restored.identity.email} (RSA-${restored.identity.modulusLength}) và ${restored.contacts?.length || 0} liên hệ.`
      );
    } catch (err) {
      setRestoreError(err.message || 'Khôi phục thất bại.');
    }
  };

  return (
    <main className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-lg flex-1">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Sao lưu &amp; khôi phục
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Xuất gói danh tính mã hóa cục bộ hoặc khôi phục cặp khóa và danh bạ tin cậy từ tệp dự phòng.
          </p>
        </div>

        <Badge variant="success" icon="verified_user">
          Kho khóa cục bộ an toàn
        </Badge>
      </header>

      {/* Identity Summary Strip */}
      {identity && (
        <section className="bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                badge
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Danh tính hiện tại: {identity.email}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                Vân tay: {identity.sigFingerprint} · {trustedCount} khóa công khai liên hệ
              </span>
            </div>
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {lastBackupAt ? `Sao lưu gần nhất: ${lastBackupAt}` : 'Chưa xuất sao lưu trong phiên này'}
          </span>
        </section>
      )}

      {/* Two-Column Backup & Restore Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-lg items-stretch">
        {/* Left: Backup Card */}
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg shadow-sm">
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                  cloud_download
                </span>
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Sao lưu gói danh tính
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">Mã hóa cục bộ</span>
            </div>

            <p className="font-body text-body-sm text-light-on-surface-variant text-pretty">
              Toàn bộ khóa riêng được bọc bằng mật khẩu bảo vệ trước khi xuất ra máy tính của bạn.
            </p>

            <div className="flex flex-col gap-gutter-xs bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant rounded-DEFAULT p-gutter-md">
              <span className="font-label text-label-sm text-light-on-surface-variant">Thành phần sao lưu</span>
              <label className="flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePrivate}
                  onChange={(e) => setIncludePrivate(e.target.checked)}
                  className="rounded border-light-outline text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  Khóa riêng RSA-{identity?.modulusLength || 2048} (đã mã hóa)
                </span>
              </label>
              <label className="flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePublic}
                  onChange={(e) => setIncludePublic(e.target.checked)}
                  className="rounded border-light-outline text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  Khóa công khai cá nhân
                </span>
              </label>
              <label className="flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeContacts}
                  onChange={(e) => setIncludeContacts(e.target.checked)}
                  className="rounded border-light-outline text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  Danh bạ khóa công khai ({contacts.length} liên hệ)
                </span>
              </label>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="backup-format" className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Định dạng tệp xuất
              </label>
              <select
                id="backup-format"
                value={backupFormat}
                onChange={(e) => setBackupFormat(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT border border-light-outline bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              >
                <option value="anmkey">Gói sao lưu chuẩn (.anmkey)</option>
                <option value="asc">Định dạng văn bản (.asc)</option>
              </select>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="backup-passphrase" className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Mật khẩu mã hóa bản sao lưu
              </label>
              <input
                id="backup-passphrase"
                type="password"
                value={backupPass}
                onChange={(e) => setBackupPass(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT border border-light-outline bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {backupError && (
              <div className="bg-light-error-container text-light-on-error-container rounded-DEFAULT px-gutter-md py-gutter-sm font-body text-body-sm">
                {backupError}
              </div>
            )}
            {backupStatus && (
              <div className="bg-success-container text-on-success-container rounded-DEFAULT px-gutter-md py-gutter-sm flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-body text-body-sm">{backupStatus}</span>
              </div>
            )}
            <button
              type="button"
              onClick={handleCreateBackup}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                download
              </span>
              <span>Tạo &amp; tải bản sao lưu</span>
            </button>
          </div>
        </section>

        {/* Right: Restore Card */}
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg shadow-sm">
          <div className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                  restore
                </span>
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Khôi phục từ bản sao lưu
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">.anmkey / .asc</span>
            </div>

            <label className="border border-dashed border-light-outline rounded-md bg-light-surface dark:bg-dark-surface-container p-gutter-md flex flex-col items-center text-center gap-gutter-xs cursor-pointer hover:bg-light-surface-container-low">
              <span className="material-symbols-outlined text-headline-md text-light-primary" aria-hidden="true">
                upload_file
              </span>
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {restoreFilename || 'Chọn tệp .anmkey hoặc .asc'}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {restoreFileSize ? `${formatBytes(restoreFileSize)} · Sẵn sàng giải mã` : 'Nhấn để tải tệp sao lưu từ máy tính'}
              </span>
              <input type="file" accept=".anmkey,.asc,.json,.txt" onChange={handlePickRestoreFile} className="hidden" />
            </label>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="restore-passphrase" className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Mật khẩu giải mã bản sao lưu
              </label>
              <input
                id="restore-passphrase"
                type="password"
                value={restorePass}
                onChange={(e) => setRestorePass(e.target.value)}
                className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT border border-light-outline bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant rounded-DEFAULT p-gutter-md">
              <span className="font-label text-label-sm text-light-on-surface-variant">Chế độ khôi phục</span>
              <label className="flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="radio"
                  name="restore-mode"
                  value="merge"
                  checked={restoreMode === 'merge'}
                  onChange={() => setRestoreMode('merge')}
                  className="border-light-outline text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  Gộp khóa công khai mới vào danh bạ hiện tại
                </span>
              </label>
              <label className="flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="radio"
                  name="restore-mode"
                  value="replace"
                  checked={restoreMode === 'replace'}
                  onChange={() => setRestoreMode('replace')}
                  className="border-light-outline text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  Thay thế toàn bộ kho khóa cục bộ
                </span>
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {restoreError && (
              <div className="bg-light-error-container text-light-on-error-container rounded-DEFAULT px-gutter-md py-gutter-sm font-body text-body-sm">
                {restoreError}
              </div>
            )}
            {restoreStatus && (
              <div className="bg-success-container text-on-success-container rounded-DEFAULT px-gutter-md py-gutter-sm flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-body text-body-sm">{restoreStatus}</span>
              </div>
            )}
            <button
              type="button"
              disabled={!restoreRawText}
              onClick={handleRestoreBackup}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                key
              </span>
              <span>Giải mã &amp; khôi phục</span>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
