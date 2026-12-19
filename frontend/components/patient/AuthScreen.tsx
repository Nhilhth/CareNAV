'use client';

import Image from 'next/image';
import React, { useEffect, useRef, useState } from 'react';
import * as api from './constants';
import { MOCK_DEMO_LOGINS, MOCK_OTP, OTP_TTL_SECONDS, POLICY_VERSION, ROLE_LABEL, passwordIssues } from './constants';
import type { AuthUser, Gender, VerifyChannel } from './constants';
import { ErrorNotice, btnPrimary, inputCls, labelCls } from './AIDisclaimer';

/* =====================================================================
 * Màn hình xác thực dùng chung cho mọi vai trò
 * - Đăng nhập        POST /auth/login (Bệnh nhân, Điều dưỡng, Bác sĩ, Cán bộ KHTH, Quản trị viên)
 * - Xác thực 2 lớp   POST /auth/mfa/verify (nhân sự, KHTH, quản trị — FR-6.5)
 * - Đổi mật khẩu     POST /auth/password/change (bắt buộc ở lần đăng nhập đầu)
 * - Đăng ký          POST /auth/register → POST /auth/verify (chỉ bệnh nhân tự đăng ký)
 * - Quên mật khẩu    POST /auth/password/forgot → POST /auth/password/reset
 * ===================================================================== */

type Mode = 'login' | 'register' | 'verify' | 'forgot' | 'reset' | 'mfa' | 'change';

interface Props {
  onAuthenticated: (user: AuthUser) => void;
  // Phiên đã có nhưng còn phải đổi mật khẩu lần đầu (vd: tải lại trang giữa chừng)
  pendingPasswordChange?: AuthUser | null;
}

interface PendingVerify {
  user_id: string;
  identifier: string;
  channels: VerifyChannel[];
  masked?: string | null;
}


const PW_RULES: [keyof ReturnType<typeof passwordIssues>, string][] = [
  ['length', 'Ít nhất 8 ký tự'],
  ['upper', 'Có chữ in hoa'],
  ['digit', 'Có chữ số'],
  ['special', 'Có ký tự đặc biệt'],
];

/* ---------- Thành phần nhỏ ---------- */
function PasswordInput({
  id,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`${inputCls} pr-16`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#33B4AA] hover:text-[#1e4a3b] px-1.5 py-1"
        aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
      >
        {show ? 'Ẩn' : 'Hiện'}
      </button>
    </div>
  );
}

function PasswordChecklist({ value }: { value: string }) {
  const res = passwordIssues(value);
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-1 mt-2">
      {PW_RULES.map(([k, text]) => (
        <li key={k} className={`text-[11px] flex items-center gap-1.5 ${res[k] ? 'text-emerald-700' : 'text-slate-400'}`}>
          <span
            className={`w-3.5 h-3.5 rounded-full grid place-items-center text-[9px] font-bold ${
              res[k] ? 'bg-emerald-500 text-white' : 'border border-slate-300'
            }`}
          >
            {res[k] ? '✓' : ''}
          </span>
          {text}
        </li>
      ))}
    </ul>
  );
}

function OtpInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');
  const setAt = (i: number, d: string) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join('').slice(0, 6));
  };
  return (
    <div className="flex gap-2 justify-between" onPaste={(e) => {
      const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
      if (t) {
        e.preventDefault();
        onChange(t);
        refs.current[Math.min(t.length, 5)]?.focus();
      }
    }}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          autoFocus={autoFocus && i === 0}
          maxLength={1}
          value={d}
          aria-label={`Chữ số ${i + 1}`}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(-1);
            setAt(i, v);
            if (v && i < 5) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
            if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
            if (e.key === 'ArrowRight' && i < 5) refs.current[i + 1]?.focus();
          }}
          className="w-11 h-12 sm:w-12 sm:h-13 text-center text-lg font-bold text-[#1e4a3b] border border-[#8FD7D2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#33B4AA] bg-white"
        />
      ))}
    </div>
  );
}

