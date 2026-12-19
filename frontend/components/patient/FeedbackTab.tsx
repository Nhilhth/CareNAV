'use client';

import React, { useEffect, useState } from 'react';
import { ENCOUNTER_STATUS_LABEL, formatDate, formatDateTime } from './constants';
import * as api from './constants';
import { ErrorNotice, KV, Spinner, TabHeader, btnPrimary, inputCls, labelCls } from './AIDisclaimer';
import type { FeedbackCreate, FeedbackResult, HealthRecordItem } from './constants';

// Đánh giá theo đúng 3 tiêu chí dùng để xếp hạng cơ sở ở trang Tìm cơ sở y tế.
// Ghi chú backend: POST /feedback cần thêm trường `criteria_ratings` (1–5 cho từng tiêu chí);
// `rating` = điểm tổng hợp (trung bình 3 tiêu chí, làm tròn) để giữ tương thích API hiện tại.
type CriterionKey = 'expertise' | 'cost' | 'wait_time';
const CRITERIA: { key: CriterionKey; label: string; hint: string; levels: string[] }[] = [
  {
    key: 'expertise',
    label: 'Chuyên môn',
    hint: 'Bác sĩ thăm khám, giải thích và tư vấn điều trị',
    levels: ['Rất kém', 'Chưa tốt', 'Bình thường', 'Tốt', 'Rất tốt'],
  },
  {
    key: 'cost',
    label: 'Chi phí',
    hint: 'Chi phí có hợp lý, minh bạch, đúng như dự kiến không',
    levels: ['Quá đắt', 'Hơi đắt', 'Chấp nhận được', 'Hợp lý', 'Rất hợp lý'],
  },
  {
    key: 'wait_time',
    label: 'Thời gian chờ',
    hint: 'Từ lúc đến cơ sở tới khi được khám',
    levels: ['Rất lâu', 'Lâu', 'Bình thường', 'Nhanh', 'Rất nhanh'],
  },
];

type Ratings = Record<CriterionKey, number>;
// Mặc định 5 sao cho mọi tiêu chí; bệnh nhân bấm sao thấp hơn nếu chưa hài lòng
const EMPTY: Ratings = { expertise: 5, cost: 5, wait_time: 5 };

