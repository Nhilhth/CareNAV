'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import AIDisclaimer from './AIDisclaimer';
import { CHATBOT_NAME, formatDateTime, formatTime, formatVND, nextWorkingDayVN, todayVN } from './constants';
import * as api from './constants';
import { redFlagLabel } from './redFlags';
import { ErrorNotice, KV, MockQR, Spinner, TabHeader, btnOutline, inputCls, labelCls } from './AIDisclaimer';
import type { Appointment, AvailabilityItem, Facility, FacilityDetail, Service } from './constants';

interface Props {
  facility: string; // tên cơ sở (giữ tương thích bản cũ)
  setFacility: (val: string) => void;
  aiSummary: string;
  attachSummary: boolean;
  setAttachSummary: (val: boolean) => void;
  onBookingSuccess: (appointment?: Appointment) => void;
  facilityId?: string; // ưu tiên hơn `facility` nếu có
  specialtyId?: string;
}

const newKey = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `idem-${Date.now()}-${Math.random()}`);

export default function BookingTab({ facility, setFacility, aiSummary, attachSummary, setAttachSummary, onBookingSuccess, facilityId, specialtyId }: Props) {
  // Danh mục: GET /facilities, GET /facilities/{id}, GET /services
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [facilityDetail, setFacilityDetail] = useState<FacilityDetail | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [selFacilityId, setSelFacilityId] = useState<string>(facilityId ?? '');
  const [selSpecialtyId, setSelSpecialtyId] = useState<string>(specialtyId ?? '');
  const [date, setDate] = useState<string>(nextWorkingDayVN());

  // Lịch trống: GET /availability
  const [availability, setAvailability] = useState<AvailabilityItem[] | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selDoctorId, setSelDoctorId] = useState<string>('');
  const [selSlot, setSelSlot] = useState<string>('');

  // Đặt lịch: POST /appointments
  const idemKey = useRef<string>(newKey());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [booked, setBooked] = useState<Appointment | null>(null);

  const sharedSummary = api.clientState.getLastSharedSummary();
  const urgentAlert = api.clientState.getLastSafetyAlert();

  useEffect(() => {
    api
      .getFacilities({ status: 'ACTIVE' })
      .then((res) => {
        setFacilities(res.data.items);
        if (!selFacilityId) {
          const byName = res.data.items.find((f) => f.name === facility);
          setSelFacilityId((byName ?? res.data.items[0])?.facility_id ?? '');
        }
      })
      .catch(setError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đổi cơ sở → lấy chuyên khoa + bảng giá của cơ sở
  useEffect(() => {
    if (!selFacilityId) return;
    setFacilityDetail(null);
    Promise.all([api.getFacility(selFacilityId), api.getServices({ facility_id: selFacilityId, type: 'EXAMINATION' })])
      .then(([f, s]) => {
        setFacilityDetail(f.data);
        setServices(s.data.items);
        setFacility(f.data.name);
        const suggested = api.clientState.getLastSuggestedSpecialtyIds();
        const ids = f.data.specialties.map((x) => x.specialty_id);
        setSelSpecialtyId((cur) => (ids.includes(cur) ? cur : suggested.find((id) => ids.includes(id)) ?? ids[0] ?? ''));
      })
      .catch(setError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selFacilityId]);

  const loadAvailability = () => {
    if (!selFacilityId || !selSpecialtyId || !date) return;
    setLoadingSlots(true);
    setError(null);
    api
      .getAvailability({ date, facility_id: selFacilityId, specialty_id: selSpecialtyId })
      .then((res) => {
        setAvailability(res.data.items);
        const first = res.data.items.find((it) => it.slots.some((s) => s.available));
        setSelDoctorId(first?.doctor.staff_id ?? res.data.items[0]?.doctor.staff_id ?? '');
        setSelSlot(first?.slots.find((s) => s.available)?.slot_time ?? '');
      })
      .catch(setError)
      .finally(() => setLoadingSlots(false));
  };

  useEffect(() => {
    loadAvailability();
    idemKey.current = newKey(); // lựa chọn mới → khóa chống gửi trùng mới
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selFacilityId, selSpecialtyId, date]);

  const currentItem = availability?.find((it) => it.doctor.staff_id === selDoctorId) ?? null;
  const examService = useMemo(() => services.find((s) => s.specialty?.specialty_id === selSpecialtyId), [services, selSpecialtyId]);
  const canAttach = !!sharedSummary?.shared;

  const handleBook = async () => {
    if (!currentItem || !selSlot) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.createAppointment(
        {
          doctor_id: currentItem.doctor.staff_id,
          slot_time: selSlot,
          ...(attachSummary && canAttach && sharedSummary ? { summary_id: sharedSummary.summary_id } : {}),
        },
        idemKey.current,
      );
      setBooked(res.data);
      idemKey.current = newKey();
    } catch (e) {
      setError(e);
      if (api.isApiError(e) && e.code === 'SLOT_UNAVAILABLE') loadAvailability();
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------- Màn hình xác nhận sau khi đặt (phiếu khám điện tử) ---------- */
  if (booked) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-[#8FD7D2]/40 shadow-sm space-y-5 max-w-3xl">
        <TabHeader icon="✅" title="Đặt lịch thành công" subtitle="Phiếu khám điện tử đã được tạo" />
        <div className="flex flex-col sm:flex-row gap-5">
          <div className="flex flex-col items-center gap-2 shrink-0">
            <MockQR value={booked.e_ticket.qr_code} size={132} />
            <a href={booked.e_ticket.ticket_url} className="text-[11px] text-[#33B4AA] underline">
              Mở phiếu khám
            </a>
          </div>
          <div className="flex-1">
            <KV label="Mã lịch hẹn" value={<span className="font-bold text-[#33B4AA]">{booked.appointment_code}</span>} />
            <KV label="Trạng thái" value={booked.status} />
            <KV label="Giờ khám" value={formatDateTime(booked.slot_time)} />
            <KV label="Bệnh nhân" value={booked.patient.full_name} />
            <KV label="Bác sĩ" value={`${booked.doctor.full_name} · ${booked.doctor.specialty.name}`} />
            <KV label="Cơ sở" value={booked.facility.name} />
            <KV label="Phòng khám" value={`${booked.clinic_room.name} · Phòng ${booked.clinic_room.room_number} · Tầng ${booked.clinic_room.floor}`} />
            <KV label="Đính kèm tóm tắt AI" value={booked.summary_attached ? 'Có' : 'Không'} />
            <KV label="Tạo lúc" value={formatDateTime(booked.created_at)} />
            <KV label="appointment_id" value={booked.appointment_id} mono />
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => onBookingSuccess(booked)} className="flex-1 bg-[#33B4AA] hover:bg-[#289289] text-white font-bold py-3 rounded-xl text-sm">
            Xem lịch hẹn của tôi
          </button>
          <button
            type="button"
            onClick={() => {
              setBooked(null);
              loadAvailability();
            }}
            className={btnOutline}
          >
            Đặt thêm lịch
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl p-6 border border-[#8FD7D2]/40 shadow-sm space-y-6 max-w-3xl">
      <TabHeader icon="📅" title="Đặt lịch khám trực tuyến" subtitle="Chọn cơ sở, chuyên khoa, ngày khám, bác sĩ và khung giờ còn trống" />

      {urgentAlert?.level === 'URGENT' && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          <p className="font-bold">🚨 Phiên tư vấn gần nhất có dấu hiệu nguy hiểm: {urgentAlert.red_flags.map(redFlagLabel).join(', ')}</p>
          <p>{urgentAlert.advice} Không nên chờ lịch khám thông thường.</p>
        </div>
      )}

      <div className="space-y-5 text-sm">
        {/* Cơ sở y tế */}
        <div>
          <label className={labelCls}>Cơ sở y tế tiếp nhận</label>
          <select className={inputCls} value={selFacilityId} onChange={(e) => setSelFacilityId(e.target.value)}>
            {facilities.map((f) => (
              <option key={f.facility_id} value={f.facility_id}>
                {f.name}
              </option>
            ))}
          </select>
          {facilityDetail && (
            <p className="text-[11px] text-slate-500 mt-1">
              📍 {facilityDetail.address} · ☎ {facilityDetail.hotline ?? '—'} · Chi phí tham khảo {formatVND(facilityDetail.reference_cost.min)} – {formatVND(facilityDetail.reference_cost.max)}
            </p>
          )}
        </div>

        {/* Chuyên khoa & Ngày khám */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Chuyên khoa khám</label>
            <select className={inputCls} value={selSpecialtyId} onChange={(e) => setSelSpecialtyId(e.target.value)} disabled={!facilityDetail}>
              {facilityDetail?.specialties.map((s) => (
                <option key={s.specialty_id} value={s.specialty_id}>
                  {s.name}
                </option>
              ))}
            </select>
            {examService && (
              <p className="text-[11px] text-slate-500 mt-1">
                {examService.name}: <span className="font-semibold text-slate-700">{formatVND(examService.price)}</span>
              </p>
            )}
          </div>
          <div>
            <label className={labelCls}>Ngày hẹn khám</label>
            <input type="date" min={todayVN()} value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </div>
        </div>

        {/* Bác sĩ còn lịch trống */}
        <div className="space-y-2.5">
          <div className="flex justify-between items-center">
            <label className="block text-xs font-bold text-slate-700">Bác sĩ trực ca (Chọn bác sĩ tiếp nhận)</label>
            
          </div>

          {loadingSlots ? (
            <Spinner label="Đang tải lịch trống..." />
          ) : !availability?.length ? (
            <p className="text-xs text-slate-500 p-3 bg-slate-50 rounded-lg">Không có bác sĩ làm việc vào ngày này (Chủ nhật hoặc ngoài ca). Hãy chọn ngày khác.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {availability.map((it) => {
                const isSelected = selDoctorId === it.doctor.staff_id;
                const free = it.slots.filter((s) => s.available).length;
                return (
                  <div
                    key={it.doctor.staff_id}
                    onClick={() => {
                      setSelDoctorId(it.doctor.staff_id);
                      setSelSlot(it.slots.find((s) => s.available)?.slot_time ?? '');
                    }}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected ? 'border-[#33B4AA] bg-[#F3FAF0] ring-2 ring-[#33B4AA]/20 shadow-sm' : 'border-[#DDF0E1] hover:border-[#7ECF91] hover:bg-slate-50/60'
                    }`}
                  >
                    <div>
                      <div className="flex justify-between items-start gap-1">
                        <span className="text-xs font-bold text-slate-800 line-clamp-2">{it.doctor.full_name}</span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${free ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}
                        >
                          Còn {free} chỗ
                        </span>
                      </div>
                      <p className="text-[11px] text-[#33B4AA] font-semibold mt-0.5">{it.doctor.specialty.name}</p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        📍 {it.clinic_room.name} · P.{it.clinic_room.room_number} · Tầng {it.clinic_room.floor}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5 font-medium">
                        🕒 {formatTime(it.slots[0]?.slot_time)} – {formatTime(it.slots[it.slots.length - 1]?.slot_time)}
                      </p>
                    </div>
                    <div className="mt-3 pt-2 border-t border-[#DDF0E1]/80 flex items-center justify-between">
                      <span className="text-[11px] text-slate-500">{it.facility.name.replace('Bệnh viện ', 'BV ')}</span>
                      <span className={`text-[11px] font-bold flex items-center gap-1 ${free ? 'text-emerald-600' : 'text-slate-400'}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${free ? 'bg-emerald-500' : 'bg-slate-300'}`}></span>
                        {free ? 'Đang nhận bệnh' : 'Hết suất'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Khung giờ của bác sĩ đã chọn */}
        {currentItem && (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">Khung giờ có thể đặt với {currentItem.doctor.full_name}</label>
            <div className="flex flex-wrap gap-2">
              {currentItem.slots.map((slot) => {
                const active = selSlot === slot.slot_time;
                return (
                  <button
                    key={slot.slot_time}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => setSelSlot(slot.slot_time)}
                    title={slot.available ? slot.slot_time : 'Đã có người đặt / đã qua'}
                    className={`text-xs px-3.5 py-2 rounded-lg font-medium transition border ${
                      active
                        ? 'bg-[#33B4AA] text-white border-[#33B4AA] shadow-sm'
                        : slot.available
                          ? 'bg-white text-slate-700 border-[#DDF0E1] hover:bg-[#F3FAF0]'
                          : 'bg-slate-50 text-slate-300 border-slate-100 line-through cursor-not-allowed'
                    }`}
                  >
                    {formatTime(slot.slot_time)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Đính kèm bản tóm tắt AI (summary_id) */}
        <div className="p-4 bg-[#F3FBEF] border border-[#7ECF91] rounded-xl space-y-2">
          <label className={`flex items-center gap-2.5 select-none ${canAttach ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'}`}>
            <input
              type="checkbox"
              checked={attachSummary && canAttach}
              disabled={!canAttach}
              onChange={(e) => setAttachSummary(e.target.checked)}
              className="accent-[#33B4AA] w-4 h-4 cursor-pointer"
            />
            <span className="text-xs font-bold text-[#1e4a3b]">Đính kèm bản tóm tắt triệu chứng từ AI vào phiếu khám bệnh</span>
          </label>
          {sharedSummary && (
            <p className="text-[10px] text-slate-500">
              summary_id <span className="font-mono">{sharedSummary.summary_id.slice(0, 8)}</span> · {sharedSummary.status} · chia sẻ: {sharedSummary.shared ? 'có' : 'không'} ·
              xác nhận {formatDateTime(sharedSummary.confirmed_at)}
            </p>
          )}
          {sharedSummary && !sharedSummary.shared && (
            <p className="text-[11px] text-amber-700">Bạn đã chọn không chia sẻ bản tóm tắt, nên không thể đính kèm (422 SUMMARY_NOT_SHAREABLE).</p>
          )}
          <div className="text-xs text-slate-600 italic bg-white p-3 rounded-lg border border-[#DDF0E1] leading-relaxed whitespace-pre-line">
            {sharedSummary
              ? aiSummary || api.summaryToText(sharedSummary.content, sharedSummary.safety_alerts)
              : `Chưa có bản tóm tắt đã xác nhận từ ${CHATBOT_NAME} (vào mục Hỏi ${CHATBOT_NAME} để trò chuyện, tạo và xác nhận tóm tắt).`}
            {sharedSummary && <AIDisclaimer variant="stamp" />}
          </div>
        </div>

        {error ? <ErrorNotice error={error} onClose={() => setError(null)} /> : null}

        <button
          type="button"
          onClick={handleBook}
          disabled={!selSlot || !currentItem || submitting}
          className="w-full bg-[#33B4AA] hover:bg-[#289289] disabled:bg-slate-200 text-white font-bold py-3.5 rounded-xl transition shadow-sm mt-3 flex items-center justify-center gap-2 text-sm"
        >
          <span>{submitting ? 'Đang đặt lịch...' : 'Xác nhận đặt lịch hẹn'}</span>
          {selSlot && <span>({formatTime(selSlot)} · {date.split('-').reverse().join('/')})</span>}
        </button>
      </div>
    </div>
  );
}