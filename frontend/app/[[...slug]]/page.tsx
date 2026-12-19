'use client';

import React, { useState, useEffect } from 'react';
import PatientSidebar, { PatientTab } from '@/components/patient/PatientSidebar';

import AuthScreen from '@/components/patient/AuthScreen';
import HomeTab from '@/components/patient/HomeTab';
import ChatAITab from '@/components/patient/ChatAITab';
import FacilitiesTab from '@/components/patient/FacilitiesTab';
import BookingTab from '@/components/patient/BookingTab';
import AppointmentsTab from '@/components/patient/AppointmentsTab';
import HealthRecordsTab from '@/components/patient/HealthRecordsTab';
import FeedbackTab from '@/components/patient/FeedbackTab';
import ProfileTab from '@/components/patient/ProfileTab';
import { ROLE_LABEL, getSession, logout } from '@/components/patient/constants';
import type { AuthUser, Role } from '@/components/patient/constants';

const EMPTY_PROFILE = { fullName: '', phone: '', bhyt: '', address: '' };

// Mỗi tab có đường dẫn riêng trên thanh địa chỉ (F5, nút Back, gửi link đều giữ đúng tab)
const TAB_PATH: Record<PatientTab, string> = {
  home: '/home',
  chat: '/chat',
  facilities: '/facilities',
  booking: '/booking',
  appointments: '/appointments',
  records: '/records',
  feedback: '/feedback',
  profile: '/profile',
};
const LOGIN_PATH = '/login';

function tabFromPath(path: string): PatientTab | null {
  const hit = (Object.keys(TAB_PATH) as PatientTab[]).find((t) => TAB_PATH[t] === path.replace(/\/+$/, ''));
  return hit ?? null;
}

