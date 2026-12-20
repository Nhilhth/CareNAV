'use client';

import { useEffect, useState } from 'react';
import { ErrorNotice, Spinner, btnPrimary } from './AIDisclaimer';
import { googleMapsDirectionsUrl } from './constants';
import { CARE_LEVEL_LABEL, liveSpecialties, liveWards, searchDirectory } from './liveApi';
import type { CareLevel, DirectoryFacility, DirectoryFilter, DirectorySpecialty, DirectoryWard } from './liveApi';

const LEVEL_BADGE: Record<CareLevel, string> = {
  national: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  city: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  area: 'bg-amber-50 text-amber-800 border-amber-200',
  private: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function DirectoryCard({ facility }: { facility: DirectoryFacility }) {
  const formerNames = facility.aliases?.filter((name) => name && name !== facility.name) ?? [];
  return (
    <article className="rounded-xl border border-[#DDF0E1] bg-white p-4 space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-bold text-[#1e4a3b]">{facility.name}</h3>
        {facility.care_level && (
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${LEVEL_BADGE[facility.care_level]}`}>
            {CARE_LEVEL_LABEL[facility.care_level]}
          </span>
        )}
      </div>
      <p className="text-sm text-slate-600">{facility.address}</p>
      {(facility.former_district || formerNames.length > 0) && (
        <p className="text-xs text-slate-500">
          {formerNames.length > 0 && <>Tên cũ/gọi khác: {formerNames.join(', ')}. </>}
          {facility.former_district && <>Trước 1/7/2025 thuộc {facility.former_district}.</>}
        </p>
      )}
      {facility.specialties.length > 0 && (
        <p className="text-xs text-slate-600">{facility.specialties.map((item) => item.name).join(' · ')}</p>
      )}
      {facility.insurance_code && (
        <p className="text-[11px] text-slate-500">Mã cơ sở KCB BHYT: <span className="font-mono">{facility.insurance_code}</span></p>
      )}
      <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[#216756]">
        <a href={googleMapsDirectionsUrl(facility.address)} target="_blank" rel="noreferrer" className="underline">Chỉ đường</a>
        <a href={facility.source_url} target="_blank" rel="noreferrer" className="underline">Nguồn thông tin</a>
        {facility.website && <a href={facility.website} target="_blank" rel="noreferrer" className="underline">Trang bệnh viện</a>}
      </div>
    </article>
  );
}

const EMPTY: DirectoryFilter = { q: '', specialty: '', ward: '', level: '' };

export default function FacilityDirectory({ onDemoBooking }: { onDemoBooking: () => void }) {
  const [draft, setDraft] = useState<DirectoryFilter>(EMPTY);
  const [search, setSearch] = useState<DirectoryFilter>(EMPTY);
  const [specialties, setSpecialties] = useState<DirectorySpecialty[]>([]);
  const [wards, setWards] = useState<DirectoryWard[]>([]);
  const [results, setResults] = useState<DirectoryFacility[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    const controller = new AbortController();
    // Tra cứu vẫn chạy được khi hai danh sách lọc chưa tải được.
    liveSpecialties(controller.signal).then(setSpecialties).catch(() => undefined);
    liveWards(controller.signal).then(setWards).catch(() => undefined);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    searchDirectory(search, controller.signal)
      .then(setResults)
      .catch((reason) => {
        if (!controller.signal.aborted) {
          setResults([]);
          setError(reason);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [search]);

  const update = (patch: Partial<DirectoryFilter>) => setDraft((current) => ({ ...current, ...patch }));
  const selectCls = 'rounded-lg border border-slate-200 px-3 py-2 font-normal';

  return (
    <section className="max-w-6xl mx-auto space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1e4a3b]">Cơ sở y tế tại TP. Hồ Chí Minh</h1>
          <p className="text-sm text-slate-600">
            Địa chỉ theo phường, xã sau sắp xếp đơn vị hành chính. Bạn vẫn có thể tìm theo tên quận, huyện cũ như &ldquo;quận 7&rdquo;.
          </p>
        </div>
        <button type="button" onClick={onDemoBooking} className="text-xs font-semibold text-[#216756] underline">
          Mở luồng đặt lịch mô phỏng
        </button>
      </header>
      <form
        className="flex flex-wrap gap-3 rounded-xl border border-[#DDF0E1] bg-white p-4"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          setBusy(true);
          setSearch({ ...draft, q: draft.q.trim() });
        }}
      >
        <label className="flex min-w-48 flex-1 flex-col gap-1 text-xs font-semibold text-slate-700">
          Tên, địa chỉ hoặc quận cũ
          <input value={draft.q} maxLength={120} onChange={(event) => update({ q: event.target.value })}
            placeholder="Ví dụ: Bệnh viện Quận 7, 215 Hồng Bàng" className="rounded-lg border border-slate-200 px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
          Chuyên khoa
          <select value={draft.specialty} onChange={(event) => update({ specialty: event.target.value })} className={selectCls}>
            <option value="">Tất cả chuyên khoa</option>
            {specialties.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
          Phường, xã
          <select value={draft.ward} onChange={(event) => update({ ward: event.target.value })} className={selectCls}>
            <option value="">Tất cả phường, xã</option>
            {wards.map((item) => <option key={item.name} value={item.name}>{item.name} ({item.facility_count})</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
          Tuyến
          <select value={draft.level} onChange={(event) => update({ level: event.target.value as CareLevel | '' })} className={selectCls}>
            <option value="">Tất cả tuyến</option>
            {(Object.keys(CARE_LEVEL_LABEL) as CareLevel[]).map((level) => (
              <option key={level} value={level}>{CARE_LEVEL_LABEL[level]}</option>
            ))}
          </select>
        </label>
        <button type="submit" className={btnPrimary + ' self-end'}>Tra cứu</button>
      </form>
      {error ? <ErrorNotice error={error} /> : null}
      {busy ? <Spinner label="Đang tải danh mục cơ sở y tế..." /> : !error && (
        results.length ? <div className="grid gap-3 lg:grid-cols-2">
          {results.map((facility) => <DirectoryCard key={facility.facility_id} facility={facility} />)}
        </div> : <p className="text-sm text-slate-600">Danh mục chưa có cơ sở khớp với điều kiện tìm kiếm.</p>
      )}
    </section>
  );
}
