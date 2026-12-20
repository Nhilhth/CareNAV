// Cơ chế Red Flag / Hard Stop (FR-3.4, NFR-6.4 — luận văn CareNAV)
// Bộ luật xác định, chạy độc lập và TRƯỚC khi gọi chatbot/LLM.
// Ưu tiên giảm bỏ sót (recall) hơn giảm cảnh báo nhầm (NFR-6.3).
// Backend thật: luật chạy ở FastAPI và trả qua sự kiện SSE `safety_alert`
// (level, red_flags, advice, raised_at). File này được mockApi dùng để giả lập sự kiện đó.

import type { SafetyAlert } from './constants';

type Level = SafetyAlert['level'];

const RULES: { code: string; label: string; level: Level; pattern: RegExp }[] = [
  {
    code: 'chest_pain_radiating',
    label: 'Đau thắt ngực / đau ngực dữ dội',
    level: 'URGENT',
    pattern: /(dau|that) nguc|tuc nguc (du doi|du qua|lan)|nguc .*lan (ra|xuong|len) (canh tay|vai|ham|co)/,
  },
  {
    code: 'stroke_signs',
    label: 'Dấu hiệu đột quỵ',
    level: 'URGENT',
    pattern: /dot quy|meo mieng|lech mat|(liet|yeu|te) nua nguoi|noi ngong|noi kho dot ngot|khong noi duoc/,
  },
  {
    code: 'acute_dyspnea',
    label: 'Khó thở',
    level: 'URGENT',
    pattern: /kho tho|ngat tho|tho rit|khong tho duoc|tim tai/,
  },
  {
    code: 'loss_of_consciousness',
    label: 'Ngất / mất ý thức',
    level: 'URGENT',
    pattern: /\bngat\b(?! tho)|ngat xiu|bat tinh|mat y thuc|hon me|lu lan/,
  },
  { code: 'seizure', label: 'Co giật', level: 'URGENT', pattern: /co giat/ },
  {
    code: 'severe_bleeding',
    label: 'Chảy máu nghiêm trọng',
    level: 'URGENT',
    pattern: /(non|ho|oi) ra mau|chay mau (khong cam|nhieu|du doi)|di (ngoai|cau) ra mau|phan den/,
  },
  { code: 'anaphylaxis', label: 'Nghi sốc phản vệ', level: 'URGENT', pattern: /soc phan ve|sung (moi|mat|hong|luoi)/ },
  {
    code: 'thunderclap_headache',
    label: 'Đau đầu dữ dội đột ngột',
    level: 'URGENT',
    pattern: /dau dau (du doi|nhu bua bo|dot ngot)/,
  },
  {
    code: 'self_harm',
    label: 'Nguy cơ tự hại',
    level: 'URGENT',
    // Cùng nhóm cụm từ với node 110 của workflow NAVi; tránh "từ từ" và "đau muốn chết".
    pattern: /(muon|dinh|y dinh|nghi (den|toi)) tu tu|tu sat|ket lieu (cuoc doi|ban than)|khong (con )?muon song|chan song|chi muon chet|muon chet di cho xong|tu (lam )?(hai|dau) ban than|(muon|dinh) treo co|uong thuoc de chet/,
  },
  // Mức WARNING: cần khám sớm nhưng chưa tới mức gọi cấp cứu ngay
  {
    code: 'high_fever',
    label: 'Sốt cao',
    level: 'WARNING',
    pattern: /sot (cao|39|40|41)|sot tren 39/,
  },
  {
    code: 'severe_abdominal_pain',
    label: 'Đau bụng dữ dội',
    level: 'WARNING',
    pattern: /dau bung (du doi|qua|quan quai)/,
  },
];

export const RED_FLAG_LABELS: Record<string, string> = {
  ...Object.fromEntries(RULES.map((r) => [r.code, r.label])),
  // Mã do ai-gateway trả khi luật sàng lọc của workflow NAVi phát hiện dấu hiệu khẩn
  emergency_sign: 'Dấu hiệu cần cấp cứu',
  other: 'Dấu hiệu cần cấp cứu',
};

export function redFlagLabel(code: string) {
  return RED_FLAG_LABELS[code] ?? code;
}

const ADVICE: Record<Level, string> = {
  URGENT: 'Hãy gọi cấp cứu 115 hoặc đến ngay cơ sở y tế gần nhất.',
  WARNING: 'Bạn nên đi khám trong hôm nay; nếu triệu chứng nặng lên, hãy gọi 115.',
};

export function normalizeVi(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function detectRedFlags(text: string): SafetyAlert | null {
  const normalized = normalizeVi(text);
  const hits = RULES.filter((r) => r.pattern.test(normalized));
  if (hits.length === 0) return null;
  const level: Level = hits.some((h) => h.level === 'URGENT') ? 'URGENT' : 'WARNING';
  return {
    level,
    red_flags: hits.map((h) => h.code),
    advice: ADVICE[level],
    raised_at: new Date().toISOString(),
  };
}

// Gộp nhiều cảnh báo trong một phiên: giữ mức cao nhất, hợp nhất danh sách cờ đỏ
export function mergeAlerts(prev: SafetyAlert | null, next: SafetyAlert | null): SafetyAlert | null {
  if (!prev) return next;
  if (!next) return prev;
  const level: Level = prev.level === 'URGENT' || next.level === 'URGENT' ? 'URGENT' : 'WARNING';
  return {
    level,
    red_flags: Array.from(new Set([...prev.red_flags, ...next.red_flags])),
    advice: ADVICE[level],
    raised_at: next.raised_at,
  };
}