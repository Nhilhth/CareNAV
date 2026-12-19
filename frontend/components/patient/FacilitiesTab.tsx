'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  DAY_OF_WEEK_LABEL,
  EXCLUDE_REASON_LABEL,
  SERVICE_HEALTH_LABEL,
  WEIGHT_LABEL,
  formatDateTime,
  formatVND,
  googleMapsDirectionsUrl,
  googleMapsEmbedUrl,
} from './constants';
import * as api from './constants';
import { ErrorNotice, KV, Spinner, TabHeader, btnOutline, btnPrimary, inputCls, labelCls } from './AIDisclaimer';
import type {
  Alternatives,
  FacilityCompareItem,
  FacilityDetail,
  FacilitySearchQuery,
  OperatingStatus,
  PageMeta,
  RankedFacility,
  Recommendation,
  Service,
  Specialty,
  SystemStatus,
  Weights,
} from './constants';

interface Props {
  // facilityId được truyền thêm (tham số thứ 2) để Booking chọn đúng cơ sở
  onSelectFacility: (name: string, facilityId?: string) => void;
  // Chuyên khoa gợi ý từ chatbot (POST /triage/specialty-suggestions)
  initialSpecialtyIds?: string[];
}

type Mode = 'search' | 'recommend';
const REGIONS = ['Quận 5', 'Bình Thạnh', 'Thủ Đức'];

// Tạm thời KHÔNG dùng khoảng cách/bản đồ (chưa tích hợp dịch vụ bản đồ):
// - không hiển thị distance_km, travel_time_min
// - trọng số distance luôn = 0, không gửi location/address_text/max_distance_km
const USED_WEIGHTS = ['expertise', 'cost', 'wait_time'] as const;

// Sắp xếp theo đúng 3 tiêu chí chấm điểm (+ điểm tổng, lịch sớm nhất)
type SortKey = '' | 'expertise' | 'cost' | 'wait_time' | 'earliest_slot';
const SORT_OPTIONS: [SortKey, string][] = [
  ['', 'Điểm tổng hợp cao nhất'],
  ['expertise', 'Chuyên môn tốt nhất'],
  ['cost', 'Chi phí hợp lý nhất'],
  ['wait_time', 'Thời gian chờ ngắn nhất'],
  ['earliest_slot', 'Có lịch sớm nhất'],
];

// Chỉ đường bằng link/nhúng Google Maps (không gọi API tính đường)
const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY;
const directionsLink = (origin: string, destination: string) =>
  `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=driving`;
const directionsEmbed = (origin: string, destination: string) =>
  MAPS_KEY
    ? `https://www.google.com/maps/embed/v1/directions?key=${MAPS_KEY}&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&mode=driving&language=vi&region=VN`
    : `https://www.google.com/maps?saddr=${encodeURIComponent(origin)}&daddr=${encodeURIComponent(destination)}&output=embed`;

