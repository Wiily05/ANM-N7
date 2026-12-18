// Component hiển thị Kết quả xác minh 4 bước (theo c_th_x_c_th_c_anm_n7_mail/code.html)
export function VerificationInspector({ result, senderName, senderFingerprint, onQuickImportKey }) {
  const steps = result?.steps || {
    unwrapKey: { status: 'pending', detail: 'Chưa kiểm tra' },
    decryptBody: { status: 'pending', detail: 'Chưa kiểm tra' },
    hashMatch: { status: 'pending', detail: 'Chưa kiểm tra' },
    verifySig: { status: 'pending', detail: 'Chưa kiểm tra' },
  };

  const stepItems = [
    { key: 'unwrapKey', title: 'Giải mã khóa AES', data: steps.unwrapKey },
    { key: 'decryptBody', title: 'Giải mã nội dung', data: steps.decryptBody },
    { key: 'hashMatch', title: 'Băm nội dung', data: steps.hashMatch },
    { key: 'verifySig', title: 'Xác thực chữ ký', data: steps.verifySig },
  ];

  const renderIcon = (status) => {
    if (status === 'ok') {
      return (
        <span className="material-symbols-outlined filled text-headline-md text-success shrink-0" aria-hidden="true">
          check_circle
        </span>
      );
    }
    if (status === 'warning') {
      return (
        <span className="material-symbols-outlined filled text-headline-md text-warning shrink-0" aria-hidden="true">
          warning
        </span>
      );
    }
    if (status === 'error') {
      return (
        <span className="material-symbols-outlined filled text-headline-md text-light-error shrink-0" aria-hidden="true">
          cancel
        </span>
      );
    }
    return (
      <span className="material-symbols-outlined text-headline-md text-light-outline shrink-0" aria-hidden="true">
        radio_button_unchecked
      </span>
    );
  };

  const overallShieldColor =
    result?.verified && result?.encrypted
      ? 'text-success'
      : result?.missingKey || result?.untrustedContact
      ? 'text-warning'
      : 'text-light-error';

  return (
    <aside
      aria-label="Kết quả xác minh bảo mật"
      className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md shadow-sm"
    >
      <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
        <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Kết quả xác minh
        </h2>
        <span className={`material-symbols-outlined text-title-md ${overallShieldColor}`} aria-hidden="true">
          shield
        </span>
      </header>

      <ol className="flex flex-col gap-gutter-md">
        {stepItems.map((item) => (
          <li key={item.key} className="flex items-start gap-gutter-sm">
            {renderIcon(item.data?.status)}
            <div className="flex flex-col">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                {item.title}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {item.data?.detail}
              </span>
            </div>
          </li>
        ))}
      </ol>

      {result?.missingKey && onQuickImportKey && (
        <button
          type="button"
          onClick={onQuickImportKey}
          className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-DEFAULT bg-warning-container text-on-warning-container font-label text-label-sm hover:opacity-90 cursor-pointer"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            key
          </span>
          <span>Nhập khóa công khai của {senderName || 'người gửi'}</span>
        </button>
      )}

      <div className="p-gutter-sm rounded-DEFAULT bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Vân tay người gửi
        </span>
        <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums break-all">
          {senderFingerprint || result?.senderContact?.sigFingerprint || result?.payload?.senderFingerprint || 'Chưa xác thực'}
        </span>
      </div>

      {result?.digestHex && (
        <div className="p-gutter-sm rounded-DEFAULT bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            SHA-256 Digest nội dung
          </span>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums break-all">
            {result.digestHex}
          </span>
        </div>
      )}
    </aside>
  );
}
