'use client';

import React, { useEffect, useState } from 'react';
import AIDisclaimer from './AIDisclaimer';
import { APPOINTMENT_STATUS_LABEL, formatDate, formatDateTime, formatTime, nextWorkingDayVN, todayVN } from './constants';
import * as api from './constants';
import { ErrorNotice, KV, MockQR, Spinner, TabHeader, btnOutline, btnPrimary, inputCls } from './AIDisclaimer';
import type { Appointment, AppointmentDetail, AppointmentStatus, AvailabilityItem, PageMeta } from './constants';

interface Props {
  attachSummary?: boolean; // giữ tương thích bản cũ (dữ liệu nay lấy từ summary_attached)
}

const PAGE_SIZE = 5;

export default function AppointmentsTab(_props: Props) {
  // GET /appointments
  const [status, setStatus] = useState<AppointmentStatus | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState('-slot_time');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Appointment[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  // GET /appointments/{id}
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AppointmentDetail | null>(null);

  // Đổi lịch / hủy lịch
  const [mode, setMode] = useState<'reschedule' | 'cancel' | null>(null);
  const [newDate, setNewDate] = useState(nextWorkingDayVN());
  const [avail, setAvail] = useState<AvailabilityItem[] | null>(null);
  const [newDoctorId, setNewDoctorId] = useState('');
  const [newSlot, setNewSlot] = useState('');
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState<unknown>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  const load = () => {
    setLoading(true);
    setError(null);
    api
      .getAppointments({ status: status || undefined, from: from || undefined, to: to || undefined, sort, page, page_size: PAGE_SIZE })
      .then((res) => {
        setItems(res.data.items);
        setMeta(res.data.meta);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  };

  useEffect(load, [status, from, to, sort, page]); // eslint-disable-line react-hooks/exhaustive-deps

  const openDetail = async (id: string) => {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    setDetail(null);
    setMode(null);
    setActionError(null);
    setActionMsg(null);
    try {
      setDetail((await api.getAppointment(id)).data);
    } catch (e) {
      setActionError(e);
    }
  };

  // Lấy lịch trống cùng chuyên khoa & cơ sở để đổi lịch (có thể đổi bác sĩ)
  useEffect(() => {
    if (mode !== 'reschedule' || !detail) return;
    setAvail(null);
    api
      .getAvailability({ date: newDate, facility_id: detail.facility.facility_id, specialty_id: detail.doctor.specialty.specialty_id })
      .then((res) => {
        setAvail(res.data.items);
        const same = res.data.items.find((it) => it.doctor.staff_id === detail.doctor.staff_id) ?? res.data.items[0];
        setNewDoctorId(same?.doctor.staff_id ?? '');
        setNewSlot(same?.slots.find((s) => s.available)?.slot_time ?? '');
      })
      .catch(setActionError);
  }, [mode, newDate, detail]);

  const doReschedule = async () => {
    if (!detail || !newSlot) return;
    setActing(true);
    setActionError(null);
    try {
      const selected = avail?.find((it) => it.doctor.staff_id === newDoctorId);
      const selectedSlot = selected?.slots.find((s) => s.slot_time === newSlot);
      const res = await api.rescheduleAppointment(detail.appointment_id, {
        new_slot_time: newSlot,
        new_doctor_id: newDoctorId,
        new_clinic_id: selected?.clinic_room.clinic_room_id,
        new_shift_id: selectedSlot?.shift_id,
      });
      setActionMsg(`Đã đổi lịch sang ${formatDateTime(res.data.slot_time)} với ${res.data.doctor.full_name}.`);
      setMode(null);
      setDetail((await api.getAppointment(detail.appointment_id)).data);
      load();
    } catch (e) {
      setActionError(e);
    } finally {
      setActing(false);
    }
  };

  const doCancel = async () => {
    if (!detail || !reason.trim()) return;
    setActing(true);
    setActionError(null);
    try {
      const res = await api.cancelAppointment(detail.appointment_id, { reason: reason.trim() });
      setActionMsg(`Đã hủy lịch lúc ${formatDateTime(res.data.cancelled_at)} (trạng thái ${res.data.status}).`);
      setMode(null);
      setReason('');
      setDetail((await api.getAppointment(detail.appointment_id)).data);
      load();
    } catch (e) {
      setActionError(e);
    } finally {
      setActing(false);
    }
  };

  const totalPages = meta ? Math.max(1, Math.ceil(meta.total / meta.page_size)) : 1;
  const currentAvail = avail?.find((it) => it.doctor.staff_id === newDoctorId);

  return (
    <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#8FD7D2]/40 shadow-sm space-y-5">
      <TabHeader
        icon="📋"
        title="Lịch hẹn khám của bạn"
        subtitle="Theo dõi trạng thái phiếu hẹn, đổi lịch hoặc hủy lịch trong thời hạn cho phép"
        right={meta && <span className="text-xs text-slate-500">Tổng: {meta.total}</span>}
      />

      {/* Bộ lọc: status, from, to, sort */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs items-end">
        <label className="text-[11px] font-semibold text-slate-500">
          Trạng thái
        <select
          className={inputCls}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as AppointmentStatus | '');
            setPage(1);
          }}
        >
          <option value="">Tất cả trạng thái</option>
          {(Object.keys(APPOINTMENT_STATUS_LABEL) as AppointmentStatus[]).map((s) => (
            <option key={s} value={s}>
              {APPOINTMENT_STATUS_LABEL[s].text}
            </option>
          ))}
        </select>
        </label>
        <label className="text-[11px] font-semibold text-slate-500">
          Từ ngày
          <input
            type="date"
            className={inputCls}
            value={from}
            max={to || undefined}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="text-[11px] font-semibold text-slate-500">
          Đến ngày
          <input
            type="date"
            className={inputCls}
            value={to}
            min={from || undefined}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="text-[11px] font-semibold text-slate-500">
          Sắp xếp
          <select className={inputCls} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="-slot_time">Giờ khám mới nhất</option>
            <option value="slot_time">Giờ khám sớm nhất</option>
            <option value="-created_at">Ngày đặt mới nhất</option>
          </select>
        </label>
      </div>

      {error ? <ErrorNotice error={error} /> : null}
      {loading && <Spinner />}
      {!loading && items.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Không có lịch hẹn nào.</p>}

      <div className="space-y-3">
        {items.map((a) => {
          const st = APPOINTMENT_STATUS_LABEL[a.status] ?? APPOINTMENT_STATUS_LABEL.BOOKED;
          const isOpen = openId === a.appointment_id;
          return (
            <div key={a.appointment_id} className="border border-[#DDF0E1] rounded-xl bg-[#F3FBEF]/40">
              <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${st.className}`}>{st.text}</span>
                    <span className="text-xs text-slate-400">Mã phiếu: {a.appointment_code}</span>
                  </div>
                  <h3 className="font-bold text-slate-800 text-base">Khám {a.doctor.specialty.name}</h3>
                  <p className="text-xs text-slate-600">
                    {a.facility.name} • {formatTime(a.slot_time)}, {formatDate(a.slot_time)}
                  </p>
                  <p className="text-xs text-slate-500">
                    👨‍⚕️ {a.doctor.full_name} · 📍 {a.clinic_room.name}, P.{a.clinic_room.room_number}, tầng {a.clinic_room.floor}
                  </p>
                  {a.summary_attached && (
                    <>
                      <p className="text-[11px] text-[#33B4AA] font-semibold pt-1">✓ Đã đính kèm bản tóm tắt triệu chứng AI</p>
                      <AIDisclaimer variant="stamp" />
                    </>
                  )}
                  <p className="text-[10px] text-slate-400">Đặt lúc {formatDateTime(a.created_at)}</p>
                </div>
                <button type="button" onClick={() => openDetail(a.appointment_id)} className={btnOutline}>
                  {isOpen ? 'Thu gọn' : 'Chi tiết & phiếu khám'}
                </button>
              </div>

              {isOpen && (
                <div className="border-t border-[#DDF0E1] p-4 bg-white rounded-b-xl space-y-4">
                  {!detail ? (
                    actionError ? <ErrorNotice error={actionError} /> : <Spinner />
                  ) : (
                    <>
                      <div className="flex flex-col sm:flex-row gap-5">
                        <div className="flex flex-col items-center gap-1.5 shrink-0">
                          <MockQR value={detail.e_ticket.qr_code} size={112} />
                          <a href={detail.e_ticket.ticket_url} className="text-[11px] text-[#33B4AA] underline">
                            Phiếu khám điện tử
                          </a>
                        </div>
                        <div className="flex-1">
                          <KV label="Bệnh nhân" value={detail.patient.full_name} />
                          <KV label="Giờ khám" value={formatDateTime(detail.slot_time)} />
                          <KV label="Bác sĩ" value={`${detail.doctor.full_name} (${detail.doctor.specialty.name})`} />
                          <KV label="Phòng khám" value={`${detail.clinic_room.name} · P.${detail.clinic_room.room_number} · Tầng ${detail.clinic_room.floor}`} />
                          <KV label="Đính kèm tóm tắt" value={detail.summary_attached ? 'Có' : 'Không'} />
                          <KV label="Đã chia sẻ tóm tắt" value={detail.summary_shared ? 'Có' : 'Không'} />
                          {detail.status === 'CANCELLED' && <KV label="Lý do hủy" value={detail.cancelled_reason ?? '(không ghi lý do)'} />}
                        </div>
                      </div>

                      {actionMsg && <p className="text-xs p-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">{actionMsg}</p>}
                      {actionError ? <ErrorNotice error={actionError} onClose={() => setActionError(null)} /> : null}

                      {detail.status === 'BOOKED' && (
                        <>
                          <div className="flex gap-2">
                            <button type="button" className={btnOutline} onClick={() => setMode(mode === 'reschedule' ? null : 'reschedule')}>
                              🔁 Đổi lịch
                            </button>
                            <button
                              type="button"
                              onClick={() => setMode(mode === 'cancel' ? null : 'cancel')}
                              className="text-xs border border-red-300 text-red-600 px-3.5 py-2 rounded-lg font-semibold hover:bg-red-50 transition"
                            >
                              Hủy lịch
                            </button>
                          </div>
                          <p className="text-[10px] text-slate-400">Chỉ được đổi/hủy trước giờ khám ít nhất {api.CHANGE_LIMIT_HOURS} giờ (cấu hình hệ thống).</p>
                        </>
                      )}

                      {mode === 'reschedule' && (
                        <div className="p-3 rounded-xl border border-[#8FD7D2] space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <label className="text-xs text-slate-600">
                              Ngày mới
                              <input type="date" min={todayVN()} className={inputCls} value={newDate} onChange={(e) => setNewDate(e.target.value)} />
                            </label>
                            <label className="text-xs text-slate-600">
                              Bác sĩ (mặc định giữ nguyên)
                              <select
                                className={inputCls}
                                value={newDoctorId}
                                onChange={(e) => {
                                  setNewDoctorId(e.target.value);
                                  setNewSlot(avail?.find((it) => it.doctor.staff_id === e.target.value)?.slots.find((s) => s.available)?.slot_time ?? '');
                                }}
                              >
                                {avail?.map((it) => (
                                  <option key={it.doctor.staff_id} value={it.doctor.staff_id}>
                                    {it.doctor.full_name}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                          {!avail ? (
                            <Spinner />
                          ) : !currentAvail ? (
                            <p className="text-xs text-slate-500">Không có lịch làm việc vào ngày này.</p>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {currentAvail.slots.map((s) => (
                                <button
                                  key={s.slot_time}
                                  type="button"
                                  disabled={!s.available}
                                  onClick={() => setNewSlot(s.slot_time)}
                                  className={`text-xs px-3 py-1.5 rounded-lg border ${
                                    newSlot === s.slot_time
                                      ? 'bg-[#33B4AA] text-white border-[#33B4AA]'
                                      : s.available
                                        ? 'bg-white border-[#DDF0E1] hover:bg-[#F3FAF0]'
                                        : 'bg-slate-50 text-slate-300 line-through border-slate-100'
                                  }`}
                                >
                                  {formatTime(s.slot_time)}
                                </button>
                              ))}
                            </div>
                          )}
                          <button type="button" disabled={!newSlot || acting} onClick={doReschedule} className={btnPrimary}>
                            {acting ? 'Đang đổi...' : 'Xác nhận đổi lịch'}
                          </button>
                        </div>
                      )}

                      {mode === 'cancel' && (
                        <div className="p-3 rounded-xl border border-red-200 bg-red-50/40 space-y-2">
                          <label className="text-xs text-slate-700 block">
                            Lý do hủy (bắt buộc)
                            <textarea rows={2} maxLength={500} className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} />
                          </label>
                          <button
                            type="button"
                            disabled={acting || !reason.trim()}
                            onClick={doCancel}
                            className="text-xs bg-red-600 hover:bg-red-700 disabled:bg-slate-300 text-white px-4 py-2 rounded-lg font-bold"
                          >
                            {acting ? 'Đang hủy...' : 'Xác nhận hủy lịch'}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Phân trang: meta.page / page_size / total */}
      {meta && meta.total > meta.page_size && (
        <div className="flex items-center justify-center gap-3 text-xs">
          <button type="button" className={btnOutline} disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ← Trước
          </button>
          <span className="text-slate-500">
            Trang {meta.page}/{totalPages}
          </span>
          <button type="button" className={btnOutline} disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            Sau →
          </button>
        </div>
      )}
    </div>
  );
}