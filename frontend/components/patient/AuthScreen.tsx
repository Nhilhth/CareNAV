'use client';

import Image from 'next/image';
import React, { useEffect, useRef, useState } from 'react';
import { authApi, ApiError } from './authApi';
import { OTP_TTL_SECONDS, POLICY_VERSION, ROLE_LABEL, passwordIssues } from './constants';
import type { AuthUser, Gender } from './constants';
import { ErrorNotice, btnPrimary, inputCls, labelCls } from './AIDisclaimer';

/* =====================================================================
 * Màn hình xác thực kết nối Backend Spring Boot (/auth/*)
 * - Đăng nhập        POST /auth/login
 * - Đăng ký          POST /auth/register → POST /auth/verify
 * - Gửi lại OTP      POST /auth/resend-otp
 * - Đăng xuất        POST /auth/logout
 * ===================================================================== */

type Mode = 'login' | 'register' | 'verify';

interface Props {
  onAuthenticated: (user: AuthUser) => void;
  pendingPasswordChange?: AuthUser | null;
}

interface PendingVerify {
  email?: string;
  phone?: string;
  identifier: string;
  verifyChannel: string;
  expiresIn: number;
  resendAfter: number;
}

const PW_RULES: [keyof ReturnType<typeof passwordIssues>, string][] = [
  ['length', 'Ít nhất 8 ký tự'],
  ['upper', 'Có chữ in hoa'],
  ['digit', 'Có chữ số'],
  ['special', 'Có ký tự đặc biệt'],
];

const todayVN = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
};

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
        <li
          key={k}
          className={`text-[11px] flex items-center gap-1.5 ${
            res[k] ? 'text-emerald-700' : 'text-slate-400'
          }`}
        >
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

