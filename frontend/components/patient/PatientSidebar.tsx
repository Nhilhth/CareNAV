'use client';

import Image from 'next/image';
import React, { useEffect, useRef, useState } from 'react';
import { CHATBOT_NAME, formatDate, formatTime, todayVN } from './constants';
import * as api from './constants';
import type { Appointment, Me } from './constants';

export type PatientTab = 
  | 'home'
  | 'chat' 
  | 'facilities' 
  | 'booking' 
  | 'appointments' 
  | 'records' 
  | 'feedback' 
  | 'profile';

interface Props {
  activeTab: PatientTab;
  setActiveTab: (tab: PatientTab) => void;
  onLogout?: () => void; // gọi sau khi POST /auth/logout thành công (204)
}

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

/* =====================================================================
 * Chuông thông báo lịch hẹn sắp tới
 * - Lấy từ GET /appointments?status=BOOKED&from=<hôm nay>&sort=slot_time (API chưa có endpoint thông báo riêng)
 * - Nhắc các lịch trong REMIND_WITHIN_HOURS giờ tới; chấm đỏ = lịch chưa xem
 * - Tùy chọn: thông báo trình duyệt khi còn <= BROWSER_NOTIFY_MINUTES phút
 * ===================================================================== */
const REMIND_WITHIN_HOURS = 48;
const BROWSER_NOTIFY_MINUTES = 60;
const SEEN_KEY = 'carenav.seenReminders';
const NOTIFIED_KEY = 'carenav.notifiedReminders';

const readList = (key: string): string[] => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '[]');
  } catch {
    return [];
  }
};
const writeList = (key: string, v: string[]) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* trình duyệt chặn localStorage — bỏ qua */
  }
};

