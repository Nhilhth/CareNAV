'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import AIDisclaimer from './AIDisclaimer';
import { APPOINTMENT_STATUS_LABEL, CHATBOT_NAME, formatDateTime, formatTime, formatVND, todayVN } from './constants';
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

// Số ngày tối đa được đặt trước (cấu hình đặt lịch). Ngày sớm nhất = hôm nay.
const BOOKING_WINDOW_DAYS = 30;
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const newKey = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `idem-${Date.now()}-${Math.random()}`);

/* ---------- Tiện ích ngày (chuỗi YYYY-MM-DD theo giờ VN) ---------- */
const toUTC = (d: string) => new Date(`${d}T00:00:00Z`);
const fromUTC = (dt: Date) => dt.toISOString().slice(0, 10);
const addDays = (d: string, n: number) => {
  const dt = toUTC(d);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fromUTC(dt);
};
const mondayIndex = (d: string) => (toUTC(d).getUTCDay() + 6) % 7; // T2 = 0 ... CN = 6
const monthStart = (d: string) => `${d.slice(0, 7)}-01`;
const addMonths = (m: string, n: number) => {
  const dt = toUTC(m);
  dt.setUTCMonth(dt.getUTCMonth() + n);
  return fromUTC(dt);
};
const daysInMonth = (m: string) => {
  const dt = toUTC(m);
  return new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate();
};
const dayLabel = (d: string) =>
  `${mondayIndex(d) === 6 ? 'Chủ nhật' : `Thứ ${mondayIndex(d) + 2}`}, ${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const addMinutes = (iso: string, m: number) => new Date(new Date(iso).getTime() + m * 60000).toISOString();

export default function BookingTab({ facility, setFacility, aiSummary, attachSummary, setAttachSummary, onBookingSuccess, facilityId, specialtyId }: Props) {
  const today = todayVN();
  const lastDay = addDays(today, BOOKING_WINDOW_DAYS);

  // Danh mục: GET /facilities, GET /facilities/{id}, GET /services
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [facilityDetail, setFacilityDetail] = useState<FacilityDetail | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [selFacilityId, setSelFacilityId] = useState<string>(facilityId ?? '');
  const [selSpecialtyId, setSelSpecialtyId] = useState<string>(specialtyId ?? '');

  // Lịch trống trong khoảng đặt trước: GET /availability cho từng ngày
  // (khi có backend nên thêm API trả lịch trống theo khoảng ngày để gọi 1 lần)
  const [monthData, setMonthData] = useState<Record<string, AvailabilityItem[]>>({});
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [date, setDate] = useState<string>(today); // mặc định hôm nay
  const [month, setMonth] = useState<string>(monthStart(today)); // tháng đang xem trên lịch
  const autoPicked = useRef(false);

  // Lựa chọn khung giờ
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

  // Tải lịch trống cho các ngày đặt được trong tháng đang xem
  const loadMonth = async () => {
    if (!selFacilityId || !selSpecialtyId) return;
    setLoadingMonth(true);
    setError(null);
    const dates: string[] = [];
    for (let d = today; d <= lastDay; d = addDays(d, 1)) dates.push(d);
    try {
      const results = await Promise.all(
        dates.map((d) => api.getAvailability({ date: d, facility_id: selFacilityId, specialty_id: selSpecialtyId }).then((r) => [d, r.data.items] as const)),
      );
      setMonthData(Object.fromEntries(results));
    } catch (e) {
      setError(e);
    } finally {
      setLoadingMonth(false);
    }
  };

  useEffect(() => {
    loadMonth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selFacilityId, selSpecialtyId]);

  useEffect(() => {
    setMonthData({});
    autoPicked.current = false;
  }, [selFacilityId, selSpecialtyId]);

  const freeCount = (d: string) => (monthData[d] ?? []).reduce((n, it) => n + it.slots.filter((s) => s.available).length, 0);
  // Bác sĩ có lịch trong ngày đã chọn (ẩn bác sĩ không còn suất)
  const dayItems = (monthData[date] ?? []).filter((it) => it.slots.some((s) => s.available));
  const nextOpenDay = Object.keys(monthData)
    .sort()
    .find((d) => d > date && freeCount(d) > 0) ?? null;

  // Lần tải đầu: nếu hôm nay đã hết suất thì tự chuyển sang ngày gần nhất còn lịch
  useEffect(() => {
    if (autoPicked.current || !Object.keys(monthData).length) return;
    autoPicked.current = true;
    if (freeCount(date) === 0 && nextOpenDay) pickDate(nextOpenDay);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthData]);

  // Đổi ngày → chọn sẵn bác sĩ & khung giờ trống đầu tiên, tạo khóa chống gửi trùng mới
  useEffect(() => {
    idemKey.current = newKey();
    const first = dayItems[0];
    setSelDoctorId(first?.doctor.staff_id ?? '');
    setSelSlot(first?.slots.find((s) => s.available)?.slot_time ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, monthData]);

  const pickDate = (d: string) => {
    setDate(d);
    setMonth(monthStart(d)); // lịch nhảy theo tháng của ngày được chọn
  };

  const slotMinutes = useMemo(() => {
    for (const items of Object.values(monthData))
      for (const it of items) if (it.slots.length > 1) return Math.round((new Date(it.slots[1].slot_time).getTime() - new Date(it.slots[0].slot_time).getTime()) / 60000);
    return 30;
  }, [monthData]);

  const currentItem = (monthData[date] ?? []).find((it) => it.doctor.staff_id === selDoctorId) ?? null;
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
          clinic_id: currentItem.clinic_room.clinic_room_id,
          shift_id: currentItem.slots.find((s) => s.slot_time === selSlot)?.shift_id,
          consent_to_share_summary: attachSummary && canAttach,
          ...(attachSummary && canAttach && sharedSummary ? { summary_id: sharedSummary.summary_id } : {}),
        },
        idemKey.current,
      );
      setBooked(res.data);
      idemKey.current = newKey();
    } catch (e) {
      setError(e);
      if (api.isApiError(e) && e.code === 'SLOT_UNAVAILABLE') {
        setSelSlot('');
        loadMonth();
      }
    } finally {
      setSubmitting(false);
    }
  };

  /* ---------- Màn hình xác nhận sau khi đặt (phiếu khám điện tử) ---------- */
  if (booked) {
    return (
      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#8FD7D2]/40 shadow-sm space-y-5">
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
            <KV label="Trạng thái" value={APPOINTMENT_STATUS_LABEL[booked.status].text} />
            <KV label="Giờ khám" value={`${formatTime(booked.slot_time)} – ${formatTime(addMinutes(booked.slot_time, slotMinutes))}, ${formatDateTime(booked.slot_time).split(' ').pop()}`} />
            <KV label="Bệnh nhân" value={booked.patient.full_name} />
            <KV label="Bác sĩ" value={`${booked.doctor.full_name} · ${booked.doctor.specialty.name}`} />
            <KV label="Cơ sở" value={booked.facility.name} />
            <KV label="Phòng khám" value={`${booked.clinic_room.name} · Phòng ${booked.clinic_room.room_number} · Tầng ${booked.clinic_room.floor}`} />
            <KV label="Đính kèm tóm tắt AI" value={booked.summary_attached ? 'Có' : 'Không'} />
            <KV label="Tạo lúc" value={formatDateTime(booked.created_at)} />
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
              setSelSlot('');
              loadMonth();
            }}
            className={btnOutline}
          >
            Đặt thêm lịch
          </button>
        </div>
      </div>
    );
  }

  /* ---------- Lịch tháng ---------- */
  const cells: (string | null)[] = [
    ...Array.from({ length: mondayIndex(month) }, () => null),
    ...Array.from({ length: daysInMonth(month) }, (_, i) => addDays(month, i)),
  ];
  const canPrev = month > monthStart(today);
  const canNext = addMonths(month, 1) <= lastDay;
  const currentSlots = currentItem?.slots ?? [];

  return (
    <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#8FD7D2]/40 shadow-sm space-y-6">
      <TabHeader icon="📅" title="Đặt lịch khám trực tuyến" subtitle="Chọn cơ sở, chuyên khoa, ngày khám, bác sĩ và khung giờ còn trống" />

      {urgentAlert?.level === 'URGENT' && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
          <p className="font-bold">🚨 Phiên tư vấn gần nhất có dấu hiệu nguy hiểm: {urgentAlert.red_flags.map(redFlagLabel).join(', ')}</p>
          <p>{urgentAlert.advice} Không nên chờ lịch khám thông thường.</p>
        </div>
      )}

      <div className="space-y-5 text-sm">
        {/* Cơ sở & chuyên khoa */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                📍 {facilityDetail.address} · ☎ {facilityDetail.hotline ?? '—'}
              </p>
            )}
          </div>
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
                Phí khám tham khảo: <span className="font-semibold text-slate-700">{formatVND(examService.price)}</span>
              </p>
            )}
          </div>
        </div>

        {/* Bên trái: ngày đang chọn, bác sĩ & khung giờ — bên phải: lịch tháng (ngang hàng) */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start pt-5 border-t border-[#DDF0E1]">
          <div className="lg:order-2">
            <p className="text-sm font-bold text-slate-800 mb-5">Chọn ngày khám</p>
            <div className="rounded-2xl bg-[#F8FCF8] border border-[#DDF0E1] shadow-[0_6px_20px_-8px_rgba(51,180,170,0.35)] overflow-hidden">
              {/* Tiêu đề tháng + điều hướng */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-[#DDF0E1]">
                <p className="text-base font-bold text-slate-800">
                  Tháng {Number(month.slice(5, 7))} <span className="text-[#33B4AA]">{month.slice(0, 4)}</span>
                </p>
                <div className="flex gap-1.5">
                  {[
                    { label: '‹', go: -1, ok: canPrev, aria: 'Tháng trước' },
                    { label: '›', go: 1, ok: canNext, aria: 'Tháng sau' },
                  ].map((b) => (
                    <button
                      key={b.aria}
                      type="button"
                      disabled={!b.ok}
                      onClick={() => setMonth(addMonths(month, b.go))}
                      aria-label={b.aria}
                      className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#33B4AA] to-[#7ECF91] text-white font-bold text-lg leading-none shadow-sm hover:brightness-105 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 disabled:shadow-none"
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lưới ngày */}
              <div className="px-3 pt-2 pb-3">
                <div className="grid grid-cols-7 text-center mb-1">
                  {WEEKDAYS.map((w) => (
                    <span key={w} className={`text-[11px] font-bold py-1 ${w === 'CN' ? 'text-rose-400' : 'text-slate-500'}`}>
                      {w}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-y-1 text-center">
                  {cells.map((d, i) => {
                    if (!d) return <span key={`e${i}`} />;
                    const inWindow = d >= today && d <= lastDay;
                    const loaded = d in monthData;
                    const n = loaded ? freeCount(d) : 0;
                    const active = d === date;
                    const off = !inWindow || (loaded && n === 0);
                    return (
                      <button
                        key={d}
                        type="button"
                        disabled={off}
                        onClick={() => pickDate(d)}
                        title={inWindow && loaded ? (n ? `Còn ${n} suất` : 'Hết suất / nghỉ') : undefined}
                        className={`relative mx-auto w-9 h-9 rounded-lg text-sm transition ${
                          active
                            ? 'bg-gradient-to-br from-[#33B4AA] to-[#7ECF91] text-white font-bold shadow-md'
                            : off
                              ? 'text-slate-300 cursor-not-allowed'
                              : `text-slate-700 hover:bg-[#DDF0E1] ${d === today ? 'ring-1 ring-[#33B4AA] font-semibold text-[#33B4AA]' : ''}`
                        }`}
                      >
                        {Number(d.slice(8))}
                        {inWindow && loaded && n > 0 && !active && (
                          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#7ECF91]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <p className="text-[10px] text-slate-400 mt-3 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#7ECF91]" /> Ngày còn suất · Đặt trước tối đa {BOOKING_WINDOW_DAYS} ngày
            </p>
          </div>

          <div className="space-y-5 min-w-0 lg:order-1">
            <p className="text-sm font-bold text-slate-800">{dayLabel(date)}</p>
        {/* Bác sĩ trực ca còn suất trong ngày */}
        <div className="space-y-2.5">
          <div className="flex justify-between items-center">
            <label className="block text-xs font-bold text-slate-700">Bác sĩ trực ca (Chọn bác sĩ tiếp nhận)</label>
            <span className="text-[11px] text-slate-500">*Chỉ hiện bác sĩ còn suất trong ngày</span>
          </div>

          {loadingMonth && !(date in monthData) ? (
            <Spinner label="Đang tải lịch trống..." />
          ) : !dayItems.length ? (
            <div className="text-xs text-slate-500 p-3 bg-slate-50 rounded-lg flex flex-wrap items-center gap-2">
              <span>Không có bác sĩ còn suất vào ngày này.</span>
              {nextOpenDay && (
                <button type="button" className="text-[#33B4AA] font-semibold underline" onClick={() => pickDate(nextOpenDay)}>
                  Chọn ngày gần nhất còn lịch ({nextOpenDay.slice(8, 10)}/{nextOpenDay.slice(5, 7)})
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {dayItems.map((it) => {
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
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 bg-emerald-100 text-emerald-800">Còn {free} chỗ</span>
                      </div>
                      <p className="text-[11px] text-[#33B4AA] font-semibold mt-0.5">{it.doctor.specialty.name}</p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        📍 {it.clinic_room.name} · P.{it.clinic_room.room_number} · Tầng {it.clinic_room.floor}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5 font-medium">
                        🕒 {formatTime(it.slots[0]?.slot_time)} – {formatTime(addMinutes(it.slots[it.slots.length - 1]?.slot_time, slotMinutes))}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Khung giờ của bác sĩ đã chọn */}
        {currentItem && dayItems.some((it) => it.doctor.staff_id === currentItem.doctor.staff_id) && (
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="block text-xs font-bold text-slate-700">Khung giờ có thể đặt với {currentItem.doctor.full_name}</label>
              <span className="text-[11px] text-slate-500">Mỗi lượt khám khoảng {slotMinutes} phút</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {currentSlots.map((slot) => {
                const active = selSlot === slot.slot_time;
                return (
                  <button
                    key={slot.slot_time}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => setSelSlot(slot.slot_time)}
                    title={`${formatTime(slot.slot_time)} – ${formatTime(addMinutes(slot.slot_time, slotMinutes))}`}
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
          </div>
        </div>
      </div>

      {/* Tổng hợp + đính kèm tóm tắt + xác nhận (ở dưới cùng) */}
      <div className="space-y-4 text-sm pt-1 border-t border-[#DDF0E1]">
        <div className="p-4 rounded-xl border border-[#DDF0E1] bg-white mt-4">
          <p className="text-xs font-bold text-slate-700 mb-1.5">Thông tin lịch hẹn</p>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-8">
          <KV label="Cơ sở" value={facilityDetail?.name ?? '—'} />
          <KV label="Chuyên khoa" value={facilityDetail?.specialties.find((x) => x.specialty_id === selSpecialtyId)?.name ?? '—'} />
          <KV
            label="Ngày & giờ khám"
            value={selSlot ? `${formatTime(selSlot)} – ${formatTime(addMinutes(selSlot, slotMinutes))}, ${dayLabel(date)}` : <span className="text-amber-600">Chưa chọn khung giờ</span>}
          />
          <KV label="Bác sĩ" value={currentItem?.doctor.full_name ?? '—'} />
          <KV label="Phòng khám" value={currentItem ? `P.${currentItem.clinic_room.room_number} · Tầng ${currentItem.clinic_room.floor}` : '—'} />
          <KV label="Phí khám tham khảo" value={examService ? formatVND(examService.price) : '—'} />
          </div>
        </div>

        <div className="space-y-3">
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
            {sharedSummary && <p className="text-[10px] text-slate-500">Bản tóm tắt đã xác nhận lúc {formatDateTime(sharedSummary.confirmed_at)}</p>}
            {sharedSummary && !sharedSummary.shared && (
              <p className="text-[11px] text-amber-700">Bạn đã chọn không chia sẻ bản tóm tắt, nên không thể đính kèm. Vào mục Hỏi {CHATBOT_NAME} để chọn chia sẻ.</p>
            )}
            <div className="text-xs text-slate-600 italic bg-white p-3 rounded-lg border border-[#DDF0E1] leading-relaxed whitespace-pre-line max-h-40 overflow-y-auto">
              {sharedSummary
                ? aiSummary || api.summaryToText(sharedSummary.content, sharedSummary.safety_alerts)
                : `Chưa có bản tóm tắt đã xác nhận từ ${CHATBOT_NAME} (vào mục Hỏi ${CHATBOT_NAME} để trò chuyện và xác nhận tóm tắt).`}
              {sharedSummary && <AIDisclaimer variant="stamp" />}
            </div>
          </div>

          {error ? <ErrorNotice error={error} onClose={() => setError(null)} /> : null}

          <button
            type="button"
            onClick={handleBook}
            disabled={!selSlot || !currentItem || submitting}
            className="w-full bg-[#33B4AA] hover:bg-[#289289] disabled:bg-slate-200 text-white font-bold py-3.5 rounded-xl transition shadow-sm flex items-center justify-center gap-2 text-sm"
          >
            {submitting ? 'Đang đặt lịch...' : selSlot ? `Xác nhận đặt lịch ${formatTime(selSlot)}, ${date.slice(8, 10)}/${date.slice(5, 7)}` : 'Chọn khung giờ để đặt lịch'}
          </button>
        </div>
      </div>
    </div>
  );
}