function Stars({ value, onChange, size = 'text-2xl' }: { value: number; onChange: (v: number) => void; size?: string }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className={`flex gap-1 ${size} select-none`} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          aria-label={`${star} sao`}
          onMouseEnter={() => setHover(star)}
          onClick={() => onChange(star)}
          className={`leading-none transition ${star <= shown ? 'text-amber-400' : 'text-slate-200'}`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export default function FeedbackTab() {
  // Danh sách lượt khám từ GET /me/health-records
  const [encounters, setEncounters] = useState<HealthRecordItem[] | null>(null);
  const [encounterId, setEncounterId] = useState('');
  const [ratings, setRatings] = useState<Ratings>(EMPTY);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<(FeedbackResult & { criteria: Ratings; average: number }) | null>(null);

  useEffect(() => {
    api
      .getHealthRecords({ sort: '-visit_date' })
      .then((r) => {
        setEncounters(r.data.items);
        const firstOpen = r.data.items.find((e) => e.status === 'COMPLETED' && !api.hasFeedback(e.encounter_id)) ?? r.data.items[0];
        setEncounterId(firstOpen?.encounter_id ?? '');
      })
      .catch(setError);
  }, []);

  const scored = CRITERIA.filter((c) => ratings[c.key] > 0);
  const average = scored.length === CRITERIA.length ? (ratings.expertise + ratings.cost + ratings.wait_time) / 3 : 0;
  const complete = average > 0;
  const current = encounters?.find((e) => e.encounter_id === encounterId);
  const blocked = !!current && (current.status !== 'COMPLETED' || api.hasFeedback(current.encounter_id));

  // POST /feedback
  const submit = async () => {
    if (!complete) return;
    setSubmitting(true);
    setError(null);
    try {
      const body: FeedbackCreate & { criteria_ratings: Ratings } = {
        encounter_id: encounterId,
        rating: Math.round(average),
        criteria_ratings: ratings,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      };
      const res = await api.submitFeedback(body);
      setResult({ ...res.data, criteria: ratings, average });
      setComment('');
      setRatings(EMPTY);
    } catch (e) {
      setError(e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#8FD7D2]/40 shadow-sm space-y-5">
      <TabHeader icon="⭐" title="Đánh giá chất lượng dịch vụ" subtitle="Chấm điểm theo 3 tiêu chí hệ thống dùng để xếp hạng cơ sở y tế" />

      {!encounters ? (
        error ? <ErrorNotice error={error} /> : <Spinner />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-5 text-sm items-start">
          {/* CỘT TRÁI: chọn lượt khám + chấm 3 tiêu chí */}
          <div className="space-y-4 min-w-0">
            <div>
              <label className={labelCls}>Chọn lượt khám</label>
              <select
                className={inputCls}
                value={encounterId}
                onChange={(e) => {
                  setEncounterId(e.target.value);
                  setResult(null);
                  setError(null);
                }}
              >
                {encounters.map((e) => {
                  const rated = api.hasFeedback(e.encounter_id);
                  return (
                    <option key={e.encounter_id} value={e.encounter_id}>
                      {formatDate(e.visit_date)} - {e.facility.name}
                      {e.status !== 'COMPLETED' ? ` (${ENCOUNTER_STATUS_LABEL[e.status]})` : rated ? ' (đã đánh giá)' : ''}
                    </option>
                  );
                })}
              </select>
              {current && current.status !== 'COMPLETED' && (
                <p className="text-[11px] text-amber-700 mt-1">Lượt khám chưa hoàn tất, bạn có thể đánh giá sau khi khám xong.</p>
              )}
              {current && api.hasFeedback(current.encounter_id) && !result && <p className="text-[11px] text-amber-700 mt-1">Bạn đã đánh giá lượt khám này rồi.</p>}
            </div>

            <div className="rounded-xl border border-[#DDF0E1] divide-y divide-[#DDF0E1]">
              {CRITERIA.map((c) => {
                const v = ratings[c.key];
                return (
                  <div key={c.key} className="p-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-800">{c.label}</p>
                      <p className="text-[11px] text-slate-500">{c.hint}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Stars value={v} onChange={(n) => setRatings((prev) => ({ ...prev, [c.key]: n }))} />
                      <span className={`text-[11px] w-24 ${v ? 'text-slate-600' : 'text-slate-300'}`}>{v ? c.levels[v - 1] : 'Chưa chấm'}</span>
                    </div>
                  </div>
                );
              })}
              <div className="p-3.5 flex items-center justify-between bg-[#F3FBEF]/60 rounded-b-xl">
                <div>
                  <p className="text-sm font-bold text-[#1e4a3b]">Điểm tổng hợp</p>
                  <p className="text-[11px] text-slate-500">Trung bình cộng của 3 tiêu chí</p>
                </div>
                <p className={`text-2xl font-bold ${complete ? 'text-[#33B4AA]' : 'text-slate-300'}`}>
                  {complete ? average.toFixed(1) : '–'}
                  <span className="text-sm font-semibold text-slate-400">/5</span>
                </p>
              </div>
            </div>
          </div>

          {/* CỘT PHẢI: nhận xét + gửi */}
          <div className="space-y-4 min-w-0">
            <div>
              <label className={labelCls}>Nhận xét chi tiết (không bắt buộc)</label>
              <textarea
                rows={6}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Chia sẻ thêm về chuyên môn bác sĩ, chi phí hoặc thời gian chờ..."
                className={inputCls}
              />
            </div>

            {error ? <ErrorNotice error={error} onClose={() => setError(null)} /> : null}

            {result && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs font-bold text-emerald-800 mb-1">Cảm ơn bạn đã gửi đánh giá!</p>
                {CRITERIA.map((c) => (
                  <KV key={c.key} label={c.label} value={`${result.criteria[c.key]}/5 · ${c.levels[result.criteria[c.key] - 1]}`} />
                ))}
                <KV label="Điểm tổng hợp" value={`${result.average.toFixed(1)}/5`} />
                <KV label="Gửi lúc" value={formatDateTime(result.created_at)} />
              </div>
            )}

            <button type="button" onClick={submit} disabled={!encounterId || !complete || submitting || blocked} className={`${btnPrimary} w-full sm:w-auto py-3`}>
              {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
            <p className="text-[11px] text-slate-400">Mặc định 5 sao, bấm vào sao để chấm thấp hơn nếu bạn chưa hài lòng.</p>
          </div>
        </div>
      )}
    </div>
  );
}