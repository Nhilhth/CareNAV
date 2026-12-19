import React from 'react';
import { AI_DISCLAIMER, AI_SUMMARY_STAMP, isApiError } from './constants';

type Variant = 'banner' | 'inline' | 'stamp';

// Khuyến cáo rủi ro y khoa (FR-3.5, NFR-6.6 — luận văn CareNAV)
// - banner: hiển thị khi mở giao diện hội thoại (UC sàng lọc, bước 1)
// - inline: dòng nhỏ dưới mỗi phản hồi / gợi ý chuyên khoa của AI
// - stamp: thông cáo bắt buộc gắn trên bản tóm tắt triệu chứng
// `text`: nội dung `disclaimer` do API trả về (ChatSession, message, summary, suggestions).
export default function AIDisclaimer({ variant = 'inline', text }: { variant?: Variant; text?: string | null }) {
  if (variant === 'banner') {
    return (
      <div
        role="note"
        className="flex gap-2.5 p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 leading-relaxed"
      >
        <span className="shrink-0">ℹ️</span>
        <p>
          <span className="font-bold">Miễn trừ trách nhiệm y tế: </span>
          {text || AI_DISCLAIMER}
        </p>
      </div>
    );
  }

  if (variant === 'stamp') {
    return (
      <p className="text-[10px] font-semibold text-slate-500 border-t border-dashed border-slate-300 pt-1.5 mt-1.5">
        ⓘ {AI_SUMMARY_STAMP}
      </p>
    );
  }

  return (
    <p className="text-[10px] text-slate-400 italic">
      ⓘ {text || 'Kết quả chỉ mang tính tham khảo, không thay thế chẩn đoán y khoa.'}
    </p>
  );
}

/* ===================== Thành phần giao diện dùng chung cho các tab bệnh nhân ===================== */
// Thành phần giao diện dùng chung cho các tab bệnh nhân


// Hiển thị lỗi theo khuôn dạng { code, message, details, request_id }
export function ErrorNotice({ error, onClose }: { error: unknown; onClose?: () => void }) {
  if (!error) return null;
  const api = isApiError(error) ? error : null;
  return (
    <div role="alert" className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-800 space-y-1">
      <div className="flex justify-between gap-2">
        <p className="font-bold">
          {api ? `${api.httpStatus} · ${api.code}` : 'Lỗi'}
        </p>
        {onClose && (
          <button type="button" onClick={onClose} className="text-red-400 hover:text-red-700" aria-label="Đóng">
            ✕
          </button>
        )}
      </div>
      <p>{api ? api.message : 'Đã có lỗi xảy ra, vui lòng thử lại.'}</p>
      {api && api.details.length > 0 && (
        <ul className="list-disc pl-4 text-red-700">
          {api.details.map((d, i) => (
            <li key={i}>
              <span className="font-mono">{d.field}</span>: {d.issue}
            </li>
          ))}
        </ul>
      )}
      {api && <p className="text-[10px] text-red-400 font-mono">request_id: {api.body.error.request_id}</p>}
    </div>
  );
}

export function Spinner({ label = 'Đang tải...' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-slate-400 py-3">
      <span className="w-3.5 h-3.5 rounded-full border-2 border-[#33B4AA] border-t-transparent animate-spin" />
      {label}
    </div>
  );
}

export function KV({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-3 text-xs py-1 border-b border-dashed border-[#DDF0E1] last:border-0">
      <span className="text-slate-500 shrink-0">{label}</span>
      <span className={`text-slate-800 font-medium text-right break-all ${mono ? 'font-mono text-[11px]' : ''}`}>
        {value ?? '—'}
      </span>
    </div>
  );
}

export function TabHeader({ title, subtitle, right }: { icon?: string; title: string; subtitle: string; right?: React.ReactNode }) {
  return (
    // Ghim tiêu đề tab ở đầu trang khi cuộn (bù đúng padding p-4 sm:p-6 của khung tab)
    <div className="sticky top-0 z-30 -mx-4 -mt-4 sm:-mx-6 sm:-mt-6 px-4 pt-4 sm:px-6 sm:pt-6 pr-16 sm:pr-20 pb-4 bg-white/95 backdrop-blur rounded-t-2xl border-b border-[#DDF0E1] flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <div>
          <h2 className="text-lg font-bold text-[#33B4AA]">{title}</h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>
      {right}
    </div>
  );
}

// Tiêu đề ghim độc lập (cho tab không nằm trong khung card: Trang chủ, Hỏi Navi)
export function PageTitle({ title, subtitle, right }: { icon?: string; title: string; subtitle?: string; right?: React.ReactNode }) {
  return (
    <div className="sticky top-0 z-30 bg-white/95 backdrop-blur rounded-2xl border border-[#DDF0E1] shadow-sm px-4 py-3 pr-16 sm:pr-20 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-[#33B4AA] leading-tight">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

export const inputCls =
  'w-full p-2.5 border border-[#8FD7D2] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#33B4AA] text-slate-800 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-500';
export const labelCls = 'block text-xs font-bold text-slate-700 mb-1';
export const btnPrimary =
  'bg-[#33B4AA] hover:bg-[#289289] disabled:bg-slate-200 disabled:cursor-not-allowed text-white px-4 py-2.5 rounded-lg font-bold text-xs transition';
export const btnOutline =
  'border border-[#7ECF91] text-[#1e4a3b] bg-white hover:bg-[#DDF0E1] disabled:opacity-50 px-3.5 py-2 rounded-lg font-semibold text-xs transition';

// Ô QR giả lập từ chuỗi qr_code (chưa dùng thư viện QR thật)
export function MockQR({ value, size = 96 }: { value: string; size?: number }) {
  const n = 21;
  let h = 2166136261;
  const bits: boolean[] = [];
  for (let i = 0; i < n * n; i++) {
    h ^= value.charCodeAt(i % value.length) + i;
    h = Math.imul(h, 16777619);
    bits.push(((h >>> 0) & 1) === 1);
  }
  const finder = (x: number, y: number) => {
    const inBox = (ox: number, oy: number) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7;
    for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      if (inBox(ox, oy)) {
        const dx = x - ox;
        const dy = y - oy;
        return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
      }
    }
    return null;
  };
  const c = size / n;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="bg-white rounded border border-slate-200" aria-label={`Mã QR: ${value}`}>
      {Array.from({ length: n * n }).map((_, i) => {
        const x = i % n;
        const y = Math.floor(i / n);
        const f = finder(x, y);
        const on = f === null ? bits[i] : f;
        return on ? <rect key={i} x={x * c} y={y * c} width={c} height={c} fill="#0f172a" /> : null;
      })}
    </svg>
  );
}