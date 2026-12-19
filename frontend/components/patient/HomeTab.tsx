'use client';

import React, { useEffect, useState } from 'react';
import { PatientTab } from './PatientSidebar';
import { APPOINTMENT_STATUS_LABEL, CHATBOT_NAME, SERVICE_HEALTH_LABEL, formatDate, formatTime, todayVN } from './constants';
import * as api from './constants';
import { PageTitle } from './AIDisclaimer';
import type { Appointment, SystemStatus } from './constants';

interface HomeTabProps {
  userName: string;
  onNavigate: (tab: PatientTab) => void;
}

export default function HomeTab({ userName, onNavigate }: HomeTabProps) {
  // GET /system/status + lịch hẹn sắp tới (GET /appointments?status=BOOKED&from=hôm nay&sort=slot_time)
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [nextAppt, setNextAppt] = useState<Appointment | null>(null);

  useEffect(() => {
    api.getSystemStatus().then((r) => setStatus(r.data)).catch(() => setStatus(null));
    api
      .getAppointments({ status: 'BOOKED', from: todayVN(), sort: 'slot_time', page_size: 1 })
      .then((r) => setNextAppt(r.data.items[0] ?? null))
      .catch(() => setNextAppt(null));
  }, []);

  const quickActions = [
    {
      tab: 'chat' as PatientTab,
      title: `Hỏi ${CHATBOT_NAME}`,
      desc: 'Mô tả triệu chứng & nhận gợi ý chuyên khoa',
      icon: '💬',
      badge: 'Trợ lý AI',
    },
    {
      tab: 'booking' as PatientTab,
      title: 'Đặt lịch khám',
      desc: 'Đăng ký ngày giờ, chọn bác sĩ & bệnh viện',
      icon: '📅',
      badge: 'Nhanh chóng',
    },
    {
      tab: 'facilities' as PatientTab,
      title: 'Tìm cơ sở y tế',
      desc: 'Tra cứu bệnh viện, phòng khám tiếp nhận',
      icon: '🏥',
      badge: 'Đa tuyến',
    },
    {
      tab: 'records' as PatientTab,
      title: 'Hồ sơ sức khỏe',
      desc: 'Theo dõi sinh hiệu, đơn thuốc & bệnh án',
      icon: '📁',
      badge: 'Cá nhân',
    },
  ];

  const newsList = [
    {
      category: 'CHẤN THƯƠNG CHỈNH HÌNH',
      title: 'Viêm cơ, áp xe cơ: Nguyên nhân, triệu chứng, chẩn đoán và điều trị',
      desc: 'Viêm cơ, áp xe cơ nhiễm khuẩn là tổn thương viêm hoặc áp xe tại cơ vân do vi khuẩn gây nên...',
      author: 'Amina Hassan',
      readTime: '10 min read',
    },
    {
      category: 'TIÊU HÓA - GAN MẬT',
      title: 'Dấu hiệu nhận biết sớm trào ngược dạ dày thực quản và phác đồ can thiệp',
      desc: 'Cảm giác nóng rát vùng thượng vị, ợ chua kéo dài sau bữa ăn là dấu hiệu cảnh báo...',
      author: 'BS. CKII Minh Hoàng',
      readTime: '7 min read',
    },
  ];

  return (
    <div className="space-y-6">
      <PageTitle icon="🏠" title="Trang chủ" subtitle="Tổng quan sức khỏe, lịch hẹn sắp tới và thao tác nhanh" />

      {/* Banner chào mừng */}
      <div className="bg-[#DDF0E1] border border-[#7ECF91]/60 p-6 rounded-2xl shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#1e4a3b]">
            Xin chào, {userName} 👋
          </h2>
          <p className="text-sm text-slate-700 mt-1 font-medium">
            Welcome to CareNAV — Navigate with Precision, Care with Confidence.
          </p>
          {status && (
            <div className="flex gap-1.5 mt-2 text-[10px]">
              <span className={`px-2 py-0.5 rounded-full font-semibold ${SERVICE_HEALTH_LABEL[status.ai_service.status].className}`}>
                {CHATBOT_NAME} AI: {SERVICE_HEALTH_LABEL[status.ai_service.status].text}
              </span>
              <span className={`px-2 py-0.5 rounded-full font-semibold ${SERVICE_HEALTH_LABEL[status.map_service.status].className}`}>
                Bản đồ: {SERVICE_HEALTH_LABEL[status.map_service.status].text}
              </span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('chat')}
          className="bg-[#33B4AA] hover:bg-[#289289] text-white px-5 py-2.5 rounded-xl text-sm font-semibold shadow-sm transition shrink-0 flex items-center gap-2"
        >
          <span>Hỏi {CHATBOT_NAME} về triệu chứng</span>
          <span>➔</span>
        </button>
      </div>

      {/* Trạng thái dịch vụ: bật chế độ chọn thủ công khi AI/bản đồ gián đoạn */}
      {status?.manual_mode_recommended && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            ⚠️ Dịch vụ {status.ai_service.status !== 'UP' ? 'AI' : ''}
            {status.ai_service.status !== 'UP' && status.map_service.status !== 'UP' ? ' và ' : ''}
            {status.map_service.status !== 'UP' ? 'bản đồ' : ''} đang gián đoạn. Bạn có thể tự tìm cơ sở và đặt lịch thủ công.
          </span>
          <button type="button" onClick={() => onNavigate('facilities')} className="text-xs font-semibold underline shrink-0">
            Tìm cơ sở y tế →
          </button>
        </div>
      )}

      {/* Lịch hẹn sắp tới */}
      {nextAppt && (
        <div
          onClick={() => onNavigate('appointments')}
          className="bg-white p-4 rounded-xl border border-[#7ECF91] flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:shadow-md transition"
        >
          <div className="space-y-0.5">
            <p className="text-[11px] font-bold text-[#33B4AA] uppercase tracking-wide">Lịch hẹn sắp tới</p>
            <p className="font-bold text-slate-800 text-sm">
              {formatTime(nextAppt.slot_time)} · {formatDate(nextAppt.slot_time)} — {nextAppt.doctor.specialty.name}
            </p>
            <p className="text-xs text-slate-500">
              {nextAppt.facility.name} · {nextAppt.clinic_room.name}, P.{nextAppt.clinic_room.room_number} · {nextAppt.doctor.full_name}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`text-xs font-bold px-2 py-0.5 rounded ${APPOINTMENT_STATUS_LABEL[nextAppt.status].className}`}>
              {APPOINTMENT_STATUS_LABEL[nextAppt.status].text}
            </span>
            <span className="text-xs text-slate-400">#{nextAppt.appointment_code}</span>
          </div>
        </div>
      )}

      {/* Lối tắt thao tác nhanh */}
      <div>
        <h3 className="text-base font-bold text-slate-800 mb-3 flex items-center gap-2">
          <span>⚡</span>
          <span>Thao tác nhanh</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickActions.map((action, idx) => (
            <div
              key={idx}
              onClick={() => onNavigate(action.tab)}
              className="bg-white p-4 rounded-xl border border-[#DDF0E1] hover:border-[#33B4AA] hover:shadow-md transition cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="flex justify-between items-start">
                  <span className="text-2xl">{action.icon}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F3FBEF] text-[#1e4a3b] border border-[#7ECF91]/40">
                    {action.badge}
                  </span>
                </div>
                <h4 className="font-bold text-slate-800 text-sm mt-3 group-hover:text-[#33B4AA] transition">
                  {action.title}
                </h4>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                  {action.desc}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#33B4AA] mt-4 flex items-center gap-1">
                Truy cập <span>→</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Tin tức y tế */}
      <div className="space-y-3">
        <h3 className="text-lg font-black tracking-tight text-slate-900">
          NEWS <span className="text-[#33B4AA] font-normal text-sm cursor-pointer hover:underline ml-2">Xem thêm →</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {newsList.map((news, idx) => (
            <div
              key={idx}
              className="bg-white border border-[#DDF0E1] rounded-2xl overflow-hidden hover:shadow-sm transition flex flex-col"
            >
              <div className="h-40 bg-gradient-to-br from-[#8FD7D2]/30 via-[#DDF0E1]/40 to-[#F3FAF0] flex items-center justify-center text-4xl">
                🩺
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between bg-[#F3FBEF]/40">
                <div>
                  <span className="text-[11px] font-bold tracking-wider text-[#33B4AA] uppercase">
                    {news.category}
                  </span>
                  <h4 className="font-bold text-slate-800 text-base mt-1 line-clamp-2 hover:text-[#33B4AA] cursor-pointer">
                    {news.title}
                  </h4>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                    {news.desc}
                  </p>
                </div>
                <div className="flex justify-between items-center text-xs text-slate-400 mt-4 pt-3 border-t border-[#DDF0E1]">
                  <span>By {news.author}</span>
                  <span>{news.readTime}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}