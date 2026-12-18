import { useState } from 'react';
import { BrandLogo } from '../components/BrandLogo.jsx';
import { useMailStore } from '../store/useMailStore.jsx';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function scorePassword(p) {
  let s = 0;
  if (p.length >= 10) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p) || p.length >= 16) s++;
  return s;
}

export function AuthView() {
  const {
    identity,
    encryptedVault,
    registerNewIdentity,
    unlockIdentity,
    loginWithPrivateFile,
    resetAllData,
    setActiveView,
    darkMode,
    setDarkMode,
  } = useMailStore();

  const [tab, setTab] = useState('login');

  // Login state
  const [loginEmail, setLoginEmail] = useState(identity?.email || '');
  const [loginPw, setLoginPw] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginKeyName, setLoginKeyName] = useState('');
  const [loginKeyText, setLoginKeyText] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);
  const [loginFieldErrs, setLoginFieldErrs] = useState({});
  const [loginStatus, setLoginStatus] = useState({ type: '', text: '' });

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPw, setRegPw] = useState('');
  const [regPw2, setRegPw2] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [seedDemo, setSeedDemo] = useState(true);
  const [regFieldErrs, setRegFieldErrs] = useState({});
  const [regStatus, setRegStatus] = useState('');
  const [regDoneData, setRegDoneData] = useState(null);

  const [busy, setBusy] = useState(false);

  const hasSavedLocalVault = Boolean(identity && encryptedVault);
  const pwScore = scorePassword(regPw);
  const pwHints = ['Rất yếu', 'Yếu', 'Trung bình', 'Khá mạnh', 'Mạnh'];

  const handlePickLoginKey = async (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setLoginKeyName('');
      setLoginKeyText('');
      return;
    }
    setLoginKeyName(file.name);
    const text = await file.text();
    setLoginKeyText(text);
    setLoginStatus({ type: '', text: '' });
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const em = loginEmail.trim();
    const errs = {
      email: EMAIL_RE.test(em) ? '' : 'Nhập email đúng định dạng, ví dụ ban@anm.vn.',
      pw: loginPw ? '' : 'Nhập mật khẩu.',
    };
    setLoginFieldErrs(errs);
    if (errs.email || errs.pw) {
      setLoginStatus({ type: '', text: '' });
      return;
    }

    setBusy(true);
    setLoginStatus({ type: '', text: '' });
    try {
      if (loginKeyText) {
        await loginWithPrivateFile({
          email: em,
          passphrase: loginPw,
          fileText: loginKeyText,
        });
        return;
      }

      if (hasSavedLocalVault && identity.email.toLowerCase() === em.toLowerCase()) {
        await unlockIdentity(loginPw);
        return;
      }

      setLoginStatus({
        type: 'error',
        text: 'Chọn tệp khóa riêng (.pem / .anmkey / .asc) để giải mã thư và ký thư.',
      });
    } catch (err) {
      setLoginStatus({
        type: 'error',
        text: err.message || 'Đăng nhập thất bại. Kiểm tra lại mật khẩu hoặc tệp khóa.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    const n = regName.trim();
    const em = regEmail.trim();
    const errs = {
      name: n ? '' : 'Nhập họ và tên.',
      email: EMAIL_RE.test(em) ? '' : 'Nhập email đúng định dạng, ví dụ ban@anm.vn.',
      pw: pwScore >= 3 && regPw.length >= 10 ? '' : 'Mật khẩu cần tối thiểu 10 ký tự, có chữ hoa, chữ thường và số.',
      pw2: regPw && regPw === regPw2 ? '' : 'Mật khẩu nhập lại chưa khớp.',
    };
    setRegFieldErrs(errs);
    setRegStatus('');
    if (Object.values(errs).some(Boolean)) return;

    if (!window.crypto?.subtle) {
      setRegStatus('Trình duyệt này không hỗ trợ tạo khóa RSA. Dùng trình duyệt mới hơn.');
      return;
    }

    setBusy(true);
    try {
      const created = await registerNewIdentity({
        email: em,
        displayName: n,
        passphrase: regPw,
        modulusLength: 2048,
        seedDemo,
        autoEnter: false,
      });
      setRegDoneData(created);
    } catch (err) {
      setRegStatus(err.message || 'Không tạo được khóa. Thử lại sau.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPrivatePem = () => {
    if (!regDoneData?.privateKeys) return;
    const pemOut = `${regDoneData.privateKeys.encPrivatePem}\n${regDoneData.privateKeys.sigPrivatePem}\n`;
    const blob = new Blob([pemOut], { type: 'application/x-pem-file' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `anm-mail-private-key-${regDoneData.identity.email.split('@')[0]}.pem`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col justify-between p-gutter-lg lg:p-gutter-xl bg-[#F8FAFC] dark:bg-[#0B0F19] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      {/* Top Utility Bar */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between gap-gutter-md">
        <BrandLogo size="md" darkSurface={darkMode} />
        <button
          type="button"
          onClick={() => setDarkMode((d) => !d)}
          className="inline-flex items-center gap-gutter-xs px-gutter-sm py-1.5 rounded-DEFAULT border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white font-label text-label-sm cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {darkMode ? 'light_mode' : 'dark_mode'}
          </span>
          <span>{darkMode ? 'Giao diện sáng' : 'Giao diện tối'}</span>
        </button>
      </header>

      {/* Centered Authentication Card */}
      <main className="w-full max-w-md mx-auto my-auto py-gutter-xl">
        <div className="w-full rounded-xl bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-[#334155] p-gutter-lg sm:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
          {/* Horizontal Tabs */}
          <div className="w-full flex flex-col gap-gutter-lg">
            <div
              role="tablist"
              aria-label="Xác thực tài khoản ANM Mail"
              className="grid grid-cols-2 p-1 rounded-md bg-[#F1F5F9] dark:bg-[#1E293B] border border-[#E2E8F0] dark:border-[#334155] gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                onClick={() => {
                  setTab('login');
                  setLoginStatus({ type: '', text: '' });
                }}
                className={`px-gutter-md py-gutter-sm rounded-sm font-label text-label-lg cursor-pointer transition-colors ${
                  tab === 'login'
                    ? 'bg-white dark:bg-[#0F172A] text-[#1D4ED8] dark:text-[#93C5FD] shadow-sm'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'register'}
                onClick={() => {
                  setTab('register');
                  setRegStatus('');
                }}
                className={`px-gutter-md py-gutter-sm rounded-sm font-label text-label-lg cursor-pointer transition-colors ${
                  tab === 'register'
                    ? 'bg-white dark:bg-[#0F172A] text-[#1D4ED8] dark:text-[#93C5FD] shadow-sm'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                Đăng ký
              </button>
            </div>

            {/* Panel 1: Login */}
            {tab === 'login' && (
              <section role="tabpanel" className="flex flex-col gap-gutter-lg">
                <div className="flex flex-col gap-gutter-xs">
                  <h1 className="font-headline text-headline-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                    Chào mừng trở lại
                  </h1>
                  <p className="font-body text-body-md text-[#475569] dark:text-[#94A3B8] text-pretty">
                    Đăng nhập để đọc và gửi thư đã mã hóa.
                  </p>
                </div>

                {hasSavedLocalVault && (
                  <div className="px-gutter-sm py-gutter-xs rounded-DEFAULT bg-[#DBEAFE]/60 dark:bg-[#1E3A8A]/40 border border-[#93C5FD]/50 flex items-center justify-between gap-gutter-xs">
                    <span className="font-body text-body-sm text-[#1E3A8A] dark:text-[#DBEAFE] truncate">
                      Đã lưu khóa cục bộ: <strong>{identity.email}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        resetAllData();
                        setLoginEmail('');
                        setLoginPw('');
                      }}
                      className="font-label text-label-sm text-[#B91C1C] dark:text-[#FCA5A5] hover:underline shrink-0 cursor-pointer"
                    >
                      Xóa
                    </button>
                  </div>
                )}

                <form onSubmit={handleLoginSubmit} noValidate className="flex flex-col gap-gutter-md">
                  {/* Email */}
                  <div className="flex flex-col gap-gutter-xs w-full">
                    <label htmlFor="l-email" className="font-label text-label-sm text-[#0F172A] dark:text-[#F8FAFC]">
                      Email
                    </label>
                    <div className="relative flex items-center">
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined text-[18px] text-[#64748B] absolute left-3 pointer-events-none"
                      >
                        mail
                      </span>
                      <input
                        id="l-email"
                        type="email"
                        autoComplete="username"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="ban@anm.vn"
                        className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-DEFAULT border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#131C2E] text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#64748B] font-body text-body-md focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#DBEAFE] dark:focus:ring-[#1E40AF] focus:outline-none"
                      />
                    </div>
                    {loginFieldErrs.email && (
                      <p className="font-body text-body-sm text-[#B91C1C] dark:text-[#FCA5A5]">{loginFieldErrs.email}</p>
                    )}
                  </div>

                  {/* Password */}
                  <div className="flex flex-col gap-gutter-xs w-full">
                    <label htmlFor="l-pw" className="font-label text-label-sm text-[#0F172A] dark:text-[#F8FAFC]">
                      Mật khẩu
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="l-pw"
                        type={showLoginPw ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPw}
                        onChange={(e) => setLoginPw(e.target.value)}
                        placeholder="Nhập mật khẩu của bạn"
                        className="w-full pl-gutter-md pr-10 py-gutter-sm rounded-DEFAULT border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#131C2E] text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#64748B] font-body text-body-md focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#DBEAFE] dark:focus:ring-[#1E40AF] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPw((v) => !v)}
                        aria-label="Hiện hoặc ẩn mật khẩu"
                        className="absolute right-2 inline-flex items-center justify-center p-1 rounded text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {showLoginPw ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                    {loginFieldErrs.pw && (
                      <p className="font-body text-body-sm text-[#B91C1C] dark:text-[#FCA5A5]">{loginFieldErrs.pw}</p>
                    )}
                  </div>

                  {/* Private Key File */}
                  <div className="flex flex-col gap-gutter-xs w-full">
                    <label htmlFor="l-key" className="font-label text-label-sm text-[#0F172A] dark:text-[#F8FAFC]">
                      Khóa riêng {hasSavedLocalVault ? '(tùy chọn nếu đã lưu trên máy)' : ''}
                    </label>
                    <label
                      className={`flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-DEFAULT border ${
                        loginKeyName ? 'border-solid border-[#1D4ED8]' : 'border-dashed border-[#64748B]'
                      } bg-[#F8FAFC] dark:bg-[#131C2E] text-[#475569] dark:text-[#94A3B8] hover:border-[#1D4ED8] cursor-pointer transition-colors`}
                    >
                      <input
                        id="l-key"
                        type="file"
                        accept=".pem,.key,.txt,.anmkey,.asc"
                        onChange={handlePickLoginKey}
                        className="sr-only"
                      />
                      <span className="material-symbols-outlined text-[18px] text-[#1D4ED8] dark:text-[#93C5FD] shrink-0" aria-hidden="true">
                        key
                      </span>
                      <span className="font-body text-body-sm truncate">
                        {loginKeyName || 'Chọn tệp khóa riêng đã tải khi đăng ký'}
                      </span>
                    </label>
                  </div>

                  {/* Remember & Forgot */}
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberDevice}
                        onChange={(e) => setRememberDevice(e.target.checked)}
                        className="rounded-sm border-[#E2E8F0] text-[#1D4ED8] focus:ring-[#1D4ED8]"
                      />
                      <span className="font-body text-body-sm text-[#475569] dark:text-[#94A3B8]">
                        Ghi nhớ thiết bị này
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setLoginStatus({
                          type: 'info',
                          text: 'Vì khóa riêng nằm trên máy bạn, đặt lại mật khẩu không khôi phục được thư cũ. Dùng tệp khóa đã lưu.',
                        })
                      }
                      className="font-label text-label-sm text-[#1D4ED8] dark:text-[#93C5FD] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-DEFAULT bg-[#1D4ED8] dark:bg-[#93C5FD] text-white dark:text-[#1E3A8A] hover:bg-[#1E3A8A] dark:hover:bg-[#DBEAFE] font-label text-label-lg disabled:opacity-60 cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      lock_open
                    </span>
                    <span>{busy ? 'Đang mở khóa...' : 'Đăng nhập'}</span>
                  </button>

                  {loginStatus.text && (
                    <p
                      role="status"
                      className={`font-body text-body-sm text-center ${
                        loginStatus.type === 'info'
                          ? 'text-[#475569] dark:text-[#94A3B8]'
                          : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                      }`}
                    >
                      {loginStatus.text}
                    </p>
                  )}
                </form>

                <div className="pt-gutter-md border-t border-[#E2E8F0] dark:border-[#334155] text-center">
                  <span className="font-body text-body-sm text-[#475569] dark:text-[#94A3B8]">
                    Chưa có tài khoản?
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('register')}
                    className="font-label text-label-lg text-[#1D4ED8] dark:text-[#93C5FD] hover:underline ml-gutter-xs cursor-pointer"
                  >
                    Tạo tài khoản
                  </button>
                </div>
              </section>
            )}

            {/* Panel 2: Register */}
            {tab === 'register' && (
              <section role="tabpanel" className="flex flex-col gap-gutter-lg">
                {!regDoneData ? (
                  <>
                    <div className="flex flex-col gap-gutter-xs">
                      <h1 className="font-headline text-headline-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                        Tạo tài khoản
                      </h1>
                      <p className="font-body text-body-md text-[#475569] dark:text-[#94A3B8] text-pretty">
                        Cặp khóa RSA sẽ được tạo ngay trên trình duyệt của bạn.
                      </p>
                    </div>

                    <form onSubmit={handleRegisterSubmit} noValidate className="flex flex-col gap-gutter-md">
                      <div className="flex flex-col gap-gutter-xs w-full">
                        <label htmlFor="r-name" className="font-label text-label-sm text-[#0F172A] dark:text-[#F8FAFC]">
                          Họ và tên
                        </label>
                        <input
                          id="r-name"
                          type="text"
                          autoComplete="name"
                          value={regName}
                          onChange={(e) => setRegName(e.target.value)}
                          placeholder="Nguyễn Văn A"
                          className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#131C2E] text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#64748B] font-body text-body-md focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#DBEAFE] focus:outline-none"
                        />
                        {regFieldErrs.name && (
                          <p className="font-body text-body-sm text-[#B91C1C] dark:text-[#FCA5A5]">{regFieldErrs.name}</p>
                        )}
                      </div>

                      <div className="flex flex-col gap-gutter-xs w-full">
                        <label htmlFor="r-email" className="font-label text-label-sm text-[#0F172A] dark:text-[#F8FAFC]">
                          Email
                        </label>
                        <input
                          id="r-email"
                          type="email"
                          autoComplete="email"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="ban@anm.vn"
                          className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#131C2E] text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#64748B] font-body text-body-md focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#DBEAFE] focus:outline-none"
                        />
                        {regFieldErrs.email && (
                          <p className="font-body text-body-sm text-[#B91C1C] dark:text-[#FCA5A5]">{regFieldErrs.email}</p>
                        )}
                      </div>

                      <div className="flex flex-col gap-gutter-xs w-full">
                        <label htmlFor="r-pw" className="font-label text-label-sm text-[#0F172A] dark:text-[#F8FAFC]">
                          Mật khẩu
                        </label>
                        <div className="relative flex items-center">
                          <input
                            id="r-pw"
                            type={showRegPw ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={regPw}
                            onChange={(e) => setRegPw(e.target.value)}
                            placeholder="Tối thiểu 10 ký tự"
                            className="w-full pl-gutter-md pr-10 py-gutter-sm rounded-DEFAULT border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#131C2E] text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#64748B] font-body text-body-md focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#DBEAFE] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowRegPw((v) => !v)}
                            aria-label="Hiện hoặc ẩn mật khẩu"
                            className="absolute right-2 inline-flex items-center justify-center p-1 rounded text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              {showRegPw ? 'visibility_off' : 'visibility'}
                            </span>
                          </button>
                        </div>

                        {/* 4-bar Password Strength Meter */}
                        <div className="grid grid-cols-4 gap-gutter-xs pt-gutter-xs" aria-hidden="true">
                          {[0, 1, 2, 3].map((k) => {
                            let colorClass = 'bg-[#E2E8F0] dark:bg-[#334155]';
                            if (k < pwScore) {
                              colorClass =
                                pwScore <= 1 ? 'bg-[#B91C1C]' : pwScore === 2 ? 'bg-[#1D4ED8]' : 'bg-[#15803D]';
                            }
                            return <div key={k} className={`h-1 rounded-full transition-colors ${colorClass}`} />;
                          })}
                        </div>
                        <p className="font-body text-body-sm text-[#475569] dark:text-[#94A3B8]">
                          {regPw ? pwHints[pwScore] : 'Tối thiểu 10 ký tự, gồm chữ hoa, chữ thường và số.'}
                        </p>
                        {regFieldErrs.pw && (
                          <p className="font-body text-body-sm text-[#B91C1C] dark:text-[#FCA5A5]">{regFieldErrs.pw}</p>
                        )}
                      </div>

                      <div className="flex flex-col gap-gutter-xs w-full">
                        <label htmlFor="r-pw2" className="font-label text-label-sm text-[#0F172A] dark:text-[#F8FAFC]">
                          Nhập lại mật khẩu
                        </label>
                        <input
                          id="r-pw2"
                          type="password"
                          autoComplete="new-password"
                          value={regPw2}
                          onChange={(e) => setRegPw2(e.target.value)}
                          placeholder="Nhập lại mật khẩu"
                          className="w-full px-gutter-md py-gutter-sm rounded-DEFAULT border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#131C2E] text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#64748B] font-body text-body-md focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#DBEAFE] focus:outline-none"
                        />
                        {regFieldErrs.pw2 && (
                          <p className="font-body text-body-sm text-[#B91C1C] dark:text-[#FCA5A5]">{regFieldErrs.pw2}</p>
                        )}
                      </div>

                      <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={seedDemo}
                          onChange={(e) => setSeedDemo(e.target.checked)}
                          className="rounded-sm border-[#E2E8F0] text-[#1D4ED8] focus:ring-[#1D4ED8]"
                        />
                        <span className="font-body text-body-sm text-[#475569] dark:text-[#94A3B8]">
                          Khởi tạo kèm danh bạ và hộp thư mẫu
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-DEFAULT bg-[#1D4ED8] dark:bg-[#93C5FD] text-white dark:text-[#1E3A8A] hover:bg-[#1E3A8A] dark:hover:bg-[#DBEAFE] font-label text-label-lg disabled:opacity-60 cursor-pointer transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          verified_user
                        </span>
                        <span>{busy ? 'Đang tạo cặp khóa...' : 'Tạo tài khoản và khóa RSA'}</span>
                      </button>

                      {regStatus && (
                        <p role="status" className="font-body text-body-sm text-center text-[#B91C1C] dark:text-[#FCA5A5]">
                          {regStatus}
                        </p>
                      )}
                    </form>

                    <div className="pt-gutter-md border-t border-[#E2E8F0] dark:border-[#334155] text-center">
                      <span className="font-body text-body-sm text-[#475569] dark:text-[#94A3B8]">
                        Đã có tài khoản?
                      </span>
                      <button
                        type="button"
                        onClick={() => setTab('login')}
                        className="font-label text-label-lg text-[#1D4ED8] dark:text-[#93C5FD] hover:underline ml-gutter-xs cursor-pointer"
                      >
                        Đăng nhập
                      </button>
                    </div>
                  </>
                ) : (
                  /* Post-registration Key Backup View */
                  <div className="flex flex-col gap-gutter-md">
                    <div className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container w-fit">
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        check_circle
                      </span>
                      <span className="font-label text-label-sm">Đã tạo cặp khóa</span>
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <h2 className="font-headline text-headline-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                        Lưu khóa riêng ngay
                      </h2>
                      <p className="font-body text-body-md text-[#475569] dark:text-[#94A3B8] text-pretty">
                        Tải tệp khóa riêng và cất ở nơi an toàn để đăng nhập hoặc khôi phục khi cần.
                      </p>
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm text-[#0F172A] dark:text-[#F8FAFC]">
                        Vân tay khóa công khai (mã hóa)
                      </span>
                      <p className="font-mono text-mono-sm p-gutter-sm rounded-DEFAULT bg-[#F8FAFC] dark:bg-[#131C2E] border border-[#E2E8F0] dark:border-[#334155] text-[#0F172A] dark:text-[#F8FAFC] break-all tabular-nums">
                        {regDoneData.identity.encFingerprint}
                      </p>
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-sm text-[#0F172A] dark:text-[#F8FAFC]">
                        Vân tay khóa công khai (chữ ký)
                      </span>
                      <p className="font-mono text-mono-sm p-gutter-sm rounded-DEFAULT bg-[#F8FAFC] dark:bg-[#131C2E] border border-[#E2E8F0] dark:border-[#334155] text-[#0F172A] dark:text-[#F8FAFC] break-all tabular-nums">
                        {regDoneData.identity.sigFingerprint}
                      </p>
                    </div>

                    <p className="font-body text-body-sm text-[#475569] dark:text-[#94A3B8]">
                      Người nhận dùng vân tay này để kiểm tra khóa công khai của bạn là thật.
                    </p>

                    <button
                      type="button"
                      onClick={handleDownloadPrivatePem}
                      className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-DEFAULT bg-[#1D4ED8] dark:bg-[#93C5FD] text-white dark:text-[#1E3A8A] hover:bg-[#1E3A8A] font-label text-label-lg cursor-pointer transition-colors"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        download
                      </span>
                      <span>Tải khóa riêng</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveView('inbox')}
                      className="w-full inline-flex items-center justify-center px-gutter-lg py-gutter-sm rounded-DEFAULT border border-[#E2E8F0] dark:border-[#334155] bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-[#F8FAFC] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] font-label text-label-lg cursor-pointer transition-colors"
                    >
                      Tôi đã lưu, vào hộp thư
                    </button>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </main>

      <footer className="w-full max-w-5xl mx-auto text-center font-body text-body-sm text-[#64748B] dark:text-[#94A3B8]">
        ANM Mail · Mã hóa đầu-cuối cục bộ
      </footer>
    </div>
  );
}
