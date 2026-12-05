'use client';

import React, { useEffect, useState } from 'react';
import { ENCOUNTER_STATUS_LABEL, formatDate, formatDateTime } from './constants';
import * as api from './constants';
import { ErrorNotice, Spinner, TabHeader, btnOutline, inputCls } from './AIDisclaimer';
import type { HealthRecordDetail, HealthRecordItem, PageMeta } from './constants';

// Lưu ý: API bệnh nhân không có endpoint sinh hiệu riêng (GET /encounters/{id}/vital-signs chỉ dành cho ĐD, BS),
// nên tab này chỉ hiển thị dữ liệu từ GET /me/health-records và GET /me/health-records/{encounter_id}.
export default function HealthRecordsTab() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [items, setItems] = useState<HealthRecordItem[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<HealthRecordDetail | null>(null);
  const [detailError, setDetailError] = useState<unknown>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getHealthRecords({ from: from || undefined, to: to || undefined, sort: '-visit_date' })
      .then((r) => {
        setItems(r.data.items);
        setMeta(r.data.meta);
      })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [from, to]);

  const toggle = async (id: string) => {
    if (openId === id) return setOpenId(null);
    setOpenId(id);
    setDetail(null);
    setDetailError(null);
    try {
      setDetail((await api.getHealthRecord(id)).data);
    } catch (e) {
      setDetailError(e);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-6 border border-[#8FD7D2]/40 shadow-sm space-y-6">
      <TabHeader
        icon="📁"
        title="Hồ sơ sức khỏe cá nhân"
        subtitle="Lịch sử lượt khám, chẩn đoán, kết quả cận lâm sàng và đơn thuốc"
        right={meta && <span className="text-xs text-slate-500">{meta.total} lượt khám</span>}
      />

      <div className="flex flex-wrap gap-2 items-end text-xs">
        <label className="text-slate-600">
          Từ ngày
          <input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="text-slate-600">
          Đến ngày
          <input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        {(from || to) && (
          <button
            type="button"
            className={btnOutline}
            onClick={() => {
              setFrom('');
              setTo('');
            }}
          >
            Xóa lọc
          </button>
        )}
      </div>

      {error ? <ErrorNotice error={error} /> : null}
      {loading && <Spinner />}

      <div className="space-y-3">
        <h3 className="font-bold text-sm text-slate-800">Lịch sử khám & đơn thuốc</h3>
        {!loading && items.length === 0 && <p className="text-xs text-slate-500">Không có lượt khám trong khoảng thời gian này.</p>}

        {items.map((r) => {
          const done = r.status === 'COMPLETED';
          return (
            <div key={r.encounter_id} className="border border-[#DDF0E1] rounded-xl text-xs bg-[#F3FBEF]/30">
              <button type="button" onClick={() => toggle(r.encounter_id)} className="w-full text-left p-4 space-y-1.5">
                <div className="flex justify-between gap-2 font-semibold text-slate-700">
                  <span>{r.diagnosis_summary ?? 'Chưa có chẩn đoán'}</span>
                  <span className="text-slate-500 font-normal">{formatDate(r.visit_date)}</span>
                </div>
                <p className="text-slate-500">
                  Bác sĩ: {r.doctor.full_name} • {r.facility.name}
                </p>
                <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded ${done ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                  {ENCOUNTER_STATUS_LABEL[r.status]}
                </span>
              </button>

              {openId === r.encounter_id && (
                <div className="border-t border-[#DDF0E1] bg-white p-4 rounded-b-xl space-y-4">
                  {detailError ? <ErrorNotice error={detailError} /> : null}
                  {!detail && !detailError && <Spinner />}
                  {detail && (
                    <>
                      <section>
                        <p className="font-bold text-slate-700 mb-1">Khám lâm sàng</p>
                        <p className="text-slate-600 bg-[#F3FBEF]/60 p-2.5 rounded border border-[#DDF0E1]">{detail.clinical_findings ?? 'Chưa ghi nhận.'}</p>
                      </section>

                      <section>
                        <p className="font-bold text-slate-700 mb-1">Chẩn đoán</p>
                        {detail.diagnosis ? (
                          <div className="space-y-1">
                            <p>
                              <span className="font-mono text-[#33B4AA] mr-1.5">{detail.diagnosis.primary.icd10_code}</span>
                              <span className="font-semibold">{detail.diagnosis.primary.name}</span> <span className="text-slate-400">(chính)</span>
                            </p>
                            {detail.diagnosis.secondary.map((d) => (
                              <p key={d.icd10_code}>
                                <span className="font-mono text-slate-500 mr-1.5">{d.icd10_code}</span>
                                {d.name} <span className="text-slate-400">(kèm theo)</span>
                              </p>
                            ))}
                            {detail.diagnosis.notes && <p className="text-slate-600 italic">Ghi chú: {detail.diagnosis.notes}</p>}
                          </div>
                        ) : (
                          <p className="text-slate-400">Chưa có chẩn đoán (lượt khám chưa hoàn tất).</p>
                        )}
                      </section>

                      <section>
                        <p className="font-bold text-slate-700 mb-1">Kết quả cận lâm sàng</p>
                        {detail.paraclinical_results.length === 0 ? (
                          <p className="text-slate-400">Không có.</p>
                        ) : (
                          <table className="w-full border border-[#DDF0E1]">
                            <thead className="bg-[#F3FAF0] text-slate-600">
                              <tr>
                                <th className="text-left p-2">Dịch vụ</th>
                                <th className="text-left p-2">Kết quả</th>
                                <th className="text-left p-2 whitespace-nowrap">Thực hiện lúc</th>
                              </tr>
                            </thead>
                            <tbody>
                              {detail.paraclinical_results.map((p, i) => (
                                <tr key={i} className="border-t border-[#DDF0E1]">
                                  <td className="p-2 font-medium">{p.service}</td>
                                  <td className="p-2">{p.result}</td>
                                  <td className="p-2 whitespace-nowrap">{formatDateTime(p.performed_at)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </section>

                      <section>
                        <p className="font-bold text-slate-700 mb-1">Đơn thuốc</p>
                        {detail.prescriptions.length === 0 ? (
                          <p className="text-slate-400">Không có.</p>
                        ) : (
                          detail.prescriptions.map((rx) => (
                            <div key={rx.prescription_id} className="overflow-x-auto">
                              <p className="text-[10px] text-slate-400 font-mono mb-1">prescription_id: {rx.prescription_id}</p>
                              <table className="w-full border border-[#DDF0E1]">
                                <thead className="bg-[#F3FAF0] text-slate-600">
                                  <tr>
                                    {['Thuốc', 'Liều', 'Tần suất', 'Số ngày', 'Số lượng', 'Hướng dẫn'].map((h) => (
                                      <th key={h} className="text-left p-2 whitespace-nowrap">
                                        {h}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {rx.items.map((m) => (
                                    <tr key={m.medication_id} className="border-t border-[#DDF0E1]">
                                      <td className="p-2 font-medium">{m.name}</td>
                                      <td className="p-2">{m.dose}</td>
                                      <td className="p-2">{m.frequency}</td>
                                      <td className="p-2">{m.duration_days}</td>
                                      <td className="p-2">{m.quantity}</td>
                                      <td className="p-2">{m.instruction ?? '—'}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ))
                        )}
                      </section>
                      <p className="text-[10px] text-slate-400 font-mono">encounter_id: {detail.encounter_id}</p>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}