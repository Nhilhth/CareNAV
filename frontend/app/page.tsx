'use client';

import React, { useState, useEffect } from 'react';
import PatientSidebar, { PatientTab } from '@/components/patient/PatientSidebar';

import HomeTab from '@/components/patient/HomeTab';
import ChatAITab from '@/components/patient/ChatAITab';
import FacilitiesTab from '@/components/patient/FacilitiesTab';
import BookingTab from '@/components/patient/BookingTab';
import AppointmentsTab from '@/components/patient/AppointmentsTab';
import HealthRecordsTab from '@/components/patient/HealthRecordsTab';
import FeedbackTab from '@/components/patient/FeedbackTab';
import ProfileTab from '@/components/patient/ProfileTab';

export default function PatientDashboard() {
  const [mounted, setMounted] = useState(false);
  // Mặc định mở Trang chủ khi người dùng vào portal
  const [activeTab, setActiveTab] = useState<PatientTab>('home');

  // Shared state giữa Chat AI và Đặt lịch khám
  const [aiSummary, setAiSummary] = useState<string>('');
  const [selectedFacility, setSelectedFacility] = useState<string>('');
  const [attachSummary, setAttachSummary] = useState<boolean>(true);

  // Dữ liệu mẫu thông tin bệnh nhân
  const [profile, setProfile] = useState({
    fullName: 'Võ Nguyễn Tường Vi',
    phone: '0901234567',
    bhyt: 'DN4791234567890',
    address: 'Ký túc xá Khu B, ĐHQG-HCM, TP. Dĩ An, Bình Dương',
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <div className="min-h-screen bg-[#F3FAF0]" />;
  }

  return (
    <div className="flex min-h-screen bg-[#F3FAF0]">
      {/* 1. Sidebar điều hướng */}
      <PatientSidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* 2. Vùng hiển thị nội dung chính */}
      <main className="flex-1 p-8 overflow-y-auto max-h-screen">
        {/* Render Trang chủ mặc định */}
        {activeTab === 'home' && (
          <HomeTab
            userName={profile.fullName}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {/* Các tab Use Case nghiệp vụ bệnh nhân */}
        {activeTab === 'chat' && (
          <ChatAITab
            aiSummary={aiSummary}
            setAiSummary={setAiSummary}
            onGoToBooking={() => {
              setAttachSummary(true);
              setActiveTab('booking');
            }}
          />
        )}

        {activeTab === 'facilities' && (
          <FacilitiesTab
            onSelectFacility={(name) => {
              setSelectedFacility(name);
              setActiveTab('booking');
            }}
          />
        )}

        {activeTab === 'booking' && (
          <BookingTab
            facility={selectedFacility}
            setFacility={setSelectedFacility}
            aiSummary={aiSummary}
            attachSummary={attachSummary}
            setAttachSummary={setAttachSummary}
            onBookingSuccess={() => setActiveTab('appointments')}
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