function Notice({ tone, children }: { tone: 'success' | 'info'; children?: React.ReactNode }) {
  const cls = tone === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-[#F3FBEF] border-[#DDF0E1] text-[#1e4a3b]';
  return <div className={`p-3 rounded-xl border text-xs ${cls}`}>{children}</div>;
}

function useCountdown(seconds: number, key: unknown) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    setLeft(seconds);
    const t = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [seconds, key]);
  return left;
}
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/* =====================================================================
 * Màn hình chính
 * ===================================================================== */
export default function AuthScreen({ onAuthenticated, pendingPasswordChange = null }: Props) {
  const [mode, setMode] = useState<Mode>(pendingPasswordChange ? 'change' : 'login');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Đăng nhập
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);

  // Đăng ký
  const [reg, setReg] = useState({ full_name: '', phone: '', email: '', dob: '', gender: '' as Gender | '', password: '', confirm: '' });
  const [agree, setAgree] = useState(false);

  // Xác minh OTP
  const [pending, setPending] = useState<PendingVerify | null>(null);
  const [channel, setChannel] = useState<VerifyChannel>('SMS');
  const [otp, setOtp] = useState('');
  const [otpRound, setOtpRound] = useState(0);
  const otpLeft = useCountdown(OTP_TTL_SECONDS, otpRound);
  const resendLeft = useCountdown(60, otpRound);

  // Xác thực 2 lớp & đổi mật khẩu lần đầu
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaUser, setMfaUser] = useState<AuthUser | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaRound, setMfaRound] = useState(0);
  const mfaLeft = useCountdown(300, mfaRound);
  const [changeUser, setChangeUser] = useState<AuthUser | null>(pendingPasswordChange);
  const [curPw, setCurPw] = useState('');
  const [chgPw, setChgPw] = useState('');
  const [chgPw2, setChgPw2] = useState('');

  // Quên / đặt lại mật khẩu
  const [resetId, setResetId] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [resetRound, setResetRound] = useState(0);
  const resetLeft = useCountdown(OTP_TTL_SECONDS, resetRound);

  const go = (m: Mode) => {
    setMode(m);
    setError(null);
    if (m !== 'login') setNotice(null);
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  /* ---------- Xử lý ---------- */
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      try {
        const res = await api.login({ identifier, password }, remember);
        const d = res.data;
        if (d.mfa_required && d.mfa_token) {
          setMfaToken(d.mfa_token);
          setMfaUser(d.user);
          setMfaCode('');
          setMfaRound((r) => r + 1);
          setNotice(null);
          setMode('mfa');
          return;
        }
        finish(d.user, password);
      } catch (err) {
        // Tài khoản chưa xác minh → đưa về bước nhập OTP nếu còn thông tin đăng ký
        if (api.isApiError(err) && err.details.some((d) => d.issue === 'NOT_VERIFIED')) {
          const p = api.getPendingVerification();
          if (p) {
            setPending(p);
            setChannel(p.channels[0] ?? 'SMS');
            setOtp('');
            await api.resendVerification({ user_id: p.user_id, channel: p.channels[0] ?? 'SMS' });
            setOtpRound((r) => r + 1);
            setMode('verify');
            setNotice('Tài khoản chưa được xác minh. Mã mới đã được gửi, vui lòng nhập để kích hoạt.');
            return;
          }
        }
        throw err;
      }
    });
  };

  // Hoàn tất đăng nhập: bắt đổi mật khẩu nếu là lần đầu, ngược lại vào cổng theo vai trò
  const finish = (user: AuthUser, currentPassword: string) => {
    if (user.must_change_password) {
      setChangeUser(user);
      setCurPw(currentPassword);
      setChgPw('');
      setChgPw2('');
      setNotice(null);
      setMode('change');
      return;
    }
    onAuthenticated(user);
  };

  const handleMfa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaToken || mfaCode.length !== 6) return;
    run(async () => {
      try {
        const res = await api.verifyMfa({ mfa_token: mfaToken, code: mfaCode });
        setMfaToken(null);
        finish(res.data.user, password);
      } catch (err) {
        // Hết phiên MFA hoặc nhập sai quá nhiều → quay lại bước đăng nhập
        if (api.isApiError(err) && (err.httpStatus === 429 || /hết hạn/.test(err.message))) {
          setMfaToken(null);
          setPassword('');
          setMode('login');
        }
        throw err;
      }
    });
  };

  const chgPwOk = Object.values(passwordIssues(chgPw)).every(Boolean) && chgPw === chgPw2 && chgPw !== curPw;
  const handleChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!changeUser || !chgPwOk) return;
    run(async () => {
      await api.changePassword({ current_password: curPw, new_password: chgPw });
      onAuthenticated({ ...changeUser, must_change_password: false });
    });
  };

  const cancelChange = () =>
    run(async () => {
      await api.logout();
      setChangeUser(null);
      setPassword('');
      setMode('login');
    });

  const regPwOk = Object.values(passwordIssues(reg.password)).every(Boolean);
  const regMatch = reg.password.length > 0 && reg.password === reg.confirm;
  const canRegister = reg.full_name.trim() && (reg.phone.trim() || reg.email.trim()) && regPwOk && regMatch && agree;

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRegister) return;
    run(async () => {
      const res = await api.register({
        full_name: reg.full_name,
        phone: reg.phone || undefined,
        email: reg.email || undefined,
        password: reg.password,
        dob: reg.dob || undefined,
        gender: reg.gender || undefined,
      });
      const d = res.data;
      setPending({
        user_id: d.user_id,
        identifier: reg.phone || reg.email,
        channels: d.verification_channels,
        masked: d.phone ?? d.email,
      });
      setChannel(d.verification_channels[0]);
      setOtp('');
      setOtpRound((r) => r + 1);
      setMode('verify');
      setNotice(null);
    });
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending || otp.length !== 6) return;
    run(async () => {
      await api.verifyAccount({ user_id: pending.user_id, channel, code: otp });
      // Ghi nhận đồng ý điều khoản tại thời điểm kích hoạt (FR-6.7) — mock lưu cho phiên hiện tại
      setIdentifier(pending.identifier);
      setPassword('');
      setPending(null);
      setMode('login');
      setNotice('Xác minh thành công! Vui lòng đăng nhập để bắt đầu sử dụng CareNAV.');
    });
  };

  const handleResend = () => {
    if (!pending) return;
    run(async () => {
      await api.resendVerification({ user_id: pending.user_id, channel });
      setOtp('');
      setOtpRound((r) => r + 1);
    });
  };

  const handleForgot = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api.forgotPassword({ identifier: resetId });
      setResetCode('');
      setNewPw('');
      setNewPw2('');
      setResetRound((r) => r + 1);
      setMode('reset');
    });
  };

  const resetPwOk = Object.values(passwordIssues(newPw)).every(Boolean) && newPw === newPw2;
  const handleReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPwOk || resetCode.length !== 6) return;
    run(async () => {
      await api.resetPassword({ identifier: resetId, code: resetCode, new_password: newPw });
      setIdentifier(resetId);
      setPassword('');
      setMode('login');
      setNotice('Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.');
    });
  };

  /* ---------- Giao diện ---------- */
  const title: Record<Mode, [string, string]> = {
    login: ['Đăng nhập', 'Dành cho bệnh nhân và nhân viên y tế. Hệ thống tự mở đúng trang theo vai trò của bạn.'],
    register: ['Tạo tài khoản bệnh nhân', 'Nhân viên y tế dùng tài khoản do bệnh viện cấp, không cần đăng ký'],
    verify: ['Xác minh tài khoản', 'Nhập mã gồm 6 chữ số vừa được gửi tới bạn'],
    forgot: ['Quên mật khẩu', 'Nhập email hoặc số điện thoại đã xác minh để nhận mã đặt lại'],
    reset: ['Đặt lại mật khẩu', 'Nhập mã đặt lại và mật khẩu mới'],
    mfa: ['Xác thực 2 lớp', 'Tài khoản nhân sự cần nhập thêm mã xác thực để bảo vệ dữ liệu người bệnh'],
    change: ['Đổi mật khẩu lần đầu', 'Vì lý do bảo mật, vui lòng đặt mật khẩu mới trước khi sử dụng hệ thống'],
  };

  return (
    <div className="min-h-screen bg-[#F3FAF0] flex">
      {/* Cột giới thiệu (ẩn trên điện thoại) */}
      <aside className="hidden lg:flex w-[44%] max-w-[620px] relative overflow-hidden bg-gradient-to-br from-[#33B4AA] via-[#4cc0a6] to-[#7ECF91] text-white p-12 flex-col justify-between">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/10" />
        <div className="absolute bottom-[-120px] left-[-80px] w-96 h-96 rounded-full bg-white/10" />
        <div className="relative flex items-center gap-3">
          <div className="bg-white rounded-2xl p-1.5 shadow-sm">
            <Image src="/image/logo careNAV.png" alt="CareNAV" width={44} height={44} className="rounded-xl" />
          </div>
          <div>
            <p className="text-2xl font-extrabold tracking-tight">CareNAV</p>
            <p className="text-xs text-white/80">Navigate with Precision, Care with Confidence</p>
          </div>
        </div>

        <div className="relative space-y-6">
          <h1 className="text-3xl xl:text-4xl font-extrabold leading-tight">
            Đi khám đúng nơi,
            <br />
            đúng lúc, đúng chuyên khoa.
          </h1>
          <ul className="space-y-4 text-sm">
            {[
              ['Hỏi Navi', 'Mô tả triệu chứng bằng lời thường, Navi hỏi làm rõ và cảnh báo khi có dấu hiệu nguy hiểm.'],
              ['Gợi ý nơi khám', 'Xếp hạng cơ sở y tế theo chuyên môn, chi phí và thời gian chờ.'],
              ['Đặt lịch & check-in QR', 'Chọn bác sĩ, khung giờ và mang mã QR đến quầy tiếp đón.'],
              ['Cho nhân viên y tế', 'Điều dưỡng, bác sĩ, KHTH và quản trị dùng chung cổng đăng nhập, có xác thực 2 lớp.'],
            ].map(([h, d]) => (
              <li key={h} className="flex gap-3">
                <span className="mt-0.5 w-6 h-6 shrink-0 rounded-full bg-white/25 grid place-items-center text-xs font-bold">✓</span>
                <span>
                  <span className="font-bold block">{h}</span>
                  <span className="text-white/85">{d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[11px] text-white/75">
          Kết quả sàng lọc từ AI chỉ mang tính tham khảo, không thay thế chẩn đoán của bác sĩ. Trường hợp khẩn cấp, hãy gọi 115.
        </p>
      </aside>

      {/* Cột biểu mẫu */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md">
          {/* Logo trên điện thoại */}
          <div className="lg:hidden flex items-center justify-center gap-2 mb-6">
            <Image src="/image/logo careNAV.png" alt="CareNAV" width={40} height={40} className="rounded-xl" />
            <span className="text-2xl font-extrabold text-[#33B4AA]">CareNAV</span>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-[#DDF0E1] p-6 sm:p-8 space-y-5">
            {(mode === 'login' || mode === 'register') && (
              <div className="grid grid-cols-2 p-1 bg-[#F3FBEF] rounded-xl text-sm font-bold">
                {(['login', 'register'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => go(m)}
                    className={`py-2 rounded-lg transition ${mode === m ? 'bg-white text-[#1e4a3b] shadow-sm' : 'text-slate-400 hover:text-[#1e4a3b]'}`}
                  >
                    {m === 'login' ? 'Đăng nhập' : 'Đăng ký'}
                  </button>
                ))}
              </div>
            )}

            <div>
              <h2 className="text-xl font-bold text-[#1e4a3b]">{title[mode][0]}</h2>
              <p className="text-xs text-slate-500 mt-1">{title[mode][1]}</p>
            </div>

            {notice && <Notice tone="success">{notice}</Notice>}
            <ErrorNotice error={error} onClose={() => setError(null)} />

            {/* ---------- Đăng nhập ---------- */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="identifier" className={labelCls}>
                    Số điện thoại hoặc email
                  </label>
                  <input
                    id="identifier"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="VD: 0901234567"
                    autoComplete="username"
                    className={inputCls}
                    autoFocus
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="password" className={`${labelCls} mb-0`}>
                      Mật khẩu
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetId(identifier);
                        go('forgot');
                      }}
                      className="text-[11px] font-semibold text-[#33B4AA] hover:underline"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
                  <PasswordInput id="password" value={password} onChange={setPassword} placeholder="Nhập mật khẩu" autoComplete="current-password" />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600 select-none cursor-pointer">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-[#33B4AA] w-4 h-4" />
                  Ghi nhớ đăng nhập trên thiết bị này
                </label>
                <button type="submit" disabled={busy || !identifier || !password} className={`${btnPrimary} w-full text-sm py-3`}>
                  {busy ? 'Đang đăng nhập...' : 'Đăng nhập'}
                </button>

<div className="p-3 rounded-xl border border-[#DDF0E1] bg-[#F3FBEF] text-xs text-[#1e4a3b]">
                  <p className="font-bold mb-2">Tài khoản dùng thử (mock) — bấm để điền sẵn</p>
                  <div className="flex flex-wrap gap-1.5">
                    {MOCK_DEMO_LOGINS.map((d) => (
                      <button
                        key={d.role}
                        type="button"
                        onClick={() => {
                          setIdentifier(d.identifier);
                          setPassword(d.password);
                          setError(null);
                        }}
                        className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold transition ${
                          identifier === d.identifier ? 'bg-[#33B4AA] border-[#33B4AA] text-white' : 'bg-white border-[#8FD7D2] hover:bg-[#DDF0E1]'
                        }`}
                      >
                        {ROLE_LABEL[d.role]}
                      </button>
                    ))}
                  </div>
                  {MOCK_DEMO_LOGINS.some((d) => d.identifier === identifier) && (
                    <p className="mt-2 font-mono text-[11px] text-slate-500">
                      {identifier} · {MOCK_DEMO_LOGINS.find((d) => d.identifier === identifier)!.password}
                    </p>
                  )}
                  <p className="mt-1.5 text-[11px] text-slate-500">Tài khoản nhân sự có xác thực 2 lớp; mã luôn là {MOCK_OTP}.</p>
                </div>
              </form>
            )}

            {/* ---------- Đăng ký ---------- */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="full_name" className={labelCls}>
                    Họ và tên <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="full_name"
                    value={reg.full_name}
                    onChange={(e) => setReg({ ...reg, full_name: e.target.value })}
                    placeholder="Nguyễn Văn A"
                    autoComplete="name"
                    className={inputCls}
                    autoFocus
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="phone" className={labelCls}>
                      Số điện thoại
                    </label>
                    <input
                      id="phone"
                      inputMode="tel"
                      value={reg.phone}
                      onChange={(e) => setReg({ ...reg, phone: e.target.value.replace(/[^\d]/g, '').slice(0, 10) })}
                      placeholder="0901234567"
                      autoComplete="tel"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="email" className={labelCls}>
                      Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      value={reg.email}
                      onChange={(e) => setReg({ ...reg, email: e.target.value })}
                      placeholder="ban@example.com"
                      autoComplete="email"
                      className={inputCls}
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 -mt-2">Cần ít nhất số điện thoại hoặc email để nhận mã xác minh.</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="dob" className={labelCls}>
                      Ngày sinh
                    </label>
                    <input
                      id="dob"
                      type="date"
                      max={api.todayVN()}
                      value={reg.dob}
                      onChange={(e) => setReg({ ...reg, dob: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="gender" className={labelCls}>
                      Giới tính
                    </label>
                    <select
                      id="gender"
                      value={reg.gender}
                      onChange={(e) => setReg({ ...reg, gender: e.target.value as Gender | '' })}
                      className={inputCls}
                    >
                      <option value="">Chọn</option>
                      <option value="MALE">Nam</option>
                      <option value="FEMALE">Nữ</option>
                      <option value="OTHER">Khác</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-password" className={labelCls}>
                    Mật khẩu <span className="text-red-500">*</span>
                  </label>
                  <PasswordInput
                    id="reg-password"
                    value={reg.password}
                    onChange={(v) => setReg({ ...reg, password: v })}
                    placeholder="Tạo mật khẩu"
                    autoComplete="new-password"
                  />
                  <PasswordChecklist value={reg.password} />
                </div>
                <div>
                  <label htmlFor="reg-confirm" className={labelCls}>
                    Nhập lại mật khẩu <span className="text-red-500">*</span>
                  </label>
                  <PasswordInput
                    id="reg-confirm"
                    value={reg.confirm}
                    onChange={(v) => setReg({ ...reg, confirm: v })}
                    placeholder="Nhập lại mật khẩu"
                    autoComplete="new-password"
                  />
                  {reg.confirm && !regMatch && <p className="text-[11px] text-red-500 mt-1">Mật khẩu nhập lại chưa khớp.</p>}
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-600 select-none cursor-pointer">
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="accent-[#33B4AA] w-4 h-4 mt-0.5 shrink-0" />
                  <span>
                    Tôi đồng ý với <span className="font-semibold text-[#1e4a3b]">Điều khoản sử dụng</span> và{' '}
                    <span className="font-semibold text-[#1e4a3b]">Chính sách xử lý dữ liệu cá nhân</span> (phiên bản {POLICY_VERSION}), bao gồm việc
                    CareNAV xử lý thông tin sức khỏe để hỗ trợ sàng lọc và đặt lịch.
                  </span>
                </label>

                <button type="submit" disabled={busy || !canRegister} className={`${btnPrimary} w-full text-sm py-3`}>
                  {busy ? 'Đang tạo tài khoản...' : 'Đăng ký'}
                </button>
                <p className="text-center text-xs text-slate-500">
                  Đã có tài khoản?{' '}
                  <button type="button" onClick={() => go('login')} className="font-semibold text-[#33B4AA] hover:underline">
                    Đăng nhập
                  </button>
                </p>
              </form>
            )}

            {/* ---------- Xác minh OTP ---------- */}
            {mode === 'verify' && pending && (
              <form onSubmit={handleVerify} className="space-y-4">
                {pending.channels.length > 1 && (
                  <div className="grid grid-cols-2 gap-2">
                    {pending.channels.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setChannel(c)}
                        className={`py-2 rounded-lg border text-xs font-semibold transition ${
                          channel === c ? 'border-[#33B4AA] bg-[#F3FBEF] text-[#1e4a3b]' : 'border-slate-200 text-slate-500 hover:border-[#8FD7D2]'
                        }`}
                      >
                        {c === 'SMS' ? 'Nhận qua SMS' : 'Nhận qua Email'}
                      </button>
                    ))}
                  </div>
                )}
                <p className="text-xs text-slate-600">
                  Mã đã gửi tới <span className="font-semibold text-[#1e4a3b]">{pending.masked ?? pending.identifier}</span>
                  {otpLeft > 0 ? (
                    <>
                      {' '}
                      · hết hạn sau <span className="font-mono font-semibold">{mmss(otpLeft)}</span>
                    </>
                  ) : (
                    <span className="text-red-500"> · mã đã hết hạn</span>
                  )}
                </p>
                <OtpInput value={otp} onChange={setOtp} autoFocus />
                <button type="submit" disabled={busy || otp.length !== 6} className={`${btnPrimary} w-full text-sm py-3`}>
                  {busy ? 'Đang xác minh...' : 'Xác minh'}
                </button>
                <div className="flex items-center justify-between text-xs">
                  <button type="button" onClick={() => go('register')} className="text-slate-500 hover:text-[#1e4a3b]">
                    ← Sửa thông tin
                  </button>
                  <button
                    type="button"
                    disabled={resendLeft > 0 || busy}
                    onClick={handleResend}
                    className="font-semibold text-[#33B4AA] hover:underline disabled:text-slate-400 disabled:no-underline"
                  >
                    {resendLeft > 0 ? `Gửi lại mã sau ${resendLeft}s` : 'Gửi lại mã'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 text-center">
                  Bản mock: mã xác minh luôn là <span className="font-mono">{MOCK_OTP}</span>
                </p>
              </form>
            )}

            {/* ---------- Xác thực 2 lớp ---------- */}
            {mode === 'mfa' && mfaUser && (
              <form onSubmit={handleMfa} className="space-y-4">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F3FBEF] border border-[#DDF0E1]">
                  <span className="w-9 h-9 rounded-full bg-[#33B4AA] text-white grid place-items-center text-sm font-bold shrink-0">
                    {mfaUser.full_name.trim().split(/\s+/).pop()?.[0]}
                  </span>
                  <div className="min-w-0 text-xs">
                    <p className="font-bold text-[#1e4a3b] truncate">{mfaUser.full_name}</p>
                    <p className="text-slate-500 truncate">
                      {ROLE_LABEL[mfaUser.role]}
                      {mfaUser.facility ? ` · ${mfaUser.facility.name}` : ''}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-slate-600">
                  Nhập mã 6 số từ ứng dụng xác thực (Google Authenticator...)
                  {mfaLeft > 0 ? (
                    <>
                      {' '}
                      · còn hiệu lực <span className="font-mono font-semibold">{mmss(mfaLeft)}</span>
                    </>
                  ) : (
                    <span className="text-red-500"> · phiên xác thực đã hết hạn, vui lòng đăng nhập lại</span>
                  )}
                </p>
                <OtpInput value={mfaCode} onChange={setMfaCode} autoFocus />
                <button type="submit" disabled={busy || mfaCode.length !== 6 || mfaLeft === 0} className={`${btnPrimary} w-full text-sm py-3`}>
                  {busy ? 'Đang xác thực...' : 'Xác thực & đăng nhập'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMfaToken(null);
                    setPassword('');
                    go('login');
                  }}
                  className="w-full text-xs text-slate-500 hover:text-[#1e4a3b]"
                >
                  ← Đăng nhập bằng tài khoản khác
                </button>
                <p className="text-[11px] text-slate-400 text-center">
                  Bản mock: mã xác thực luôn là <span className="font-mono">{MOCK_OTP}</span>
                </p>
              </form>
            )}

            {/* ---------- Đổi mật khẩu lần đầu ---------- */}
            {mode === 'change' && changeUser && (
              <form onSubmit={handleChange} className="space-y-4" noValidate>
                <Notice tone="info">
                  Tài khoản <span className="font-semibold">{changeUser.full_name}</span> ({ROLE_LABEL[changeUser.role]}) đang dùng mật khẩu khởi tạo do hệ
                  thống cấp.
                </Notice>
                <div>
                  <label htmlFor="cur-pw" className={labelCls}>
                    Mật khẩu hiện tại
                  </label>
                  <PasswordInput id="cur-pw" value={curPw} onChange={setCurPw} placeholder="Mật khẩu đang dùng" autoComplete="current-password" />
                </div>
                <div>
                  <label htmlFor="chg-pw" className={labelCls}>
                    Mật khẩu mới
                  </label>
                  <PasswordInput id="chg-pw" value={chgPw} onChange={setChgPw} placeholder="Mật khẩu mới" autoComplete="new-password" />
                  <PasswordChecklist value={chgPw} />
                  {chgPw && chgPw === curPw && <p className="text-[11px] text-red-500 mt-1">Mật khẩu mới phải khác mật khẩu hiện tại.</p>}
                </div>
                <div>
                  <label htmlFor="chg-pw2" className={labelCls}>
                    Nhập lại mật khẩu mới
                  </label>
                  <PasswordInput id="chg-pw2" value={chgPw2} onChange={setChgPw2} placeholder="Nhập lại" autoComplete="new-password" />
                  {chgPw2 && chgPw !== chgPw2 && <p className="text-[11px] text-red-500 mt-1">Mật khẩu nhập lại chưa khớp.</p>}
                </div>
                <button type="submit" disabled={busy || !chgPwOk || !curPw} className={`${btnPrimary} w-full text-sm py-3`}>
                  {busy ? 'Đang cập nhật...' : 'Đổi mật khẩu & tiếp tục'}
                </button>
                <button type="button" onClick={cancelChange} className="w-full text-xs text-slate-500 hover:text-[#1e4a3b]">
                  Đăng xuất
                </button>
              </form>
            )}

            {/* ---------- Quên mật khẩu ---------- */}
            {mode === 'forgot' && (
              <form onSubmit={handleForgot} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="reset-id" className={labelCls}>
                    Số điện thoại hoặc email
                  </label>
                  <input
                    id="reset-id"
                    value={resetId}
                    onChange={(e) => setResetId(e.target.value)}
                    placeholder="VD: 0901234567"
                    className={inputCls}
                    autoFocus
                  />
                </div>
                <button type="submit" disabled={busy || !resetId} className={`${btnPrimary} w-full text-sm py-3`}>
                  {busy ? 'Đang gửi...' : 'Gửi mã đặt lại'}
                </button>
                <button type="button" onClick={() => go('login')} className="w-full text-xs text-slate-500 hover:text-[#1e4a3b]">
                  ← Quay lại đăng nhập
                </button>
              </form>
            )}

            {/* ---------- Đặt lại mật khẩu ---------- */}
            {mode === 'reset' && (
              <form onSubmit={handleReset} className="space-y-4" noValidate>
                <Notice tone="info">
                  Nếu tài khoản tồn tại, mã đặt lại đã được gửi tới <span className="font-semibold">{resetId}</span>
                  {resetLeft > 0 ? ` (hiệu lực ${mmss(resetLeft)})` : ' (mã đã hết hạn, hãy gửi lại)'}.
                </Notice>
                <div>
                  <span className={labelCls}>Mã đặt lại</span>
                  <OtpInput value={resetCode} onChange={setResetCode} autoFocus />
                </div>
                <div>
                  <label htmlFor="new-pw" className={labelCls}>
                    Mật khẩu mới
                  </label>
                  <PasswordInput id="new-pw" value={newPw} onChange={setNewPw} placeholder="Mật khẩu mới" autoComplete="new-password" />
                  <PasswordChecklist value={newPw} />
                </div>
                <div>
                  <label htmlFor="new-pw2" className={labelCls}>
                    Nhập lại mật khẩu mới
                  </label>
                  <PasswordInput id="new-pw2" value={newPw2} onChange={setNewPw2} placeholder="Nhập lại" autoComplete="new-password" />
                  {newPw2 && newPw !== newPw2 && <p className="text-[11px] text-red-500 mt-1">Mật khẩu nhập lại chưa khớp.</p>}
                </div>
                <button type="submit" disabled={busy || !resetPwOk || resetCode.length !== 6} className={`${btnPrimary} w-full text-sm py-3`}>
                  {busy ? 'Đang cập nhật...' : 'Đặt lại mật khẩu'}
                </button>
                <div className="flex items-center justify-between text-xs">
                  <button type="button" onClick={() => go('login')} className="text-slate-500 hover:text-[#1e4a3b]">
                    ← Quay lại đăng nhập
                  </button>
                  <button type="button" onClick={() => go('forgot')} className="font-semibold text-[#33B4AA] hover:underline">
                    Gửi lại mã
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 text-center">
                  Bản mock: mã đặt lại luôn là <span className="font-mono">{MOCK_OTP}</span>
                </p>
              </form>
            )}
          </div>

          <p className="text-center text-[11px] text-slate-400 mt-6">© 2026 CareNAV · Đồ án chuyên ngành CO4029</p>
        </div>
      </main>
    </div>
  );
}