function OtpInput({
  value,
  onChange,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');
  const setAt = (i: number, d: string) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join('').slice(0, 6));
  };

  return (
    <div
      className="flex gap-2 justify-between"
      onPaste={(e) => {
        const t = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        if (t) {
          e.preventDefault();
          onChange(t);
          refs.current[Math.min(t.length, 5)]?.focus();
        }
      }}
    >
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
  const cls =
    tone === 'success'
      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
      : 'bg-[#F3FBEF] border-[#DDF0E1] text-[#1e4a3b]';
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
const mmss = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/* =====================================================================
 * Màn hình chính
 * ===================================================================== */
export default function AuthScreen({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<Mode>('login');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Đăng nhập
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);

  // Đăng ký
  const [reg, setReg] = useState({
    full_name: '',
    phone: '',
    email: '',
    dob: '',
    gender: '' as Gender | '',
    password: '',
    confirm: '',
  });
  const [agree, setAgree] = useState(false);

  // Xác minh OTP
  const [pending, setPending] = useState<PendingVerify | null>(null);
  const [otp, setOtp] = useState('');
  const [otpRound, setOtpRound] = useState(0);
  const otpLeft = useCountdown(pending?.expiresIn ?? OTP_TTL_SECONDS, otpRound);
  const resendLeft = useCountdown(pending?.resendAfter ?? 60, otpRound);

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
      if (e instanceof ApiError) {
        setError(new Error(e.message));
      } else {
        setError(e);
      }
    } finally {
      setBusy(false);
    }
  };

  /* ---------- Xử lý API thật ---------- */
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const tokens = await authApi.login({
        identifier: identifier.trim(),
        password,
      });

      const storage = remember ? localStorage : sessionStorage;
      storage.setItem('access_token', tokens.access_token);
      storage.setItem('refresh_token', tokens.refresh_token);

      // Tạo đối tượng AuthUser tối thiểu từ identifier (sau này có thể gọi GET /me để lấy đầy đủ)
      const user: AuthUser = {
        full_name: identifier.trim(),
        role: 'PATIENT',
        must_change_password: false,
      } as AuthUser;

      onAuthenticated(user);
    });
  };

  const regPwOk = Object.values(passwordIssues(reg.password)).every(Boolean);
  const regMatch = reg.password.length > 0 && reg.password === reg.confirm;
  const canRegister =
    reg.full_name.trim() &&
    (reg.phone.trim() || reg.email.trim()) &&
    regPwOk &&
    regMatch &&
    agree;

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRegister) return;
    run(async () => {
      const res = await authApi.register({
        full_name: reg.full_name.trim(),
        phone: reg.phone.trim() || undefined,
        email: reg.email.trim() || undefined,
        password: reg.password,
        dob: reg.dob || undefined,
        gender: reg.gender || undefined,
        terms_version: POLICY_VERSION,
      });

      setPending({
        email: reg.email.trim() || undefined,
        phone: reg.phone.trim() || undefined,
        identifier: reg.email.trim() || reg.phone.trim(),
        verifyChannel: res.verify_channel,
        expiresIn: res.otp_expires_in_seconds,
        resendAfter: res.resend_after_seconds,
      });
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
      await authApi.verify({
        email: pending.email,
        phone: pending.phone,
        otp,
      });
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
      const res = await authApi.resendOtp({
        email: pending.email,
        phone: pending.phone,
      });
      setPending((p) =>
        p
          ? {
              ...p,
              verifyChannel: res.verify_channel,
              expiresIn: res.otp_expires_in_seconds,
              resendAfter: res.resend_after_seconds,
            }
          : null
      );
      setOtp('');
      setOtpRound((r) => r + 1);
    });
  };

  /* ---------- Giao diện ---------- */
  const title: Record<Mode, [string, string]> = {
    login: [
      'Đăng nhập',
      'Dành cho bệnh nhân và nhân viên y tế. Hệ thống tự mở đúng trang theo vai trò của bạn.',
    ],
    register: [
      'Tạo tài khoản bệnh nhân',
      'Nhân viên y tế dùng tài khoản do bệnh viện cấp, không cần đăng ký',
    ],
    verify: ['Xác minh tài khoản', 'Nhập mã gồm 6 chữ số vừa được gửi tới bạn'],
  };

  return (
    <div className="min-h-screen bg-[#F3FAF0] flex">
      {/* Cột giới thiệu (ẩn trên điện thoại) */}
      <aside className="hidden lg:flex w-[44%] max-w-[620px] relative overflow-hidden bg-gradient-to-br from-[#33B4AA] via-[#4cc0a6] to-[#7ECF91] text-white p-12 flex-col justify-between">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/10" />
        <div className="absolute bottom-[-120px] left-[-80px] w-96 h-96 rounded-full bg-white/10" />
        <div className="relative flex items-center gap-3">
          <div className="bg-white rounded-2xl p-1.5 shadow-sm">
            <Image
              src="/image/logo careNAV.png"
              alt="CareNAV"
              width={44}
              height={44}
              className="rounded-xl"
            />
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
              [
                'Hỏi Navi',
                'Mô tả triệu chứng bằng lời thường, Navi hỏi làm rõ và cảnh báo khi có dấu hiệu nguy hiểm.',
              ],
              ['Gợi ý nơi khám', 'Xếp hạng cơ sở y tế theo chuyên môn, chi phí và thời gian chờ.'],
              ['Đặt lịch & check-in QR', 'Chọn bác sĩ, khung giờ và mang mã QR đến quầy tiếp đón.'],
              [
                'Cho nhân viên y tế',
                'Điều dưỡng, bác sĩ, KHTH và quản trị dùng chung cổng đăng nhập, có xác thực 2 lớp.',
              ],
            ].map(([h, d]) => (
              <li key={h} className="flex gap-3">
                <span className="mt-0.5 w-6 h-6 shrink-0 rounded-full bg-white/25 grid place-items-center text-xs font-bold">
                  ✓
                </span>
                <span>
                  <span className="font-bold block">{h}</span>
                  <span className="text-white/85">{d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[11px] text-white/75">
          Kết quả sàng lọc từ AI chỉ mang tính tham khảo, không thay thế chẩn đoán của bác sĩ.
          Trường hợp khẩn cấp, hãy gọi 115.
        </p>
      </aside>

      {/* Cột biểu mẫu */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md">
          {/* Logo trên điện thoại */}
          <div className="lg:hidden flex items-center justify-center gap-2 mb-6">
            <Image
              src="/image/logo careNAV.png"
              alt="CareNAV"
              width={40}
              height={40}
              className="rounded-xl"
            />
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
                    className={`py-2 rounded-lg transition ${
                      mode === m
                        ? 'bg-white text-[#1e4a3b] shadow-sm'
                        : 'text-slate-400 hover:text-[#1e4a3b]'
                    }`}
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
                    placeholder="VD: 0901234567 hoặc ban@example.com"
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
                  </div>
                  <PasswordInput
                    id="password"
                    value={password}
                    onChange={setPassword}
                    placeholder="Nhập mật khẩu"
                    autoComplete="current-password"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600 select-none cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="accent-[#33B4AA] w-4 h-4"
                  />
                  Ghi nhớ đăng nhập trên thiết bị này
                </label>
                <button
                  type="submit"
                  disabled={busy || !identifier || !password}
                  className={`${btnPrimary} w-full text-sm py-3`}
                >
                  {busy ? 'Đang đăng nhập...' : 'Đăng nhập'}
                </button>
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
                      onChange={(e) =>
                        setReg({ ...reg, phone: e.target.value.replace(/[^\d]/g, '').slice(0, 10) })
                      }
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
                <p className="text-[11px] text-slate-400 -mt-2">
                  Cần ít nhất số điện thoại hoặc email để nhận mã xác minh.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="dob" className={labelCls}>
                      Ngày sinh
                    </label>
                    <input
                      id="dob"
                      type="date"
                      max={todayVN()}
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
                  {reg.confirm && !regMatch && (
                    <p className="text-[11px] text-red-500 mt-1">Mật khẩu nhập lại chưa khớp.</p>
                  )}
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-600 select-none cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agree}
                    onChange={(e) => setAgree(e.target.checked)}
                    className="accent-[#33B4AA] w-4 h-4 mt-0.5 shrink-0"
                  />
                  <span>
                    Tôi đồng ý với <span className="font-semibold text-[#1e4a3b]">Điều khoản sử dụng</span> và{' '}
                    <span className="font-semibold text-[#1e4a3b]">Chính sách xử lý dữ liệu cá nhân</span>{' '}
                    (phiên bản {POLICY_VERSION}), bao gồm việc CareNAV xử lý thông tin sức khỏe để hỗ trợ
                    sàng lọc và đặt lịch.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={busy || !canRegister}
                  className={`${btnPrimary} w-full text-sm py-3`}
                >
                  {busy ? 'Đang tạo tài khoản...' : 'Đăng ký'}
                </button>
                <p className="text-center text-xs text-slate-500">
                  Đã có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => go('login')}
                    className="font-semibold text-[#33B4AA] hover:underline"
                  >
                    Đăng nhập
                  </button>
                </p>
              </form>
            )}

            {/* ---------- Xác minh OTP ---------- */}
            {mode === 'verify' && pending && (
              <form onSubmit={handleVerify} className="space-y-4">
                <p className="text-xs text-slate-600">
                  Mã đã gửi qua <span className="font-semibold">{pending.verifyChannel}</span> tới{' '}
                  <span className="font-semibold text-[#1e4a3b]">{pending.identifier}</span>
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
                <button
                  type="submit"
                  disabled={busy || otp.length !== 6}
                  className={`${btnPrimary} w-full text-sm py-3`}
                >
                  {busy ? 'Đang xác minh...' : 'Xác minh'}
                </button>
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => go('register')}
                    className="text-slate-500 hover:text-[#1e4a3b]"
                  >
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
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