/* ---------- Thẻ kết quả xếp hạng (dùng chung cho search / recommend / alternatives) ---------- */
function RankedCard({
  r,
  weights,
  status,
  selected,
  onToggleCompare,
  onDetail,
  onBook,
  onAlternatives,
}: {
  r: RankedFacility;
  weights: Weights;
  status?: OperatingStatus;
  selected?: boolean;
  onToggleCompare?: () => void;
  onDetail?: () => void;
  onBook: () => void;
  onAlternatives?: () => void;
}) {
  const suspended = status === 'SUSPENDED';
  const noSlot = !r.next_available_slot;
  const unavailable = suspended || noSlot;
  return (
    <div
      className={`p-4 border rounded-xl flex flex-col gap-2 ${unavailable ? 'bg-slate-50 opacity-80' : 'bg-[#F3FBEF]/40'} ${
        selected ? 'border-[#33B4AA] ring-2 ring-[#33B4AA]/20' : 'border-[#DDF0E1]'
      }`}
    >
      <div className="flex justify-between items-start gap-2">
        <div className="flex items-start gap-2 min-w-0">
          {r.rank != null && (
            <span
              className={`w-6 h-6 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0 ${unavailable ? 'bg-slate-400' : 'bg-[#33B4AA]'}`}
            >
              {r.rank}
            </span>
          )}
          <div className="min-w-0">
            <h3 className="font-bold text-slate-800 text-sm">{r.name}</h3>
            <p className="text-xs text-slate-500 mt-0.5">📍 {r.address}</p>
          </div>
        </div>
        <div className="text-right shrink-0">
          {suspended ? (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-700">Tạm ngưng</span>
          ) : (
            <>
              <p className="text-lg font-bold text-[#33B4AA] leading-none">
                {Math.round(r.score * 100)}
                <span className="text-[11px] font-semibold text-slate-400">/100</span>
              </p>
              <p className="text-[10px] text-slate-400">điểm tổng hợp</p>
            </>
          )}
        </div>
      </div>

      {/* Điểm từng tiêu chí: điểm đạt / điểm tối đa (= mức ưu tiên × 100); cộng lại = điểm tổng hợp */}
      {!suspended && (
        <div className="grid grid-cols-3 gap-2">
          {USED_WEIGHTS.map((k) => {
            const pts = Math.round(r.score_breakdown[k] * 100);
            const max = Math.round(weights[k] * 100);
            return (
              <div key={k} title={`${WEIGHT_LABEL[k]}: ${pts}/${max} điểm`}>
                <div className="h-1.5 rounded-full bg-[#DDF0E1] overflow-hidden">
                  <div className="h-full bg-[#33B4AA]" style={{ width: `${max ? Math.min(100, (pts / max) * 100) : 0}%` }} />
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  {WEIGHT_LABEL[k]} <span className="font-semibold text-slate-700">{pts}</span>/{max}
                </p>
              </div>
            );
          })}
        </div>
      )}

      <div className="text-xs text-slate-600 space-y-0.5">
        <p>💰 Chi phí khám tham khảo: {formatVND(r.reference_cost)}</p>
        <p>🕒 Lịch trống sớm nhất: {r.next_available_slot ? formatDateTime(r.next_available_slot) : <span className="text-red-500">Hết lịch 14 ngày tới</span>}</p>
      </div>

      <div className="flex gap-2 flex-wrap pt-1 items-center">
        {onToggleCompare && (
          <label className="text-xs flex items-center gap-1.5 mr-auto cursor-pointer">
            <input type="checkbox" checked={!!selected} onChange={onToggleCompare} className="accent-[#33B4AA]" /> So sánh
          </label>
        )}
        {onDetail && (
          <button type="button" onClick={onDetail} className={btnOutline}>
            Chi tiết & chỉ đường
          </button>
        )}
        {onAlternatives && (
          <button type="button" onClick={onAlternatives} className={btnOutline}>
            Cơ sở thay thế
          </button>
        )}
        <button type="button" onClick={onBook} disabled={unavailable} className={btnPrimary}>
          Đặt lịch tại đây
        </button>
      </div>
    </div>
  );
}