function timeLeft(iso: string, now: number) {
  const min = Math.max(0, Math.round((new Date(iso).getTime() - now) / 60000));
  if (min < 60) return `Còn ${min} phút`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Còn ${h} giờ${min % 60 ? ` ${min % 60} phút` : ''}`;
  return `${formatTime(iso)}, ${formatDate(iso)}`;
}

function NotificationBell({ refreshKey, onOpenAppointments }: { refreshKey: string; onOpenAppointments: () => void }) {
  const [items, setItems] = useState<Appointment[]>([]);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const ref = useRef<HTMLDivElement>(null);

  const load = () =>
    api
      .getAppointments({ status: 'BOOKED', from: todayVN(), sort: 'slot_time', page_size: 20 })
      .then((r) => setItems(r.data.items))
      .catch(() => setItems([]));

  useEffect(() => {
    setSeen(readList(SEEN_KEY));
    if (typeof window !== 'undefined' && 'Notification' in window) setPerm(Notification.permission);
  }, []);

  // Tải lại khi đổi tab (vd. vừa đặt/hủy lịch) và mỗi phút
  useEffect(() => {
    load();
    const t = setInterval(() => {
      setNow(Date.now());
      load();
    }, 60000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  // Đóng khi bấm ra ngoài
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const upcoming = items.filter((a) => {
    const diff = new Date(a.slot_time).getTime() - now;
    return diff > 0 && diff <= REMIND_WITHIN_HOURS * 3600000;
  });
  const unread = upcoming.filter((a) => !seen.includes(a.appointment_id));

  // Thông báo trình duyệt khi lịch hẹn còn <= 60 phút (mỗi lịch 1 lần)
  useEffect(() => {
    if (perm !== 'granted') return;
    const notified = readList(NOTIFIED_KEY);
    upcoming
      .filter((a) => new Date(a.slot_time).getTime() - now <= BROWSER_NOTIFY_MINUTES * 60000 && !notified.includes(a.appointment_id))
      .forEach((a) => {
        try {
          new Notification('CareNAV · Sắp đến giờ khám', {
            body: `${formatTime(a.slot_time)} – ${a.doctor.specialty.name}, ${a.clinic_room.name} P.${a.clinic_room.room_number} (${a.facility.name})`,
          });
        } catch {
          /* một số trình duyệt chỉ cho phép qua Service Worker */
        }
        notified.push(a.appointment_id);
      });
    writeList(NOTIFIED_KEY, notified);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perm, now, items]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && unread.length) {
      const all = Array.from(new Set([...seen, ...upcoming.map((a) => a.appointment_id)]));
      setSeen(all);
      writeList(SEEN_KEY, all);
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        title="Thông báo lịch hẹn"
        aria-label={`Thông báo lịch hẹn${unread.length ? `, ${unread.length} chưa xem` : ''}`}
        className={`relative w-11 h-11 rounded-full flex items-center justify-center border shadow-md transition ${
          unread.length ? 'bg-[#33B4AA] text-white border-[#33B4AA] hover:bg-[#289289]' : 'bg-white text-[#33B4AA] border-[#8FD7D2] hover:bg-[#F3FAF0]'
        }`}
      >
        {unread.length > 0 && <span className="absolute inset-0 rounded-full bg-[#33B4AA] animate-ping opacity-30" />}
        <svg className="w-5 h-5 relative" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
          />
        </svg>
        {unread.length > 0 && (
          <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-red-500 text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
            {unread.length}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute top-full right-0 mt-2 z-50 w-80 bg-white rounded-xl border border-[#DDF0E1] shadow-xl"
        >
          <div className="px-4 py-3 border-b border-[#DDF0E1] flex items-center justify-between">
            <p className="text-sm font-bold text-slate-800">Lịch hẹn sắp tới</p>
            <span className="text-[10px] text-slate-400">{REMIND_WITHIN_HOURS} giờ tới</span>
          </div>
          {upcoming.length === 0 ? (
            <p className="px-4 py-6 text-xs text-slate-400 text-center">Không có lịch hẹn nào trong {REMIND_WITHIN_HOURS} giờ tới.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {upcoming.map((a) => {
                const soon = new Date(a.slot_time).getTime() - now <= 2 * 3600000;
                return (
                  <li key={a.appointment_id}>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onOpenAppointments();
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-[#F3FAF0] border-b border-[#DDF0E1] last:border-0"
                    >
                      <p className={`text-[11px] font-bold ${soon ? 'text-red-600' : 'text-[#33B4AA]'}`}>
                        {soon ? '⏰ ' : '📅 '}
                        {timeLeft(a.slot_time, now)}
                      </p>
                      <p className="text-xs font-semibold text-slate-800 mt-0.5">
                        Khám {a.doctor.specialty.name} · {formatTime(a.slot_time)} {formatDate(a.slot_time)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {a.facility.name} · {a.clinic_room.name}, P.{a.clinic_room.room_number}, tầng {a.clinic_room.floor}
                      </p>
                      <p className="text-[11px] text-slate-500">{a.doctor.full_name} · Mã phiếu {a.appointment_code}</p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="px-4 py-2.5 border-t border-[#DDF0E1] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenAppointments();
              }}
              className="text-xs font-semibold text-[#33B4AA] hover:underline"
            >
              Xem tất cả lịch hẹn
            </button>
            {perm === 'default' && (
              <button
                type="button"
                onClick={() => Notification.requestPermission().then(setPerm)}
                className="text-[11px] text-slate-500 hover:text-[#33B4AA] underline"
              >
                Bật nhắc trên trình duyệt
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function PatientSidebar({ activeTab, setActiveTab, onLogout }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  // Chừa chỗ dưới đáy trang cho thanh điều hướng di động
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const apply = () => {
      document.body.style.paddingBottom = mq.matches ? '72px' : '';
    };
    apply();
    mq.addEventListener('change', apply);
    return () => {
      mq.removeEventListener('change', apply);
      document.body.style.paddingBottom = '';
    };
  }, []);

  // Màn hình nhỏ (< 1024px: điện thoại, tablet) tự thu gọn sidebar để nhường chỗ cho nội dung
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const apply = () => setCollapsed(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);
  const [imgError, setImgError] = useState(false);
  const [me, setMe] = useState<Me | null>(null); // GET /me
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    api.getMe().then((r) => setMe(r.data)).catch(() => setMe(null));
  }, [activeTab]); // tải lại khi đổi tab để cập nhật tên sau khi sửa hồ sơ

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await api.logout();
      onLogout?.();
    } finally {
      setLoggingOut(false);
    }
  };

  // Thứ tự theo độ ưu tiên: nhóm chức năng chính trước, cài đặt/phụ trợ ở cuối
  const menuItems: { id: PatientTab; label: string; icon: React.ReactNode; secondary?: boolean }[] = [
    {
      id: 'home',
      label: 'Trang chủ',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
        </svg>
      ),
    },
    {
      id: 'chat',
      label: `Hỏi ${CHATBOT_NAME} (AI)`,
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v6.01z" />
        </svg>
      ),
    },
    {
      id: 'booking',
      label: 'Đặt lịch khám',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 9v7.5" />
        </svg>
      ),
    },
    {
      id: 'appointments',
      label: 'Lịch hẹn của tôi',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
        </svg>
      ),
    },
    {
      id: 'facilities',
      label: 'Tìm cơ sở y tế',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V9.75m-15 11.25V9.75M2.25 21h19.5" />
        </svg>
      ),
    },
    {
      id: 'records',
      label: 'Hồ sơ sức khỏe',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
        </svg>
      ),
    },
    {
      id: 'feedback',
      label: 'Đánh giá dịch vụ',
      secondary: true,
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
        </svg>
      ),
    },
    {
      id: 'profile',
      label: 'Thông tin cá nhân',
      secondary: true,
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
        </svg>
      ),
    },
  ];

  const MOBILE_MAIN: PatientTab[] = ['home', 'chat', 'booking', 'appointments'];
  const mobileMore = menuItems.filter((m) => !MOBILE_MAIN.includes(m.id));
  const shortLabel: Partial<Record<PatientTab, string>> = { home: 'Trang chủ', chat: `Hỏi ${CHATBOT_NAME}`, booking: 'Đặt lịch', appointments: 'Lịch hẹn' };

  return (
    <>
      {/* Chuông nhắc lịch hẹn: nổi cố định góc trên bên phải màn hình */}
      <div className="fixed top-3 right-4 z-40">
        <NotificationBell refreshKey={activeTab} onOpenAppointments={() => setActiveTab('appointments')} />
      </div>

      {/* Điện thoại (< 768px): thanh điều hướng dưới đáy thay cho sidebar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#DDF0E1] shadow-[0_-4px_16px_-8px_rgba(0,0,0,0.12)] pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5">
          {menuItems
            .filter((m) => MOBILE_MAIN.includes(m.id))
            .map((m) => {
              const active = activeTab === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setActiveTab(m.id);
                  }}
                  className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${active ? 'text-[#33B4AA]' : 'text-slate-500'}`}
                >
                  {m.icon}
                  {shortLabel[m.id]}
                </button>
              );
            })}
          <button
            type="button"
            onClick={() => setMoreOpen(!moreOpen)}
            className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${
              moreOpen || mobileMore.some((m) => m.id === activeTab) ? 'text-[#33B4AA]' : 'text-slate-500'
            }`}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            </svg>
            Thêm
          </button>
        </div>
        {moreOpen && (
          <div className="absolute bottom-full right-2 mb-2 w-60 bg-white rounded-xl border border-[#DDF0E1] shadow-xl p-2">
            {mobileMore.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setActiveTab(m.id);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm ${activeTab === m.id ? 'bg-[#33B4AA] text-white' : 'text-slate-600 hover:bg-[#F3FAF0]'}`}
              >
                {m.icon}
                {m.label}
              </button>
            ))}
            <div className="border-t border-[#DDF0E1] mt-1 pt-1">
              <p className="px-3 py-1.5 text-xs text-slate-500 truncate">{me?.full_name}</p>
              <button type="button" onClick={handleLogout} className="w-full text-left px-3 py-2 rounded-lg text-sm text-red-600 hover:bg-red-50">
                Đăng xuất
              </button>
            </div>
          </div>
        )}
      </nav>

    <aside
      className={`hidden md:flex bg-white border-r border-[#DDF0E1] flex-col justify-between shrink-0 min-h-screen transition-all duration-300 select-none ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >

      <div>
        {/* Phần Logo và Nút đóng/mở Sidebar */}
        <div className="p-4 border-b border-[#DDF0E1] flex items-center justify-between min-h-[76px]">
          {!collapsed ? (
            <div
              className="flex items-center gap-3 overflow-hidden cursor-pointer"
              onClick={() => setActiveTab('home')}
            >
              {!imgError ? (
                <Image
                  src="/image/logo careNAV.png"
                  alt="CareNAV Logo"
                  width={42}
                  height={42}
                  className="object-contain shrink-0"
                  priority
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-[#33B4AA] text-white flex items-center justify-center font-bold text-lg shrink-0">
                  +
                </div>
              )}
              <div className="flex items-baseline font-medium tracking-wide text-2xl font-sans leading-none select-none">
                <span className="text-[#33B4AA]">Care</span>
                <span className="text-[#7ECF91]">NAV</span>
              </div>
            </div>
          ) : (
            <div
              className="mx-auto cursor-pointer"
              onClick={() => setActiveTab('home')}
            >
              {!imgError ? (
                <Image
                  src="/image/logo careNAV.png"
                  alt="CareNAV"
                  width={36}
                  height={36}
                  className="object-contain"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="w-9 h-9 rounded-xl bg-[#33B4AA] text-white flex items-center justify-center font-bold text-base">
                  +
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            {collapsed ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            )}
          </button>
        </div>

        {/* Danh sách menu */}
        <nav className="p-3 space-y-1">
          {menuItems.map((item, idx) => {
            const isActive = activeTab === item.id;
            const startsSecondary = item.secondary && !menuItems[idx - 1]?.secondary;
            return (
              <React.Fragment key={item.id}>
              {startsSecondary && (
                <div className="pt-3 mt-3 border-t border-[#DDF0E1]">
                  {!collapsed && (
                    <p className="px-3.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Tài khoản
                    </p>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => setActiveTab(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3.5 px-3.5 py-3 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#33B4AA] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-[#DDF0E1]/60 hover:text-[#33B4AA]'
                } ${collapsed ? 'justify-center px-0' : ''}`}
              >
                {item.icon}
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {/* Thông tin người dùng ở chân sidebar */}
      <div className="p-3 border-t border-[#DDF0E1] m-2">
        <div className={`flex items-center gap-3 ${collapsed ? 'justify-center' : ''}`}>
          <div
            className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm"
            title={me?.full_name}
          >
            {me ? initials(me.full_name) : '…'}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-800 truncate">{me?.full_name ?? 'Đang tải...'}</p>
              <p className="text-[11px] text-slate-400 truncate">{me?.phone ?? me?.email ?? ''}</p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          title="Đăng xuất"
          className={`mt-2 w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-500 hover:text-red-600 hover:bg-red-50 transition ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
          </svg>
          {!collapsed && (loggingOut ? 'Đang đăng xuất...' : 'Đăng xuất')}
        </button>
      </div>
    </aside>
    </>
  );
}