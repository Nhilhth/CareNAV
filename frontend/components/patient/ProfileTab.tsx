'use client';

import React, { useEffect, useState } from 'react';
import { CHATBOT_NAME, CONSENT_LABEL, GENDER_LABEL, formatDate, formatDateTime } from './constants';
import * as api from './constants';
import { ErrorNotice, KV, Spinner, TabHeader, btnOutline, btnPrimary, inputCls, labelCls } from './AIDisclaimer';
import type { Consent, ConsentPurpose, DeletionTask, Me, PatientProfile, PatientProfilePatch } from './constants';

// Kiểu cũ trang cha đang dùng — giữ để không vỡ prop; được đồng bộ sau khi lưu hồ sơ
export interface ProfileData {
  fullName: string;
  phone: string;
  bhyt: string;
  address: string;
}

interface Props {
  profile?: ProfileData;
  setProfile?: React.Dispatch<React.SetStateAction<ProfileData>>;
}

type Section = 'profile' | 'consents' | 'security';

export default function ProfileTab({ setProfile }: Props) {
  const [section, setSection] = useState<Section>('profile');
  const [me, setMe] = useState<Me | null>(null);
  const [original, setOriginal] = useState<PatientProfile | null>(null);
  const [form, setForm] = useState<PatientProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Đồng ý dữ liệu
  const [consents, setConsents] = useState<Consent[]>([]);
  const [consentBusy, setConsentBusy] = useState<ConsentPurpose | null>(null);

  // Thời gian tự xóa hội thoại AI (lưu tạm trên trình duyệt; khi có backend lưu vào cài đặt tài khoản)
  const [retention, setRetention] = useState(30);
  const [retentionSaved, setRetentionSaved] = useState(false);
  useEffect(() => {
    try {
      const v = Number(localStorage.getItem('carenav.chatRetentionDays'));
      if (v > 0) setRetention(v);
    } catch {
      /* bỏ qua */
    }
  }, []);
  const saveRetention = (v: number) => {
    setRetention(v);
    try {
      localStorage.setItem('carenav.chatRetentionDays', String(v));
    } catch {
      /* bỏ qua */
    }
    setRetentionSaved(true);
    setTimeout(() => setRetentionSaved(false), 2000);
  };

  // Bảo mật & dữ liệu
  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [deletePw, setDeletePw] = useState('');
  const [chatTask, setChatTask] = useState<DeletionTask | null>(null);
  const [accountTask, setAccountTask] = useState<DeletionTask | null>(null);

  useEffect(() => {
    Promise.all([api.getMe(), api.getProfile(), api.getConsents()])
      .then(([m, p, c]) => {
        setMe(m.data);
        setOriginal(p.data);
        setForm(p.data);
        setConsents(c.data.items);
      })
      .catch(setError);
  }, []);

  const set = <K extends keyof PatientProfile>(k: K, v: PatientProfile[K]) => form && setForm({ ...form, [k]: v });

  // So sánh form với bản gốc → danh sách thay đổi + payload PATCH /me/profile
  // (dob, gender, cccd không cho sửa qua API này)
  const diff = () => {
    // dob, gender, cccd: API hiện tại (PATCH /me/profile) chưa nhận — backend cần bổ sung 3 trường này
    const patch: PatientProfilePatch & { dob?: string; gender?: PatientProfile['gender']; cccd?: string | null } = {};
    const changes: { label: string; from: string; to: string; verify?: string }[] = [];
    if (!form || !original) return { patch, changes };
    const show = (v: string | null | undefined) => (v && v.trim() ? v : '(trống)');
    if (form.full_name !== original.full_name) {
      patch.full_name = form.full_name;
      changes.push({ label: 'Họ và tên', from: original.full_name, to: show(form.full_name) });
    }
    if (form.dob !== original.dob) {
      patch.dob = form.dob;
      changes.push({ label: 'Ngày sinh', from: formatDate(original.dob), to: show(form.dob && formatDate(form.dob)), verify: 'Cơ sở y tế sẽ đối chiếu với CCCD khi bạn đến khám.' });
    }
    if (form.gender !== original.gender) {
      patch.gender = form.gender;
      changes.push({ label: 'Giới tính', from: GENDER_LABEL[original.gender], to: GENDER_LABEL[form.gender], verify: 'Cơ sở y tế sẽ đối chiếu với CCCD khi bạn đến khám.' });
    }
    if ((form.cccd ?? '') !== (original.cccd ?? '')) {
      patch.cccd = form.cccd || null;
      changes.push({ label: 'Số CCCD', from: show(original.cccd), to: show(form.cccd), verify: 'Cơ sở y tế sẽ đối chiếu với CCCD khi bạn đến khám.' });
    }
    if (form.phone !== original.phone) {
      patch.phone = form.phone;
      changes.push({ label: 'Số điện thoại', from: original.phone, to: show(form.phone), verify: 'Cần xác minh lại bằng mã OTP sau khi lưu.' });
    }
    if ((form.email ?? '') !== (original.email ?? '')) {
      patch.email = form.email ?? '';
      changes.push({ label: 'Email', from: show(original.email), to: show(form.email), verify: 'Cần xác minh lại bằng mã OTP sau khi lưu.' });
    }
    if (form.address !== original.address) {
      patch.address = form.address;
      changes.push({ label: 'Địa chỉ thường trú', from: original.address, to: show(form.address) });
    }
    const ec = (e: PatientProfile['emergency_contact']) => [e.name, e.phone, e.relationship].filter(Boolean).join(' · ') || '(trống)';
    if (JSON.stringify(form.emergency_contact) !== JSON.stringify(original.emergency_contact)) {
      patch.emergency_contact = form.emergency_contact;
      changes.push({ label: 'Người liên hệ khẩn cấp', from: ec(original.emergency_contact), to: ec(form.emergency_contact) });
    }
    const ins = (i: PatientProfile['insurance']) =>
      [i.card_number, i.registered_facility, i.expires_on && `HSD ${formatDate(i.expires_on)}`].filter(Boolean).join(' · ') || '(trống)';
    if (JSON.stringify(form.insurance) !== JSON.stringify(original.insurance)) {
      patch.insurance = {
        card_number: form.insurance.card_number || null,
        registered_facility: form.insurance.registered_facility || null,
        expires_on: form.insurance.expires_on || null,
      };
      changes.push({ label: 'Bảo hiểm y tế', from: ins(original.insurance), to: ins(form.insurance) });
    }
    return { patch, changes };
  };
  const { changes } = diff();
  const dirty = changes.length > 0;
  const invalid = !!form && ((!!form.cccd && form.cccd.length !== 12) || !form.dob);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const save = async () => {
    const { patch, changes: list } = diff();
    if (!list.length) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.updateProfile(patch);
      setOriginal(res.data);
      setForm(res.data);
      setConfirmOpen(false);
      setNotice(`Đã cập nhật ${list.map((c) => c.label.toLowerCase()).join(', ')} lúc ${formatDateTime(res.data.updated_at)}.`);
      setProfile?.({ fullName: res.data.full_name, phone: res.data.phone, bhyt: res.data.insurance.card_number ?? '', address: res.data.address });
    } catch (e) {
      setConfirmOpen(false);
      setError(e);
    } finally {
      setSaving(false);
    }
  };

  // POST /me/consents
  const toggleConsent = async (purpose: ConsentPurpose, granted: boolean) => {
    setConsentBusy(purpose);
    setError(null);
    try {
      await api.recordConsent({ purpose, granted, policy_version: api.POLICY_VERSION });
      setConsents((await api.getConsents()).data.items);
    } catch (e) {
      setError(e);
    } finally {
      setConsentBusy(null);
    }
  };

  // POST /auth/password/change
  const changePassword = async () => {
    setError(null);
    setNotice(null);
    if (pw.new_password !== pw.confirm) {
      setNotice('Mật khẩu xác nhận không khớp.');
      return;
    }
    try {
      const res = await api.changePassword({ current_password: pw.current_password, new_password: pw.new_password });
      setNotice(`Đổi mật khẩu thành công lúc ${formatDateTime(res.data.password_changed_at)}. Các phiên đăng nhập khác đã bị thu hồi.`);
      setPw({ current_password: '', new_password: '', confirm: '' });
      setMe(me && { ...me, must_change_password: res.data.must_change_password });
    } catch (e) {
      setError(e);
    }
  };

  // DELETE /me/chat-data
  const deleteChat = async () => {
    if (!window.confirm('Xóa bản nháp hội thoại trong phiên trình duyệt này?')) return;
    setError(null);
    try {
      setChatTask((await api.deleteChatData()).data);
    } catch (e) {
      setError(e);
    }
  };

  // DELETE /me/account
  const deleteAccount = async () => {
    if (!window.confirm('Xóa tài khoản? Dữ liệu ngoài hồ sơ sức khỏe sẽ bị xóa, hồ sơ sức khỏe được lưu giữ theo quy định.')) return;
    setError(null);
    try {
      setAccountTask((await api.deleteAccount({ password: deletePw })).data);
      setDeletePw('');
    } catch (e) {
      setError(e);
    }
  };

  if (!form || !me) {
    return <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#8FD7D2]/40">{error ? <ErrorNotice error={error} /> : <Spinner />}</div>;
  }

  const purposes: ConsentPurpose[] = ['PERSONAL_DATA', 'LOCATION', 'AI_CHAT_DATA'];

  return (
    <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#8FD7D2]/40 shadow-sm space-y-5">
      <TabHeader icon="👤" title="Quản lý thông tin cá nhân" subtitle="Định danh bệnh nhân, bảo hiểm y tế, quyền dữ liệu và bảo mật tài khoản" />

      {me.must_change_password && (
        <p className="text-xs p-2.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">Bạn cần đổi mật khẩu trước khi tiếp tục sử dụng.</p>
      )}

      <div className="flex flex-wrap rounded-lg border border-[#8FD7D2] overflow-hidden text-xs font-semibold w-fit max-w-full">
        {(
          [
            ['profile', 'Hồ sơ & BHYT'],
            ['consents', 'Quyền dữ liệu'],
            ['security', 'Bảo mật & xóa dữ liệu'],
          ] as const
        ).map(([s, label]) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setSection(s);
              setNotice(null);
              setError(null);
            }}
            className={`px-3.5 py-2 ${section === s ? 'bg-[#33B4AA] text-white' : 'bg-white text-[#1e4a3b]'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? <ErrorNotice error={error} onClose={() => setError(null)} /> : null}
      {notice && <p className="text-xs p-2.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">{notice}</p>}

      {/* ---------- Hồ sơ: GET/PATCH /me/profile ---------- */}
      {section === 'profile' && (
        <div className="space-y-5 text-sm">
          <fieldset className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            <legend className="text-xs font-bold text-[#33B4AA] uppercase tracking-wide mb-2">Thông tin cá nhân</legend>
            <div>
              <label className={labelCls}>Họ và tên</label>
              <input className={inputCls} value={form.full_name} onChange={(e) => set('full_name', e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Ngày sinh</label>
                <input type="date" max={new Date().toISOString().slice(0, 10)} className={inputCls} value={form.dob} onChange={(e) => set('dob', e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Giới tính</label>
                <select className={inputCls} value={form.gender} onChange={(e) => set('gender', e.target.value as PatientProfile['gender'])}>
                  {(Object.keys(GENDER_LABEL) as PatientProfile['gender'][]).map((g) => (
                    <option key={g} value={g}>
                      {GENDER_LABEL[g]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>Số CCCD</label>
              <input
                className={inputCls}
                inputMode="numeric"
                maxLength={12}
                placeholder="12 chữ số"
                value={form.cccd ?? ''}
                onChange={(e) => set('cccd', e.target.value.replace(/\D/g, '') || null)}
              />
              {form.cccd && form.cccd.length !== 12 && <p className="text-[10px] text-amber-700 mt-0.5">Số CCCD gồm đúng 12 chữ số.</p>}
            </div>
            <div>
              <label className={labelCls}>Số điện thoại</label>
              <input className={inputCls} value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Email</label>
              <input type="email" className={inputCls} value={form.email ?? ''} onChange={(e) => set('email', e.target.value || null)} />
            </div>
            <div>
              <label className={labelCls}>Địa chỉ thường trú</label>
              <input className={inputCls} value={form.address} onChange={(e) => set('address', e.target.value)} />
            </div>
          </fieldset>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-x-8 gap-y-5">
          <fieldset className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <legend className="text-xs font-bold text-[#33B4AA] uppercase tracking-wide mb-2">Bảo hiểm y tế</legend>
            <div>
              <label className={labelCls}>Mã thẻ BHYT</label>
              <input
                className={inputCls}
                placeholder="VD: SV4797912345678"
                value={form.insurance.card_number ?? ''}
                onChange={(e) => set('insurance', { ...form.insurance, card_number: e.target.value.toUpperCase() || null })}
              />
            </div>
            <div>
              <label className={labelCls}>Nơi đăng ký KCB ban đầu</label>
              <input
                className={inputCls}
                value={form.insurance.registered_facility ?? ''}
                onChange={(e) => set('insurance', { ...form.insurance, registered_facility: e.target.value || null })}
              />
            </div>
            <div>
              <label className={labelCls}>Hạn sử dụng</label>
              <input
                type="date"
                className={inputCls}
                value={form.insurance.expires_on ?? ''}
                onChange={(e) => set('insurance', { ...form.insurance, expires_on: e.target.value || null })}
              />
            </div>
          </fieldset>

          <fieldset className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <legend className="text-xs font-bold text-[#33B4AA] uppercase tracking-wide mb-2">Người liên hệ khẩn cấp</legend>
            <div>
              <label className={labelCls}>Họ tên</label>
              <input className={inputCls} value={form.emergency_contact.name} onChange={(e) => set('emergency_contact', { ...form.emergency_contact, name: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Số điện thoại</label>
              <input className={inputCls} value={form.emergency_contact.phone} onChange={(e) => set('emergency_contact', { ...form.emergency_contact, phone: e.target.value })} />
            </div>
            <div>
              <label className={labelCls}>Quan hệ</label>
              <input
                className={inputCls}
                value={form.emergency_contact.relationship}
                onChange={(e) => set('emergency_contact', { ...form.emergency_contact, relationship: e.target.value })}
              />
            </div>
          </fieldset>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <p className="text-xs font-bold text-slate-600 mb-1">Người giám hộ (bắt buộc với trẻ em chưa có CCCD)</p>
            {form.guardian ? (
              <>
                <KV label="Họ tên" value={form.guardian.full_name} />
                <KV label="Số điện thoại" value={form.guardian.phone} />
                <KV label="Quan hệ" value={form.guardian.relationship} />
                <KV label="CCCD" value={form.guardian.cccd} />
              </>
            ) : (
              <p className="text-xs text-slate-400">Không áp dụng.</p>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[10px] text-slate-400">
              {dirty ? `Bạn đã sửa ${changes.length} mục, chưa lưu.` : `Cập nhật lần cuối ${formatDateTime(form.updated_at)}`}
            </p>
            {dirty && (
              <div className="flex gap-2">
                <button type="button" className={btnOutline} onClick={() => setForm(original)}>
                  Hoàn tác
                </button>
                <button type="button" disabled={saving || invalid} onClick={() => setConfirmOpen(true)} className={btnPrimary}>
                  Lưu thay đổi
                </button>
              </div>
            )}
          </div>

          {/* Hộp xác nhận: liệt kê từng trường thay đổi (cũ → mới) */}
          {confirmOpen && (
            <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => !saving && setConfirmOpen(false)}>
              <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                <div>
                  <h3 className="font-bold text-slate-800">Xác nhận thay đổi thông tin</h3>
                  <p className="text-xs text-slate-500">Kiểm tra lại các mục dưới đây trước khi lưu.</p>
                </div>
                <ul className="space-y-2.5">
                  {changes.map((c) => (
                    <li key={c.label} className="text-xs rounded-lg border border-[#DDF0E1] p-3">
                      <p className="font-bold text-slate-700 mb-1">{c.label}</p>
                      <p className="text-slate-400 line-through break-words">{c.from}</p>
                      <p className="text-[#1e4a3b] font-semibold break-words">→ {c.to}</p>
                      {c.verify && <p className="text-[10px] text-amber-700 mt-1">{c.verify}</p>}
                    </li>
                  ))}
                </ul>
                <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
                  <button type="button" className={btnOutline} disabled={saving} onClick={() => setConfirmOpen(false)}>
                    Quay lại sửa
                  </button>
                  <button type="button" className={btnPrimary} disabled={saving} onClick={save}>
                    {saving ? 'Đang lưu...' : 'Xác nhận lưu'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------- Đồng ý dữ liệu: GET/POST /me/consents ---------- */}
      {section === 'consents' && (
        <div className="space-y-3">
          <p className="text-[11px] text-slate-500">Phiên bản điều khoản hiện hành: {api.POLICY_VERSION}</p>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {purposes.map((p) => {
            const c = consents.find((x) => x.purpose === p);
            const granted = !!c?.granted;
            return (
              <div key={p} className="p-4 rounded-xl border border-[#DDF0E1] flex items-start justify-between gap-4">
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-slate-800 text-sm">{CONSENT_LABEL[p].title}</p>
                  <p className="text-slate-500">
                    {p === 'LOCATION' ? 'Dùng vị trí hiện tại làm điểm xuất phát khi chỉ đường tới cơ sở y tế.' : CONSENT_LABEL[p].desc}
                  </p>
                  {c && (
                    <p className="text-[10px] text-slate-400">
                      v{c.policy_version} · đồng ý {formatDateTime(c.granted_at)}
                      {c.withdrawn_at && ` · rút lại ${formatDateTime(c.withdrawn_at)}`}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={granted}
                  disabled={consentBusy === p}
                  onClick={() => toggleConsent(p, !granted)}
                  className={`w-11 h-6 rounded-full relative transition shrink-0 ${granted ? 'bg-[#33B4AA]' : 'bg-slate-300'}`}
                >
                  <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${granted ? 'left-[22px]' : 'left-0.5'}`} />
                </button>
              </div>
            );
          })}
          </div>
        </div>
      )}

      {/* ---------- Bảo mật & xóa dữ liệu ---------- */}
      {section === 'security' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 text-sm items-start">
          <div className="p-4 rounded-xl border border-[#DDF0E1] space-y-3">
            <p className="font-bold text-slate-800">Đổi mật khẩu</p>
            <div className="grid grid-cols-1 gap-2">
              <input type="password" className={inputCls} placeholder="Mật khẩu hiện tại" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} />
              <input type="password" className={inputCls} placeholder="Mật khẩu mới" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} />
              <input type="password" className={inputCls} placeholder="Nhập lại mật khẩu mới" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            </div>
            <p className="text-[10px] text-slate-400">Tối thiểu 8 ký tự, có chữ hoa, chữ số và ký tự đặc biệt.</p>
            <button type="button" disabled={!pw.current_password || !pw.new_password} onClick={changePassword} className={btnPrimary}>
              Đổi mật khẩu
            </button>
          </div>

          <div className="p-4 rounded-xl border border-[#DDF0E1] space-y-2">
            <p className="font-bold text-slate-800">Thời gian lưu hội thoại AI</p>
            <p className="text-xs text-slate-500">Nội dung trò chuyện với {CHATBOT_NAME} sẽ tự xóa sau khoảng thời gian bạn chọn.</p>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                [1, '1 ngày'],
                [7, '7 ngày'],
                [30, '30 ngày'],
                [90, '90 ngày'],
              ].map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => saveRetention(v as number)}
                  className={`text-xs py-2 rounded-lg border font-semibold ${
                    retention === v ? 'bg-[#33B4AA] text-white border-[#33B4AA]' : 'bg-white text-slate-600 border-[#DDF0E1] hover:border-[#33B4AA]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {retentionSaved && <p className="text-[11px] text-emerald-700">Đã lưu. Áp dụng cho các phiên trò chuyện mới.</p>}
          </div>

          <div className="p-4 rounded-xl border border-[#DDF0E1] space-y-2">
            <p className="font-bold text-slate-800">Xóa bản nháp hội thoại trong ứng dụng</p>
            <p className="text-xs text-slate-500">Thao tác này dọn dữ liệu hội thoại trong phiên trình duyệt. Workspace Dify quản lý bản hội thoại trên Dify.</p>
            <button type="button" onClick={deleteChat} className={btnOutline}>
              Xóa bản nháp hội thoại
            </button>
            {chatTask && (
              <div className="text-xs">
                <KV label="Trạng thái" value="Đang xử lý" />
                <KV label="Yêu cầu lúc" value={formatDateTime(chatTask.requested_at)} />
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl border border-red-200 bg-red-50/40 space-y-2">
            <p className="font-bold text-red-700">Xóa tài khoản</p>
            <p className="text-xs text-slate-600">Thông tin tài khoản và dữ liệu trò chuyện sẽ bị xóa. Hồ sơ sức khỏe vẫn được cơ sở y tế lưu giữ theo quy định.</p>
            <div className="flex gap-2">
              <input type="password" className={inputCls} placeholder="Nhập mật khẩu để xác nhận" value={deletePw} onChange={(e) => setDeletePw(e.target.value)} />
              <button
                type="button"
                disabled={!deletePw}
                onClick={deleteAccount}
                className="text-xs bg-red-600 hover:bg-red-700 disabled:bg-slate-300 text-white px-4 rounded-lg font-bold shrink-0"
              >
                Xóa tài khoản
              </button>
            </div>
            {accountTask && (
              <div className="text-xs">
                <KV label="Trạng thái" value="Đang xử lý" />
                <KV label="Dữ liệu được giữ lại" value={accountTask.retained_data?.map((d) => (d === 'health_records' ? 'Hồ sơ sức khỏe' : d)).join(', ')} />
                <KV label="Yêu cầu lúc" value={formatDateTime(accountTask.requested_at)} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}