'use client';

import React, { useEffect, useState } from 'react';
import { CONSENT_LABEL, GENDER_LABEL, formatDate, formatDateTime } from './constants';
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

  // PATCH /me/profile — chỉ gửi trường đã thay đổi (dob, gender, cccd không cho sửa qua API này)
  const save = async () => {
    if (!form || !original) return;
    const patch: PatientProfilePatch = {};
    (['full_name', 'phone', 'address'] as const).forEach((k) => {
      if (form[k] !== original[k]) patch[k] = form[k];
    });
    if ((form.email ?? '') !== (original.email ?? '')) patch.email = form.email ?? '';
    if (JSON.stringify(form.emergency_contact) !== JSON.stringify(original.emergency_contact)) patch.emergency_contact = form.emergency_contact;
    if (JSON.stringify(form.insurance) !== JSON.stringify(original.insurance)) {
      patch.insurance = {
        card_number: form.insurance.card_number || null,
        registered_facility: form.insurance.registered_facility || null,
        expires_on: form.insurance.expires_on || null,
      };
    }
    if (!Object.keys(patch).length) {
      setNotice('Không có thay đổi nào.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.updateProfile(patch);
      setOriginal(res.data);
      setForm(res.data);
      setNotice(`Đã cập nhật ${Object.keys(patch).join(', ')} lúc ${formatDateTime(res.data.updated_at)}.`);
      setProfile?.({ fullName: res.data.full_name, phone: res.data.phone, bhyt: res.data.insurance.card_number ?? '', address: res.data.address });
    } catch (e) {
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
    if (!window.confirm('Xóa toàn bộ nội dung hội thoại với chatbot (không ảnh hưởng hồ sơ sức khỏe)?')) return;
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
    return <div className="bg-white rounded-2xl p-6 border border-[#8FD7D2]/40">{error ? <ErrorNotice error={error} /> : <Spinner />}</div>;
  }

  const purposes: ConsentPurpose[] = ['PERSONAL_DATA', 'LOCATION', 'AI_CHAT_DATA'];

  return (
    <div className="bg-white rounded-2xl p-6 border border-[#8FD7D2]/40 shadow-sm space-y-5 max-w-3xl">
      <TabHeader icon="👤" title="Quản lý thông tin cá nhân" subtitle="Định danh bệnh nhân, bảo hiểm y tế, quyền dữ liệu và bảo mật tài khoản" />

      {me.must_change_password && (
        <p className="text-xs p-2.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">Bạn cần đổi mật khẩu trước khi tiếp tục sử dụng.</p>
      )}

      <div className="inline-flex rounded-lg border border-[#8FD7D2] overflow-hidden text-xs font-semibold">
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
          <fieldset className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <legend className="text-xs font-bold text-[#33B4AA] uppercase tracking-wide mb-2">Thông tin cá nhân</legend>
            <div>
              <label className={labelCls}>Họ và tên</label>
              <input className={inputCls} value={form.full_name} onChange={(e) => set('full_name', e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={labelCls}>Ngày sinh</label>
                <input className={inputCls} value={formatDate(form.dob)} disabled />
              </div>
              <div>
                <label className={labelCls}>Giới tính</label>
                <input className={inputCls} value={GENDER_LABEL[form.gender]} disabled />
              </div>
            </div>
            <div>
              <label className={labelCls}>Số CCCD</label>
              <input className={inputCls} value={form.cccd ?? 'Chưa có'} disabled />
              <p className="text-[10px] text-slate-400 mt-0.5">Ngày sinh, giới tính, CCCD được xác minh tại cơ sở, không tự sửa.</p>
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

          <div className="flex items-center justify-between gap-3">
            <p className="text-[10px] text-slate-400">
              patient_id <span className="font-mono">{form.patient_id}</span> · tạo {formatDateTime(form.created_at)} · cập nhật {formatDateTime(form.updated_at)}
            </p>
            <div className="flex gap-2">
              <button type="button" className={btnOutline} onClick={() => setForm(original)}>
                Hoàn tác
              </button>
              <button type="button" disabled={saving} onClick={save} className={btnPrimary}>
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Đồng ý dữ liệu: GET/POST /me/consents ---------- */}
      {section === 'consents' && (
        <div className="space-y-3">
          <p className="text-[11px] text-slate-500">Phiên bản điều khoản hiện hành: {api.POLICY_VERSION}</p>
          {purposes.map((p) => {
            const c = consents.find((x) => x.purpose === p);
            const granted = !!c?.granted;
            return (
              <div key={p} className="p-4 rounded-xl border border-[#DDF0E1] flex items-start justify-between gap-4">
                <div className="text-xs space-y-0.5">
                  <p className="font-bold text-slate-800 text-sm">{CONSENT_LABEL[p].title}</p>
                  <p className="text-slate-500">{CONSENT_LABEL[p].desc}</p>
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
      )}

      {/* ---------- Bảo mật & xóa dữ liệu ---------- */}
      {section === 'security' && (
        <div className="space-y-5 text-sm">
          <div className="p-4 rounded-xl border border-[#DDF0E1] space-y-3">
            <p className="font-bold text-slate-800">Đổi mật khẩu</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <input type="password" className={inputCls} placeholder="Mật khẩu hiện tại" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} />
              <input type="password" className={inputCls} placeholder="Mật khẩu mới" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} />
              <input type="password" className={inputCls} placeholder="Nhập lại mật khẩu mới" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            </div>
            <p className="text-[10px] text-slate-400">Tối thiểu 8 ký tự, có chữ hoa, chữ số và ký tự đặc biệt. (Mock: mật khẩu hiện tại là {api.MOCK_PASSWORD})</p>
            <button type="button" disabled={!pw.current_password || !pw.new_password} onClick={changePassword} className={btnPrimary}>
              Đổi mật khẩu
            </button>
          </div>

          <div className="p-4 rounded-xl border border-[#DDF0E1] space-y-2">
            <p className="font-bold text-slate-800">Xóa dữ liệu hội thoại AI</p>
            <p className="text-xs text-slate-500">Chỉ xóa nội dung trò chuyện; hồ sơ sức khỏe và lịch hẹn được giữ nguyên.</p>
            <button type="button" onClick={deleteChat} className={btnOutline}>
              Yêu cầu xóa hội thoại
            </button>
            {chatTask && (
              <div className="text-xs">
                <KV label="task_id" value={chatTask.task_id} mono />
                <KV label="Trạng thái" value={chatTask.status} />
                <KV label="Yêu cầu lúc" value={formatDateTime(chatTask.requested_at)} />
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl border border-red-200 bg-red-50/40 space-y-2">
            <p className="font-bold text-red-700">Xóa tài khoản</p>
            <p className="text-xs text-slate-600">Dữ liệu ngoài hồ sơ sức khỏe sẽ bị xóa (tác vụ nền). Hồ sơ sức khỏe được lưu giữ theo FR-6.10.</p>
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
                <KV label="task_id" value={accountTask.task_id} mono />
                <KV label="Trạng thái" value={accountTask.status} />
                <KV label="Dữ liệu được giữ lại" value={accountTask.retained_data?.join(', ')} />
                <KV label="Yêu cầu lúc" value={formatDateTime(accountTask.requested_at)} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}