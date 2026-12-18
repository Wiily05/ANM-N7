import { useState } from 'react';
import { useMailStore } from '../store/useMailStore.jsx';
import { BrandLogo } from './BrandLogo.jsx';

export function AppShell({ children, searchPlaceholder = 'Tìm kiếm thư, người gửi, vân tay khóa...' }) {
  const {
    identity,
    counts,
    activeView,
    setActiveView,
    activeFolder,
    setActiveFolder,
    globalSearch,
    setGlobalSearch,
    lockSession,
    darkMode,
    setDarkMode,
    setComposeDraft,
  } = useMailStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const openCompose = () => {
    setComposeDraft(null);
    setActiveView('compose');
    setMobileMenuOpen(false);
  };

  const selectFolder = (folderId) => {
    setActiveFolder(folderId);
    setActiveView('inbox');
    setMobileMenuOpen(false);
  };

  const selectView = (viewId) => {
    setActiveView(viewId);
    setMobileMenuOpen(false);
  };

  const folderItems = [
    { id: 'inbox', label: 'Hộp thư đến', icon: 'inbox', badge: counts.inbox },
    { id: 'drafts', label: 'Thư nháp', icon: 'drafts', badge: counts.drafts || null },
    { id: 'sent', label: 'Đã gửi', icon: 'send', badge: counts.sent || null },
    { id: 'archive', label: 'Lưu trữ', icon: 'archive', badge: counts.archive || null },
    { id: 'spam', label: 'Thư rác', icon: 'report', badge: counts.spam || null },
  ];

  const securityItems = [
    { id: 'keys', label: 'Quản lý khóa RSA', icon: 'key' },
    { id: 'backup', label: 'Sao lưu & khôi phục', icon: 'backup' },
    { id: 'decrypt', label: 'Nhập & giải mã email', icon: 'lock_open' },
  ];

  const isMailSpace = activeView === 'inbox' || activeView === 'reader';

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-dark-background text-light-on-surface dark:text-dark-on-surface">
      {/* Thunderbird Unified Top Toolbar */}
      <header className="bg-navy-shell dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md sticky top-0 z-30">
        <div className="flex items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={() => selectView('inbox')}
            className="flex items-center gap-gutter-sm cursor-pointer"
          >
            <BrandLogo size="md" darkSurface={darkMode} />
          </button>
        </div>

        {/* Global Search */}
        <label className="relative flex items-center w-full max-w-md">
          <span className="sr-only">Tìm kiếm toàn cục</span>
          <span
            className="material-symbols-outlined absolute left-3 text-light-on-surface-variant dark:text-dark-on-surface-variant text-title-md pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="mail-search"
            type="search"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-10 pr-gutter-md py-gutter-xs rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-body text-body-sm placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
          />
        </label>

        <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm shrink-0">
          {identity && (
            <span className="hidden md:inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {identity.email}
            </span>
          )}
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            title={darkMode ? 'Chế độ sáng' : 'Chế độ tối'}
            aria-label="Chuyển giao diện sáng/tối"
            className="p-gutter-xs rounded-DEFAULT text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {darkMode ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
          <button
            type="button"
            onClick={lockSession}
            title="Khóa phiên & quay về đăng nhập"
            aria-label="Khóa phiên làm việc"
            className="hidden sm:inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface font-label text-label-sm hover:bg-light-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              lock
            </span>
            <span>Khóa</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Menu điều hướng"
            className="lg:hidden p-gutter-xs rounded-DEFAULT text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-b border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={openCompose}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-primary text-light-on-primary font-label text-label-lg"
          >
            <span className="material-symbols-outlined text-title-md">add</span>
            <span>Thư mới</span>
          </button>
          <div className="grid grid-cols-2 gap-gutter-xs">
            {folderItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectFolder(item.id)}
                className={`flex items-center justify-between px-gutter-sm py-gutter-xs rounded-DEFAULT text-body-sm ${
                  isMailSpace && activeFolder === item.id
                    ? 'bg-navy-active text-on-navy-active font-label'
                    : 'hover:bg-light-surface-container-low'
                }`}
              >
                <span className="flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-body-md">{item.icon}</span>
                  <span>{item.label}</span>
                </span>
                {item.badge ? <span className="tabular-nums text-label-sm">{item.badge}</span> : null}
              </button>
            ))}
            {securityItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectView(item.id)}
                className={`flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-DEFAULT text-body-sm ${
                  activeView === item.id
                    ? 'bg-navy-active text-on-navy-active font-label'
                    : 'hover:bg-light-surface-container-low'
                }`}
              >
                <span className="material-symbols-outlined text-body-md">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={lockSession}
            className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-DEFAULT border border-light-outline-variant text-label-sm"
          >
            <span className="material-symbols-outlined text-body-md">lock</span>
            <span>Khóa phiên</span>
          </button>
        </div>
      )}

      {/* Thunderbird Body */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[52px_228px_1fr]">
        {/* 1. Spaces Toolbar (Vertical Icon Rail) */}
        <aside
          aria-label="Thanh không gian"
          className="hidden lg:flex flex-col items-center justify-between py-gutter-md bg-navy-shell dark:bg-dark-surface-container-low border-r border-light-outline-variant dark:border-dark-outline-variant"
        >
          <div className="flex flex-col items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => selectFolder('inbox')}
              title="Thư"
              aria-label="Thư"
              aria-current={isMailSpace ? 'page' : undefined}
              className={`w-9 h-9 rounded-DEFAULT flex items-center justify-center cursor-pointer transition-colors ${
                isMailSpace
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-on-navy-shell dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                mail
              </span>
            </button>
            <button
              type="button"
              onClick={() => selectView('keys')}
              title="Quản lý khóa RSA"
              aria-label="Quản lý khóa"
              aria-current={activeView === 'keys' ? 'page' : undefined}
              className={`w-9 h-9 rounded-DEFAULT flex items-center justify-center cursor-pointer transition-colors ${
                activeView === 'keys'
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-on-navy-shell dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                key
              </span>
            </button>
            <button
              type="button"
              onClick={openCompose}
              title="Soạn thư mới"
              aria-label="Soạn thư"
              aria-current={activeView === 'compose' ? 'page' : undefined}
              className={`w-9 h-9 rounded-DEFAULT flex items-center justify-center cursor-pointer transition-colors ${
                activeView === 'compose'
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-on-navy-shell dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                edit_square
              </span>
            </button>
            <button
              type="button"
              onClick={() => selectView('decrypt')}
              title="Nhập & giải mã email"
              aria-label="Nhập và giải mã"
              aria-current={activeView === 'decrypt' ? 'page' : undefined}
              className={`w-9 h-9 rounded-DEFAULT flex items-center justify-center cursor-pointer transition-colors ${
                activeView === 'decrypt'
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-on-navy-shell dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                verified_user
              </span>
            </button>
            <button
              type="button"
              onClick={() => selectView('backup')}
              title="Sao lưu & khôi phục"
              aria-label="Sao lưu và khôi phục"
              aria-current={activeView === 'backup' ? 'page' : undefined}
              className={`w-9 h-9 rounded-DEFAULT flex items-center justify-center cursor-pointer transition-colors ${
                activeView === 'backup'
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-on-navy-shell dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                backup
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={lockSession}
            title="Khóa phiên / Chuyển tài khoản"
            aria-label="Khóa phiên"
            className="w-9 h-9 rounded-DEFAULT text-on-navy-shell dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              lock
            </span>
          </button>
        </aside>

        {/* 2. Folder Tree Pane */}
        <aside
          aria-label="Cây thư mục"
          className="hidden lg:flex bg-light-surface dark:bg-dark-surface border-r border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex-col gap-gutter-lg"
        >
          <button
            type="button"
            onClick={openCompose}
            className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary cursor-pointer transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span>Thư mới</span>
          </button>

          <nav className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="px-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Thư mục hợp nhất
              </span>
              {folderItems.map((item) => {
                const selected = isMailSpace && activeFolder === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectFolder(item.id)}
                    aria-current={selected ? 'page' : undefined}
                    className={`w-full flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-xs rounded-DEFAULT cursor-pointer transition-colors ${
                      selected
                        ? 'bg-navy-active text-on-navy-active font-label text-label-lg'
                        : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-body text-body-md'
                    }`}
                  >
                    <span className="flex items-center gap-gutter-sm">
                      <span
                        className={`material-symbols-outlined text-title-md ${
                          selected ? '' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {item.badge ? (
                      <span
                        className={`inline-flex items-center justify-center min-w-6 px-gutter-xs rounded-full font-label text-label-sm tabular-nums ${
                          selected
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <span className="px-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Bảo mật &amp; Khóa
              </span>
              {securityItems.map((item) => {
                const selected = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectView(item.id)}
                    aria-current={selected ? 'page' : undefined}
                    className={`w-full flex items-center gap-gutter-sm px-gutter-sm py-gutter-xs rounded-DEFAULT cursor-pointer transition-colors ${
                      selected
                        ? 'bg-navy-active text-on-navy-active font-label text-label-lg'
                        : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-body text-body-md'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-title-md ${
                        selected ? '' : 'text-light-primary dark:text-dark-primary'
                      }`}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <span className="px-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Thẻ trạng thái
              </span>
              <div className="flex items-center gap-gutter-sm px-gutter-sm py-gutter-xs text-light-on-surface dark:text-dark-on-surface">
                <span className="material-symbols-outlined text-body-md text-success" aria-hidden="true">
                  label
                </span>
                <span className="font-body text-body-sm tabular-nums">
                  Đã xác thực ({counts.verifiedCount})
                </span>
              </div>
              <div className="flex items-center gap-gutter-sm px-gutter-sm py-gutter-xs text-light-on-surface dark:text-dark-on-surface">
                <span className="material-symbols-outlined text-body-md text-light-error" aria-hidden="true">
                  label
                </span>
                <span className="font-body text-body-sm tabular-nums">
                  Chữ ký lỗi ({counts.invalidCount})
                </span>
              </div>
              <div className="flex items-center gap-gutter-sm px-gutter-sm py-gutter-xs text-light-on-surface dark:text-dark-on-surface">
                <span className="material-symbols-outlined text-body-md text-warning" aria-hidden="true">
                  label
                </span>
                <span className="font-body text-body-sm tabular-nums">
                  Thiếu khóa ({counts.missingKeyCount})
                </span>
              </div>
            </div>
          </nav>
        </aside>

        {/* Main Workspace Content */}
        <div className="min-w-0 flex flex-col">{children}</div>
      </div>
    </div>
  );
}