function setUrl(path: string, replace = false) {
  if (typeof window === 'undefined' || window.location.pathname === path) return;
  if (replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
}

// Chức năng của từng vai trò nhân sự (theo use case trong báo cáo) — cổng riêng sẽ làm sau
const STAFF_FEATURES: Record<Exclude<Role, 'PATIENT'>, string[]> = {
  NURSE: ['Tiếp nhận & check-in QR', 'Tạo hồ sơ bệnh nhân vãng lai', 'Phân luồng & điều phối phòng khám', 'Hàng đợi & gọi số', 'Đo sinh hiệu ban đầu', 'Thống kê & bàn giao ca'],
  DOCTOR: ['Lịch trực & danh sách chờ', 'Tra cứu hồ sơ, sinh hiệu, tóm tắt AI', 'Khám lâm sàng & chẩn đoán', 'Chỉ định cận lâm sàng', 'Kê đơn thuốc điện tử', 'Kết thúc lượt khám'],
  PLANNER: ['Quản lý nhân sự y tế', 'Danh mục chuyên khoa, phòng khám, dịch vụ', 'Thông tin cơ sở & công suất', 'Ca trực, khung giờ, lịch nghỉ', 'Dashboard giám sát vận hành', 'Báo cáo định kỳ & đánh giá hài lòng'],
  ADMIN: ['Tài khoản quản trị & KHTH', 'Bệnh viện tham gia hệ thống', 'Nhật ký hoạt động & kiểm toán', 'Cấu hình tham số vận hành'],
};

function StaffPortalPlaceholder({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const [busy, setBusy] = useState(false);
  const role = user.role as Exclude<Role, 'PATIENT'>;
  return (
    <div className="min-h-screen bg-[#F3FAF0] p-4 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="bg-white rounded-2xl border border-[#DDF0E1] shadow-sm p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-[#33B4AA] uppercase tracking-wide">CareNAV · {ROLE_LABEL[user.role]}</p>
            <h1 className="text-xl font-bold text-[#1e4a3b]">Xin chào, {user.full_name}</h1>
            {user.facility && <p className="text-xs text-slate-500">{user.facility.name}</p>}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await logout();
              } finally {
                onLogout();
              }
            }}
            className="px-4 py-2 rounded-lg border border-red-200 text-red-600 text-sm font-semibold hover:bg-red-50 disabled:opacity-50"
          >
            {busy ? 'Đang đăng xuất...' : 'Đăng xuất'}
          </button>
        </header>
        <section className="bg-white rounded-2xl border border-[#DDF0E1] shadow-sm p-5">
          <h2 className="text-sm font-bold text-[#1e4a3b] mb-1">Cổng {ROLE_LABEL[user.role]} đang được phát triển</h2>
          <p className="text-xs text-slate-500 mb-4">Đăng nhập & phân quyền đã hoạt động. Các chức năng dưới đây sẽ có ở bản tiếp theo.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {STAFF_FEATURES[role].map((f) => (
              <div key={f} className="p-4 rounded-xl border border-dashed border-[#8FD7D2] bg-[#F3FBEF] text-sm text-[#1e4a3b] font-semibold">
                {f}
                <span className="block text-[10px] font-normal text-slate-400 mt-1">Sắp có</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function PatientDashboard() {
  const [mounted, setMounted] = useState(false);
  // Người dùng đang đăng nhập (null = chưa đăng nhập → hiện màn hình đăng nhập/đăng ký)
  // Dùng chung cho mọi vai trò; sau khi đăng nhập mở đúng cổng theo user.role
  const [user, setUser] = useState<AuthUser | null>(null);
  // Mặc định mở Trang chủ khi người dùng vào portal
  const [activeTab, setActiveTab] = useState<PatientTab>('home');

  // Shared state giữa Chat AI, Cơ sở y tế và Đặt lịch khám
  const [aiSummary, setAiSummary] = useState<string>('');
  const [selectedFacility, setSelectedFacility] = useState<string>('');
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | undefined>();
  const [specialtyIds, setSpecialtyIds] = useState<string[] | undefined>();
  const [attachSummary, setAttachSummary] = useState<boolean>(true);

  // Thông tin hiển thị nhanh của bệnh nhân (tên lấy từ tài khoản đăng nhập)
  const [profile, setProfile] = useState(EMPTY_PROFILE);

  // Chuyển tab + cập nhật URL
  const goTab = (tab: PatientTab) => {
    setActiveTab(tab);
    setUrl(TAB_PATH[tab]);
  };

  const enterPortal = (u: AuthUser) => {
    setUser(u);
    setProfile((p) => ({ ...p, fullName: u.full_name }));
    // Giữ tab theo URL hiện tại (vd F5 ở /chat vẫn ở Hỏi Navi), mặc định Trang chủ
    const tab = tabFromPath(window.location.pathname) ?? 'home';
    setActiveTab(tab);
    setUrl(u.role === 'PATIENT' ? TAB_PATH[tab] : '/', true);
  };

  // Đăng xuất: xóa toàn bộ dữ liệu tạm của phiên trước
  const leavePortal = () => {
    setUser(null);
    setActiveTab('home');
    setUrl(LOGIN_PATH);
    setAiSummary('');
    setSelectedFacility('');
    setSelectedFacilityId(undefined);
    setSpecialtyIds(undefined);
    setAttachSummary(true);
    setProfile(EMPTY_PROFILE);
  };

  useEffect(() => {
    // Khôi phục phiên đã lưu (Ghi nhớ đăng nhập)
    const s = getSession();
    if (s) enterPortal(s.user);
    else setUrl(LOGIN_PATH, true);
    setMounted(true);

    // Nút Back/Forward của trình duyệt
    const onPop = () => {
      const tab = tabFromPath(window.location.pathname);
      if (tab) setActiveTab(tab);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!mounted) {
    return <div className="min-h-screen bg-[#F3FAF0]" />;
  }

  // Chưa đăng nhập, hoặc còn phải đổi mật khẩu lần đầu (tài khoản do hệ thống cấp)
  if (!user || user.must_change_password) {
    return <AuthScreen onAuthenticated={enterPortal} pendingPasswordChange={user?.must_change_password ? user : null} />;
  }

  // Nhân sự y tế, KHTH, quản trị viên → cổng riêng theo vai trò
  if (user.role !== 'PATIENT') {
    return <StaffPortalPlaceholder user={user} onLogout={leavePortal} />;
  }

  return (
    <div className="flex min-h-screen bg-[#F3FAF0]">
      {/* 1. Sidebar điều hướng */}
      <PatientSidebar activeTab={activeTab} setActiveTab={goTab} onLogout={leavePortal} />

      {/* 2. Vùng hiển thị nội dung chính */}
      <main className="flex-1 p-8 overflow-y-auto max-h-screen">
        {/* Render Trang chủ mặc định */}
        {activeTab === 'home' && (
          <HomeTab
            userName={profile.fullName}
            onNavigate={(tab) => goTab(tab)}
          />
        )}

        {/* Các tab Use Case nghiệp vụ bệnh nhân */}
        {activeTab === 'chat' && (
          <ChatAITab
            aiSummary={aiSummary}
            setAiSummary={setAiSummary}
            onGoToBooking={() => {
              setAttachSummary(true);
              goTab('booking');
            }}
            onFindFacilities={(ids) => {
              setSpecialtyIds(ids);
              goTab('facilities');
            }}
          />
        )}

        {activeTab === 'facilities' && (
          <FacilitiesTab
            initialSpecialtyIds={specialtyIds}
            onSelectFacility={(name, id) => {
              setSelectedFacility(name);
              setSelectedFacilityId(id);
              goTab('booking');
            }}
          />
        )}

        {activeTab === 'booking' && (
          <BookingTab
            facility={selectedFacility}
            setFacility={setSelectedFacility}
            facilityId={selectedFacilityId}
            aiSummary={aiSummary}
            attachSummary={attachSummary}
            setAttachSummary={setAttachSummary}
            onBookingSuccess={() => goTab('appointments')}
          />
        )}

        {activeTab === 'appointments' && (
          <AppointmentsTab attachSummary={attachSummary} />
        )}

        {activeTab === 'records' && <HealthRecordsTab />}

        {activeTab === 'feedback' && <FeedbackTab />}

        {activeTab === 'profile' && (
          <ProfileTab profile={profile} setProfile={setProfile} />
        )}
      </main>
    </div>
  );
}
