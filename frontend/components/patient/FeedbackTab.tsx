'use client';

import React, { useEffect, useState } from 'react';
import { ENCOUNTER_STATUS_LABEL, FEEDBACK_CATEGORY_LABEL, formatDate, formatDateTime } from './constants';
import * as api from './constants';
import { ErrorNotice, KV, Spinner, TabHeader, btnPrimary, inputCls, labelCls } from './AIDisclaimer';
import type { FeedbackCategory, FeedbackResult, HealthRecordItem } from './constants';

export default function FeedbackTab() {
  // Danh sách lượt khám từ GET /me/health-records
  const [encounters, setEncounters] = useState<HealthRecordItem[] | null>(null);
  const [encounterId, setEncounterId] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [categories, setCategories] = useState<FeedbackCategory[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<FeedbackResult | null>(null);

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

  const toggleCat = (c: FeedbackCategory) => setCategories((xs) => (xs.includes(c) ? xs.filter((x) => x !== c) : [...xs, c]));

  // POST /feedback
  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.submitFeedback({
        encounter_id: encounterId,
        rating,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
        ...(categories.length ? { categories } : {}),
      });
      setResult(res.data);
      setComment('');
      setCategories([]);
    } catch (e) {
      setError(e);
    } finally {
      setSubmitting(false);
    }
  };

  const current = encounters?.find((e) => e.encounter_id === encounterId);

  return (
    <div className="bg-white rounded-2xl p-6 border border-[#8FD7D2]/40 shadow-sm space-y-5 max-w-lg">
      <TabHeader icon="⭐" title="Đánh giá chất lượng dịch vụ" subtitle="Góp ý sau khi kết thúc buổi thăm khám" />

      {!encounters ? (
        error ? <ErrorNotice error={error} /> : <Spinner />
      ) : (
        <div className="space-y-4 text-sm">
          <div>
            <label className={labelCls}>Chọn lượt khám (encounter_id)</label>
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
              <p className="text-[11px] text-amber-700 mt-1">Lượt khám chưa hoàn tất — gửi sẽ trả 422 ENCOUNTER_NOT_COMPLETED.</p>
            )}
            {current && api.hasFeedback(current.encounter_id) && !result && (
              <p className="text-[11px] text-amber-700 mt-1">Lượt khám đã được đánh giá — gửi lại sẽ trả 409 FEEDBACK_ALREADY_SUBMITTED.</p>
            )}
          </div>

          <div>
            <label className={labelCls}>Mức độ hài lòng (rating 1–5)</label>
            <div className="flex gap-2 text-2xl text-amber-400 cursor-pointer select-none">
              {[1, 2, 3, 4, 5].map((star) => (
                <span key={star} role="button" aria-label={`${star} sao`} onClick={() => setRating(star)} className={star <= rating ? 'opacity-100' : 'opacity-30'}>
                  ★
                </span>
              ))}
              <span className="text-xs text-slate-500 self-center ml-1">{rating}/5</span>
            </div>
          </div>

          <div>
            <label className={labelCls}>Nhóm đánh giá (categories)</label>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(FEEDBACK_CATEGORY_LABEL) as FeedbackCategory[]).map((c) => {
                const on = categories.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleCat(c)}
                    className={`text-xs px-2.5 py-1 rounded-full border ${on ? 'bg-[#33B4AA] text-white border-[#33B4AA]' : 'bg-white text-slate-600 border-[#DDF0E1]'}`}
                  >
                    {FEEDBACK_CATEGORY_LABEL[c]}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className={labelCls}>Nhận xét chi tiết (comment)</label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chia sẻ trải nghiệm về quy trình khám, cơ sở vật chất hoặc y bác sĩ..."
              className={inputCls}
            />
          </div>

          {error ? <ErrorNotice error={error} onClose={() => setError(null)} /> : null}

          {result && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <p className="text-xs font-bold text-emerald-800 mb-1">Cảm ơn bạn đã gửi đánh giá!</p>
              <KV label="feedback_id" value={result.feedback_id} mono />
              <KV label="Lượt khám" value={result.encounter_id} mono />
              <KV label="Điểm" value={`${result.rating}/5`} />
              <KV label="Gửi lúc" value={formatDateTime(result.created_at)} />
            </div>
          )}

          <button type="button" onClick={submit} disabled={!encounterId || submitting} className={btnPrimary}>
            {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
          </button>
        </div>
      )}
    </div>
  );
}