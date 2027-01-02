'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  CHATBOT_NAME,
  CHATBOT_TAGLINE,
  SOCRATES_LABEL,
  formatDateTime,
  formatTime,
  googleMapsSearchUrl,
} from './constants';
import AIDisclaimer from './AIDisclaimer';
import { mergeAlerts, redFlagLabel } from './redFlags';
import * as api from './constants';
import { ErrorNotice, PageTitle, Spinner, btnOutline, btnPrimary } from './AIDisclaimer';
import { DirectoryCard } from './FacilityDirectory';
import RichText from './RichText';
import { beginLiveSession, streamLiveMessage } from './liveApi';
import type { DirectoryFacility } from './liveApi';
import type {
  ChatAssistantMessage,
  ChatMessageType,
  ChatSession,
  ChatReferral,
  Citation,
  ExtractedSymptoms,
  SafetyAlert,
  SummaryConfirmResult,
  SummaryContent,
  SummarySymptom,
  SymptomSummary,
} from './constants';

interface Props {
  aiSummary: string;
  setAiSummary: (val: string) => void;
  onGoToBooking: () => void;
  onFindFacilities?: (ids: string[]) => void;
}

interface UiMessage {
  id: string;
  sender: 'ai' | 'user' | 'alert';
  text: string;
  time: string; // ISO
  type?: ChatMessageType;
  citations?: Citation[];
  referral?: ChatReferral | null;
  socrates_missing?: string[];
  disclaimer?: string;
  streaming?: boolean;
  alert?: SafetyAlert;
}

// Dòng triệu chứng trong form tóm tắt: _src = tên triệu chứng AI trích xuất (null nếu bệnh nhân tự thêm)
type DraftSymptom = SummarySymptom & { _key: string; _src: string | null };
interface Draft {
  chief_complaint: string;
  symptoms: DraftSymptom[];
  risk_factors: string[];
  relevant_history: string[];
}

const SYMPTOM_FIELDS = [
  ['location', 'Vị trí'],
  ['onset', 'Khởi phát'],
  ['duration', 'Thời gian'],
  ['severity', 'Mức độ'],
  ['frequency', 'Tần suất'],
] as const;