export default function FacilitiesTab({ onSelectFacility, initialSpecialtyIds }: Props) {
  const suggestedIds = initialSpecialtyIds ?? api.clientState.getLastSuggestedSpecialtyIds();
  const [mode, setMode] = useState<Mode>(suggestedIds.length ? 'recommend' : 'search');
  const [specialties, setSpecialties] = useState<Specialty[]>([]);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [facilityInfo, setFacilityInfo] = useState<Record<string, { name: string; status: OperatingStatus }>>({});

  // GET /facilities/search
  const [query, setQuery] = useState<FacilitySearchQuery>({ q: '', accepting: false, page: 1, page_size: 20 });
  const [results, setResults] = useState<RankedFacility[]>([]);
  const [sortKey, setSortKey] = useState<SortKey>('');
  const [showScoreHelp, setShowScoreHelp] = useState(false);
  const [meta, setMeta] = useState<PageMeta | null>(null);

  // POST /recommendations
  const [recSpecialties, setRecSpecialties] = useState<string[]>(suggestedIds.filter((id) => id !== 'sp-cap-cuu').slice(0, 2));
  const [weights, setWeights] = useState<Weights>(api.DEFAULT_WEIGHTS);
  const [rec, setRec] = useState<Recommendation | null>(null);
  const [alternatives, setAlternatives] = useState<Alternatives | null>(null);

  // Chi tiết & so sánh
  const [detail, setDetail] = useState<FacilityDetail | null>(null);
  // Chỉ đường: mặc định xuất phát từ địa chỉ trong hồ sơ, có thể đổi sang vị trí hiện tại
  const [originMode, setOriginMode] = useState<'address' | 'gps'>('address');
  const [originAddress, setOriginAddress] = useState('');
  const [gps, setGps] = useState<string | null>(null);
  const [gpsNote, setGpsNote] = useState<string | null>(null);
  const [detailServices, setDetailServices] = useState<Service[]>([]);
  const detailRef = useRef<HTMLDivElement>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compare, setCompare] = useState<FacilityCompareItem[] | null>(null);

  useEffect(() => {
    api.getSpecialties({ active: true }).then((r) => setSpecialties(r.data.items)).catch(setError);
    api.getSystemStatus().then((r) => setStatus(r.data));
    api.getProfile().then((r) => setOriginAddress((cur) => cur || r.data.address));
    api
      .getFacilities({ page_size: 100 })
      .then((r) => setFacilityInfo(Object.fromEntries(r.data.items.map((f) => [f.facility_id, { name: f.name, status: f.operating_status }]))));
  }, []);

  const runSearch = async (q = query, sk: SortKey = sortKey) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.searchFacilities({
        ...q,
        q: q.q || undefined,
        region: q.region || undefined,
        specialty_id: q.specialty_id || undefined,
        sort: sk === 'earliest_slot' ? 'earliest_slot' : undefined,
      });
      let items = res.data.items;
      // Xếp theo 1 tiêu chí: so điểm tiêu chí đó (score_breakdown), cơ sở không đặt được vẫn ở cuối
      // (khi có backend nên để API hỗ trợ sort=expertise|cost|wait_time)
      if (sk === 'expertise' || sk === 'cost' || sk === 'wait_time') {
        const ok = (r: RankedFacility) => facilityInfo[r.facility_id]?.status !== 'SUSPENDED' && !!r.next_available_slot;
        const by = (a: RankedFacility, b: RankedFacility) => b.score_breakdown[sk] - a.score_breakdown[sk];
        items = [...items.filter(ok).sort(by), ...items.filter((r) => !ok(r)).sort(by)].map((r, i) => ({ ...r, rank: i + 1 }));
      }
      setResults(items);
      setMeta(res.data.meta);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  // Chuẩn hóa 3 trọng số đang dùng về tổng = 1, distance = 0
  const normalizeWeights = (w: Weights): Weights => {
    const sum = w.expertise + w.cost + w.wait_time || 1;
    const r = (n: number) => Math.round((n / sum) * 100) / 100;
    const expertise = r(w.expertise);
    const cost = r(w.cost);
    return { expertise, distance: 0, cost, wait_time: Math.round((1 - expertise - cost) * 100) / 100 };
  };

  const runRecommend = async () => {
    setLoading(true);
    setError(null);
    setAlternatives(null);
    try {
      const w = normalizeWeights(weights);
      setWeights(w);
      setRec((await api.createRecommendation({ specialty_ids: recSpecialties, weights: w })).data);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  // PATCH /recommendations/{id}/weights
  const reweight = async () => {
    if (!rec) return;
    setLoading(true);
    setError(null);
    try {
      const w = normalizeWeights(weights);
      setWeights(w);
      setRec((await api.updateRecommendationWeights(rec.recommendation_id, { weights: w })).data);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  // GET /recommendations/{id}/alternatives
  const loadAlternatives = async (facility_id: string) => {
    if (!rec) return;
    try {
      setAlternatives((await api.getAlternatives(rec.recommendation_id, { facility_id, limit: 3 })).data);
    } catch (e) {
      setError(e);
    }
  };

  useEffect(() => {
    setCompareIds([]);
    if (mode === 'search') runSearch();
    else if (recSpecialties.length) runRecommend();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const openDetail = async (id: string) => {
    try {
      const [d, s] = await Promise.all([api.getFacility(id), api.getServices({ facility_id: id })]);
      setDetail(d.data);
      setDetailServices(s.data.items);
      setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e) {
      setError(e);
    }
  };

  // Lấy vị trí hiện tại (cần đồng ý LOCATION)
  const useCurrentLocation = async () => {
    setGpsNote(null);
    try {
      const consents = (await api.getConsents()).data.items;
      if (!consents.some((c) => c.purpose === 'LOCATION' && c.granted)) {
        if (!window.confirm('Cho phép CareNAV dùng vị trí hiện tại của bạn để chỉ đường?')) return;
        await api.recordConsent({ purpose: 'LOCATION', granted: true, policy_version: api.POLICY_VERSION });
      }
    } catch (e) {
      setError(e);
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsNote('Trình duyệt không hỗ trợ lấy vị trí, đang dùng địa chỉ của bạn.');
      return;
    }
    setOriginMode('gps');
    setGpsNote('Đang lấy vị trí...');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGps(`${p.coords.latitude.toFixed(6)},${p.coords.longitude.toFixed(6)}`);
        setGpsNote(null);
      },
      () => {
        setOriginMode('address');
        setGpsNote('Không lấy được vị trí (bạn chưa cho phép trình duyệt?). Đang dùng địa chỉ của bạn.');
      },
      { timeout: 8000, enableHighAccuracy: true },
    );
  };

  const toggleCompare = (id: string) =>
    setCompareIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : ids.length >= 4 ? ids : [...ids, id]));

  // POST /facilities/compare
  const runCompare = async () => {
    try {
      const res = await api.compareFacilities({
        facility_ids: compareIds,
        specialty_id: (mode === 'search' ? query.specialty_id : recSpecialties[0]) || undefined,
      });
      setCompare(res.data.items);
    } catch (e) {
      setError(e);
    }
  };

  const list = mode === 'search' ? results : rec?.items ?? [];
  const listWeights = mode === 'search' ? api.DEFAULT_WEIGHTS : rec?.weights ?? weights;
  const nameOf = (id: string) => facilityInfo[id]?.name ?? id;

  return (
    <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#8FD7D2]/40 shadow-sm space-y-5 pb-24">
      <TabHeader
        icon="🏥"
        title="Tìm kiếm cơ sở y tế"
        subtitle="Tìm chủ động hoặc để hệ thống xếp hạng theo chuyên môn, chi phí và thời gian chờ"
        right={
          status && (
            <span className={`px-2 py-0.5 rounded-full font-semibold text-[10px] ${SERVICE_HEALTH_LABEL[status.ai_service.status].className}`}>
              AI: {SERVICE_HEALTH_LABEL[status.ai_service.status].text}
            </span>
          )
        }
      />
      {status?.manual_mode_recommended && (
        <p className="text-xs p-2.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
          Dịch vụ AI đang gián đoạn — bạn có thể dùng “Tìm chủ động” để tự chọn cơ sở.
        </p>
      )}

      {/* Chế độ */}
      <div className="inline-flex rounded-lg border border-[#8FD7D2] overflow-hidden text-xs font-semibold">
        {(
          [
            ['search', '🔎 Tìm chủ động'],
            ['recommend', '✨ Gợi ý theo chuyên khoa'],
          ] as const
        ).map(([m, label]) => (
          <button key={m} type="button" onClick={() => setMode(m)} className={`px-3.5 py-2 ${mode === m ? 'bg-[#33B4AA] text-white' : 'bg-white text-[#1e4a3b]'}`}>
            {label}
          </button>
        ))}
      </div>

      {/* Bộ lọc tìm chủ động: q, region, specialty_id, price_min/max, accepting, sort */}
      {mode === 'search' ? (
        <form
          className="grid grid-cols-2 lg:grid-cols-6 gap-2 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            const q = { ...query, page: 1 };
            setQuery(q);
            runSearch(q);
          }}
        >
          <input className={`${inputCls} col-span-2`} placeholder="Tên bệnh viện, địa chỉ..." value={query.q ?? ''} onChange={(e) => setQuery({ ...query, q: e.target.value })} />
          <select className={inputCls} value={query.region ?? ''} onChange={(e) => setQuery({ ...query, region: e.target.value })}>
            <option value="">Mọi khu vực</option>
            {REGIONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <select className={inputCls} value={query.specialty_id ?? ''} onChange={(e) => setQuery({ ...query, specialty_id: e.target.value })}>
            <option value="">Mọi chuyên khoa</option>
            {specialties.map((s) => (
              <option key={s.specialty_id} value={s.specialty_id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            className={inputCls}
            value={sortKey}
            onChange={(e) => {
              const sk = e.target.value as SortKey;
              setSortKey(sk);
              runSearch(query, sk);
            }}
          >
            {SORT_OPTIONS.map(([v, label]) => (
              <option key={v} value={v}>
                Xếp theo: {label}
              </option>
            ))}
          </select>
          <button type="submit" className={btnPrimary}>
            Tìm kiếm
          </button>
          <input
            type="number"
            min={0}
            step={10000}
            className={inputCls}
            placeholder="Giá từ (₫)"
            value={query.price_min ?? ''}
            onChange={(e) => setQuery({ ...query, price_min: e.target.value ? Number(e.target.value) : undefined })}
          />
          <input
            type="number"
            min={0}
            step={10000}
            className={inputCls}
            placeholder="Giá đến (₫)"
            value={query.price_max ?? ''}
            onChange={(e) => setQuery({ ...query, price_max: e.target.value ? Number(e.target.value) : undefined })}
          />
          <label className="flex items-center gap-1.5 col-span-2">
            <input type="checkbox" checked={!!query.accepting} onChange={(e) => setQuery({ ...query, accepting: e.target.checked })} className="accent-[#33B4AA]" />
            Chỉ cơ sở còn khả năng tiếp nhận
          </label>
        </form>
      ) : (
        <div className="p-4 rounded-xl border border-[#DDF0E1] bg-[#F3FBEF]/50 space-y-3 text-xs">
          <div>
            <p className={labelCls}>Chuyên khoa cần khám</p>
            <div className="flex flex-wrap gap-1.5">
              {specialties.map((s) => {
                const on = recSpecialties.includes(s.specialty_id);
                return (
                  <button
                    key={s.specialty_id}
                    type="button"
                    onClick={() => setRecSpecialties(on ? recSpecialties.filter((x) => x !== s.specialty_id) : [...recSpecialties, s.specialty_id])}
                    className={`px-2.5 py-1 rounded-full border ${on ? 'bg-[#33B4AA] text-white border-[#33B4AA]' : 'bg-white border-[#DDF0E1] text-slate-600'}`}
                  >
                    {s.name}
                    {suggestedIds.includes(s.specialty_id) && ' ✨'}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className={labelCls}>Mức ưu tiên (tự chuẩn hóa tổng = 1)</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {USED_WEIGHTS.map((k) => (
                <label key={k} className="space-y-0.5">
                  <span className="flex justify-between">
                    <span>{WEIGHT_LABEL[k]}</span>
                    <span className="font-mono">{weights[k].toFixed(2)}</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={weights[k]}
                    onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })}
                    className="w-full accent-[#33B4AA]"
                  />
                </label>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={!recSpecialties.length || loading} onClick={runRecommend} className={btnPrimary}>
              Tạo gợi ý
            </button>
            {rec && (
              <button type="button" disabled={loading} onClick={reweight} className={btnOutline}>
                Tính lại với mức ưu tiên mới
              </button>
            )}
          </div>
        </div>
      )}

      {error ? <ErrorNotice error={error} onClose={() => setError(null)} /> : null}

      {/* Giải thích cách tính điểm */}
      <div className="rounded-xl border border-[#DDF0E1] bg-[#F8FCF8] text-xs">
        <button type="button" onClick={() => setShowScoreHelp(!showScoreHelp)} className="w-full flex items-center justify-between px-4 py-2.5 text-left">
          <span className="font-semibold text-[#1e4a3b]">ⓘ Điểm được tính thế nào?</span>
          <span className="text-slate-400">{showScoreHelp ? 'Thu gọn ▲' : 'Xem ▼'}</span>
        </button>
        {showScoreHelp && (
          <div className="px-4 pb-3 space-y-2 text-slate-600">
            <p>
              <b>Điểm tổng hợp (thang 100)</b> = cộng điểm 3 tiêu chí. Điểm tối đa của mỗi tiêu chí bằng mức ưu tiên của tiêu chí đó, hiện là{' '}
              {USED_WEIGHTS.map((k, i) => (
                <span key={k}>
                  {i > 0 && ' · '}
                  {WEIGHT_LABEL[k]} <b>{Math.round(listWeights[k] * 100)}</b>
                </span>
              ))}
              .
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>
                <b>Chuyên môn:</b> thế mạnh của cơ sở với chuyên khoa bạn chọn và điểm “Chuyên môn” bệnh nhân đánh giá.
              </li>
              <li>
                <b>Chi phí:</b> phí khám càng thấp, đánh giá “Chi phí” càng tốt thì điểm càng cao.
              </li>
              <li>
                <b>Thời gian chờ:</b> thời gian chờ trung bình càng ngắn, đánh giá “Thời gian chờ” càng tốt thì điểm càng cao.
              </li>
            </ul>
            <p>Ví dụ “Chuyên môn 38/50” nghĩa là cơ sở đạt 38 trên tối đa 50 điểm của tiêu chí này. Ở chế độ “Gợi ý theo chuyên khoa” bạn chỉnh được mức ưu tiên.</p>
          </div>
        )}
      </div>

      {/* Danh sách kết quả */}
      <div className="space-y-3">
        {loading && <Spinner />}
        {!loading && list.length === 0 && <p className="text-sm text-slate-500 text-center py-6">Không tìm thấy cơ sở phù hợp.</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {list.map((r) => (
            <RankedCard
              key={r.facility_id}
              r={r}
              weights={listWeights}
              status={facilityInfo[r.facility_id]?.status}
              selected={compareIds.includes(r.facility_id)}
              onToggleCompare={() => toggleCompare(r.facility_id)}
              onDetail={() => openDetail(r.facility_id)}
              onBook={() => onSelectFacility(r.name, r.facility_id)}
              onAlternatives={mode === 'recommend' ? () => loadAlternatives(r.facility_id) : undefined}
            />
          ))}
        </div>

        {/* Phân trang tìm kiếm */}
        {mode === 'search' && meta && meta.total > meta.page_size && (
          <div className="flex justify-center items-center gap-3 text-xs">
            <button
              type="button"
              className={btnOutline}
              disabled={meta.page <= 1}
              onClick={() => {
                const q = { ...query, page: meta.page - 1 };
                setQuery(q);
                runSearch(q);
              }}
            >
              ← Trước
            </button>
            <span>
              Trang {meta.page}/{Math.ceil(meta.total / meta.page_size)} · {meta.total} cơ sở
            </span>
            <button
              type="button"
              className={btnOutline}
              disabled={meta.page * meta.page_size >= meta.total}
              onClick={() => {
                const q = { ...query, page: meta.page + 1 };
                setQuery(q);
                runSearch(q);
              }}
            >
              Sau →
            </button>
          </div>
        )}

        {/* Cơ sở bị loại khỏi gợi ý */}
        {mode === 'recommend' && rec && rec.excluded.length > 0 && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
            <p className="font-bold text-slate-600">Đã loại {rec.excluded.length} cơ sở</p>
            {rec.excluded.map((x) => (
              <p key={x.facility_id} className="text-slate-500">
                • {nameOf(x.facility_id)}: <span className="font-semibold">{EXCLUDE_REASON_LABEL[x.reason]}</span>
                {x.reason === 'OVER_CAPACITY' && (
                  <button type="button" className="ml-2 underline text-[#33B4AA]" onClick={() => loadAlternatives(x.facility_id)}>
                    xem cơ sở thay thế
                  </button>
                )}
              </p>
            ))}
          </div>
        )}

        {/* Cơ sở thay thế */}
        {alternatives && (
          <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/50 space-y-2">
            <div className="flex justify-between text-xs">
              <p className="font-bold text-amber-900">
                Thay thế cho {nameOf(alternatives.based_on_facility_id)} ({alternatives.reason === 'OVER_CAPACITY' ? 'đang quá tải' : 'hết lịch'})
              </p>
              <button type="button" onClick={() => setAlternatives(null)} className="text-amber-700">
                ✕
              </button>
            </div>
            {alternatives.items.length === 0 ? (
              <p className="text-xs text-amber-800">Không có cơ sở thay thế còn lịch.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {alternatives.items.map((r) => (
                  <RankedCard key={r.facility_id} r={r} weights={listWeights} status={facilityInfo[r.facility_id]?.status} onBook={() => onSelectFacility(r.name, r.facility_id)} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Chi tiết cơ sở — GET /facilities/{id} + GET /services */}
      {detail && (
        <div ref={detailRef} className="p-5 rounded-2xl border border-[#8FD7D2] bg-white space-y-4">
          <div className="flex justify-between items-start gap-3">
            <div>
              <h3 className="font-bold text-slate-800">{detail.name}</h3>
              <p className="text-xs text-slate-500">📍 {detail.address}</p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded ${detail.operating_status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}
              >
                {detail.operating_status === 'ACTIVE' ? 'Đang hoạt động' : 'Tạm ngưng'}
              </span>
              <button type="button" onClick={() => setDetail(null)} className="text-slate-400">
                ✕
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <KV label="Hotline" value={detail.hotline} />
              <KV label="Chi phí tham khảo" value={`${formatVND(detail.reference_cost.min)} – ${formatVND(detail.reference_cost.max)}`} />
              <p className="text-xs font-bold text-slate-700 mt-3 mb-1">Giờ hoạt động</p>
              {detail.operating_hours.map((h) => (
                <KV key={h.day_of_week} label={DAY_OF_WEEK_LABEL[h.day_of_week]} value={`${h.open} – ${h.close}`} />
              ))}
            </div>
            <div>
              <p className="text-xs font-bold text-slate-700 mb-1">Chuyên khoa</p>
              <div className="flex flex-wrap gap-1 mb-3">
                {detail.specialties.map((s) => (
                  <span key={s.specialty_id} className="text-[10px] px-2 py-0.5 rounded-full bg-[#DDF0E1] text-[#1e4a3b]">
                    {s.name}
                  </span>
                ))}
              </div>
              <p className="text-xs font-bold text-slate-700 mb-1">Phòng khám</p>
              {detail.clinic_rooms.map((r) => (
                <p key={r.clinic_room_id} className="text-[11px] text-slate-600 flex justify-between gap-2">
                  <span>
                    {r.name} · P.{r.room_number} · T.{r.floor}
                  </span>
                  <span className={r.accepting_patients ? 'text-emerald-600' : 'text-red-500'}>{r.accepting_patients ? 'Nhận bệnh' : 'Quá tải'}</span>
                </p>
              ))}
            </div>
            <div>
              <p className="text-xs font-bold text-slate-700 mb-1">Bảng giá dịch vụ</p>
              {detailServices.map((s) => (
                <p key={s.service_id} className="text-[11px] text-slate-600 flex justify-between gap-2">
                  <span>
                    {s.name} {s.type === 'PARACLINICAL' && <span className="text-slate-400">(CLS)</span>}
                  </span>
                  <span className="font-semibold">{formatVND(s.price)}</span>
                </p>
              ))}
            </div>
          </div>
          {/* Chỉ đường: xuất phát từ địa chỉ của bệnh nhân hoặc vị trí hiện tại */}
          {(() => {
            const destination = `${detail.name}, ${detail.address}`;
            const origin = originMode === 'gps' && gps ? gps : originAddress.trim();
            return (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700">🧭 Chỉ đường tới cơ sở</p>
                <div className="flex flex-col md:flex-row gap-2 text-xs">
                  <div className="inline-flex rounded-lg border border-[#8FD7D2] overflow-hidden font-semibold shrink-0">
                    <button
                      type="button"
                      onClick={() => setOriginMode('address')}
                      className={`px-3 py-2 ${originMode === 'address' ? 'bg-[#33B4AA] text-white' : 'bg-white text-[#1e4a3b]'}`}
                    >
                      🏠 Địa chỉ của tôi
                    </button>
                    <button
                      type="button"
                      onClick={useCurrentLocation}
                      className={`px-3 py-2 ${originMode === 'gps' ? 'bg-[#33B4AA] text-white' : 'bg-white text-[#1e4a3b]'}`}
                    >
                      📍 Vị trí hiện tại
                    </button>
                  </div>
                  {originMode === 'address' ? (
                    <input
                      className={inputCls}
                      value={originAddress}
                      onChange={(e) => setOriginAddress(e.target.value)}
                      placeholder="Nhập địa chỉ xuất phát"
                    />
                  ) : (
                    <p className="flex-1 px-3 py-2 rounded-lg bg-[#F3FBEF] text-slate-600 self-center">
                      {gps ? `Đang dùng vị trí hiện tại của bạn (${gps})` : 'Đang lấy vị trí...'}
                    </p>
                  )}
                </div>
                {gpsNote && <p className="text-[11px] text-amber-700">{gpsNote}</p>}
                {origin ? (
                  <iframe
                    key={origin + destination}
                    title={`Chỉ đường tới ${detail.name}`}
                    src={directionsEmbed(origin, destination)}
                    className="w-full h-64 md:h-80 rounded-lg border border-[#DDF0E1]"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                ) : (
                  <iframe
                    title={`Bản đồ ${detail.name}`}
                    src={googleMapsEmbedUrl(destination)}
                    className="w-full h-64 rounded-lg border border-[#DDF0E1]"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                )}
              </div>
            );
          })()}
          <div className="flex flex-col sm:flex-row gap-2">
            <a
              href={(originMode === 'gps' && gps) || originAddress.trim() ? directionsLink((originMode === 'gps' && gps) || originAddress.trim(), `${detail.name}, ${detail.address}`) : googleMapsDirectionsUrl(`${detail.name}, ${detail.address}`)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btnOutline} flex-1 text-center py-2.5`}
            >
              Mở trong Google Maps
            </a>
            <button
              type="button"
              disabled={detail.operating_status !== 'ACTIVE'}
              onClick={() => onSelectFacility(detail.name, detail.facility_id)}
              className={`${btnPrimary} flex-1`}
            >
              Đặt lịch tại đây
            </button>
          </div>
        </div>
      )}

      {/* Thanh so sánh nổi — chỉ hiện khi đã tick ít nhất 1 cơ sở */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 bg-white border border-[#8FD7D2] shadow-lg rounded-2xl px-4 py-3 flex items-center gap-3 text-xs max-w-[95vw]">
          <span className="font-semibold text-slate-700 whitespace-nowrap">Đã chọn {compareIds.length}/4 cơ sở</span>
          <span className="hidden md:block text-slate-400 truncate max-w-md">{compareIds.map(nameOf).join(' · ')}</span>
          <button type="button" className={`${btnOutline} whitespace-nowrap shrink-0`} onClick={() => setCompareIds([])}>
            Bỏ chọn
          </button>
          <button type="button" className={`${btnPrimary} whitespace-nowrap shrink-0`} disabled={compareIds.length < 2} onClick={runCompare} title={compareIds.length < 2 ? 'Chọn ít nhất 2 cơ sở' : undefined}>
            ⚖️ So sánh
          </button>
        </div>
      )}

      {/* Bảng so sánh — POST /facilities/compare */}
      {compare && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setCompare(null)}>
          <div className="bg-white rounded-2xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-auto p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-800">⚖️ So sánh cơ sở</h3>
              <button type="button" onClick={() => setCompare(null)} className="text-slate-400 hover:text-slate-700">
                ✕
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    <th className="w-32" />
                    {compare.map((c) => (
                      <th key={c.facility_id} className="text-left p-2 font-bold text-slate-800 align-bottom">
                        {c.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ['Chi phí khám', (c: FacilityCompareItem) => formatVND(c.reference_cost)],
                      ['Lịch trống sớm nhất', (c: FacilityCompareItem) => (c.next_available_slot ? formatDateTime(c.next_available_slot) : 'Hết lịch')],
                      ['Giờ hoạt động', (c: FacilityCompareItem) => c.operating_hours],
                    ] as [string, (c: FacilityCompareItem) => React.ReactNode][]
                  ).map(([label, render]) => (
                    <tr key={label} className="border-t border-[#DDF0E1]">
                      <td className="p-2 text-slate-500 align-top">{label}</td>
                      {compare.map((c) => (
                        <td key={c.facility_id} className="p-2 align-top text-slate-700">
                          {render(c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="border-t border-[#DDF0E1]">
                    <td />
                    {compare.map((c) => (
                      <td key={c.facility_id} className="p-2">
                        <button
                          type="button"
                          className={btnPrimary}
                          disabled={facilityInfo[c.facility_id]?.status === 'SUSPENDED'}
                          title={c.booking_url}
                          onClick={() => {
                            setCompare(null);
                            onSelectFacility(c.name, c.facility_id);
                          }}
                        >
                          Đặt lịch
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}