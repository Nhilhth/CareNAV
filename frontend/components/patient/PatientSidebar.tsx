'use client';

import Image from 'next/image';
import React, { useEffect, useState } from 'react';
import { CHATBOT_NAME } from './constants';
import * as api from './constants';
import type { Me } from './constants';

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

export default function PatientSidebar({ activeTab, setActiveTab, onLogout }: Props) {
  const [collapsed, setCollapsed] = useState(false);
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

  return (
    <aside
      className={`bg-white border-r border-[#DDF0E1] flex flex-col justify-between shrink-0 min-h-screen transition-all duration-300 select-none ${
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
  );
}