const TYPE_BADGE: Record<ChatMessageType, { text: string; cls: string }> = {
  CLARIFYING_QUESTION: { text: 'Câu hỏi làm rõ', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  ANSWER: { text: 'Trả lời', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REFUSAL: { text: 'Từ chối', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const welcome = (): UiMessage => ({
  id: 'welcome',
  sender: 'ai',
  text: `Chào bạn, mình là ${CHATBOT_NAME} — ${CHATBOT_TAGLINE}. Bạn đang cảm thấy không khỏe ở đâu hoặc có biểu hiện khó chịu nào gần đây?`,
  time: '', // để trống tránh lệch giờ giữa SSR và client
});

const emptyDraft = (): Draft => ({ chief_complaint: '', symptoms: [], risk_factors: [], relevant_history: [] });
const symptomKey = (name: string) => name.normalize('NFC').trim().toLocaleLowerCase('vi');
const listToText = (xs: string[]) => xs.join(', ');
const textToList = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

// Bỏ trường nội bộ, chuẩn hóa chuỗi rỗng → null trước khi gửi `edits`
function toContent(d: Draft): SummaryContent {
  return {
    chief_complaint: d.chief_complaint.trim(),
    symptoms: d.symptoms
      .filter((s) => s.name.trim())
      .map(({ _key: _k, _src: _s, ...s }) => ({
        name: s.name.trim(),
        location: s.location?.trim() || null,
        onset: s.onset?.trim() || null,
        duration: s.duration?.trim() || null,
        severity: s.severity?.trim() || null,
        frequency: s.frequency?.trim() || null,
      })),
    risk_factors: d.risk_factors,
    relevant_history: d.relevant_history,
  };
}

const fieldCls =
  'w-full text-xs px-2 py-1.5 border rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#33B4AA] disabled:bg-slate-50 disabled:text-slate-500';

export default function ChatAITab({ aiSummary, setAiSummary, onGoToBooking, onFindFacilities }: Props) {
  // Phiên & đồng ý
  const [session, setSession] = useState<ChatSession | null>(null);
  const liveConsent = useRef(false);
  const sessionToken = useRef('');
  const activeRequest = useRef<AbortController | null>(null);
  const [consentNeeded, setConsentNeeded] = useState(false);
  const [sessionError, setSessionError] = useState<unknown>(null);
  const [initLoading, setInitLoading] = useState(true);

  // Hội thoại
  const [messages, setMessages] = useState<UiMessage[]>([welcome()]);
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [sendError, setSendError] = useState<unknown>(null);
  const [safetyAlert, setSafetyAlert] = useState<SafetyAlert | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // NAVi điền nháp từ dữ kiện của phiên chat, bệnh nhân có thể sửa trực tiếp.
  const [symptoms, setSymptoms] = useState<ExtractedSymptoms | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const dirty = useRef<Set<string>>(new Set()); // trường bệnh nhân đã sửa → AI không ghi đè
  const removed = useRef<Set<string>>(new Set()); // triệu chứng AI bệnh nhân đã xóa
  const [share, setShare] = useState(true);
  const [summary, setSummary] = useState<SymptomSummary | null>(null);
  const [confirm, setConfirm] = useState<SummaryConfirmResult | null>(null);
  const [reconfirmNote, setReconfirmNote] = useState(false);
  const [directoryResults, setDirectoryResults] = useState<DirectoryFacility[]>([]);
  const [panelError, setPanelError] = useState<unknown>(null);
  const [busy, setBusy] = useState<'confirm' | 'triage' | null>(null);

  // Thời gian lưu hội thoại do bệnh nhân chọn ở Thông tin cá nhân (lưu tạm trên trình duyệt,
  // khi có backend nên gửi kèm POST /chat/sessions hoặc lưu trong cài đặt tài khoản)
  const [retentionDays, setRetentionDays] = useState(30);
  useEffect(() => {
    try {
      const v = Number(localStorage.getItem('carenav.chatRetentionDays'));
      if (v > 0) setRetentionDays(v);
    } catch {
      /* bỏ qua */
    }
  }, []);
  const retentionUntil = session ? new Date(new Date(session.created_at).getTime() + retentionDays * 86400000).toISOString() : null;

  // Vừa khít màn hình: chiều cao = viewport − vị trí đầu khung − lề dưới (chỉ áp dụng từ màn lg)
  const rootRef = useRef<HTMLDivElement>(null);
  const [fitHeight, setFitHeight] = useState<number | null>(null);
  useEffect(() => {
    const calc = () => {
      const el = rootRef.current;
      if (!el || window.innerWidth < 1024) return setFitHeight(null);
      const top = el.getBoundingClientRect().top + window.scrollY;
      setFitHeight(Math.max(480, window.innerHeight - top - 24));
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, []);

  const quickSymptoms = [
    'Đau thắt ngực dữ dội lan ra cánh tay trái và khó thở',
    'Đau bụng âm ỉ vùng hạ sườn phải',
    'Từ 3 ngày nay, đau tăng sau khi ăn, mức 6/10',
    'Sốt nhẹ kèm buồn nôn sau khi ăn từ hôm qua',
    'Chóng mặt, tức ngực khi vận động mạnh',
    'Tôi nên uống thuốc gì?',
  ];

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages]);

  const resetSummaryState = () => {
    setSymptoms(null);
    setDraft(emptyDraft());
    dirty.current = new Set();
    removed.current = new Set();
    setSummary(null);
    setConfirm(null);
    setReconfirmNote(false);
  };

  // Bước 1: kiểm tra đồng ý AI_CHAT_DATA → tạo phiên (POST /chat/sessions)
  const startSession = async () => {
    setInitLoading(true);
    setSessionError(null);
    try {
      if (!liveConsent.current) {
        setConsentNeeded(true);
        return;
      }
      setConsentNeeded(false);
      const { session_token, ...nextSession } = await beginLiveSession();
      sessionToken.current = session_token;
      api.registerChatSession(nextSession);
      setSession(nextSession);
      setMessages([welcome()]);
      setSafetyAlert(null);
      setDirectoryResults([]);
      resetSummaryState();
      setAiSummary('');
      api.clientState.clearSession();
    } catch (e) {
      if (api.isApiError(e) && e.code === 'CONSENT_REQUIRED') setConsentNeeded(true);
      else setSessionError(e);
    } finally {
      setInitLoading(false);
    }
  };

  useEffect(() => {
    startSession();
    return () => activeRequest.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const grantConsent = async () => {
    try {
      await api.recordConsent({ purpose: 'AI_CHAT_DATA', granted: true, policy_version: api.POLICY_VERSION });
      liveConsent.current = true;
      await startSession();
    } catch (e) {
      setSessionError(e);
    }
  };

  // Đổ dữ liệu AI trích xuất vào form, không ghi đè chỗ bệnh nhân đã sửa
  const syncDraft = (ex: ExtractedSymptoms) => {
    const isDirty = (k: string) => dirty.current.has(k);
    setDraft((d) => {
      const incoming = new Set(ex.symptoms.map((s) => symptomKey(s.name)));
      const rows = d.symptoms.filter((row) => row._src === null || incoming.has(row._src)
        || [...dirty.current].some((field) => field.startsWith(`${row._key}.`)));
      ex.symptoms.forEach((s) => {
        const key = symptomKey(s.name);
        if (removed.current.has(key)) return;
        const i = rows.findIndex((r) => r._src === key);
        const base = i >= 0 ? { ...rows[i] } : ({ _key: `ai-${key}`, _src: key, name: s.name } as DraftSymptom);
        if (!isDirty(`${base._key}.name`)) base.name = s.name;
        SYMPTOM_FIELDS.forEach(([f]) => {
          if (!isDirty(`${base._key}.${f}`)) base[f] = s[f];
        });
        if (i >= 0) rows[i] = base;
        else rows.push(base);
      });
      return {
        chief_complaint: isDirty('chief_complaint') ? d.chief_complaint : ex.chief_complaint ?? d.chief_complaint,
        symptoms: rows,
        risk_factors: isDirty('risk_factors') ? d.risk_factors : ex.risk_factors,
        relevant_history: isDirty('relevant_history') ? d.relevant_history : ex.relevant_history,
      };
    });
  };

  // Bất kỳ chỉnh sửa nào sau khi xác nhận → quay lại trạng thái nháp, cần xác nhận lại
  const backToDraft = () => {
    if (confirm) {
      if (session) api.invalidateChatSummary(session.session_id);
      setConfirm(null);
      setSummary(null);
      setAiSummary('');
      setReconfirmNote(true);
    }
  };

  const editDraft = (key: string, patch: Partial<Draft>) => {
    dirty.current.add(key);
    backToDraft();
    setDraft((d) => ({ ...d, ...patch }));
  };

  const editSymptom = (rowKey: string, field: keyof SummarySymptom, value: string) => {
    dirty.current.add(`${rowKey}.${field}`);
    backToDraft();
    setDraft((d) => ({ ...d, symptoms: d.symptoms.map((s) => (s._key === rowKey ? { ...s, [field]: value } : s)) }));
  };

  const addSymptom = () => {
    backToDraft();
    const key = `user-${Date.now()}`;
    setDraft((d) => ({
      ...d,
      symptoms: [...d.symptoms, { _key: key, _src: null, name: '', location: null, onset: null, duration: null, severity: null, frequency: null }],
    }));
  };

  const removeSymptom = (row: DraftSymptom) => {
    if (row._src) removed.current.add(row._src);
    backToDraft();
    setDraft((d) => ({ ...d, symptoms: d.symptoms.filter((s) => s._key !== row._key) }));
  };

  // Bước 2–3: gửi tin nhắn, nhận SSE (safety_alert → token → message → done)
  const handleSend = async (textToSend?: string) => {
    const text = (textToSend ?? inputText).trim();
    if (!text || !session || isStreaming || activeRequest.current) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    const clientId = `c-${Date.now()}`;
    const aiId = `${clientId}-ai`;
    setSendError(null);
    setDirectoryResults([]);
    if (!textToSend) setInputText('');
    setMessages((prev) => [
      ...prev,
      { id: clientId, sender: 'user', text, time: new Date().toISOString() },
      { id: aiId, sender: 'ai', text: '', time: new Date().toISOString(), streaming: true },
    ]);
    setIsStreaming(true);

    try {
      let reply: ChatAssistantMessage | undefined;
      let alert: SafetyAlert | null = null;
      for await (const ev of streamLiveMessage(session.session_id, sessionToken.current, text, controller.signal)) {
        if (ev.event === 'safety_alert') {
          alert = ev.data;
          // Cảnh báo hiển thị ngay (≤ 1s), không khóa ô chat
          setSafetyAlert((prev) => mergeAlerts(prev, ev.data));
          setMessages((prev) => {
            const i = prev.findIndex((m) => m.id === aiId);
            const alertMsg: UiMessage = { id: `${clientId}-alert`, sender: 'alert', text: ev.data.advice, time: ev.data.raised_at, alert: ev.data };
            return [...prev.slice(0, i), alertMsg, ...prev.slice(i)];
          });
        } else if (ev.event === 'token') {
          setMessages((prev) => prev.map((m) => (m.id === aiId ? { ...m, text: m.text + ev.data.delta } : m)));
        } else if (ev.event === 'message') {
          const d = ev.data;
          reply = d;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiId
                ? { ...m, id: d.message_id, text: d.content, type: d.type, citations: d.citations, referral: d.referral ?? null, socrates_missing: d.socrates_missing, disclaimer: d.disclaimer, streaming: false }
                : m,
            ),
          );
        } else if (ev.event === 'facilities') {
          setDirectoryResults(ev.data.items);
        } else if (ev.event === 'done') {
          sessionToken.current = ev.data.session_token;
        }
      }
      if (reply) api.rememberChatTurn(session.session_id, clientId, text, reply, alert);
      if (reply?.extracted_symptoms === null) {
        resetSummaryState();
        setAiSummary('');
      } else {
        const sym = (await api.getChatSymptoms(session.session_id)).data;
        setSymptoms(sym);
        syncDraft(sym);
        backToDraft();
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        setSendError(e);
        setMessages((prev) => prev.filter((m) => m.id !== aiId));
      }
    } finally {
      activeRequest.current = null;
      setIsStreaming(false);
    }
  };

  // Dùng nội dung đã được bệnh nhân xem lại để tạo và xác nhận bản tóm tắt.
  const handleConfirm = async () => {
    if (!session) return;
    setBusy('confirm');
    setPanelError(null);
    try {
      const content = toContent(draft);
      const created = (await api.createSummary(session.session_id, content)).data;
      const res = await api.confirmSummary(session.session_id, { summary_id: created.summary_id, share });
      setSummary({ ...created, status: 'CONFIRMED', content });
      setDraft((d) => ({ ...d, symptoms: d.symptoms.filter((x) => x.name.trim()) }));
      setConfirm(res.data);
      setReconfirmNote(false);
      setAiSummary(api.summaryToText(content, created.safety_alerts));
    } catch (e) {
      setPanelError(e);
    } finally {
      setBusy(null);
    }
  };

  const isUrgent = safetyAlert?.level === 'URGENT';
  const aiUnavailable = api.isApiError(sessionError) && sessionError.code === 'AI_UNAVAILABLE';
  const content = toContent(draft);
  const canConfirm = !!session && !!content.chief_complaint && content.symptoms.length > 0;
  const lockedForm = !!confirm; // đã xác nhận: hiển thị chỉ đọc cho đến khi bấm "Chỉnh sửa"
  const extractedBySrc = (src: string | null) => (src ? symptoms?.symptoms.find((s) => symptomKey(s.name) === src) : undefined);

  return (
    <div className="space-y-4">
    <PageTitle icon="💬" title={`Hỏi ${CHATBOT_NAME}`} subtitle="Mô tả triệu chứng, nhận gợi ý chuyên khoa và tạo bản tóm tắt cho bác sĩ" />
    <div
      ref={rootRef}
      style={fitHeight ? { height: fitHeight, gridTemplateRows: 'minmax(0, 1fr)' } : undefined}
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch min-h-0"
    >
      {/* CỘT TRÁI: Khung Chat AI */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-[#DDF0E1] shadow-sm flex flex-col h-[75dvh] lg:h-full min-h-0 overflow-hidden">
        {/* Header Chat */}
        <div className="px-5 py-3 border-b border-[#DDF0E1] bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div className="w-10 h-10 rounded-full bg-[#33B4AA]/15 text-[#33B4AA] flex items-center justify-center font-bold text-lg">🤖</div>
              <span className={`w-3 h-3 rounded-full border-2 border-white absolute bottom-0 right-0 ${session ? 'bg-emerald-500' : 'bg-slate-300'}`}></span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-800 text-sm">{CHATBOT_NAME}</h3>
                <span className="text-[10px] font-semibold bg-[#DDF0E1] text-[#1e4a3b] px-2 py-0.5 rounded-full">AI Y tế</span>
              </div>
              <p className="text-xs text-slate-400 truncate">{CHATBOT_TAGLINE} · Định hướng chuyên khoa & hỗ trợ đặt lịch</p>
              {session && (
                <p className="text-[10px] text-slate-400 truncate">
                  Hội thoại tự xóa sau {retentionDays} ngày ({formatDateTime(retentionUntil)}) · đổi trong Thông tin cá nhân
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={startSession}
            disabled={isStreaming}
            title="Tạo phiên hội thoại mới"
            className="text-xs text-slate-400 hover:text-slate-600 p-2 rounded-lg hover:bg-slate-50 transition shrink-0"
          >
            🔄 Phiên mới
          </button>
        </div>

        {/* Cảnh báo nguy hiểm: ghim ngoài luồng tin nhắn (NFR-6.4) */}
        {safetyAlert && (
          <div role="alert" className={`px-5 py-3 text-white flex flex-col sm:flex-row sm:items-center gap-3 shrink-0 ${isUrgent ? 'bg-red-600' : 'bg-amber-500'}`}>
            <div className="flex-1 text-sm">
              <p className="font-bold">{isUrgent ? '🚨 Phát hiện dấu hiệu nguy hiểm' : '⚠️ Cần lưu ý'}</p>
              <p className="text-xs text-white/90 mt-0.5">
                {safetyAlert.red_flags.map(redFlagLabel).join(' · ')} — {safetyAlert.advice}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
              <a href="tel:115" className="bg-white text-red-700 font-bold text-xs px-4 py-2 rounded-lg hover:bg-red-50 transition">
                📞 Gọi 115
              </a>
              <a
                href={googleMapsSearchUrl('bệnh viện cấp cứu gần đây')}
                target="_blank"
                rel="noopener noreferrer"
                className="border border-white/70 text-white font-semibold text-xs px-3 py-2 rounded-lg hover:bg-white/10 transition"
              >
                🧭 Cơ sở gần nhất
              </a>
            </div>
          </div>
        )}

        {/* Danh sách tin nhắn */}
        <div className="flex-1 min-h-0 p-5 overflow-y-auto space-y-4 bg-[#F8FCF8]">
          <AIDisclaimer variant="banner" text={session?.disclaimer} />

          {initLoading && <Spinner label="Đang tạo phiên hội thoại..." />}

          {consentNeeded && (
            <div className="p-4 rounded-xl border border-[#7ECF91] bg-white space-y-2 text-xs">
              <p className="font-bold text-[#1e4a3b]">Cần sự đồng ý của bạn</p>
              <p className="text-slate-600">
                Tin nhắn của bạn được chuyển đến Dify và mô hình AI đã cấu hình để trả lời. CareNAV che một số thông tin nhận dạng trước khi gửi.
                Vui lòng tránh nhập họ tên, số giấy tờ hoặc thông tin liên hệ.
              </p>
              <p className="text-[10px] text-slate-400">Phiên bản điều khoản: {api.POLICY_VERSION}</p>
              <button type="button" onClick={grantConsent} className={btnPrimary}>
                Tôi đồng ý
              </button>
            </div>
          )}

          {sessionError ? (
            <div className="space-y-2">
              <ErrorNotice error={sessionError} />
              {aiUnavailable && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                  <p>Bạn có thể chuyển sang chế độ chọn thủ công: tự tìm cơ sở và đặt lịch theo chuyên khoa.</p>
                  <div className="flex gap-2">
                    {onFindFacilities && (
                      <button type="button" className={btnOutline} onClick={() => onFindFacilities([])}>
                        🏥 Tìm cơ sở y tế
                      </button>
                    )}
                    <button type="button" className={btnOutline} onClick={onGoToBooking}>
                      📅 Xem đặt lịch mô phỏng
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {session &&
            messages.map((m) => {
              if (m.sender === 'alert' && m.alert) {
                return (
                  <div
                    key={m.id}
                    className={`text-xs rounded-xl px-3.5 py-2.5 border ${
                      m.alert.level === 'URGENT' ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}
                  >
                    ⚠️ <span className="font-bold">{m.alert.red_flags.map(redFlagLabel).join(', ')}.</span> {m.text} Đừng chờ đặt lịch khám thông thường. Bạn vẫn có thể tiếp
                    tục nhắn cho {CHATBOT_NAME}.
                  </div>
                );
              }
              const isUser = m.sender === 'user';
              return (
                <div key={m.id} className={`flex gap-3 max-w-[88%] ${isUser ? 'ml-auto flex-row-reverse' : ''}`}>
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs shrink-0 select-none ${
                      isUser ? 'bg-slate-900 text-white font-bold' : 'bg-[#33B4AA] text-white'
                    }`}
                  >
                    {isUser ? 'TV' : CHATBOT_NAME[0]}
                  </div>
                  <div className="min-w-0">
                    {m.type && (
                      <span className={`inline-block mb-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${TYPE_BADGE[m.type].cls}`}>{TYPE_BADGE[m.type].text}</span>
                    )}
                    <div
                      className={`p-3.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                        isUser ? 'bg-[#33B4AA] text-white rounded-tr-none shadow-sm' : 'bg-white text-slate-800 border border-[#DDF0E1] rounded-tl-none shadow-sm'
                      }`}
                    >
                      {isUser ? m.text : <RichText text={m.text} />}
                      {m.streaming && <span className="inline-block w-1.5 h-4 bg-[#33B4AA] ml-0.5 align-middle animate-pulse" />}
                    </div>

                    {!!m.socrates_missing?.length && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        <span className="text-[10px] text-slate-400">Còn thiếu:</span>
                        {m.socrates_missing.map((k) => (
                          <span key={k} className="text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                            {SOCRATES_LABEL[k] ?? k}
                          </span>
                        ))}
                      </div>
                    )}

                    {m.referral?.department && m.referral.specialty_code !== 'emergency' && (
                      <div className="flex flex-wrap items-center gap-1 mt-1.5">
                        <span className="text-[10px] text-slate-400">Gợi ý nơi bắt đầu khám:</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {m.referral.department}
                        </span>
                      </div>
                    )}

                    {!!m.citations?.length && (
                      <div className="mt-1.5 space-y-0.5">
                        <p className="text-[10px] font-semibold text-slate-500">Nguồn tham khảo</p>
                        {m.citations.map((c, i) => (
                          <p key={c.doc_id} className="text-[10px] text-slate-500">
                            [{i + 1}]{' '}
                            {c.url ? (
                              <a href={c.url} target="_blank" rel="noreferrer" className="underline">{c.title}</a>
                            ) : c.title}
                          </p>
                        ))}
                      </div>
                    )}

                    {m.time && <span className="text-[10px] text-slate-400 mt-1 block px-1">{formatTime(m.time)}</span>}
                    {m.sender === 'ai' && m.id !== 'welcome' && !m.streaming && (
                      <div className="px-1">
                        <AIDisclaimer />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

          {sendError ? <ErrorNotice error={sendError} onClose={() => setSendError(null)} /> : null}
          <div ref={chatBottomRef} />
        </div>

        {/* Gợi ý câu hỏi nhanh */}
        <div className="px-4 py-2 bg-white border-t border-[#DDF0E1] flex gap-2 overflow-x-auto no-scrollbar shrink-0">
          {quickSymptoms.map((sym) => (
            <button
              key={sym}
              type="button"
              disabled={!session || isStreaming}
              onClick={() => handleSend(sym)}
              className="whitespace-nowrap text-xs bg-[#F3FAF0] hover:bg-[#DDF0E1] disabled:opacity-50 text-[#1e4a3b] border border-[#7ECF91]/50 px-3 py-1.5 rounded-full transition font-medium"
            >
              + {sym}
            </button>
          ))}
        </div>

        {/* Thanh nhập tin nhắn (content tối đa 2000 ký tự) */}
        <div className="p-3 bg-white border-t border-[#DDF0E1] shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <div className="flex-1 relative">
              <input
                type="text"
                value={inputText}
                maxLength={2000}
                disabled={!session}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Nhập triệu chứng, vùng đau hoặc thời gian mắc phải..."
                className="w-full text-sm px-4 py-3 pr-16 bg-[#F3FAF0]/50 border border-[#8FD7D2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#33B4AA] transition"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">{inputText.length}/2000</span>
            </div>
            <button
              type="submit"
              disabled={!inputText.trim() || !session || isStreaming}
              className="bg-[#33B4AA] hover:bg-[#289289] disabled:bg-slate-200 text-white p-3 rounded-xl transition shadow-sm shrink-0 flex items-center justify-center"
            >
              <svg className="w-5 h-5 rotate-90" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </form>
        </div>
      </div>

      {/* CỘT PHẢI: cuộn riêng, cao bằng khung chat */}
      <div className="lg:col-span-5 lg:h-full min-h-0 lg:overflow-y-auto space-y-4 lg:pr-1">
        {/* 1. Bản tóm tắt real-time — AI điền dần, bệnh nhân sửa trực tiếp */}
        <div className="bg-white rounded-2xl border border-[#DDF0E1] p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-[#DDF0E1] pb-2.5">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">📋 Bản tóm tắt triệu chứng</h3>
              <p className="text-[10px] text-slate-400 flex items-center gap-1">
                <span className={`w-1.5 h-1.5 rounded-full ${isStreaming ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'}`} />
                {isStreaming ? 'Đang cập nhật theo hội thoại...' : symptoms ? `Cập nhật lúc ${formatTime(symptoms.extracted_at)}` : 'Tự điền khi bạn trò chuyện'}
              </p>
            </div>
            {confirm && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-emerald-50 text-emerald-700 border-emerald-200">✓ Đã xác nhận</span>
            )}
          </div>

          {reconfirmNote && !confirm && (
            <p className="text-[11px] p-2 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">Bản tóm tắt vừa thay đổi — hãy kiểm tra và xác nhận lại.</p>
          )}

          {/* Dấu hiệu cảnh báo luôn gắn vào tóm tắt (FR-3.6) */}
          {safetyAlert && (
            <div className={`p-2.5 rounded-lg border text-xs ${isUrgent ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
              <span className="font-bold">Cảnh báo {safetyAlert.level}:</span> {safetyAlert.red_flags.map(redFlagLabel).join('; ')}
            </div>
          )}

          <div className="space-y-3 text-xs">
            <label className="block">
              <span className="text-[11px] font-bold text-[#1e4a3b]">Lý do khám chính</span>
              <input
                className={`${fieldCls} border-[#8FD7D2] text-sm mt-1`}
                disabled={lockedForm}
                placeholder="VD: Đau bụng vùng hạ sườn phải"
                value={draft.chief_complaint}
                onChange={(e) => editDraft('chief_complaint', { chief_complaint: e.target.value })}
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#1e4a3b]">Triệu chứng ({draft.symptoms.length})</span>
                {!lockedForm && (
                  <button type="button" onClick={addSymptom} className="text-[11px] font-semibold text-[#33B4AA] hover:underline">
                    + Thêm triệu chứng
                  </button>
                )}
              </div>

              {draft.symptoms.length === 0 && (
                <p className="text-slate-400 p-3 rounded-lg border border-dashed border-[#DDF0E1] text-center">
                  Chưa có triệu chứng. Hãy mô tả cho {CHATBOT_NAME} hoặc tự thêm.
                </p>
              )}

              {draft.symptoms.map((s) => {
                const ex = extractedBySrc(s._src);
                return (
                  <div key={s._key} className="rounded-lg border border-[#DDF0E1] bg-[#F8FCF8] p-2.5 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        className={`${fieldCls} border-[#DDF0E1] font-semibold flex-1`}
                        disabled={lockedForm}
                        placeholder="Tên triệu chứng"
                        value={s.name}
                        onChange={(e) => editSymptom(s._key, 'name', e.target.value)}
                      />
                      <span className="text-[9px] text-slate-400 shrink-0">{s._src ? 'AI' : 'Bạn thêm'}</span>
                      {!lockedForm && (
                        <button type="button" onClick={() => removeSymptom(s)} className="text-slate-300 hover:text-red-500 shrink-0" aria-label="Xóa triệu chứng">
                          ✕
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 xl:grid-cols-3 gap-1.5">
                      {SYMPTOM_FIELDS.map(([k, label]) => {
                        const missing = !s[k] && !!s._src;
                        return (
                          <label key={k} className="text-[10px] text-slate-500">
                            {label}
                            <input
                              className={`${fieldCls} ${missing ? 'border-amber-300 bg-amber-50/40' : 'border-[#DDF0E1]'}`}
                              disabled={lockedForm}
                              value={s[k] ?? ''}
                              placeholder={missing ? 'Chưa rõ' : '—'}
                              onChange={(e) => editSymptom(s._key, k, e.target.value)}
                            />
                          </label>
                        );
                      })}
                    </div>
                    {(ex?.aggravating_factors || ex?.relieving_factors) && (
                      <p className="text-[10px] text-slate-500">
                        {ex.aggravating_factors && <>Tăng khi: {ex.aggravating_factors}. </>}
                        {ex.relieving_factors && <>Giảm khi: {ex.relieving_factors}.</>}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <label className="block">
              <span className="text-[11px] text-slate-600">Yếu tố nguy cơ (cách nhau bởi dấu phẩy)</span>
              <input
                className={`${fieldCls} border-[#DDF0E1] mt-1`}
                disabled={lockedForm}
                placeholder="VD: Hút thuốc lá, Tăng huyết áp"
                value={listToText(draft.risk_factors)}
                onChange={(e) => editDraft('risk_factors', { risk_factors: textToList(e.target.value) })}
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-600">Tiền sử liên quan</span>
              <input
                className={`${fieldCls} border-[#DDF0E1] mt-1`}
                disabled={lockedForm}
                placeholder="VD: Tiền sử viêm dạ dày"
                value={listToText(draft.relevant_history)}
                onChange={(e) => editDraft('relevant_history', { relevant_history: textToList(e.target.value) })}
              />
            </label>

            {!!symptoms?.missing_information.length && !lockedForm && (
              <div className="flex flex-wrap gap-1 items-center">
                <span className="text-slate-500">{CHATBOT_NAME} còn cần biết:</span>
                {symptoms.missing_information.map((k) => (
                  <span key={k} className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px]">
                    {SOCRATES_LABEL[k] ?? k}
                  </span>
                ))}
              </div>
            )}

            <AIDisclaimer variant="stamp" />
          </div>

          {confirm ? (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <p className="font-bold">Đã xác nhận lúc {formatTime(confirm.confirmed_at)}</p>
                <p>{confirm.shared ? `Đã chia sẻ cho điều dưỡng/bác sĩ (${formatTime(confirm.shared_at)})` : 'Không chia sẻ cho cơ sở khám'}</p>
              </div>
              <button
                type="button"
                className="text-[11px] font-semibold underline shrink-0"
                onClick={backToDraft}
              >
                Chỉnh sửa
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="flex items-start gap-2 cursor-pointer text-xs">
                <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} className="accent-[#33B4AA] mt-0.5" />
                <span className="text-slate-700">Chia sẻ bản tóm tắt cho điều dưỡng/bác sĩ tại cơ sở khám</span>
              </label>
              <button type="button" disabled={!canConfirm || busy !== null || isStreaming} onClick={handleConfirm} className={`${btnPrimary} w-full py-3`}>
                {busy === 'confirm' ? 'Đang xác nhận...' : '✓ Xác nhận bản tóm tắt'}
              </button>
              {!canConfirm && <p className="text-[10px] text-slate-400 text-center">Cần có lý do khám và ít nhất một triệu chứng để xác nhận.</p>}
            </div>
          )}
        </div>

        {/* 2. Kết quả danh mục / cảnh báo cấp cứu */}
        <div className="bg-white rounded-2xl border border-[#DDF0E1] p-5 shadow-sm space-y-3">
          {panelError ? <ErrorNotice error={panelError} onClose={() => setPanelError(null)} /> : null}

          {isUrgent ? (
            <>
              <div className="p-3.5 bg-red-50 rounded-xl border border-red-200 text-xs space-y-1">
                <p className="font-bold text-red-700">🚑 Phân loại: Cấp cứu</p>
                <p className="text-red-900">
                  Độ ưu tiên: <span className="font-semibold">Mức độ 1 (Cần xử trí ngay)</span>
                </p>
                <AIDisclaimer />
              </div>
              <a
                href="tel:115"
                className="w-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-sm transition"
              >
                📞 Gọi cấp cứu 115
              </a>
              <p className="text-[11px] text-slate-500 text-center">Đặt lịch khám thông thường đã tạm ngắt vì phát hiện dấu hiệu nguy hiểm.</p>
            </>
          ) : (
            <>
              <h3 className="font-bold text-slate-800 text-sm">Cơ sở y tế trong danh mục</h3>
              {directoryResults.length ? (
                <div className="space-y-2">
                  {directoryResults.map((facility) => <DirectoryCard key={facility.facility_id} facility={facility} />)}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Bạn có thể hỏi NAVi về địa chỉ bệnh viện hoặc tìm theo chuyên khoa.</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {onFindFacilities && (
                  <button
                    type="button"
                    onClick={() => onFindFacilities([])}
                    className={`${btnOutline} py-3`}
                  >
                    🏥 Tìm cơ sở phù hợp
                  </button>
                )}
                <button
                  type="button"
                  disabled={!aiSummary || !confirm}
                  onClick={onGoToBooking}
                  className={`${btnPrimary} py-3 flex items-center justify-center gap-2 ${onFindFacilities ? '' : 'sm:col-span-2'}`}
                >
                  <span>Đặt lịch mô phỏng với tóm tắt</span>
                  <span>➔</span>
                </button>
              </div>
              {!confirm && <p className="text-[10px] text-slate-400 text-center">Cần xác nhận bản tóm tắt trước khi đính kèm vào lịch hẹn.</p>}
            </>
          )}
        </div>
      </div>
    </div>
    </div>
  );
}
