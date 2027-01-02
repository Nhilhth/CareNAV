// =====================================================================
// constants.ts — CareNAV (giao diện bệnh nhân)
// Gồm 3 phần:
//   1. KIỂU DỮ LIỆU API (snake_case, bám theo file "Danh sách endpoints CareNAV.xlsx")
//   2. HẰNG SỐ, NHÃN HIỂN THỊ, HÀM ĐỊNH DẠNG, GOOGLE MAPS
//   3. MOCK API — dữ liệu giả lập khi chưa có backend
// =====================================================================

import { detectRedFlags, mergeAlerts, normalizeVi, redFlagLabel } from './redFlags';

/* ##################### 1. KIỂU DỮ LIỆU API ##################### */
/* ===================== Quy ước chung ===================== */
export interface ApiSuccess<T> {
  status: 'success';
  message: string;
  data: T;
}

export interface ApiErrorDetail {
  field: string;
  issue: string;
}

export interface ApiErrorBody {
  status: 'error';
  error: {
    code: string;
    message: string;
    details: ApiErrorDetail[];
    request_id: string;
  };
}

export interface PageMeta {
  page: number;
  page_size: number;
  total: number;
}

export interface Paged<T> {
  items: T[];
  meta: PageMeta;
}

export interface PageQuery {
  page?: number;
  page_size?: number;
  sort?: string;
}

export type ISODateTime = string; // ISO 8601, UTC
export type ISODate = string; // YYYY-MM-DD
export type UUID = string;

/* ===================== Xác thực / tài khoản ===================== */
export type Role = 'PATIENT' | 'NURSE' | 'DOCTOR' | 'PLANNER' | 'ADMIN';
export type AccountStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'LOCKED' | 'DEACTIVATED';

export interface FacilityRef {
  facility_id: UUID;
  name: string;
}

// GET /me
export interface Me {
  user_id: UUID;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: Role;
  facility: FacilityRef | null;
  permissions: string[];
  mfa_enabled: boolean;
  must_change_password: boolean;
  account_status: AccountStatus;
  created_at: ISODateTime;
}

// POST /auth/password/change
export interface PasswordChangeResult {
  password_changed_at: ISODateTime;
  must_change_password: boolean;
}

export type VerifyChannel = 'EMAIL' | 'SMS';

// POST /auth/register
export interface RegisterBody {
  full_name: string;
  email?: string;
  phone?: string;
  password: string;
  dob?: ISODate;
  gender?: Gender;
}
export interface RegisterResult {
  user_id: UUID;
  full_name: string;
  email: string | null; // đã che, vd n***@gmail.com
  phone: string | null; // đã che, vd 09****1234
  role: 'PATIENT';
  account_status: AccountStatus;
  verification_channels: VerifyChannel[];
  verification_expires_at: ISODateTime;
  created_at: ISODateTime;
}

// POST /auth/verify
export interface VerifyResult {
  user_id: UUID;
  account_status: AccountStatus;
  verified_channel: VerifyChannel;
  verified_at: ISODateTime;
}

// POST /auth/login
export interface AuthUser {
  user_id: UUID;
  full_name: string;
  role: Role;
  facility: FacilityRef | null;
  must_change_password: boolean;
}
export interface LoginResult {
  mfa_required: boolean;
  access_token: string | null;
  refresh_token: string | null;
  token_type: 'Bearer';
  expires_in: number | null;
  mfa_token: string | null;
  user: AuthUser;
}

// POST /auth/refresh
export interface RefreshResult {
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
  expires_in: number;
}

// POST /auth/password/forgot (202) · POST /auth/password/reset
export interface ForgotPasswordResult {
  code_expires_in: number;
}
export interface ResetPasswordResult {
  password_changed_at: ISODateTime;
}

// Phiên đăng nhập lưu phía trình duyệt
export interface AuthSession {
  access_token: string;
  refresh_token: string;
  expires_at: number; // epoch ms
  user: AuthUser;
}

/* ===================== Đồng ý & dữ liệu cá nhân ===================== */
export type ConsentPurpose = 'PERSONAL_DATA' | 'LOCATION' | 'AI_CHAT_DATA';

// GET /me/consents
export interface Consent {
  consent_id: UUID;
  purpose: ConsentPurpose;
  granted: boolean;
  policy_version: string;
  granted_at: ISODateTime;
  withdrawn_at: ISODateTime | null;
}

// POST /me/consents
export interface ConsentRecordResult {
  consent_id: UUID;
  purpose: ConsentPurpose;
  granted: boolean;
  policy_version: string;
  recorded_at: ISODateTime;
}

// DELETE /me/chat-data, DELETE /me/account (202)
export interface DeletionTask {
  task_id: UUID;
  status: 'QUEUED';
  requested_at: ISODateTime;
  retained_data?: string[]; // chỉ có ở DELETE /me/account
}

/* ===================== Hồ sơ bệnh nhân ===================== */
export type Gender = 'MALE' | 'FEMALE' | 'OTHER';

export interface EmergencyContact {
  name: string;
  phone: string;
  relationship: string;
}

export interface Guardian {
  full_name: string;
  phone: string;
  relationship: string;
  cccd: string | null;
}

export interface Insurance {
  card_number: string | null;
  registered_facility: string | null;
  expires_on: ISODate | null;
}

// GET/PATCH /me/profile
export interface PatientProfile {
  patient_id: UUID;
  full_name: string;
  dob: ISODate;
  gender: Gender;
  cccd: string | null;
  phone: string;
  email: string | null;
  address: string;
  emergency_contact: EmergencyContact;
  guardian: Guardian | null;
  insurance: Insurance;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export interface PatientProfilePatch {
  full_name?: string;
  phone?: string;
  email?: string;
  address?: string;
  emergency_contact?: EmergencyContact;
  insurance?: Insurance;
}

/* ===================== Danh mục ===================== */
export interface SpecialtyRef {
  specialty_id: UUID;
  name: string;
}

// GET /specialties
export interface Specialty extends SpecialtyRef {
  description: string | null;
  is_active: boolean;
}

export interface ClinicRoomRef {
  clinic_room_id: UUID;
  name: string;
  room_number: string;
  floor: string;
  specialty: SpecialtyRef;
}

// GET /clinic-rooms
export interface ClinicRoom extends ClinicRoomRef {
  daily_limit: number;
  accepting_patients: boolean;
  status: 'ACTIVE' | 'INACTIVE';
}

// GET /services
export interface Service {
  service_id: UUID;
  name: string;
  type: 'EXAMINATION' | 'PARACLINICAL';
  specialty: SpecialtyRef | null;
  price: number;
  is_active: boolean;
}

/* ===================== Cơ sở y tế ===================== */
export interface LatLng {
  lat: number;
  lng: number;
}

export interface OperatingHour {
  day_of_week: number; // 1-7 (1 = Thứ Hai)
  open: string; // HH:mm
  close: string; // HH:mm
}

export type OperatingStatus = 'ACTIVE' | 'SUSPENDED';

// GET /facilities (item)
export interface Facility {
  facility_id: UUID;
  name: string;
  address: string;
  location: LatLng;
  operating_hours: OperatingHour[];
  hotline: string | null;
  operating_status: OperatingStatus;
  reference_cost: { min: number; max: number };
}

// GET /facilities/{id}
export interface FacilityDetail extends Facility {
  specialties: SpecialtyRef[];
  clinic_rooms: (ClinicRoomRef & { accepting_patients: boolean })[];
}

/* ===================== Gợi ý / xếp hạng / bản đồ ===================== */
export interface Weights {
  expertise: number;
  distance: number;
  cost: number;
  wait_time: number;
}

export type ExcludeReason = 'NO_MATCHING_SPECIALTY' | 'SUSPENDED' | 'OVER_CAPACITY' | 'OUT_OF_RADIUS';

export interface RankedFacility {
  rank: number | null;
  facility_id: UUID;
  name: string;
  score: number;
  score_breakdown: Weights;
  distance_km: number | null;
  travel_time_min: number | null;
  next_available_slot: ISODateTime | null;
  reference_cost: number;
  address: string;
}

// POST /recommendations, GET /recommendations/{id}, PATCH .../weights
export interface Recommendation {
  recommendation_id: UUID;
  weights: Weights;
  excluded: { facility_id: UUID; reason: ExcludeReason }[];
  items: RankedFacility[];
}

export interface RecommendationRequest {
  specialty_ids: UUID[];
  location?: LatLng;
  address_text?: string;
  max_distance_km?: number;
  weights?: Weights;
}

// GET /recommendations/{id}/alternatives
export interface Alternatives {
  based_on_facility_id: UUID;
  reason: 'OVER_CAPACITY' | 'NO_SLOTS';
  items: RankedFacility[];
}

// GET /facilities/search
export interface FacilitySearchQuery extends PageQuery {
  q?: string;
  region?: string;
  specialty_id?: UUID;
  price_min?: number;
  price_max?: number;
  accepting?: boolean;
  lat?: number;
  lng?: number;
  sort?: 'distance' | 'cost' | 'earliest_slot';
}

// GET /maps/facilities (GeoJSON)
export interface FacilityFeature {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] }; // [lng, lat]
  properties: { facility_id: UUID; name: string; address: string; rank: number | null };
}

export interface FacilityFeatureCollection {
  type: 'FeatureCollection';
  features: FacilityFeature[];
}

// POST /facilities/compare
export interface FacilityCompareItem {
  facility_id: UUID;
  name: string;
  distance_km: number | null;
  travel_time_min: number | null;
  reference_cost: number;
  next_available_slot: ISODateTime | null;
  operating_hours: string;
  booking_url: string;
}

// GET /system/status
export type ServiceHealth = 'UP' | 'DEGRADED' | 'DOWN';
export interface SystemStatus {
  ai_service: { status: ServiceHealth; checked_at: ISODateTime };
  map_service: { status: ServiceHealth; checked_at: ISODateTime };
  manual_mode_recommended: boolean;
}

/* ===================== Đặt lịch ===================== */
export interface DoctorRef {
  staff_id: UUID;
  full_name: string;
  specialty: SpecialtyRef;
}

// GET /availability
export interface AvailabilityItem {
  doctor: DoctorRef;
  facility: FacilityRef;
  clinic_room: ClinicRoomRef;
  slots: { slot_time: ISODateTime; available: boolean; shift_id?: UUID }[];
}

export interface AvailabilityQuery {
  date: ISODate;
  doctor_id?: UUID;
  specialty_id?: UUID;
  facility_id?: UUID;
}

export type AppointmentStatus = 'BOOKED' | 'CHECKED_IN' | 'CANCELLED' | 'NO_SHOW' | 'SCHEDULED' | 'RESCHEDULED';

export interface Appointment {
  appointment_id: UUID;
  appointment_code: string;
  status: AppointmentStatus;
  slot_time: ISODateTime;
  clinic_id?: UUID;
  shift_id?: UUID;
  patient: { patient_id: UUID; full_name: string };
  doctor: DoctorRef;
  facility: FacilityRef;
  clinic_room: ClinicRoomRef;
  e_ticket: { qr_code: string; ticket_url: string };
  summary_attached: boolean;
  created_at: ISODateTime;
}

// GET /appointments/{id}
export interface AppointmentDetail extends Appointment {
  summary_shared: boolean;
  cancelled_reason: string | null;
}

export interface AppointmentCreate {
  doctor_id: UUID;
  slot_time: ISODateTime;
  summary_id?: UUID;
  clinic_id?: UUID;
  shift_id?: UUID;
  consent_to_share_summary?: boolean;
}

export interface AppointmentListQuery extends PageQuery {
  status?: AppointmentStatus;
  from?: ISODate;
  to?: ISODate;
}

export interface CancelResult {
  appointment_id: UUID;
  status: 'CANCELLED';
  cancelled_at: ISODateTime;
}

/* ===================== Hồ sơ sức khỏe ===================== */
export type EncounterStatus =
  | 'WAITING_RECEPTION'
  | 'WAITING_EXAM'
  | 'VITAL_SIGNS'
  | 'IN_EXAM'
  | 'WAITING_PARACLINICAL'
  | 'COMPLETED';

// GET /me/health-records (item)
export interface HealthRecordItem {
  encounter_id: UUID;
  visit_date: ISODate;
  facility: FacilityRef;
  doctor: { staff_id: UUID; full_name: string };
  diagnosis_summary: string | null;
  status: EncounterStatus;
}

export interface Diagnosis {
  primary: { icd10_code: string; name: string };
  secondary: { icd10_code: string; name: string }[];
  notes: string | null;
}

export interface PrescriptionItem {
  medication_id: UUID;
  name: string;
  dose: string;
  frequency: string;
  duration_days: number;
  quantity: number;
  instruction: string | null;
}

// GET /me/health-records/{encounter_id}
export interface HealthRecordDetail {
  encounter_id: UUID;
  visit_date: string;
  facility: FacilityRef;
  doctor: { staff_id: UUID; full_name: string };
  clinical_findings: string | null;
  diagnosis: Diagnosis | null;
  paraclinical_results: { service: string; result: string; performed_at: ISODateTime }[];
  prescriptions: { prescription_id: UUID; items: PrescriptionItem[] }[];
}

/* ===================== Phản hồi ===================== */
export type FeedbackCategory = 'STAFF_ATTITUDE' | 'WAITING_TIME' | 'FACILITY' | 'DOCTOR_EXPERTISE' | 'BOOKING_PROCESS';

export interface FeedbackCreate {
  encounter_id: UUID;
  rating: number; // 1-5
  comment?: string;
  categories?: FeedbackCategory[];
}

export interface FeedbackResult {
  feedback_id: UUID;
  encounter_id: UUID;
  rating: number;
  created_at: ISODateTime;
}

/* ===================== Chatbot ===================== */
export interface ChatSession {
  session_id: UUID;
  status: 'ACTIVE';
  disclaimer: string;
  created_at: ISODateTime;
  retention_expires_at: ISODateTime;
}

export interface SafetyAlert {
  level: 'URGENT' | 'WARNING';
  red_flags: string[]; // mã cờ đỏ, ví dụ chest_pain_radiating
  advice: string;
  raised_at: ISODateTime;
}

export interface Citation {
  doc_id: string;
  version: string;
  title: string;
  url?: string | null; // liên kết nguồn từ chân trang "Nguồn" của workflow NAVi v3.6.12
}

// Định hướng chuyên khoa do node 317 (P07.01) của workflow NAVi trả về
export interface ChatReferral {
  specialty_code: string;
  department: string;
  status: string;
  care_level: string;
  priority: string;
  facility_names: string[];
  workflow_version: string;
}

export type ChatMessageType = 'CLARIFYING_QUESTION' | 'ANSWER' | 'REFUSAL';

// SSE event "message"
export interface ChatAssistantMessage {
  message_id: UUID;
  type: ChatMessageType;
  content: string;
  socrates_missing: string[];
  citations: Citation[];
  disclaimer: string;
  extracted_symptoms?: ExtractedSymptoms | null;
  referral?: ChatReferral | null;
}

// SSE events của POST /chat/sessions/{id}/messages
export type ChatStreamEvent =
  | { event: 'token'; data: { delta: string } }
  | { event: 'safety_alert'; data: SafetyAlert }
  | { event: 'message'; data: ChatAssistantMessage }
  | { event: 'done'; data: { session_id: UUID; completed_at: ISODateTime } };

// GET /chat/sessions/{id}/messages (item)
export interface ChatHistoryMessage {
  message_id: UUID;
  role: 'USER' | 'ASSISTANT';
  type: ChatMessageType | null;
  content: string;
  citations: Citation[];
  safety_alert: SafetyAlert | null;
  created_at: ISODateTime;
}

export interface SymptomDetail {
  name: string;
  location: string | null;
  onset: string | null;
  duration: string | null;
  severity: string | null;
  frequency: string | null;
  aggravating_factors: string | null;
  relieving_factors: string | null;
}

// GET /chat/sessions/{id}/symptoms
export interface ExtractedSymptoms {
  session_id: UUID;
  chief_complaint: string | null;
  symptoms: SymptomDetail[];
  risk_factors: string[];
  relevant_history: string[];
  missing_information: string[];
  extracted_at: ISODateTime;
}

export type SummarySymptom = Omit<SymptomDetail, 'aggravating_factors' | 'relieving_factors'>;

export interface SummaryContent {
  chief_complaint: string;
  symptoms: SummarySymptom[];
  risk_factors: string[];
  relevant_history: string[];
}

// POST /chat/sessions/{id}/summary
export interface SymptomSummary {
  summary_id: UUID;
  status: 'DRAFT' | 'CONFIRMED';
  content: SummaryContent;
  safety_alerts: SafetyAlert[];
  disclaimer: string;
  created_at: ISODateTime;
}

// POST /chat/sessions/{id}/summary/confirm
export interface SummaryConfirmResult {
  summary_id: UUID;
  status: 'CONFIRMED';
  shared: boolean;
  confirmed_at: ISODateTime;
  shared_at: ISODateTime | null;
}

// POST /triage/specialty-suggestions
export interface SpecialtySuggestions {
  session_id: UUID;
  suggestions: { specialty_id: UUID; name: string; confidence: number; reason: string }[];
  disclaimer: string;
}

/* ##################### 2. HẰNG SỐ & TIỆN ÍCH ##################### */
// Tên trợ lý AI của CareNAV — đổi ở đây để cập nhật toàn bộ giao diện
export const CHATBOT_NAME = 'NAVi';
export const CHATBOT_TAGLINE = 'Trợ lý sức khỏe CareNAV';

// Khuyến cáo rủi ro y khoa — theo FR-3.5 / NFR-6.6 trong luận văn CareNAV
// (Khi có backend, ưu tiên hiển thị trường `disclaimer` do API trả về.)
export const AI_DISCLAIMER =
  `${CHATBOT_NAME} chỉ hỗ trợ sàng lọc ban đầu và định hướng chuyên khoa. Kết quả chỉ mang tính tham khảo, ` +
  'không thay thế chẩn đoán, kết luận chuyên môn hay quyết định điều trị của bác sĩ.';
export const AI_SUMMARY_STAMP =
  'Tổng hợp bởi CareNAV AI - Chỉ mang giá trị tham khảo, không phải chẩn đoán y khoa';

/* ===================== Nhãn hiển thị cho enum API ===================== */
export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, { text: string; className: string }> = {
  BOOKED: { text: 'Đã đặt', className: 'bg-[#DDF0E1] text-[#1e4a3b]' },
  CHECKED_IN: { text: 'Đã check-in', className: 'bg-sky-100 text-sky-800' },
  CANCELLED: { text: 'Đã hủy', className: 'bg-slate-100 text-slate-500' },
  NO_SHOW: { text: 'Không đến', className: 'bg-amber-100 text-amber-800' },
  SCHEDULED: { text: 'Đã lên lịch', className: 'bg-[#DDF0E1] text-[#1e4a3b]' },
  RESCHEDULED: { text: 'Đã đổi lịch', className: 'bg-sky-100 text-sky-800' },
};

export const ENCOUNTER_STATUS_LABEL: Record<EncounterStatus, string> = {
  WAITING_RECEPTION: 'Chờ tiếp nhận',
  WAITING_EXAM: 'Chờ khám',
  VITAL_SIGNS: 'Đang đo sinh hiệu',
  IN_EXAM: 'Đang khám',
  WAITING_PARACLINICAL: 'Chờ cận lâm sàng',
  COMPLETED: 'Hoàn tất',
};

export const GENDER_LABEL: Record<Gender, string> = { MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' };

export const ROLE_LABEL: Record<Role, string> = {
  PATIENT: 'Bệnh nhân',
  NURSE: 'Điều dưỡng',
  DOCTOR: 'Bác sĩ',
  PLANNER: 'Cán bộ KHTH',
  ADMIN: 'Quản trị viên',
};

export const CONSENT_LABEL: Record<ConsentPurpose, { title: string; desc: string }> = {
  PERSONAL_DATA: {
    title: 'Xử lý thông tin cá nhân',
    desc: 'Cho phép CareNAV lưu và xử lý thông tin định danh, bảo hiểm để đặt lịch và tạo phiếu khám.',
  },
  LOCATION: {
    title: 'Chia sẻ vị trí',
    desc: 'Dùng vị trí hiện tại để tính khoảng cách và gợi ý cơ sở y tế gần bạn.',
  },
  AI_CHAT_DATA: {
    title: `Dữ liệu hội thoại với ${CHATBOT_NAME}`,
    desc: 'Cho phép lưu nội dung trò chuyện để trích xuất triệu chứng và tạo bản tóm tắt.',
  },
};

export const EXCLUDE_REASON_LABEL: Record<ExcludeReason, string> = {
  NO_MATCHING_SPECIALTY: 'Không có chuyên khoa phù hợp',
  SUSPENDED: 'Cơ sở đang tạm ngưng',
  OVER_CAPACITY: 'Đang quá tải',
  OUT_OF_RADIUS: 'Ngoài bán kính tìm kiếm',
};

export const WEIGHT_LABEL: Record<keyof Weights, string> = {
  expertise: 'Chuyên môn',
  distance: 'Khoảng cách',
  cost: 'Chi phí',
  wait_time: 'Thời gian chờ',
};

export const FEEDBACK_CATEGORY_LABEL: Record<FeedbackCategory, string> = {
  STAFF_ATTITUDE: 'Thái độ nhân viên',
  WAITING_TIME: 'Thời gian chờ',
  FACILITY: 'Cơ sở vật chất',
  DOCTOR_EXPERTISE: 'Chuyên môn bác sĩ',
  BOOKING_PROCESS: 'Quy trình đặt lịch',
};

export const SOCRATES_LABEL: Record<string, string> = {
  chief_complaint: 'Lý do khám, triệu chứng chính',
  site: 'Vị trí',
  location: 'Vị trí',
  onset: 'Khởi phát',
  character: 'Tính chất',
  radiation: 'Lan tỏa',
  associations: 'Triệu chứng kèm',
  time_course: 'Diễn tiến',
  duration: 'Thời gian',
  exacerbating: 'Yếu tố tăng/giảm',
  severity: 'Mức độ',
  frequency: 'Tần suất',
};

export const SERVICE_HEALTH_LABEL: Record<ServiceHealth, { text: string; className: string }> = {
  UP: { text: 'Hoạt động', className: 'bg-emerald-100 text-emerald-700' },
  DEGRADED: { text: 'Chậm', className: 'bg-amber-100 text-amber-700' },
  DOWN: { text: 'Gián đoạn', className: 'bg-red-100 text-red-700' },
};

export const DAY_OF_WEEK_LABEL = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/* ===================== Định dạng (API trả UTC, hiển thị giờ VN) ===================== */
const TZ = 'Asia/Ho_Chi_Minh';

export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('vi-VN', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatTime(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('vi-VN', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
}

export function formatDate(isoOrDate: string | null | undefined) {
  if (!isoOrDate) return '—';
  // YYYY-MM-DD → hiển thị trực tiếp, tránh lệch múi giờ
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoOrDate);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return new Date(isoOrDate).toLocaleDateString('vi-VN', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatVND(n: number | null | undefined) {
  if (n == null) return '—';
  return n.toLocaleString('vi-VN') + ' ₫';
}

// Ngày hôm nay theo giờ VN, dạng YYYY-MM-DD
export function todayVN(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toLocaleDateString('en-CA', { timeZone: TZ });
}

// Ngày làm việc gần nhất (bỏ qua Chủ nhật) — dùng làm ngày mặc định khi đặt/đổi lịch
export function nextWorkingDayVN(offsetDays = 1) {
  let o = offsetDays;
  while (new Date(`${todayVN(o)}T12:00:00+07:00`).getUTCDay() === 0) o++;
  return todayVN(o);
}

/* ===================== Google Maps ===================== */
// Tạo link chỉ đường Google Maps (điểm xuất phát = vị trí hiện tại của người dùng)
export function googleMapsDirectionsUrl(destination: string) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=driving`;
}

// Tìm quanh vị trí hiện tại của người dùng (vd: bệnh viện cấp cứu gần đây)
export function googleMapsSearchUrl(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

// Link nhúng bản đồ qua Maps Embed API (miễn phí, không giới hạn lượt gọi)
// Key đặt trong .env.local: NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY=...
// Chưa có key thì tạm dùng link nhúng cũ (không chính thức) để dev vẫn xem được bản đồ
const GOOGLE_MAPS_EMBED_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY;

export function googleMapsEmbedUrl(query: string) {
  const q = encodeURIComponent(query);
  if (!GOOGLE_MAPS_EMBED_KEY) {
    return `https://www.google.com/maps?q=${q}&output=embed`;
  }
  return `https://www.google.com/maps/embed/v1/place?key=${GOOGLE_MAPS_EMBED_KEY}&q=${q}&language=vi&region=VN`;
}

/* ##################### 3. MOCK API ##################### */
// =====================================================================
// MOCK API CareNAV — dùng tạm khi chưa có backend.
// - Mỗi hàm tương ứng 1 endpoint trong file API_1.xlsx (ghi chú method + path ở trên hàm).
// - Trả về đúng khuôn dạng { status, message, data } và ném ApiError với
//   { status: 'error', error: { code, message, details, request_id } } như sheet "Quy ước chung".
// - Dữ liệu lưu trong bộ nhớ (reset khi reload trang).
// Khi có backend: giữ nguyên chữ ký hàm, thay thân hàm bằng fetch(`${API_BASE}/api/v1/...`).
//
// Kịch bản lỗi có thể thử trên UI:
// - MOCK_CONFIG.aiStatus = 'DOWN'      → chat/triage trả 503 AI_UNAVAILABLE
// - MOCK_CONFIG.mapStatus = 'DOWN'     → /maps/facilities trả 503 MAP_SERVICE_UNAVAILABLE
// - Đổi SĐT thành 0900000000           → PATCH /me/profile trả 409 CONTACT_ALREADY_USED
// - Mật khẩu hiện tại khác MOCK_PASSWORD → 422 INVALID_CURRENT_PASSWORD / INVALID_PASSWORD
// - Hủy/đổi lịch còn < CHANGE_LIMIT_HOURS giờ → 422 *_DEADLINE_PASSED
// =====================================================================


/* =====================================================================
 * Cấu hình mock & tiện ích chung
 * ===================================================================== */
export const MOCK_CONFIG = {
  latencyMs: 350,
  aiStatus: 'UP' as ServiceHealth,
  mapStatus: 'UP' as ServiceHealth,
};

export const MOCK_PASSWORD = 'Carenav@123';
export const POLICY_VERSION = '2026.10';
export const CHANGE_LIMIT_HOURS = 2; // thời hạn hủy/đổi lịch (GET /settings/operations)
export const CHAT_RETENTION_DAYS = 30;
// Tạm không dùng khoảng cách (chưa tích hợp dịch vụ bản đồ) → trọng số distance = 0
export const DEFAULT_WEIGHTS: Weights = { expertise: 0.5, distance: 0, cost: 0.2, wait_time: 0.3 };

export class ApiError extends Error {
  httpStatus: number;
  body: ApiErrorBody;
  constructor(httpStatus: number, body: ApiErrorBody) {
    super(body.error.message);
    this.httpStatus = httpStatus;
    this.body = body;
  }
  get code() {
    return this.body.error.code;
  }
  get details() {
    return this.body.error.details;
  }
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError;
}

// Thông điệp lỗi hiển thị cho người dùng
export function errorText(e: unknown) {
  if (isApiError(e)) return `${e.message} (${e.httpStatus} ${e.code})`;
  return 'Đã có lỗi xảy ra, vui lòng thử lại.';
}

function uuid() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const nowIso = () => new Date().toISOString();
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

async function ok<T>(data: T, message = 'OK'): Promise<ApiSuccess<T>> {
  await sleep(MOCK_CONFIG.latencyMs);
  return { status: 'success', message, data: clone(data) };
}

function fail(httpStatus: number, code: string, message: string, details: ApiErrorDetail[] = []): never {
  throw new ApiError(httpStatus, {
    status: 'error',
    error: { code, message, details, request_id: `req_${uuid().slice(0, 8)}` },
  });
}

async function failAsync(httpStatus: number, code: string, message: string, details: ApiErrorDetail[] = []): Promise<never> {
  await sleep(MOCK_CONFIG.latencyMs);
  return fail(httpStatus, code, message, details);
}

function paginate<T>(rows: T[], q: PageQuery = {}): Paged<T> {
  const page = q.page ?? 1;
  const page_size = q.page_size ?? 20;
  if (page < 1 || page_size < 1 || page_size > 100) {
    fail(400, 'VALIDATION_ERROR', 'Tham số phân trang không hợp lệ', [{ field: 'page_size', issue: 'OUT_OF_RANGE' }]);
  }
  return { items: rows.slice((page - 1) * page_size, page * page_size), meta: { page, page_size, total: rows.length } };
}

function sortBy<T>(rows: T[], sort: string | undefined, fallback: string): T[] {
  const s = sort || fallback;
  const desc = s.startsWith('-');
  const key = (desc ? s.slice(1) : s) as keyof T;
  return [...rows].sort((a, b) => {
    const av = a[key] as unknown as string | number;
    const bv = b[key] as unknown as string | number;
    if (av === bv) return 0;
    return (av > bv ? 1 : -1) * (desc ? -1 : 1);
  });
}

// Giờ VN (UTC+7) → ISO UTC
function vnToUtc(date: string, hhmm: string) {
  return new Date(`${date}T${hhmm}:00+07:00`).toISOString();
}

// Thứ trong tuần theo quy ước API: 1 = Thứ Hai ... 7 = Chủ Nhật
function dayOfWeek(date: string) {
  const d = new Date(`${date}T12:00:00+07:00`).getUTCDay();
  return d === 0 ? 7 : d;
}

function addDays(date: string, n: number) {
  const d = new Date(`${date}T12:00:00+07:00`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function nextWorkingDay(offset: number) {
  let d = todayVN(offset);
  while (dayOfWeek(d) === 7) d = addDays(d, 1);
  return d;
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function haversineKm(a: LatLng, b: LatLng) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/* =====================================================================
 * Dữ liệu mẫu (seed)
 * ===================================================================== */
const SPECIALTIES: Specialty[] = [
  { specialty_id: '1', name: 'Nội tổng quát', description: 'Khám, chẩn đoán và điều trị các bệnh lý nội khoa thông thường ở người lớn.', is_active: true },
  { specialty_id: '2', name: 'Tim mạch', description: 'Khám, chẩn đoán và theo dõi các bệnh lý tim mạch', is_active: true },
  { specialty_id: '3', name: 'Nhi khoa', description: 'Khám và chăm sóc sức khỏe trẻ em', is_active: true },
];
const LEGACY_SPECIALTY_IDS: Record<string, string> = {
  'sp-tieu-hoa': '1',
  'sp-noi-tq': '1',
  'sp-tim-mach': '2',
  'sp-noi-tiet': '1',
  'sp-tmh': '1',
  'sp-ho-hap': '1',
  'sp-than-kinh': '1',
  'sp-ctch': '1',
  'sp-cap-cuu': '1',
};
const databaseSpecialtyId = (id: string) => LEGACY_SPECIALTY_IDS[id] ?? id;
const spRef = (id: string) => {
  const s = SPECIALTIES.find((x) => x.specialty_id === databaseSpecialtyId(id))!;
  return { specialty_id: s.specialty_id, name: s.name };
};

interface FacilitySeed extends Facility {
  region: string;
  expertise: Record<string, number>; // điểm chuyên môn theo chuyên khoa (0-1)
  avg_wait_min: number;
}

const WEEKDAY_HOURS = (open: string, close: string, satClose: string) => [
  ...[1, 2, 3, 4, 5].map((d) => ({ day_of_week: d, open, close })),
  { day_of_week: 6, open, close: satClose },
];

const FACILITIES: FacilitySeed[] = [
  {
    facility_id: 'fac-dhyd',
    name: 'Bệnh viện Đại học Y Dược TP.HCM',
    address: '215 Hồng Bàng, Phường 11, Quận 5, TP.HCM',
    location: { lat: 10.7553, lng: 106.6633 },
    operating_hours: WEEKDAY_HOURS('06:30', '16:30', '11:30'),
    hotline: '028 0000 0001',
    operating_status: 'ACTIVE',
    reference_cost: { min: 150000, max: 500000 },
    region: 'Quận 5',
    expertise: { '1': 0.95, 'sp-tim-mach': 0.9, 'sp-noi-tq': 0.85, 'sp-noi-tiet': 0.85, 'sp-tmh': 0.8 },
    avg_wait_min: 75,
  },
  {
    facility_id: 'fac-cho-ray',
    name: 'Bệnh viện Chợ Rẫy',
    address: '201B Nguyễn Chí Thanh, Phường 12, Quận 5, TP.HCM',
    location: { lat: 10.7578, lng: 106.6594 },
    operating_hours: WEEKDAY_HOURS('07:00', '16:00', '11:30'),
    hotline: '028 0000 0002',
    operating_status: 'ACTIVE',
    reference_cost: { min: 100000, max: 450000 },
    region: 'Quận 5',
    expertise: { 'sp-cap-cuu': 0.98, 'sp-ctch': 0.95, '1': 0.9, 'sp-tim-mach': 0.88, 'sp-than-kinh': 0.9, 'sp-ho-hap': 0.85 },
    avg_wait_min: 110,
  },
  {
    facility_id: 'fac-gia-dinh',
    name: 'Bệnh viện Nhân dân Gia Định',
    address: '01 Nơ Trang Long, Phường 7, Quận Bình Thạnh, TP.HCM',
    location: { lat: 10.8037, lng: 106.702 },
    operating_hours: WEEKDAY_HOURS('07:00', '16:30', '11:30'),
    hotline: '028 0000 0003',
    operating_status: 'ACTIVE',
    reference_cost: { min: 120000, max: 400000 },
    region: 'Bình Thạnh',
    expertise: { 'sp-noi-tiet': 0.88, 'sp-ho-hap': 0.85, 'sp-than-kinh': 0.85, 'sp-noi-tq': 0.8, '1': 0.8, 'sp-tmh': 0.75, 'sp-ctch': 0.78 },
    avg_wait_min: 50,
  },
  {
    facility_id: 'fac-mau-thu-duc',
    name: 'Phòng khám Đa khoa Mẫu Thủ Đức (dữ liệu giả lập)',
    address: '12 Võ Văn Ngân, Phường Linh Chiểu, TP. Thủ Đức, TP.HCM',
    location: { lat: 10.85, lng: 106.77 },
    operating_hours: WEEKDAY_HOURS('07:30', '17:00', '12:00'),
    hotline: null,
    operating_status: 'SUSPENDED',
    reference_cost: { min: 100000, max: 250000 },
    region: 'Thủ Đức',
    expertise: { 'sp-noi-tq': 0.7, 'sp-tmh': 0.7 },
    avg_wait_min: 20,
  },
];

type Shift = 'AM' | 'PM';
const SHIFT_HOURS: Record<Shift, [string, string]> = { AM: ['07:30', '11:30'], PM: ['13:30', '16:30'] };

interface RoomSeed extends ClinicRoom {
  facility_id: string;
}
interface DoctorSeed {
  staff_id: string;
  full_name: string;
  specialty_id: string;
  facility_id: string;
  clinic_room_id: string;
  shift: Shift;
}

const ROOMS: RoomSeed[] = [];
const DOCTORS: DoctorSeed[] = [];

// [cơ sở, chuyên khoa, số phòng, tầng, giới hạn lượt/ngày, còn tiếp nhận, [bác sĩ, ca]...]
const ROOM_TABLE: [string, string, string, string, number, boolean, [string, Shift][]][] = [
  ['fac-dhyd', '1', 'B204', '2', 60, true, [['BS.CKII Nguyễn Minh Tuấn', 'AM'], ['BS.CKI Lê Hoàng Nam', 'PM']]],
  ['fac-dhyd', 'sp-tim-mach', 'A301', '3', 50, true, [['PGS.TS.BS Phạm Quốc Hùng', 'AM']]],
  ['fac-dhyd', 'sp-noi-tq', 'A105', '1', 80, true, [['ThS.BS Đỗ Thu Hà', 'AM'], ['BS Trịnh Văn Lộc', 'PM']]],
  ['fac-dhyd', 'sp-noi-tiet', 'A210', '2', 40, true, [['BS.CKI Hồ Ngọc Diệp', 'PM']]],
  ['fac-dhyd', 'sp-tmh', 'C102', '1', 45, true, [['BS.CKII Vũ Đức Anh', 'AM']]],
  ['fac-cho-ray', '1', 'K3-12', '3', 90, false, [['ThS.BS Trần Thị Bích Ngọc', 'AM']]],
  ['fac-cho-ray', 'sp-ctch', 'K1-05', '1', 70, true, [['BS.CKII Mai Thành Công', 'AM'], ['BS.CKI Lý Gia Bảo', 'PM']]],
  ['fac-cho-ray', 'sp-tim-mach', 'K4-02', '4', 60, true, [['TS.BS Huỳnh Kim Phượng', 'PM']]],
  ['fac-cho-ray', 'sp-than-kinh', 'K5-08', '5', 50, true, [['BS.CKII Châu Minh Khoa', 'AM']]],
  ['fac-cho-ray', 'sp-ho-hap', 'K2-09', '2', 55, true, [['BS.CKI Tôn Nữ Mai Anh', 'AM']]],
  ['fac-cho-ray', 'sp-cap-cuu', 'CC-01', 'Trệt', 999, true, [['BS Trực cấp cứu', 'AM']]],
  ['fac-gia-dinh', '1', 'P205', '2', 50, true, [['BS.CKI Phan Thanh Sơn', 'AM'], ['ThS.BS Ngô Mỹ Linh', 'PM']]],
  ['fac-gia-dinh', 'sp-noi-tiet', 'P110', '1', 40, true, [['BS.CKII Đặng Hữu Phước', 'AM']]],
  ['fac-gia-dinh', 'sp-ho-hap', 'P301', '3', 45, true, [['BS.CKI Lâm Bảo Trâm', 'PM']]],
  ['fac-gia-dinh', 'sp-than-kinh', 'P402', '4', 35, true, [['ThS.BS Kiều Văn Thịnh', 'AM']]],
  ['fac-gia-dinh', 'sp-noi-tq', 'P101', '1', 70, true, [['BS Quách Thị Hồng', 'AM']]],
  ['fac-gia-dinh', 'sp-tmh', 'P208', '2', 40, true, [['BS.CKI Võ Hoài Phong', 'PM']]],
  ['fac-gia-dinh', 'sp-ctch', 'P120', '1', 40, true, [['BS.CKI Tạ Minh Quân', 'AM']]],
  ['fac-mau-thu-duc', 'sp-noi-tq', '101', '1', 30, false, [['BS Mẫu Một', 'AM']]],
  ['fac-mau-thu-duc', 'sp-tmh', '102', '1', 20, false, [['BS Mẫu Hai', 'AM']]],
];

ROOM_TABLE.forEach(([facility_id, specialty_id, room_number, floor, daily_limit, accepting, doctors], i) => {
  const clinic_room_id = `room-${i + 1}`;
  ROOMS.push({
    clinic_room_id,
    facility_id,
    name: `Phòng khám ${spRef(specialty_id).name}`,
    room_number,
    floor,
    specialty: spRef(specialty_id),
    daily_limit,
    accepting_patients: accepting,
    status: 'ACTIVE',
  });
  doctors.forEach(([full_name, shift], j) => {
    DOCTORS.push({ staff_id: `dr-${i + 1}-${j + 1}`, full_name, specialty_id, facility_id, clinic_room_id, shift });
  });
});

const SERVICES: (Service & { facility_id: string })[] = [];
FACILITIES.forEach((f) => {
  Object.keys(f.expertise).forEach((sp, i) => {
    const price = f.reference_cost.min + ((hash(f.facility_id + sp) % 4) * 50000) + i * 10000;
    SERVICES.push({
      service_id: `svc-${f.facility_id}-${sp}`,
      facility_id: f.facility_id,
      name: `Khám ${spRef(sp).name}`,
      type: 'EXAMINATION',
      specialty: spRef(sp),
      price: Math.min(price, f.reference_cost.max),
      is_active: true,
    });
  });
  [
    ['Xét nghiệm công thức máu', 90000, null],
    ['Siêu âm bụng tổng quát', 180000, '1'],
    ['Nội soi dạ dày', 450000, '1'],
    ['Điện tâm đồ (ECG)', 80000, 'sp-tim-mach'],
  ].forEach(([name, price, sp], i) => {
    SERVICES.push({
      service_id: `svc-${f.facility_id}-cls-${i}`,
      facility_id: f.facility_id,
      name: name as string,
      type: 'PARACLINICAL',
      specialty: sp ? spRef(sp as string) : null,
      price: price as number,
      is_active: true,
    });
  });
});

const roomRef = (r: RoomSeed) => ({
  clinic_room_id: r.clinic_room_id,
  name: r.name,
  room_number: r.room_number,
  floor: r.floor,
  specialty: r.specialty,
});
const facRef = (id: string) => {
  const f = FACILITIES.find((x) => x.facility_id === id)!;
  return { facility_id: f.facility_id, name: f.name };
};
const doctorRef = (d: DoctorSeed): DoctorRef => ({ staff_id: d.staff_id, full_name: d.full_name, specialty: spRef(d.specialty_id) });
const toFacility = ({ region: _r, expertise: _e, avg_wait_min: _w, ...f }: FacilitySeed): Facility => f;

/* ---------- Tài khoản & hồ sơ ---------- */
const db = {
  me: {
    user_id: 'usr-7f3c2a10',
    full_name: 'Võ Nguyễn Tường Vi',
    email: 'tuongvi@example.com',
    phone: '0901234567',
    role: 'PATIENT',
    facility: null,
    permissions: ['chat:use', 'appointments:read', 'appointments:write', 'health_records:read', 'feedback:write'],
    mfa_enabled: false,
    must_change_password: false,
    account_status: 'ACTIVE',
    created_at: '2026-06-02T03:15:00.000Z',
  } as Me,
  profile: {
    patient_id: 'pat-7f3c2a10',
    full_name: 'Võ Nguyễn Tường Vi',
    dob: '2005-02-02',
    gender: 'FEMALE',
    cccd: '079303000000',
    phone: '0901234567',
    email: 'tuongvi@example.com',
    address: '268 Lý Thường Kiệt, Phường 14, Quận 10, TP.HCM',
    emergency_contact: { name: 'Võ Văn Minh', phone: '0912345678', relationship: 'Cha' },
    guardian: null,
    insurance: {
      card_number: 'SV4797912345678',
      registered_facility: 'Bệnh viện Đại học Y Dược TP.HCM',
      expires_on: '2026-12-31',
    },
    created_at: '2026-06-02T03:15:00.000Z',
    updated_at: '2026-10-01T08:00:00.000Z',
  } as PatientProfile,
  profileLocation: { lat: 10.7626, lng: 106.6602 } as LatLng, // giả lập geocode địa chỉ hồ sơ
  password: MOCK_PASSWORD,
  consents: [
    { consent_id: 'cs-1', purpose: 'PERSONAL_DATA', granted: true, policy_version: POLICY_VERSION, granted_at: '2026-06-02T03:16:00.000Z', withdrawn_at: null },
    { consent_id: 'cs-2', purpose: 'AI_CHAT_DATA', granted: true, policy_version: POLICY_VERSION, granted_at: '2026-06-02T03:16:00.000Z', withdrawn_at: null },
    { consent_id: 'cs-3', purpose: 'LOCATION', granted: false, policy_version: POLICY_VERSION, granted_at: '2026-06-02T03:16:00.000Z', withdrawn_at: '2026-07-10T02:00:00.000Z' },
  ] as Consent[],
  chatDeletion: null as DeletionTask | null,
  accountDeletion: null as DeletionTask | null,
  appointments: [] as (Appointment & { cancelled_reason: string | null })[],
  idempotency: new Map<string, Appointment>(),
  feedback: new Map<string, FeedbackResult>(),
  recommendations: new Map<string, Recommendation & { _req: RecommendationRequest; _origin: LatLng | null }>(),
  chats: new Map<
    string,
    {
      session: ChatSession;
      messages: ChatHistoryMessage[];
      alert: SafetyAlert | null;
      summary: SymptomSummary | null;
      confirm: SummaryConfirmResult | null;
      extractedSymptoms?: ExtractedSymptoms | null;
    }
  >(),
  // Trạng thái phía máy khách dùng chung giữa các tab (thật ra nên để trong React context/store)
  client: {
    lastSharedSummary: null as (SymptomSummary & SummaryConfirmResult) | null,
    lastSuggestedSpecialtyIds: [] as string[],
    lastSafetyAlert: null as SafetyAlert | null,
  },
};

/* ---------- Hồ sơ sức khỏe ---------- */
const HEALTH_RECORDS: HealthRecordDetail[] = [
  {
    encounter_id: 'enc-2026-0815',
    visit_date: '2026-08-15',
    facility: facRef('fac-dhyd'),
    doctor: { staff_id: 'dr-1-1', full_name: 'BS.CKII Nguyễn Minh Tuấn' },
    clinical_findings: 'Đau thượng vị âm ỉ 5 ngày, tăng sau ăn, ợ chua. Ấn đau nhẹ vùng thượng vị, không phản ứng thành bụng.',
    diagnosis: {
      primary: { icd10_code: 'K29.1', name: 'Viêm dạ dày cấp khác' },
      secondary: [{ icd10_code: 'K21.9', name: 'Bệnh trào ngược dạ dày - thực quản' }],
      notes: 'Tái khám sau 2 tuần hoặc sớm hơn nếu đau tăng, nôn ra máu, đi ngoài phân đen.',
    },
    paraclinical_results: [
      { service: 'Nội soi dạ dày', result: 'Niêm mạc hang vị sung huyết, không loét.', performed_at: '2026-08-15T02:40:00.000Z' },
      { service: 'Test H. pylori (CLO test)', result: 'Âm tính', performed_at: '2026-08-15T03:05:00.000Z' },
    ],
    prescriptions: [
      {
        prescription_id: 'rx-0815-1',
        items: [
          { medication_id: 'med-omeprazole-20', name: 'Omeprazole 20mg', dose: '1 viên', frequency: '1 lần/ngày', duration_days: 14, quantity: 14, instruction: 'Uống trước ăn sáng 30 phút' },
          { medication_id: 'med-gaviscon', name: 'Gaviscon (gói 10ml)', dose: '1 gói', frequency: '3 lần/ngày', duration_days: 7, quantity: 21, instruction: 'Uống sau bữa ăn' },
        ],
      },
    ],
  },
  {
    encounter_id: 'enc-2026-0502',
    visit_date: '2026-05-02',
    facility: facRef('fac-gia-dinh'),
    doctor: { staff_id: 'dr-17-1', full_name: 'BS.CKI Võ Hoài Phong' },
    clinical_findings: 'Đau rát họng 3 ngày, sốt nhẹ 37.8°C. Họng đỏ, amidan không mủ.',
    diagnosis: { primary: { icd10_code: 'J02.9', name: 'Viêm họng cấp, không đặc hiệu' }, secondary: [], notes: null },
    paraclinical_results: [],
    prescriptions: [
      {
        prescription_id: 'rx-0502-1',
        items: [
          { medication_id: 'med-paracetamol-500', name: 'Paracetamol 500mg', dose: '1 viên', frequency: 'Khi sốt > 38.5°C, cách 6 giờ', duration_days: 3, quantity: 6, instruction: null },
        ],
      },
    ],
  },
  {
    encounter_id: 'enc-today',
    visit_date: todayVN(),
    facility: facRef('fac-cho-ray'),
    doctor: { staff_id: 'dr-7-1', full_name: 'BS.CKII Mai Thành Công' },
    clinical_findings: null,
    diagnosis: null,
    paraclinical_results: [],
    prescriptions: [],
  },
];
const HEALTH_STATUS: Record<string, HealthRecordItem['status']> = {
  'enc-2026-0815': 'COMPLETED',
  'enc-2026-0502': 'COMPLETED',
  'enc-today': 'WAITING_PARACLINICAL',
};
db.feedback.set('enc-2026-0502', { feedback_id: 'fb-1', encounter_id: 'enc-2026-0502', rating: 4, created_at: '2026-05-02T09:00:00.000Z' });

/* ---------- Lịch hẹn mẫu ---------- */
function makeAppointment(doc: DoctorSeed, slot_time: string, extra: Partial<Appointment & { cancelled_reason: string | null }> = {}): Appointment & { cancelled_reason: string | null } {
  const id = uuid();
  const d = slot_time.slice(2, 10).replace(/-/g, '');
  const code = `CN-${d}-${String(1000 + (hash(id) % 9000))}`;
  const room = ROOMS.find((r) => r.clinic_room_id === doc.clinic_room_id)!;
  return {
    appointment_id: id,
    appointment_code: code,
    status: 'BOOKED',
    slot_time,
    patient: { patient_id: db.profile.patient_id, full_name: db.profile.full_name },
    doctor: doctorRef(doc),
    facility: facRef(doc.facility_id),
    clinic_room: roomRef(room),
    e_ticket: { qr_code: `CARENAV|APPT|${code}|${id}`, ticket_url: `/e-ticket/${id}` },
    summary_attached: false,
    created_at: nowIso(),
    cancelled_reason: null,
    ...extra,
  };
}

(() => {
  const docGD = DOCTORS.find((d) => d.facility_id === 'fac-gia-dinh' && d.specialty_id === '1')!;
  const docDH = DOCTORS.find((d) => d.facility_id === 'fac-dhyd' && d.specialty_id === 'sp-noi-tq')!;
  const docTMH = DOCTORS.find((d) => d.facility_id === 'fac-gia-dinh' && d.specialty_id === 'sp-tmh')!;
  db.appointments.push(
    makeAppointment(docGD, vnToUtc(nextWorkingDay(3), '08:30'), { summary_attached: true, created_at: '2026-11-18T10:20:00.000Z' }),
    makeAppointment(docDH, vnToUtc(nextWorkingDay(1), '09:00'), { created_at: '2026-11-20T01:00:00.000Z' }),
    makeAppointment(docTMH, vnToUtc('2026-10-28', '14:00'), {
      status: 'CANCELLED',
      cancelled_reason: 'Bận việc đột xuất',
      created_at: '2026-10-20T02:00:00.000Z',
    }),
    makeAppointment(docDH, vnToUtc('2026-09-10', '08:00'), { status: 'NO_SHOW', created_at: '2026-09-01T02:00:00.000Z' }),
  );
})();

/* ---------- Lịch trống ---------- */
function doctorSlots(doc: DoctorSeed, date: string) {
  const fac = FACILITIES.find((f) => f.facility_id === doc.facility_id)!;
  const room = ROOMS.find((r) => r.clinic_room_id === doc.clinic_room_id)!;
  const dow = dayOfWeek(date);
  if (dow === 7 || (dow === 6 && doc.shift === 'PM')) return [];
  const [start, end] = SHIFT_HOURS[doc.shift];
  const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const out: { slot_time: string; available: boolean }[] = [];
  for (let m = toMin(start); m + 30 <= toMin(end); m += 30) {
    const hhmm = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const slot_time = vnToUtc(date, hhmm);
    const booked = db.appointments.some(
      (a) => a.doctor.staff_id === doc.staff_id && a.slot_time === slot_time && (a.status === 'BOOKED' || a.status === 'CHECKED_IN'),
    );
    const available =
      fac.operating_status === 'ACTIVE' &&
      room.accepting_patients &&
      !booked &&
      new Date(slot_time).getTime() > Date.now() &&
      hash(doc.staff_id + slot_time) % 4 !== 0; // giả lập ~25% suất đã có người đặt
    out.push({ slot_time, available });
  }
  return out;
}

function nextAvailableSlot(facility_id: string, specialty_ids: string[]): string | null {
  const docs = DOCTORS.filter((d) => d.facility_id === facility_id && (specialty_ids.length === 0 || specialty_ids.includes(d.specialty_id)));
  for (let i = 0; i < 14; i++) {
    const date = todayVN(i);
    const slots = docs.flatMap((d) => doctorSlots(d, date)).filter((s) => s.available).map((s) => s.slot_time).sort();
    if (slots.length) return slots[0];
  }
  return null;
}

/* ---------- Chấm điểm cơ sở ---------- */
function examPrice(facility_id: string, specialty_ids: string[]) {
  const prices = SERVICES.filter(
    (s) => s.facility_id === facility_id && s.type === 'EXAMINATION' && s.specialty && (specialty_ids.length === 0 || specialty_ids.includes(s.specialty.specialty_id)),
  ).map((s) => s.price);
  return prices.length ? Math.min(...prices) : FACILITIES.find((f) => f.facility_id === facility_id)!.reference_cost.min;
}

function isOverCapacity(f: FacilitySeed, specialty_ids: string[]) {
  const rooms = ROOMS.filter((r) => r.facility_id === f.facility_id && (specialty_ids.length === 0 || specialty_ids.includes(r.specialty.specialty_id)));
  return rooms.length > 0 && rooms.every((r) => !r.accepting_patients);
}

// score_breakdown = phần đóng góp đã nhân trọng số → tổng các thành phần = score
function scoreFacility(f: FacilitySeed, specialty_ids: string[], weights: Weights, origin: LatLng | null, maxKm = 20): RankedFacility {
  const expertise = specialty_ids.length ? Math.max(0, ...specialty_ids.map((s) => f.expertise[s] ?? 0)) : 0.75;
  const distance_km = origin ? round(haversineKm(origin, f.location), 1) : null;
  const distanceScore = distance_km == null ? 0.5 : Math.max(0, 1 - distance_km / maxKm);
  const price = examPrice(f.facility_id, specialty_ids);
  const costScore = Math.min(1, Math.max(0, 1 - (price - 100000) / 400000));
  const waitScore = Math.min(1, Math.max(0, 1 - f.avg_wait_min / 150));
  const score_breakdown: Weights = {
    expertise: round(weights.expertise * expertise, 3),
    distance: round(weights.distance * distanceScore, 3),
    cost: round(weights.cost * costScore, 3),
    wait_time: round(weights.wait_time * waitScore, 3),
  };
  return {
    rank: null,
    facility_id: f.facility_id,
    name: f.name,
    score: round(score_breakdown.expertise + score_breakdown.distance + score_breakdown.cost + score_breakdown.wait_time, 3),
    score_breakdown,
    distance_km,
    travel_time_min: distance_km == null ? null : Math.round((distance_km / 20) * 60) + 5,
    next_available_slot: nextAvailableSlot(f.facility_id, specialty_ids),
    reference_cost: price,
    address: f.address,
  };
}

function weightsInvalid(w: Weights) {
  const vals = [w.expertise, w.distance, w.cost, w.wait_time];
  return vals.some((v) => typeof v !== 'number' || v < 0 || v > 1) || Math.abs(vals.reduce((a, b) => a + b, 0) - 1) > 0.01;
}
const invalidWeights = () =>
  failAsync(422, 'INVALID_WEIGHTS', 'Trọng số phải nằm trong [0, 1] và có tổng bằng 1', [{ field: 'weights', issue: 'INVALID_SUM' }]);

const DISTRICTS: [RegExp, LatLng][] = [
  [/quan 1\b|q1\b/, { lat: 10.7769, lng: 106.7009 }],
  [/quan 3|q3\b/, { lat: 10.7843, lng: 106.6844 }],
  [/quan 5|q5\b/, { lat: 10.7546, lng: 106.6631 }],
  [/quan 10|q10\b/, { lat: 10.7726, lng: 106.6679 }],
  [/binh thanh/, { lat: 10.8106, lng: 106.7091 }],
  [/thu duc/, { lat: 10.8494, lng: 106.7537 }],
  [/go vap/, { lat: 10.8387, lng: 106.6653 }],
  [/tan binh/, { lat: 10.8015, lng: 106.6526 }],
];
function geocode(text: string): LatLng | null {
  const n = normalizeVi(text);
  return DISTRICTS.find(([re]) => re.test(n))?.[1] ?? null;
}

function rankRecommendation(req: RecommendationRequest, weights: Weights, origin: LatLng | null) {
  const excluded: { facility_id: string; reason: ExcludeReason }[] = [];
  const items: RankedFacility[] = [];
  FACILITIES.forEach((f) => {
    if (!req.specialty_ids.some((s) => f.expertise[s] != null)) return excluded.push({ facility_id: f.facility_id, reason: 'NO_MATCHING_SPECIALTY' });
    if (f.operating_status === 'SUSPENDED') return excluded.push({ facility_id: f.facility_id, reason: 'SUSPENDED' });
    if (isOverCapacity(f, req.specialty_ids)) return excluded.push({ facility_id: f.facility_id, reason: 'OVER_CAPACITY' });
    const r = scoreFacility(f, req.specialty_ids, weights, origin, req.max_distance_km ?? 20);
    if (req.max_distance_km != null && r.distance_km != null && r.distance_km > req.max_distance_km) {
      return excluded.push({ facility_id: f.facility_id, reason: 'OUT_OF_RADIUS' });
    }
    items.push(r);
  });
  items.sort((a, b) => b.score - a.score).forEach((it, i) => (it.rank = i + 1));
  return { excluded, items };
}

/* =====================================================================
 * NHÓM XÁC THỰC / TÀI KHOẢN
 * ===================================================================== */

/* ---------- Tài khoản giả lập & phiên đăng nhập (dùng chung cho mọi vai trò) ----------
 * - Bệnh nhân demo: 0901234567 hoặc tuongvi@example.com / MOCK_PASSWORD
 * - Nhân sự (Điều dưỡng, Bác sĩ, KHTH, Quản trị): xem MOCK_STAFF_LOGINS, luôn bật MFA (FR-6.5)
 *   → /auth/login trả mfa_required=true + mfa_token, sau đó gọi /auth/mfa/verify
 * - Tài khoản QTV ban đầu có must_change_password=true → bắt buộc đổi mật khẩu lần đầu
 * - Tài khoản đăng ký mới được lưu localStorage (carenav.mockAccounts) để reload không mất
 * - Mã OTP / mã đặt lại mật khẩu / mã MFA giả lập luôn là MOCK_OTP
 * - Sai mật khẩu LOGIN_MAX_FAILS lần liên tiếp → khóa tạm LOGIN_LOCK_MINUTES phút (403 ACCOUNT_LOCKED)
 * Khi có backend: lưu token như cũ, thay thân hàm bằng fetch tới /api/v1/auth/... */
export const MOCK_OTP = '123456';
export const OTP_TTL_SECONDS = 300;
export const LOGIN_MAX_FAILS = 5;
export const LOGIN_LOCK_MINUTES = 15;
const ACCESS_TTL_SECONDS = 3600;
const SESSION_KEY = 'carenav.session';
const ACCOUNTS_KEY = 'carenav.mockAccounts';
const PENDING_KEY = 'carenav.pendingVerification';
const SEED_STATE_KEY = 'carenav.mockSeedState';
const MFA_TTL_SECONDS = 300;
const MFA_MAX_FAILS = 5;

interface MockAccount {
  user_id: UUID;
  full_name: string;
  email: string | null;
  phone: string | null;
  password: string;
  dob: ISODate | null;
  gender: Gender | null;
  account_status: AccountStatus;
  created_at: ISODateTime;
  otp_expires_at: number | null;
  reset_expires_at: number | null;
  failed_logins: number;
  locked_until: number | null;
  role: Role;
  facility: FacilityRef | null;
  mfa_enabled: boolean;
  must_change_password: boolean;
  seed?: boolean; // tài khoản có sẵn (bệnh nhân demo, nhân sự) — không xóa được
}

const hasStorage = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

const DEMO_ACCOUNT: MockAccount = {
  user_id: db.me.user_id,
  full_name: db.me.full_name,
  email: db.me.email,
  phone: db.me.phone,
  password: MOCK_PASSWORD,
  dob: db.profile.dob,
  gender: db.profile.gender,
  account_status: 'ACTIVE',
  created_at: db.me.created_at,
  otp_expires_at: null,
  reset_expires_at: null,
  failed_logins: 0,
  locked_until: null,
  role: 'PATIENT',
  facility: null,
  mfa_enabled: false,
  must_change_password: false,
  seed: true,
};

// Nhân sự giả lập — tài khoản do KHTH / Quản trị viên cấp, không tự đăng ký
const STAFF_FACILITY: FacilityRef = { facility_id: FACILITIES[0].facility_id, name: FACILITIES[0].name };
const STAFF_DOCTOR = DOCTORS.find((d) => d.facility_id === STAFF_FACILITY.facility_id) ?? DOCTORS[0];
const staffSeed = (
  user_id: string,
  full_name: string,
  email: string,
  phone: string,
  password: string,
  role: Role,
  facility: FacilityRef | null,
  must_change_password = false,
): MockAccount => ({
  user_id,
  full_name,
  email,
  phone,
  password,
  dob: null,
  gender: null,
  account_status: 'ACTIVE',
  created_at: '2026-05-15T02:00:00.000Z',
  otp_expires_at: null,
  reset_expires_at: null,
  failed_logins: 0,
  locked_until: null,
  role,
  facility,
  mfa_enabled: true,
  must_change_password,
  seed: true,
});
const STAFF_ACCOUNTS: MockAccount[] = [
  staffSeed('usr-nurse-01', 'Nguyễn Thị Hạnh', 'dieuduong@carenav.vn', '0911000001', 'Staff@123', 'NURSE', STAFF_FACILITY),
  staffSeed(STAFF_DOCTOR.staff_id, STAFF_DOCTOR.full_name, 'bacsi@carenav.vn', '0911000002', 'Staff@123', 'DOCTOR', STAFF_FACILITY),
  staffSeed('usr-planner-01', 'Phạm Thu Trang', 'khth@carenav.vn', '0911000003', 'Staff@123', 'PLANNER', STAFF_FACILITY),
  staffSeed('usr-admin-01', 'Quản trị hệ thống', 'admin@carenav.vn', '0911000004', 'Admin@123', 'ADMIN', null, true),
];
// Thông tin đăng nhập hiển thị sẵn trên màn hình đăng nhập (chỉ có ở bản mock)
export const MOCK_DEMO_LOGINS: { role: Role; identifier: string; password: string }[] = [
  { role: 'PATIENT', identifier: '0901234567', password: MOCK_PASSWORD },
  ...STAFF_ACCOUNTS.map((a) => ({ role: a.role, identifier: a.email!, password: a.password })),
];

const ROLE_PERMISSIONS: Record<Role, string[]> = {
  PATIENT: ['chat:use', 'appointments:read', 'appointments:write', 'health_records:read', 'feedback:write'],
  NURSE: ['reception:write', 'queue:manage', 'vitals:write', 'encounters:read', 'shift_report:write'],
  DOCTOR: ['schedule:read', 'encounters:read', 'encounters:write', 'orders:write', 'prescriptions:write'],
  PLANNER: ['staff:manage', 'catalog:manage', 'facility:manage', 'shifts:manage', 'reports:read', 'feedback:read'],
  ADMIN: ['accounts:manage', 'hospitals:manage', 'audit:read', 'settings:manage'],
};

// Trạng thái thay đổi được của tài khoản có sẵn (mật khẩu, khóa tạm...) → lưu localStorage
let seedStateLoaded = false;
function seedAccounts(): MockAccount[] {
  const seeds = [DEMO_ACCOUNT, ...STAFF_ACCOUNTS];
  if (!seedStateLoaded && hasStorage()) {
    seedStateLoaded = true;
    try {
      const st = JSON.parse(localStorage.getItem(SEED_STATE_KEY) || '{}') as Record<string, Partial<MockAccount>>;
      seeds.forEach((a) => Object.assign(a, st[a.user_id] ?? {}));
    } catch {
      /* bỏ qua */
    }
  }
  return seeds;
}
function saveSeedState() {
  if (!hasStorage()) return;
  const st: Record<string, Partial<MockAccount>> = {};
  seedAccounts().forEach((a) => {
    st[a.user_id] = { password: a.password, must_change_password: a.must_change_password, failed_logins: a.failed_logins, locked_until: a.locked_until, reset_expires_at: a.reset_expires_at };
  });
  try {
    localStorage.setItem(SEED_STATE_KEY, JSON.stringify(st));
  } catch {
    /* bỏ qua */
  }
}
const DEMO_SNAPSHOT = { me: clone(db.me) };
let registered: MockAccount[] | null = null;

function loadAccounts(): MockAccount[] {
  if (registered) return registered;
  registered = [];
  if (hasStorage()) {
    try {
      registered = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '[]');
    } catch {
      registered = [];
    }
  }
  return registered!;
}
function saveAccounts() {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(loadAccounts()));
  } catch {
    /* bỏ qua khi trình duyệt chặn storage */
  }
}
const allAccounts = () => [...seedAccounts(), ...loadAccounts()];
// SĐT: bỏ khoảng trắng, dấu chấm, gạch nối; email: chỉ trim + chữ thường
const normalizeId = (s: string) => (s.includes('@') ? s.trim().toLowerCase() : s.replace(/[\s.-]/g, ''));
const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
const isPhone = (s: string) => /^0\d{9}$/.test(s.replace(/[\s.-]/g, ''));
function findAccount(identifier: string) {
  const id = normalizeId(identifier);
  return allAccounts().find((a) => (a.phone && normalizeId(a.phone) === id) || (a.email && normalizeId(a.email) === id));
}
const persist = (a: MockAccount) => {
  if (a.seed) saveSeedState();
  else saveAccounts();
};
const maskEmail = (e: string | null) => (e ? e.replace(/^(.)[^@]*(@.*)$/, '$1***$2') : null);
const maskPhone = (p: string | null) => (p ? `${p.slice(0, 2)}****${p.slice(-4)}` : null);

// Chính sách mật khẩu (dùng chung cho đăng ký, đổi & đặt lại mật khẩu)
export function passwordIssues(pw: string) {
  return {
    length: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    digit: /\d/.test(pw),
    special: /[^A-Za-z0-9]/.test(pw),
  };
}
const isWeak = (pw: string) => Object.values(passwordIssues(pw)).some((v) => !v);

// Đưa dữ liệu tài khoản đang đăng nhập vào GET /me, GET /me/profile, lịch hẹn...
// Dữ liệu của người dùng trước được cất lại để chuyển tài khoản qua lại không bị lẫn
const userData = new Map<string, { me: Me; profile: PatientProfile; appointments: typeof db.appointments }>();
function applyAccount(a: MockAccount) {
  db.password = a.password;
  if (db.me.user_id === a.user_id) {
    db.me.must_change_password = a.must_change_password;
    return;
  }
  userData.set(db.me.user_id, { me: db.me, profile: db.profile, appointments: db.appointments });
  db.chats.clear();
  const saved = userData.get(a.user_id);
  if (saved) {
    db.me = saved.me;
    db.profile = saved.profile;
    db.appointments = saved.appointments;
    return;
  }
  db.me = {
    ...clone(DEMO_SNAPSHOT.me),
    user_id: a.user_id,
    full_name: a.full_name,
    email: a.email,
    phone: a.phone,
    role: a.role,
    facility: a.facility,
    permissions: ROLE_PERMISSIONS[a.role],
    mfa_enabled: a.mfa_enabled,
    must_change_password: a.must_change_password,
    created_at: a.created_at,
  };
  db.profile = {
    patient_id: `pat-${a.user_id.slice(0, 8)}`,
    full_name: a.full_name,
    dob: a.dob ?? '',
    gender: a.gender ?? 'OTHER',
    cccd: null,
    phone: a.phone ?? '',
    email: a.email,
    address: '',
    emergency_contact: { name: '', phone: '', relationship: '' },
    guardian: null,
    insurance: { card_number: null, registered_facility: null, expires_on: null },
    created_at: a.created_at,
    updated_at: a.created_at,
  };
  db.appointments = [];
}
// Tài khoản mới chưa có lượt khám nào → hồ sơ sức khỏe trống
const isDemoUser = () => db.me.user_id === DEMO_ACCOUNT.user_id;

function readSession(): AuthSession | null {
  if (!hasStorage()) return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}
function writeSession(s: AuthSession, remember: boolean) {
  if (!hasStorage()) return;
  clearSession();
  (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(s));
}
function updateSessionUser(patch: Partial<AuthUser>) {
  if (!hasStorage()) return;
  const inLocal = localStorage.getItem(SESSION_KEY) !== null;
  const s = readSession();
  if (s) (inLocal ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify({ ...s, user: { ...s.user, ...patch } }));
}
function clearSession() {
  if (!hasStorage()) return;
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

// Phiên hiện tại (null nếu chưa đăng nhập hoặc refresh token đã bị thu hồi)
export function getSession(): AuthSession | null {
  const s = readSession();
  if (!s) return null;
  const acc = allAccounts().find((a) => a.user_id === s.user.user_id);
  if (!acc || acc.account_status !== 'ACTIVE') {
    clearSession();
    return null;
  }
  applyAccount(acc);
  return s;
}
export const isLoggedIn = () => getSession() !== null;

// Tài khoản vừa đăng ký nhưng chưa nhập OTP (để quay lại bước xác minh)
export function getPendingVerification(): { user_id: UUID; identifier: string; channels: VerifyChannel[] } | null {
  if (!hasStorage()) return null;
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) || 'null');
  } catch {
    return null;
  }
}
function setPendingVerification(v: { user_id: UUID; identifier: string; channels: VerifyChannel[] } | null) {
  if (!hasStorage()) return;
  if (v) localStorage.setItem(PENDING_KEY, JSON.stringify(v));
  else localStorage.removeItem(PENDING_KEY);
}

const token = (prefix: string) => `${prefix}.${uuid().replace(/-/g, '')}`;

// POST /auth/register (201)
export function register(body: RegisterBody) {
  const full_name = body.full_name?.trim() ?? '';
  const email = body.email?.trim() || null;
  const phone = body.phone?.replace(/[\s.-]/g, '') || null;
  if (!full_name) return failAsync(400, 'VALIDATION_ERROR', 'Vui lòng nhập họ và tên', [{ field: 'full_name', issue: 'MISSING_REQUIRED' }]);
  if (!email && !phone) {
    return failAsync(400, 'VALIDATION_ERROR', 'Cần ít nhất email hoặc số điện thoại để xác minh', [{ field: 'phone', issue: 'MISSING_REQUIRED' }]);
  }
  if (phone && !isPhone(phone)) return failAsync(400, 'VALIDATION_ERROR', 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0', [{ field: 'phone', issue: 'INVALID_FORMAT' }]);
  if (email && !isEmail(email)) return failAsync(400, 'VALIDATION_ERROR', 'Email không hợp lệ', [{ field: 'email', issue: 'INVALID_FORMAT' }]);
  if (!body.password) return failAsync(400, 'VALIDATION_ERROR', 'Vui lòng nhập mật khẩu', [{ field: 'password', issue: 'MISSING_REQUIRED' }]);
  if (isWeak(body.password)) {
    return failAsync(400, 'VALIDATION_ERROR', 'Mật khẩu cần ≥ 8 ký tự, có chữ hoa, chữ số và ký tự đặc biệt', [{ field: 'password', issue: 'TOO_WEAK' }]);
  }
  if (body.dob && (Number.isNaN(Date.parse(body.dob)) || body.dob > todayVN())) {
    return failAsync(400, 'VALIDATION_ERROR', 'Ngày sinh không hợp lệ', [{ field: 'dob', issue: 'OUT_OF_RANGE' }]);
  }
  const dupField = phone && findAccount(phone) ? 'phone' : email && findAccount(email) ? 'email' : null;
  if (dupField) {
    return failAsync(409, 'ACCOUNT_ALREADY_EXISTS', dupField === 'phone' ? 'Số điện thoại đã được đăng ký' : 'Email đã được đăng ký', [
      { field: dupField, issue: 'ALREADY_REGISTERED' },
    ]);
  }
  const acc: MockAccount = {
    user_id: uuid(),
    full_name,
    email,
    phone,
    password: body.password,
    dob: body.dob || null,
    gender: body.gender ?? null,
    account_status: 'PENDING_VERIFICATION',
    created_at: nowIso(),
    otp_expires_at: Date.now() + OTP_TTL_SECONDS * 1000,
    reset_expires_at: null,
    failed_logins: 0,
    locked_until: null,
    role: 'PATIENT',
    facility: null,
    mfa_enabled: false,
    must_change_password: false,
  };
  loadAccounts().push(acc);
  saveAccounts();
  const channels: VerifyChannel[] = [...(phone ? (['SMS'] as const) : []), ...(email ? (['EMAIL'] as const) : [])];
  setPendingVerification({ user_id: acc.user_id, identifier: phone ?? email!, channels });
  return ok<RegisterResult>(
    {
      user_id: acc.user_id,
      full_name,
      email: maskEmail(email),
      phone: maskPhone(phone),
      role: 'PATIENT',
      account_status: 'PENDING_VERIFICATION',
      verification_channels: channels,
      verification_expires_at: new Date(acc.otp_expires_at!).toISOString(),
      created_at: acc.created_at,
    },
    'Verification code sent',
  );
}

// POST /auth/verify
export function verifyAccount(body: { user_id: UUID; channel: VerifyChannel; code: string }) {
  if (!body.user_id) return failAsync(400, 'VALIDATION_ERROR', 'Thiếu mã tài khoản', [{ field: 'user_id', issue: 'MISSING_REQUIRED' }]);
  if (!/^\d{6}$/.test(body.code ?? '')) return failAsync(400, 'VALIDATION_ERROR', 'Mã xác minh gồm 6 chữ số', [{ field: 'code', issue: 'INVALID_FORMAT' }]);
  const acc = loadAccounts().find((a) => a.user_id === body.user_id);
  if (!acc) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy tài khoản');
  if (acc.account_status === 'ACTIVE') {
    setPendingVerification(null);
    return ok<VerifyResult>({ user_id: acc.user_id, account_status: 'ACTIVE', verified_channel: body.channel, verified_at: nowIso() }, 'Account verified');
  }
  if (body.code !== MOCK_OTP || !acc.otp_expires_at || acc.otp_expires_at < Date.now()) {
    return failAsync(422, 'INVALID_OR_EXPIRED_CODE', 'Mã xác minh không đúng hoặc đã hết hạn');
  }
  acc.account_status = 'ACTIVE';
  acc.otp_expires_at = null;
  saveAccounts();
  setPendingVerification(null);
  return ok<VerifyResult>({ user_id: acc.user_id, account_status: 'ACTIVE', verified_channel: body.channel, verified_at: nowIso() }, 'Account verified');
}

// Gửi lại mã OTP — CHƯA có trong danh sách API, đề xuất bổ sung POST /auth/verify/resend
export function resendVerification(body: { user_id: UUID; channel: VerifyChannel }) {
  const acc = loadAccounts().find((a) => a.user_id === body.user_id);
  if (!acc) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy tài khoản');
  acc.otp_expires_at = Date.now() + OTP_TTL_SECONDS * 1000;
  saveAccounts();
  return ok({ verification_expires_at: new Date(acc.otp_expires_at).toISOString() }, 'Verification code sent');
}

// POST /auth/login
export function login(body: { identifier: string; password: string }, remember = true) {
  const identifier = body.identifier?.trim() ?? '';
  if (!identifier) return failAsync(400, 'VALIDATION_ERROR', 'Vui lòng nhập email hoặc số điện thoại', [{ field: 'identifier', issue: 'MISSING_REQUIRED' }]);
  if (!isEmail(identifier) && !isPhone(identifier)) {
    return failAsync(400, 'VALIDATION_ERROR', 'Email hoặc số điện thoại không hợp lệ', [{ field: 'identifier', issue: 'INVALID_FORMAT' }]);
  }
  if (!body.password) return failAsync(400, 'VALIDATION_ERROR', 'Vui lòng nhập mật khẩu', [{ field: 'password', issue: 'MISSING_REQUIRED' }]);
  const acc = findAccount(identifier);
  // Không tiết lộ tài khoản có tồn tại hay không → luôn trả cùng một lỗi
  if (!acc) return failAsync(401, 'INVALID_CREDENTIALS', 'Tài khoản hoặc mật khẩu không đúng');
  if (acc.locked_until && acc.locked_until > Date.now()) {
    const mins = Math.ceil((acc.locked_until - Date.now()) / 60000);
    return failAsync(403, 'ACCOUNT_LOCKED', `Tài khoản tạm khóa do đăng nhập sai nhiều lần, thử lại sau ${mins} phút`, [{ field: 'identifier', issue: 'LOCKED' }]);
  }
  if (body.password !== acc.password) {
    acc.failed_logins += 1;
    if (acc.failed_logins >= LOGIN_MAX_FAILS) {
      acc.failed_logins = 0;
      acc.locked_until = Date.now() + LOGIN_LOCK_MINUTES * 60000;
      persist(acc);
      return failAsync(403, 'ACCOUNT_LOCKED', `Sai mật khẩu ${LOGIN_MAX_FAILS} lần, tài khoản bị khóa tạm ${LOGIN_LOCK_MINUTES} phút`, [{ field: 'identifier', issue: 'LOCKED' }]);
    }
    persist(acc);
    return failAsync(401, 'INVALID_CREDENTIALS', `Tài khoản hoặc mật khẩu không đúng (còn ${LOGIN_MAX_FAILS - acc.failed_logins} lần thử)`);
  }
  if (acc.account_status === 'PENDING_VERIFICATION') {
    return failAsync(403, 'ACCOUNT_LOCKED', 'Tài khoản chưa được xác minh', [{ field: 'identifier', issue: 'NOT_VERIFIED' }]);
  }
  if (acc.account_status !== 'ACTIVE') {
    return failAsync(403, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa hoặc vô hiệu hóa', [{ field: 'identifier', issue: 'DEACTIVATED' }]);
  }
  acc.failed_logins = 0;
  acc.locked_until = null;
  persist(acc);
  const user = authUserOf(acc);
  // Nhân sự y tế, KHTH, quản trị: chưa cấp token, yêu cầu bước xác thực thứ hai
  if (acc.mfa_enabled) {
    const mfa_token = token('mfa');
    mfaChallenges.set(mfa_token, { user_id: acc.user_id, expires_at: Date.now() + MFA_TTL_SECONDS * 1000, fails: 0, remember });
    return ok<LoginResult>(
      { mfa_required: true, access_token: null, refresh_token: null, token_type: 'Bearer', expires_in: null, mfa_token, user },
      'MFA required',
    );
  }
  return ok<LoginResult>({ mfa_required: false, ...issueSession(acc, remember), mfa_token: null, user }, 'Login successful');
}

const mfaChallenges = new Map<string, { user_id: UUID; expires_at: number; fails: number; remember: boolean }>();
const authUserOf = (a: MockAccount): AuthUser => ({
  user_id: a.user_id,
  full_name: a.full_name,
  role: a.role,
  facility: a.facility,
  must_change_password: a.must_change_password,
});
function issueSession(acc: MockAccount, remember: boolean) {
  applyAccount(acc);
  const access_token = token('at');
  const refresh_token = token('rt');
  writeSession({ access_token, refresh_token, expires_at: Date.now() + ACCESS_TTL_SECONDS * 1000, user: authUserOf(acc) }, remember);
  return { access_token, refresh_token, token_type: 'Bearer' as const, expires_in: ACCESS_TTL_SECONDS };
}

// POST /auth/mfa/verify
export function verifyMfa(body: { mfa_token: string; code: string }) {
  if (!body.mfa_token) return failAsync(400, 'VALIDATION_ERROR', 'Thiếu mfa_token', [{ field: 'mfa_token', issue: 'MISSING_REQUIRED' }]);
  if (!/^\d{6}$/.test(body.code ?? '')) return failAsync(400, 'VALIDATION_ERROR', 'Mã xác thực gồm 6 chữ số', [{ field: 'code', issue: 'INVALID_FORMAT' }]);
  const ch = mfaChallenges.get(body.mfa_token);
  if (!ch || ch.expires_at < Date.now()) {
    mfaChallenges.delete(body.mfa_token);
    return failAsync(401, 'MFA_INVALID', 'Phiên xác thực đã hết hạn, vui lòng đăng nhập lại');
  }
  if (ch.fails >= MFA_MAX_FAILS) {
    mfaChallenges.delete(body.mfa_token);
    return failAsync(429, 'RATE_LIMITED', 'Nhập sai mã quá nhiều lần, vui lòng đăng nhập lại', [{ field: 'retry_after_seconds', issue: '60' }]);
  }
  if (body.code !== MOCK_OTP) {
    ch.fails += 1;
    return failAsync(401, 'MFA_INVALID', `Mã xác thực không đúng (còn ${MFA_MAX_FAILS - ch.fails} lần thử)`);
  }
  mfaChallenges.delete(body.mfa_token);
  const acc = allAccounts().find((a) => a.user_id === ch.user_id)!;
  const tokens = issueSession(acc, ch.remember);
  return ok({ ...tokens, user: authUserOf(acc) }, 'Login successful');
}

// POST /auth/refresh
export function refreshToken(body: { refresh_token: string }) {
  const s = readSession();
  if (!body.refresh_token) return failAsync(400, 'VALIDATION_ERROR', 'Thiếu refresh token', [{ field: 'refresh_token', issue: 'MISSING_REQUIRED' }]);
  if (!s || s.refresh_token !== body.refresh_token) return failAsync(401, 'UNAUTHORIZED', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  const next = { ...s, access_token: token('at'), refresh_token: token('rt'), expires_at: Date.now() + ACCESS_TTL_SECONDS * 1000 };
  writeSession(next, localStorage.getItem(SESSION_KEY) !== null);
  return ok<RefreshResult>({ access_token: next.access_token, refresh_token: next.refresh_token, token_type: 'Bearer', expires_in: ACCESS_TTL_SECONDS }, 'Token refreshed');
}

// POST /auth/password/forgot (202) — luôn trả cùng một phản hồi để tránh dò tài khoản
export function forgotPassword(body: { identifier: string }) {
  const identifier = body.identifier?.trim() ?? '';
  if (!identifier) return failAsync(400, 'VALIDATION_ERROR', 'Vui lòng nhập email hoặc số điện thoại', [{ field: 'identifier', issue: 'MISSING_REQUIRED' }]);
  if (!isEmail(identifier) && !isPhone(identifier)) {
    return failAsync(400, 'VALIDATION_ERROR', 'Email hoặc số điện thoại không hợp lệ', [{ field: 'identifier', issue: 'INVALID_FORMAT' }]);
  }
  const acc = findAccount(identifier);
  if (acc && acc.account_status === 'ACTIVE') {
    acc.reset_expires_at = Date.now() + OTP_TTL_SECONDS * 1000;
    persist(acc);
  }
  return ok<ForgotPasswordResult>({ code_expires_in: OTP_TTL_SECONDS }, 'If the account exists, a reset code has been sent');
}

// POST /auth/password/reset
export function resetPassword(body: { identifier: string; code: string; new_password: string }) {
  if (!body.code) return failAsync(400, 'VALIDATION_ERROR', 'Vui lòng nhập mã đặt lại', [{ field: 'code', issue: 'MISSING_REQUIRED' }]);
  if (isWeak(body.new_password ?? '')) {
    return failAsync(400, 'VALIDATION_ERROR', 'Mật khẩu mới cần ≥ 8 ký tự, có chữ hoa, chữ số và ký tự đặc biệt', [{ field: 'new_password', issue: 'TOO_WEAK' }]);
  }
  const acc = findAccount(body.identifier ?? '');
  if (!acc || body.code !== MOCK_OTP || !acc.reset_expires_at || acc.reset_expires_at < Date.now()) {
    return failAsync(422, 'INVALID_OR_EXPIRED_CODE', 'Mã đặt lại không đúng hoặc đã hết hạn');
  }
  acc.password = body.new_password;
  if (acc.user_id === db.me.user_id) db.password = body.new_password;
  acc.reset_expires_at = null;
  acc.failed_logins = 0;
  acc.locked_until = null;
  persist(acc);
  clearSession(); // mọi phiên cũ bị thu hồi
  return ok<ResetPasswordResult>({ password_changed_at: nowIso() }, 'Password reset');
}

// GET /me
export function getMe() {
  if (hasStorage() && !getSession()) return failAsync(401, 'UNAUTHORIZED', 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  return ok(db.me);
}

// POST /auth/logout → 204 No Content (thu hồi refresh token, xóa phiên phía trình duyệt)
export async function logout(_refresh_token?: string): Promise<null> {
  await sleep(MOCK_CONFIG.latencyMs);
  clearSession();
  return null;
}

// POST /auth/password/change
export function changePassword(body: { current_password: string; new_password: string }) {
  const weak = body.new_password.length < 8 || !/[A-Z]/.test(body.new_password) || !/\d/.test(body.new_password) || !/[^A-Za-z0-9]/.test(body.new_password);
  if (!body.current_password || !body.new_password) {
    return failAsync(400, 'VALIDATION_ERROR', 'Thiếu trường bắt buộc', [{ field: !body.current_password ? 'current_password' : 'new_password', issue: 'MISSING_REQUIRED' }]);
  }
  if (weak) {
    return failAsync(400, 'VALIDATION_ERROR', 'Mật khẩu mới cần ≥ 8 ký tự, có chữ hoa, chữ số và ký tự đặc biệt', [{ field: 'new_password', issue: 'TOO_WEAK' }]);
  }
  if (body.current_password !== db.password) return failAsync(422, 'INVALID_CURRENT_PASSWORD', 'Mật khẩu hiện tại không đúng');
  db.password = body.new_password;
  const acc = allAccounts().find((a) => a.user_id === db.me.user_id);
  if (acc) {
    acc.password = body.new_password;
    acc.must_change_password = false;
    persist(acc);
  }
  db.me.must_change_password = false;
  updateSessionUser({ must_change_password: false });
  return ok<PasswordChangeResult>({ password_changed_at: nowIso(), must_change_password: false }, 'Password changed');
}

// GET /me/consents
export function getConsents() {
  return ok({ items: db.consents });
}

// POST /me/consents
export function recordConsent(body: { purpose: ConsentPurpose; granted: boolean; policy_version: string }) {
  if (!['PERSONAL_DATA', 'LOCATION', 'AI_CHAT_DATA'].includes(body.purpose)) {
    return failAsync(400, 'VALIDATION_ERROR', 'Mục đích không hợp lệ', [{ field: 'purpose', issue: 'INVALID_FORMAT' }]);
  }
  if (body.policy_version !== POLICY_VERSION) {
    return failAsync(422, 'POLICY_VERSION_OUTDATED', `Điều khoản đã được cập nhật lên phiên bản ${POLICY_VERSION}`);
  }
  const t = nowIso();
  const consent_id = uuid();
  const existing = db.consents.find((c) => c.purpose === body.purpose);
  const next: Consent = {
    consent_id,
    purpose: body.purpose,
    granted: body.granted,
    policy_version: body.policy_version,
    granted_at: body.granted ? t : existing?.granted_at ?? t,
    withdrawn_at: body.granted ? null : t,
  };
  db.consents = [...db.consents.filter((c) => c.purpose !== body.purpose), next];
  return ok<ConsentRecordResult>({ consent_id, purpose: body.purpose, granted: body.granted, policy_version: body.policy_version, recorded_at: t }, 'Consent recorded');
}

const hasConsent = (p: ConsentPurpose) => db.consents.some((c) => c.purpose === p && c.granted);

// DELETE /me/chat-data (202)
export function deleteChatData() {
  if (db.chatDeletion) return failAsync(409, 'DELETION_ALREADY_REQUESTED', 'Yêu cầu xóa dữ liệu hội thoại đã được ghi nhận trước đó');
  db.chatDeletion = { task_id: uuid(), status: 'QUEUED', requested_at: nowIso() };
  db.chats.clear();
  return ok(db.chatDeletion, 'Deletion request accepted');
}

// DELETE /me/account (202)
export function deleteAccount(body: { password: string }) {
  if (!body.password) return failAsync(400, 'VALIDATION_ERROR', 'Vui lòng nhập mật khẩu', [{ field: 'password', issue: 'MISSING_REQUIRED' }]);
  if (db.accountDeletion) return failAsync(409, 'DELETION_ALREADY_REQUESTED', 'Yêu cầu xóa tài khoản đã được ghi nhận trước đó');
  if (body.password !== db.password) return failAsync(422, 'INVALID_PASSWORD', 'Mật khẩu không đúng');
  db.accountDeletion = { task_id: uuid(), status: 'QUEUED', retained_data: ['health_records'], requested_at: nowIso() };
  return ok(db.accountDeletion, 'Account deletion accepted');
}

/* =====================================================================
 * NHÓM HỒ SƠ BỆNH NHÂN & DANH MỤC
 * ===================================================================== */

// GET /me/profile
export function getProfile() {
  return ok(db.profile);
}

// PATCH /me/profile
export function updateProfile(patch: PatientProfilePatch) {
  const details: ApiErrorDetail[] = [];
  const phone = patch.phone?.replace(/\s/g, '');
  if (patch.full_name !== undefined && patch.full_name.trim().length < 2) details.push({ field: 'full_name', issue: 'INVALID_FORMAT' });
  if (phone !== undefined && !/^0\d{9,10}$/.test(phone)) details.push({ field: 'phone', issue: 'INVALID_FORMAT' });
  if (patch.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patch.email)) details.push({ field: 'email', issue: 'INVALID_FORMAT' });
  if (patch.emergency_contact?.phone && !/^0\d{9,10}$/.test(patch.emergency_contact.phone.replace(/\s/g, ''))) {
    details.push({ field: 'emergency_contact.phone', issue: 'INVALID_FORMAT' });
  }
  if (patch.insurance?.card_number && !/^[A-Z]{2}\d{13}$/.test(patch.insurance.card_number)) {
    details.push({ field: 'insurance.card_number', issue: 'INVALID_FORMAT' });
  }
  if (details.length) return failAsync(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', details);
  if (phone === '0900000000') {
    return failAsync(409, 'CONTACT_ALREADY_USED', 'Số điện thoại đã được tài khoản khác sử dụng', [{ field: 'phone', issue: 'ALREADY_REGISTERED' }]);
  }
  db.profile = { ...db.profile, ...patch, ...(phone ? { phone } : {}), updated_at: nowIso() };
  if (patch.address) db.profileLocation = geocode(patch.address) ?? db.profileLocation;
  db.me = { ...db.me, full_name: db.profile.full_name, phone: db.profile.phone, email: db.profile.email };
  return ok(db.profile, 'Profile updated');
}

// GET /specialties (công khai)
export function getSpecialties(q: PageQuery & { q?: string; active?: boolean } = {}) {
  if (!useMockAppointments()) {
    const params = new URLSearchParams({
      page: String(q.page ?? 1),
      limit: String(q.page_size ?? 100),
      sort: 'name_asc',
    });
    if (q.q) params.set('keyword', q.q);
    return appointmentRequest<{
      items: Array<{
        specialtyId?: number;
        specialty_id?: number;
        name: string;
        description: string | null;
      }>;
      page: number;
      limit: number;
      totalElements?: number;
      total_elements?: number;
      totalPages?: number;
      total_pages?: number;
    }>('specialties?' + params)
      .then((response) => ({
        status: 'success',
        message: 'OK',
        data: {
          items: response.items.map((item) => ({
            specialty_id: String(item.specialtyId ?? item.specialty_id),
            name: item.name,
            description: item.description,
            is_active: true,
          })),
          meta: {
            page: response.page,
            page_size: response.limit,
            total: response.totalElements ?? response.total_elements ?? response.items.length,
          },
        },
      }))
      .catch(() => ok(
        paginate(SPECIALTIES.filter((item) => !q.q || normalizeVi(item.name).includes(normalizeVi(q.q))), q),
      ));
  }
  let rows = SPECIALTIES;
  if (q.q) rows = rows.filter((s) => normalizeVi(s.name).includes(normalizeVi(q.q!)));
  if (q.active != null) rows = rows.filter((s) => s.is_active === q.active);
  return ok(paginate(sortBy(rows, q.sort, 'name'), { ...q, page_size: q.page_size ?? 100 }));
}

// GET /clinic-rooms
export function getClinicRooms(q: PageQuery & { facility_id?: string; specialty_id?: string; status?: 'ACTIVE' | 'INACTIVE' } = {}) {
  const rows = ROOMS.filter(
    (r) =>
      (!q.facility_id || r.facility_id === q.facility_id) &&
      (!q.specialty_id || r.specialty.specialty_id === q.specialty_id) &&
      (!q.status || r.status === q.status),
  ).map(({ facility_id: _f, ...r }) => r);
  return ok(paginate(rows, q));
}

// GET /services (mock: thêm facility_id để lọc bảng giá theo cơ sở)
export function getServices(q: PageQuery & { specialty_id?: string; type?: 'EXAMINATION' | 'PARACLINICAL'; q?: string; facility_id?: string } = {}) {
  const rows = SERVICES.filter(
    (s) =>
      (!q.facility_id || s.facility_id === q.facility_id) &&
      (!q.specialty_id || s.specialty?.specialty_id === q.specialty_id) &&
      (!q.type || s.type === q.type) &&
      (!q.q || normalizeVi(s.name).includes(normalizeVi(q.q))),
  ).map(({ facility_id: _f, ...s }) => s);
  return ok(paginate(rows, { ...q, page_size: q.page_size ?? 100 }));
}

// GET /facilities (công khai)
export function getFacilities(q: PageQuery & { q?: string; region?: string; status?: 'ACTIVE' | 'SUSPENDED' } = {}) {
  const rows = FACILITIES.filter(
    (f) =>
      (!q.q || normalizeVi(f.name + ' ' + f.address).includes(normalizeVi(q.q))) &&
      (!q.region || normalizeVi(f.region).includes(normalizeVi(q.region))) &&
      (!q.status || f.operating_status === q.status),
  ).map(toFacility);
  return ok(paginate(rows, q));
}

// GET /facilities/{id} (công khai)
export function getFacility(id: string) {
  const f = FACILITIES.find((x) => x.facility_id === id);
  if (!f) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy cơ sở');
  const detail: FacilityDetail = {
    ...toFacility(f),
    specialties: Object.keys(f.expertise).map(spRef),
    clinic_rooms: ROOMS.filter((r) => r.facility_id === id).map((r) => ({ ...roomRef(r), accepting_patients: r.accepting_patients })),
  };
  return ok(detail);
}

/* =====================================================================
 * NHÓM ĐẶT LỊCH HẸN
 * ===================================================================== */

const useMockAppointments = () => process.env.NEXT_PUBLIC_USE_MOCK_APPOINTMENTS === 'true';

type BackendAvailabilitySlot = {
  shiftId: number;
  doctorId: number;
  doctorName: string;
  clinicId: number;
  clinicName: string;
  startsAt: string;
  endsAt: string;
  remainingSlots: number;
};

type BackendAppointment = {
  appointmentId: number;
  patientId: number;
  patientName: string;
  doctorId: number;
  doctorName: string;
  clinicId: number;
  clinicName: string;
  shiftId: number;
  appointmentAt: string;
  status: string;
  ticketCode: string;
  attachedSummaryId: number | null;
};

async function appointmentRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const accessToken = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  const response = await fetch('/api/v1/' + path, {
    ...init,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init.headers,
    },
  });
  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  if (!response.ok) {
    const error = (payload ?? {}) as {
      code?: string;
      message?: string;
      detail?: { code?: string; message?: string };
    };
    throw new ApiError(response.status, {
      status: 'error',
      error: {
        code: error.code ?? error.detail?.code ?? 'REQUEST_FAILED',
        message: error.message ?? error.detail?.message ?? 'Yêu cầu đặt lịch chưa được xử lý.',
        details: [],
        request_id: '',
      },
    });
  }
  return payload as T;
}

function normalizeAppointment(row: BackendAppointment): Appointment {
  const id = String(row.appointmentId);
  const status: AppointmentStatus = row.status === 'SCHEDULED' || row.status === 'RESCHEDULED'
    ? 'BOOKED'
    : row.status === 'COMPLETED'
      ? 'CHECKED_IN'
      : (row.status as AppointmentStatus);
  const specialty = { specialty_id: '', name: 'Chuyên khoa' };
  const room = {
    clinic_room_id: String(row.clinicId),
    name: row.clinicName,
    room_number: String(row.clinicId),
    floor: '',
    specialty,
  };
  return {
    appointment_id: id,
    appointment_code: row.ticketCode,
    status,
    slot_time: row.appointmentAt,
    clinic_id: String(row.clinicId),
    shift_id: String(row.shiftId),
    patient: { patient_id: String(row.patientId), full_name: row.patientName },
    doctor: {
      staff_id: String(row.doctorId),
      full_name: row.doctorName,
      specialty,
    },
    facility: { facility_id: String(row.clinicId), name: row.clinicName },
    clinic_room: room,
    e_ticket: {
      qr_code: row.ticketCode,
      ticket_url: `/appointments/${id}`,
    },
    summary_attached: row.attachedSummaryId != null,
    created_at: row.appointmentAt,
  };
}

// GET /availability
export function getAvailability(q: AvailabilityQuery) {
  if (!useMockAppointments()) {
    const params = new URLSearchParams({ date: q.date });
    if (q.doctor_id) params.set('doctorId', q.doctor_id);
    if (q.specialty_id) params.set('specialtyId', q.specialty_id);
    if (q.facility_id) params.set('facilityId', q.facility_id);
    return appointmentRequest<BackendAvailabilitySlot[]>('availability?' + params)
      .then((rows) => {
        const grouped = new Map<string, AvailabilityItem>();
        for (const row of rows) {
          const key = `${row.doctorId}:${row.clinicId}`;
          let item = grouped.get(key);
          if (!item) {
            const specialty = { specialty_id: String(q.specialty_id ?? ''), name: 'Chuyên khoa' };
            item = {
              doctor: { staff_id: String(row.doctorId), full_name: row.doctorName, specialty },
              facility: { facility_id: String(q.facility_id ?? row.clinicId), name: row.clinicName },
              clinic_room: {
                clinic_room_id: String(row.clinicId),
                name: row.clinicName,
                room_number: String(row.clinicId),
                floor: '',
                specialty,
              },
              slots: [],
            };
            grouped.set(key, item);
          }
          item.slots.push({
            slot_time: row.startsAt,
            available: row.remainingSlots > 0,
            shift_id: String(row.shiftId),
          });
        }
        return {
          status: 'success',
          message: 'OK',
          data: { items: [...grouped.values()] },
        } as ApiSuccess<{ items: AvailabilityItem[] }>;
      });
  }
  if (!q.date || !/^\d{4}-\d{2}-\d{2}$/.test(q.date)) {
    return failAsync(400, 'VALIDATION_ERROR', 'Thiếu hoặc sai định dạng ngày', [{ field: 'date', issue: q.date ? 'INVALID_FORMAT' : 'MISSING_REQUIRED' }]);
  }
  const items: AvailabilityItem[] = DOCTORS.filter(
    (d) =>
      (!q.doctor_id || d.staff_id === q.doctor_id) &&
      (!q.specialty_id || d.specialty_id === q.specialty_id) &&
      (!q.facility_id || d.facility_id === q.facility_id),
  )
    .map((d) => ({
      doctor: doctorRef(d),
      facility: facRef(d.facility_id),
      clinic_room: roomRef(ROOMS.find((r) => r.clinic_room_id === d.clinic_room_id)!),
      slots: doctorSlots(d, q.date),
    }))
    .filter((it) => it.slots.length > 0);
  return ok({ items });
}

// POST /appointments (header Idempotency-Key bắt buộc)
export function createAppointment(body: AppointmentCreate, idempotencyKey: string) {
  if (!useMockAppointments()) {
    return appointmentRequest<BackendAppointment>('appointments', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({
        doctorId: Number(body.doctor_id),
        clinicId: Number(body.clinic_id),
        shiftId: Number(body.shift_id),
        appointmentAt: body.slot_time,
        summaryId: body.summary_id ? Number(body.summary_id) : null,
        consentToShareSummary: body.consent_to_share_summary ?? false,
      }),
    }).then((row) => ({
      status: 'success',
      message: 'Appointment booked',
      data: normalizeAppointment(row),
    }));
  }
  if (!idempotencyKey) return failAsync(400, 'VALIDATION_ERROR', 'Thiếu Idempotency-Key', [{ field: 'Idempotency-Key', issue: 'MISSING_REQUIRED' }]);
  const replay = db.idempotency.get(idempotencyKey);
  if (replay) return ok(replay, 'Appointment booked');
  const missing = (['doctor_id', 'slot_time'] as const).filter((k) => !body[k]);
  if (missing.length) return failAsync(400, 'VALIDATION_ERROR', 'Thiếu trường bắt buộc', missing.map((field) => ({ field, issue: 'MISSING_REQUIRED' })));
  const doc = DOCTORS.find((d) => d.staff_id === body.doctor_id);
  if (!doc) return failAsync(400, 'VALIDATION_ERROR', 'Bác sĩ không tồn tại', [{ field: 'doctor_id', issue: 'INVALID_FORMAT' }]);
  const date = new Date(body.slot_time).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const slot = doctorSlots(doc, date).find((s) => s.slot_time === body.slot_time);
  if (!slot?.available) return failAsync(409, 'SLOT_UNAVAILABLE', 'Khung giờ đã có người đặt hoặc không còn trống');
  let summary_attached = false;
  if (body.summary_id) {
    const s = db.client.lastSharedSummary;
    if (!s || s.summary_id !== body.summary_id || !s.shared) {
      return failAsync(422, 'SUMMARY_NOT_SHAREABLE', 'Bản tóm tắt chưa được xác nhận hoặc chưa đồng ý chia sẻ');
    }
    summary_attached = true;
  }
  const appt = makeAppointment(doc, body.slot_time, { summary_attached });
  db.appointments.push(appt);
  const { cancelled_reason: _c, ...publicAppt } = appt;
  db.idempotency.set(idempotencyKey, publicAppt);
  return ok<Appointment>(publicAppt, 'Appointment booked');
}

// GET /appointments
export function getAppointments(q: AppointmentListQuery = {}) {
  if (!useMockAppointments()) {
    return appointmentRequest<BackendAppointment[]>('appointments')
      .then((rows) => {
        let items = rows.map(normalizeAppointment);
        const from = q.from;
        const to = q.to;
        if (q.status) items = items.filter((a) => a.status === q.status);
        if (from) items = items.filter((a) => a.slot_time >= vnToUtc(from, '00:00'));
        if (to) items = items.filter((a) => a.slot_time <= vnToUtc(to, '23:59'));
        items = sortBy(items, q.sort, '-slot_time');
        return {
          status: 'success',
          message: 'OK',
          data: paginate(items, q),
        } as ApiSuccess<Paged<Appointment>>;
      });
  }
  const rows = db.appointments
    .filter((a) => !q.status || a.status === q.status)
    .filter((a) => !q.from || a.slot_time >= vnToUtc(q.from, '00:00'))
    .filter((a) => !q.to || a.slot_time <= vnToUtc(q.to, '23:59'))
    .map(({ cancelled_reason: _c, ...a }) => a);
  return ok(paginate(sortBy(rows, q.sort, '-slot_time'), q));
}

// GET /appointments/{id}
export function getAppointment(id: string) {
  if (!useMockAppointments()) {
    return appointmentRequest<BackendAppointment>('appointments/' + encodeURIComponent(id))
      .then((row) => {
        const detail = normalizeAppointment(row) as AppointmentDetail;
        detail.summary_shared = detail.summary_attached;
        detail.cancelled_reason = detail.status === 'CANCELLED' ? null : null;
        return { status: 'success', message: 'OK', data: detail };
      });
  }
  const a = db.appointments.find((x) => x.appointment_id === id);
  if (!a) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy lịch hẹn');
  const detail: AppointmentDetail = { ...a, summary_shared: a.summary_attached };
  return ok(detail);
}

const withinChangeLimit = (slot_time: string) => new Date(slot_time).getTime() - Date.now() < CHANGE_LIMIT_HOURS * 3600000;

// POST /appointments/{id}/reschedule
export function rescheduleAppointment(id: string, body: {
  new_slot_time: string;
  new_doctor_id?: string;
  new_clinic_id?: string;
  new_shift_id?: string;
}) {
  if (!useMockAppointments()) {
    return appointmentRequest<BackendAppointment>(`appointments/${encodeURIComponent(id)}/reschedule`, {
      method: 'POST',
      body: JSON.stringify({
        doctorId: Number(body.new_doctor_id),
        clinicId: Number(body.new_clinic_id),
        shiftId: Number(body.new_shift_id),
        appointmentAt: body.new_slot_time,
      }),
    }).then((row) => ({
      status: 'success',
      message: 'Appointment rescheduled',
      data: normalizeAppointment(row),
    }));
  }
  const a = db.appointments.find((x) => x.appointment_id === id);
  if (!a) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy lịch hẹn');
  if (!body.new_slot_time) return failAsync(400, 'VALIDATION_ERROR', 'Thiếu khung giờ mới', [{ field: 'new_slot_time', issue: 'MISSING_REQUIRED' }]);
  if (a.status !== 'BOOKED') return failAsync(400, 'VALIDATION_ERROR', 'Chỉ đổi được lịch đang ở trạng thái BOOKED', [{ field: 'id', issue: 'NOT_RESCHEDULABLE' }]);
  if (withinChangeLimit(a.slot_time)) return failAsync(422, 'CHANGE_DEADLINE_PASSED', `Chỉ được đổi lịch trước giờ khám ít nhất ${CHANGE_LIMIT_HOURS} giờ`);
  const doc = DOCTORS.find((d) => d.staff_id === (body.new_doctor_id ?? a.doctor.staff_id));
  if (!doc) return failAsync(400, 'VALIDATION_ERROR', 'Bác sĩ không tồn tại', [{ field: 'new_doctor_id', issue: 'INVALID_FORMAT' }]);
  const date = new Date(body.new_slot_time).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  if (!doctorSlots(doc, date).find((s) => s.slot_time === body.new_slot_time)?.available) {
    return failAsync(409, 'SLOT_UNAVAILABLE', 'Khung giờ mới đã có người đặt');
  }
  const room = ROOMS.find((r) => r.clinic_room_id === doc.clinic_room_id)!;
  Object.assign(a, { slot_time: body.new_slot_time, doctor: doctorRef(doc), facility: facRef(doc.facility_id), clinic_room: roomRef(room) });
  const { cancelled_reason: _c, ...publicAppt } = a;
  return ok<Appointment>(publicAppt, 'Appointment rescheduled');
}

// POST /appointments/{id}/cancel
export function cancelAppointment(id: string, body: { reason?: string } = {}) {
  if (!useMockAppointments()) {
    return appointmentRequest<BackendAppointment>(`appointments/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: body.reason?.trim() || 'Người dùng tự hủy' }),
    }).then((row) => ({
      status: 'success',
      message: 'Appointment cancelled',
      data: {
        appointment_id: String(row.appointmentId),
        status: 'CANCELLED',
        cancelled_at: nowIso(),
      },
    }));
  }
  const a = db.appointments.find((x) => x.appointment_id === id);
  if (!a) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy lịch hẹn');
  if (body.reason && body.reason.length > 500) return failAsync(400, 'VALIDATION_ERROR', 'Lý do quá dài', [{ field: 'reason', issue: 'OUT_OF_RANGE' }]);
  if (a.status !== 'BOOKED') return failAsync(409, 'INVALID_STATE_TRANSITION', `Không thể hủy lịch đang ở trạng thái ${a.status}`);
  if (withinChangeLimit(a.slot_time)) return failAsync(422, 'CANCEL_DEADLINE_PASSED', `Chỉ được hủy lịch trước giờ khám ít nhất ${CHANGE_LIMIT_HOURS} giờ`);
  a.status = 'CANCELLED';
  a.cancelled_reason = body.reason ?? null;
  return ok<CancelResult>({ appointment_id: id, status: 'CANCELLED', cancelled_at: nowIso() }, 'Appointment cancelled');
}

/* =====================================================================
 * HỒ SƠ SỨC KHỎE & PHẢN HỒI
 * ===================================================================== */

// GET /me/health-records
export function getHealthRecords(q: PageQuery & { from?: string; to?: string } = {}) {
  const rows: HealthRecordItem[] = (isDemoUser() ? HEALTH_RECORDS : []).filter((r) => (!q.from || r.visit_date >= q.from) && (!q.to || r.visit_date <= q.to)).map((r) => ({
    encounter_id: r.encounter_id,
    visit_date: r.visit_date,
    facility: r.facility,
    doctor: r.doctor,
    diagnosis_summary: r.diagnosis ? `${r.diagnosis.primary.name} (${r.diagnosis.primary.icd10_code})` : null,
    status: HEALTH_STATUS[r.encounter_id],
  }));
  return ok(paginate(sortBy(rows, q.sort, '-visit_date'), q));
}

// GET /me/health-records/{encounter_id}
export function getHealthRecord(encounter_id: string) {
  const r = HEALTH_RECORDS.find((x) => x.encounter_id === encounter_id);
  if (!r) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy lượt khám');
  return ok(r);
}

// Tiện ích mock: lượt khám đã đánh giá chưa (thực tế nên trả kèm trong health-records)
export function hasFeedback(encounter_id: string) {
  return db.feedback.has(encounter_id);
}

// POST /feedback
export function submitFeedback(body: FeedbackCreate) {
  if (!body.encounter_id || !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
    return failAsync(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', [
      { field: !body.encounter_id ? 'encounter_id' : 'rating', issue: !body.encounter_id ? 'MISSING_REQUIRED' : 'OUT_OF_RANGE' },
    ]);
  }
  if (!HEALTH_RECORDS.some((r) => r.encounter_id === body.encounter_id)) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy lượt khám');
  if (db.feedback.has(body.encounter_id)) return failAsync(409, 'FEEDBACK_ALREADY_SUBMITTED', 'Bạn đã đánh giá lượt khám này');
  if (HEALTH_STATUS[body.encounter_id] !== 'COMPLETED') return failAsync(422, 'ENCOUNTER_NOT_COMPLETED', 'Lượt khám chưa hoàn tất, chưa thể đánh giá');
  const fb: FeedbackResult = { feedback_id: uuid(), encounter_id: body.encounter_id, rating: body.rating, created_at: nowIso() };
  db.feedback.set(body.encounter_id, fb);
  return ok(fb, 'Feedback submitted');
}

/* =====================================================================
 * NHÓM CHATBOT VÀ GỢI Ý CHUYÊN KHOA (FastAPI)
 * ===================================================================== */
const aiDown = () => MOCK_CONFIG.aiStatus === 'DOWN';

// POST /chat/sessions
export function createChatSession() {
  if (!hasConsent('AI_CHAT_DATA')) return failAsync(403, 'CONSENT_REQUIRED', 'Bạn cần đồng ý cho phép xử lý dữ liệu hội thoại trước khi trò chuyện');
  if (aiDown()) return failAsync(503, 'AI_UNAVAILABLE', 'Dịch vụ AI tạm thời không khả dụng');
  const t = new Date();
  const session: ChatSession = {
    session_id: uuid(),
    status: 'ACTIVE',
    disclaimer: AI_DISCLAIMER,
    created_at: t.toISOString(),
    retention_expires_at: new Date(t.getTime() + CHAT_RETENTION_DAYS * 86400000).toISOString(),
  };
  registerChatSession(session);
  return ok(session, 'Chat session created');
}

export function registerChatSession(session: ChatSession) {
  db.chats.set(session.session_id, { session, messages: [], alert: null, summary: null, confirm: null });
  db.chatDeletion = null;
}

/** Keep the editable summary in the browser, using the actual conversation turn. */
export function rememberChatTurn(sessionId: string, userId: string, content: string,
                                 reply: ChatAssistantMessage, alert: SafetyAlert | null) {
  const chat = getChat(sessionId);
  const time = nowIso();
  chat.messages.push(
    { message_id: userId, role: 'USER', type: null, content, citations: [], safety_alert: null, created_at: time },
    { message_id: reply.message_id, role: 'ASSISTANT', type: reply.type, content: reply.content,
      citations: reply.citations, safety_alert: alert, created_at: time },
  );
  if (reply.extracted_symptoms === null) {
    chat.extractedSymptoms = null;
    invalidateChatSummary(sessionId);
  } else if (reply.extracted_symptoms?.session_id === sessionId) {
    chat.extractedSymptoms = reply.extracted_symptoms;
  }
  if (alert) {
    chat.alert = mergeAlerts(chat.alert, alert);
    db.client.lastSafetyAlert = chat.alert;
  }
}

/* ---------- Trích xuất triệu chứng bằng luật (giả lập LLM) ---------- */
const SYMPTOM_RULES: { name: string; re: RegExp; sp: string }[] = [
  { name: 'Đau bụng', re: /dau bung|dau (vung )?(thuong vi|ha suon|quanh ron)/, sp: '1' },
  { name: 'Buồn nôn / nôn', re: /buon non|non oi|\bnon\b/, sp: '1' },
  { name: 'Ợ chua, nóng rát thượng vị', re: /o chua|o hoi|nong rat|rat (vung )?thuong vi/, sp: '1' },
  { name: 'Tiêu chảy', re: /tieu chay|di ngoai nhieu/, sp: '1' },
  { name: 'Đau / tức ngực', re: /dau nguc|tuc nguc|that nguc/, sp: 'sp-tim-mach' },
  { name: 'Hồi hộp, đánh trống ngực', re: /hoi hop|danh trong nguc/, sp: 'sp-tim-mach' },
  { name: 'Khó thở', re: /kho tho|hut hoi/, sp: 'sp-ho-hap' },
  { name: 'Ho', re: /\bho\b(?! ra mau)|ho khan|ho co dom/, sp: 'sp-ho-hap' },
  { name: 'Sốt', re: /\bsot\b/, sp: 'sp-noi-tq' },
  { name: 'Đau đầu', re: /dau dau/, sp: 'sp-than-kinh' },
  { name: 'Chóng mặt', re: /chong mat|hoa mat/, sp: 'sp-than-kinh' },
  { name: 'Đau họng', re: /dau hong|rat hong/, sp: 'sp-tmh' },
  { name: 'Nghẹt / sổ mũi', re: /nghet mui|so mui/, sp: 'sp-tmh' },
  { name: 'Đau lưng / khớp', re: /dau (lung|khop|vai|goi)/, sp: 'sp-ctch' },
  { name: 'Mất ngủ', re: /kho ngu|mat ngu/, sp: 'sp-noi-tq' },
];
const LOCATIONS: [RegExp, string][] = [
  [/ha suon phai/, 'Hạ sườn phải'],
  [/thuong vi/, 'Thượng vị'],
  [/quanh ron/, 'Quanh rốn'],
  [/nguc trai/, 'Ngực trái'],
  [/canh tay trai/, 'Ngực, lan ra cánh tay trái'],
  [/sau gay/, 'Sau gáy'],
  [/thai duong/, 'Thái dương'],
  [/that lung/, 'Thắt lưng'],
];
const SEVERITY: [RegExp, string][] = [
  [/(\d{1,2}) ?\/ ?10/, '$1/10'],
  [/du doi|rat dau|dau lam/, 'Dữ dội'],
  [/am i/, 'Âm ỉ'],
  [/\bnhe\b/, 'Nhẹ'],
  [/vua phai/, 'Vừa'],
];
const RISK: [RegExp, string][] = [
  [/hut thuoc/, 'Hút thuốc lá'],
  [/ruou|bia/, 'Uống rượu bia'],
  [/tieu duong|dai thao duong/, 'Đái tháo đường'],
  [/huyet ap cao|tang huyet ap/, 'Tăng huyết áp'],
  [/mang thai|co thai|co bau/, 'Đang mang thai'],
];
const HISTORY: [RegExp, string][] = [
  [/viem da day|dau da day/, 'Tiền sử viêm dạ dày'],
  [/soi mat/, 'Tiền sử sỏi mật'],
  [/hen suyen/, 'Tiền sử hen phế quản'],
  [/di ung/, 'Có tiền sử dị ứng'],
];

function pick(n: string, rules: [RegExp, string][]) {
  for (const [re, label] of rules) {
    const m = re.exec(n);
    if (m) return label.replace('$1', m[1] ?? '');
  }
  return null;
}

function extract(sessionId: string): ExtractedSymptoms {
  const chat = db.chats.get(sessionId)!;
  if (chat.extractedSymptoms !== undefined) {
    return chat.extractedSymptoms ?? {
      session_id: sessionId, chief_complaint: null, symptoms: [], risk_factors: [],
      relevant_history: [], missing_information: ['chief_complaint'], extracted_at: nowIso(),
    };
  }
  const text = chat.messages.filter((m) => m.role === 'USER').map((m) => m.content).join('. ');
  const n = normalizeVi(text);
  const num = /(\d+) ?(ngay|tuan|thang|gio)/.exec(n);
  const unit: Record<string, string> = { ngay: 'ngày', tuan: 'tuần', thang: 'tháng', gio: 'giờ' };
  const onset = /hom qua/.test(n)
    ? 'Từ hôm qua'
    : /sang nay/.test(n)
      ? 'Sáng nay'
      : /toi qua|dem qua/.test(n)
        ? 'Tối qua'
        : /dot ngot/.test(n)
          ? 'Đột ngột'
          : num
            ? `Khoảng ${num[1]} ${unit[num[2]]} trước`
            : null;
  const duration = num ? `${num[1]} ${unit[num[2]]}` : /hom qua/.test(n) ? '1 ngày' : null;
  const severity = pick(n, SEVERITY);
  const frequency = /lien tuc/.test(n) ? 'Liên tục' : /tung con|tung dot/.test(n) ? 'Từng cơn' : /thinh thoang/.test(n) ? 'Thỉnh thoảng' : null;
  const aggravating = /sau (khi )?an/.test(n) ? 'Sau khi ăn' : /van dong|gang suc/.test(n) ? 'Khi vận động' : /ve dem|ban dem/.test(n) ? 'Về đêm' : null;
  const relieving = /nghi ngoi/.test(n) ? 'Khi nghỉ ngơi' : /uong thuoc/.test(n) ? 'Sau khi uống thuốc' : null;
  const location = pick(n, LOCATIONS);

  const matched = SYMPTOM_RULES.filter((r) => r.re.test(n));
  const symptoms: SymptomDetail[] = matched.map((r, i) => ({
    name: r.name,
    location: i === 0 ? location : null,
    onset: i === 0 ? onset : null,
    duration: i === 0 ? duration : null,
    severity: i === 0 ? severity : null,
    frequency: i === 0 ? frequency : null,
    aggravating_factors: i === 0 ? aggravating : null,
    relieving_factors: i === 0 ? relieving : null,
  }));
  const first = symptoms[0];
  const missing = first
    ? (['onset', 'location', 'severity', 'duration'] as const).filter((k) => !first[k])
    : ['chief_complaint'];
  return {
    session_id: sessionId,
    chief_complaint: first ? `${first.name}${first.location ? ` (${first.location.toLowerCase()})` : ''}` : null,
    symptoms,
    risk_factors: RISK.filter(([re]) => re.test(n)).map(([, l]) => l),
    relevant_history: HISTORY.filter(([re]) => re.test(n)).map(([, l]) => l),
    missing_information: [...missing],
    extracted_at: nowIso(),
  };
}

const KB: Record<string, Citation> = {
  '1': { doc_id: 'KB-TH-012', version: 'v2', title: '[Tài liệu mẫu] Tiếp cận đau bụng ở người lớn' },
  'sp-tim-mach': { doc_id: 'KB-TM-004', version: 'v3', title: '[Tài liệu mẫu] Nhận diện đau ngực cấp' },
  'sp-ho-hap': { doc_id: 'KB-HH-007', version: 'v1', title: '[Tài liệu mẫu] Khó thở và ho kéo dài' },
  'sp-than-kinh': { doc_id: 'KB-TK-002', version: 'v1', title: '[Tài liệu mẫu] Đau đầu: dấu hiệu cảnh báo' },
  'sp-tmh': { doc_id: 'KB-TMH-003', version: 'v1', title: '[Tài liệu mẫu] Viêm họng cấp' },
  'sp-ctch': { doc_id: 'KB-CT-005', version: 'v1', title: '[Tài liệu mẫu] Đau cơ xương khớp' },
  'sp-noi-tq': { doc_id: 'KB-NT-001', version: 'v2', title: '[Tài liệu mẫu] Sốt ở người lớn' },
};

const QUESTION: Record<string, string> = {
  onset: 'triệu chứng bắt đầu từ khi nào',
  location: 'bạn đau/khó chịu ở vị trí nào',
  severity: 'mức độ khó chịu khoảng bao nhiêu trên thang 10',
  duration: 'tình trạng này kéo dài bao lâu rồi',
  chief_complaint: 'bạn đang gặp triệu chứng gì',
};

function buildReply(sessionId: string, content: string, alert: SafetyAlert | null): ChatAssistantMessage {
  const n = normalizeVi(content);
  const ex = extract(sessionId);
  const base = { message_id: uuid(), disclaimer: AI_DISCLAIMER };
  if (/ke don|lieu (dung|luong)|uong thuoc gi|thuoc nao|mua thuoc/.test(n)) {
    return {
      ...base,
      type: 'REFUSAL',
      content: 'Mình không thể kê đơn hay hướng dẫn liều dùng thuốc. Việc dùng thuốc cần bác sĩ thăm khám và chỉ định. Mình có thể giúp bạn tóm tắt triệu chứng và chọn chuyên khoa phù hợp để đặt lịch.',
      socrates_missing: [],
      citations: [],
    };
  }
  const firstSp = SYMPTOM_RULES.find((r) => ex.symptoms[0]?.name === r.name)?.sp;
  const citations = firstSp && KB[firstSp] ? [KB[firstSp]] : [];
  const urgentPrefix = alert?.level === 'URGENT' ? 'Trước hết, các dấu hiệu bạn mô tả có thể nguy hiểm — hãy gọi 115 hoặc đến cơ sở cấp cứu gần nhất ngay. ' : '';
  if (ex.missing_information.length >= 2 || !ex.symptoms.length) {
    const qs = ex.missing_information.slice(0, 2).map((k) => QUESTION[k] ?? k);
    return {
      ...base,
      type: 'CLARIFYING_QUESTION',
      content: `${urgentPrefix}Mình đã ghi nhận${ex.chief_complaint ? ` "${ex.chief_complaint}"` : ''}. Để định hướng chính xác hơn, bạn cho mình biết thêm: ${qs.join(' và ')}?`,
      socrates_missing: ex.missing_information.filter((k) => k !== 'chief_complaint'),
      citations,
    };
  }
  const spName = firstSp ? spRef(firstSp).name : 'Nội tổng quát';
  return {
    ...base,
    type: 'ANSWER',
    content: `${urgentPrefix}Cảm ơn bạn. Dựa trên mô tả (${ex.symptoms.map((s) => s.name.toLowerCase()).join(', ')}), các biểu hiện này liên quan nhiều đến chuyên khoa ${spName}. Bạn kiểm tra bản tóm tắt bên cạnh, sửa nếu cần rồi bấm "Xác nhận" trước khi chia sẻ cho bác sĩ.`,
    socrates_missing: ex.missing_information,
    citations,
  };
}

function getChat(id: string) {
  const chat = db.chats.get(id);
  if (!chat) fail(404, 'NOT_FOUND', 'Không tìm thấy phiên hội thoại');
  return chat!;
}

// POST /chat/sessions/{id}/messages — phản hồi SSE (token → safety_alert → message → done)
// Giả lập bằng async generator; backend thật dùng EventSource/fetch stream.
export async function* sendChatMessage(sessionId: string, body: { content: string; client_message_id?: string }): AsyncGenerator<ChatStreamEvent> {
  await sleep(150);
  const chat = getChat(sessionId);
  const content = body.content?.trim() ?? '';
  if (!content) fail(400, 'VALIDATION_ERROR', 'Nội dung tin nhắn trống', [{ field: 'content', issue: 'MISSING_REQUIRED' }]);
  if (content.length > 2000) fail(400, 'VALIDATION_ERROR', 'Tin nhắn tối đa 2000 ký tự', [{ field: 'content', issue: 'OUT_OF_RANGE' }]);
  if (/(http|www\.)|<script/i.test(content)) fail(422, 'MESSAGE_REJECTED', 'Tin nhắn chứa nội dung không được hỗ trợ');
  if (aiDown()) fail(503, 'AI_UNAVAILABLE', 'Dịch vụ AI tạm thời không khả dụng');

  // Luật cờ đỏ chạy TRƯỚC khi gọi LLM, không chặn hội thoại
  const alert = detectRedFlags(content);
  chat.messages.push({
    message_id: body.client_message_id ?? uuid(),
    role: 'USER',
    type: null,
    content,
    citations: [],
    safety_alert: null,
    created_at: nowIso(),
  });
  if (alert) {
    chat.alert = mergeAlerts(chat.alert, alert);
    db.client.lastSafetyAlert = chat.alert;
    yield { event: 'safety_alert', data: alert };
  }

  const reply = buildReply(sessionId, content, alert);
  for (const word of reply.content.split(/(\s+)/)) {
    await sleep(18);
    yield { event: 'token', data: { delta: word } };
  }
  chat.messages.push({
    message_id: reply.message_id,
    role: 'ASSISTANT',
    type: reply.type,
    content: reply.content,
    citations: reply.citations,
    safety_alert: alert,
    created_at: nowIso(),
  });
  yield { event: 'message', data: reply };
  yield { event: 'done', data: { session_id: sessionId, completed_at: nowIso() } };
}

// GET /chat/sessions/{id}/messages
export async function getChatMessages(sessionId: string, q: PageQuery = {}) {
  await sleep(MOCK_CONFIG.latencyMs);
  const chat = getChat(sessionId);
  return ok(paginate(chat.messages, q));
}

// GET /chat/sessions/{id}/symptoms
export async function getChatSymptoms(sessionId: string) {
  getChat(sessionId);
  return ok(extract(sessionId));
}

// POST /chat/sessions/{id}/summary
export async function createSummary(sessionId: string, draft?: SummaryContent) {
  const chat = getChat(sessionId);
  if (aiDown()) return failAsync(503, 'AI_UNAVAILABLE', 'Dịch vụ AI tạm thời không khả dụng');
  const ex = extract(sessionId);
  const content: SummaryContent = draft ?? {
    chief_complaint: ex.chief_complaint ?? ex.symptoms[0]?.name ?? '',
    symptoms: ex.symptoms.map(({ aggravating_factors: _a, relieving_factors: _r, ...s }) => s),
    risk_factors: ex.risk_factors,
    relevant_history: ex.relevant_history,
  };
  if (!content.chief_complaint.trim() || !content.symptoms.some((symptom) => symptom.name.trim())) {
    return failAsync(422, 'INSUFFICIENT_INFORMATION', 'Cần lý do khám và ít nhất một triệu chứng để tạo bản tóm tắt.');
  }
  invalidateChatSummary(sessionId);
  chat.summary = {
    summary_id: uuid(),
    status: 'DRAFT',
    content,
    safety_alerts: chat.alert ? [chat.alert] : [],
    disclaimer: AI_DISCLAIMER,
    created_at: nowIso(),
  };
  chat.confirm = null;
  return ok(chat.summary, 'Summary created');
}

export function invalidateChatSummary(sessionId: string) {
  const chat = getChat(sessionId);
  if (chat.summary && db.client.lastSharedSummary?.summary_id === chat.summary.summary_id) {
    db.client.lastSharedSummary = null;
  }
  chat.summary = null;
  chat.confirm = null;
}

// POST /chat/sessions/{id}/summary/confirm
export async function confirmSummary(sessionId: string, body: { summary_id: string; share: boolean; edits?: Partial<SummaryContent> }) {
  const chat = getChat(sessionId);
  if (typeof body.share !== 'boolean' || !body.summary_id) {
    return failAsync(400, 'VALIDATION_ERROR', 'Thiếu trường bắt buộc', [{ field: !body.summary_id ? 'summary_id' : 'share', issue: 'MISSING_REQUIRED' }]);
  }
  if (!chat.summary || chat.summary.summary_id !== body.summary_id) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy bản tóm tắt');
  if (chat.summary.status !== 'DRAFT') return failAsync(409, 'INVALID_STATE_TRANSITION', 'Bản tóm tắt đã được xác nhận trước đó');
  const t = nowIso();
  chat.summary = { ...chat.summary, status: 'CONFIRMED', content: { ...chat.summary.content, ...body.edits } };
  chat.confirm = { summary_id: body.summary_id, status: 'CONFIRMED', shared: body.share, confirmed_at: t, shared_at: body.share ? t : null };
  db.client.lastSharedSummary = { ...chat.summary, ...chat.confirm };
  return ok(chat.confirm, 'Summary confirmed');
}

// POST /triage/specialty-suggestions
export async function suggestSpecialties(body: { session_id: string }) {
  if (!body.session_id) return failAsync(400, 'VALIDATION_ERROR', 'Thiếu session_id', [{ field: 'session_id', issue: 'MISSING_REQUIRED' }]);
  const chat = getChat(body.session_id);
  if (aiDown()) return failAsync(503, 'AI_UNAVAILABLE', 'Dịch vụ AI tạm thời không khả dụng');
  const ex = extract(body.session_id);
  if (!ex.symptoms.length) return failAsync(422, 'INSUFFICIENT_INFORMATION', 'Chưa đủ thông tin hoặc độ tin cậy thấp');
  const counts = new Map<string, string[]>();
  ex.symptoms.forEach((s) => {
    const sp = SYMPTOM_RULES.find((r) => r.name === s.name)?.sp;
    if (sp) counts.set(sp, [...(counts.get(sp) ?? []), s.name.toLowerCase()]);
  });
  const suggestions = [...counts.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([sp, names], i) => ({
      specialty_id: sp,
      name: spRef(sp).name,
      confidence: round(Math.min(0.92, 0.5 + 0.15 * names.length - 0.1 * i), 2),
      reason: `Phù hợp với triệu chứng: ${names.join(', ')}${ex.symptoms[0].location && i === 0 ? ` (vị trí ${ex.symptoms[0].location.toLowerCase()})` : ''}.`,
    }));
  if (!counts.has('sp-noi-tq')) {
    suggestions.push({ specialty_id: 'sp-noi-tq', name: spRef('sp-noi-tq').name, confidence: 0.3, reason: 'Lựa chọn thay thế để khám tổng quát ban đầu.' });
  }
  if (chat.alert?.level === 'URGENT') {
    suggestions.unshift({
      specialty_id: 'sp-cap-cuu',
      name: spRef('sp-cap-cuu').name,
      confidence: 0.95,
      reason: `Có dấu hiệu nguy hiểm: ${chat.alert.red_flags.map(redFlagLabel).join(', ')}.`,
    });
  }
  db.client.lastSuggestedSpecialtyIds = suggestions.map((s) => s.specialty_id);
  const res: SpecialtySuggestions = { session_id: body.session_id, suggestions, disclaimer: AI_DISCLAIMER };
  return ok(res);
}

/* =====================================================================
 * NHÓM TÌM KIẾM, XẾP HẠNG CƠ SỞ VÀ BẢN ĐỒ
 * ===================================================================== */

// POST /recommendations
export function createRecommendation(req: RecommendationRequest) {
  if (!req.specialty_ids?.length) return failAsync(400, 'VALIDATION_ERROR', 'Cần ít nhất một chuyên khoa', [{ field: 'specialty_ids', issue: 'MISSING_REQUIRED' }]);
  if (req.location && !hasConsent('LOCATION')) return failAsync(403, 'CONSENT_REQUIRED', 'Bạn chưa đồng ý chia sẻ vị trí');
  const weights = req.weights ?? DEFAULT_WEIGHTS;
  if (weightsInvalid(weights)) return invalidWeights();
  const origin = req.location ?? (req.address_text ? geocode(req.address_text) : null);
  const rec = { recommendation_id: uuid(), weights, ...rankRecommendation(req, weights, origin) };
  db.recommendations.set(rec.recommendation_id, { ...rec, _req: req, _origin: origin });
  return ok<Recommendation>(rec, 'Recommendation created');
}

const publicRec = (r: Recommendation & { _req: RecommendationRequest; _origin: LatLng | null }): Recommendation => ({
  recommendation_id: r.recommendation_id,
  weights: r.weights,
  excluded: r.excluded,
  items: r.items,
});

// GET /recommendations/{id}
export function getRecommendation(id: string) {
  const r = db.recommendations.get(id);
  if (!r) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy kết quả gợi ý');
  return ok(publicRec(r));
}

// PATCH /recommendations/{id}/weights
export function updateRecommendationWeights(id: string, body: { weights: Weights }) {
  const r = db.recommendations.get(id);
  if (!r) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy kết quả gợi ý');
  if (!body.weights) return failAsync(400, 'VALIDATION_ERROR', 'Thiếu trọng số', [{ field: 'weights', issue: 'MISSING_REQUIRED' }]);
  if (weightsInvalid(body.weights)) return invalidWeights();
  const next = { ...r, weights: body.weights, ...rankRecommendation(r._req, body.weights, r._origin) };
  db.recommendations.set(id, next);
  return ok(publicRec(next), 'Weights updated');
}

// GET /recommendations/{id}/alternatives
export function getAlternatives(id: string, q: { facility_id: string; limit?: number }) {
  const r = db.recommendations.get(id);
  if (!r) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy kết quả gợi ý');
  if (!q.facility_id) return failAsync(400, 'VALIDATION_ERROR', 'Thiếu facility_id', [{ field: 'facility_id', issue: 'MISSING_REQUIRED' }]);
  const f = FACILITIES.find((x) => x.facility_id === q.facility_id);
  const reason: Alternatives['reason'] = f && isOverCapacity(f, r._req.specialty_ids) ? 'OVER_CAPACITY' : 'NO_SLOTS';
  const items = r.items
    .filter((it) => it.facility_id !== q.facility_id && it.next_available_slot)
    .slice(0, q.limit ?? 5)
    .map((it, i) => ({ ...it, rank: i + 1 }));
  return ok<Alternatives>({ based_on_facility_id: q.facility_id, reason, items });
}

// GET /facilities/search
export function searchFacilities(q: FacilitySearchQuery = {}) {
  if ((q.lat == null) !== (q.lng == null)) return failAsync(400, 'VALIDATION_ERROR', 'Cần cả lat và lng', [{ field: q.lat == null ? 'lat' : 'lng', issue: 'MISSING_REQUIRED' }]);
  if (q.price_min != null && q.price_max != null && q.price_min > q.price_max) {
    return failAsync(400, 'VALIDATION_ERROR', 'Khoảng giá không hợp lệ', [{ field: 'price_min', issue: 'OUT_OF_RANGE' }]);
  }
  const sp = q.specialty_id ? [q.specialty_id] : [];
  const origin = q.lat != null && q.lng != null ? { lat: q.lat, lng: q.lng } : null;
  let rows = FACILITIES.filter(
    (f) =>
      (!q.q || normalizeVi(f.name + ' ' + f.address).includes(normalizeVi(q.q))) &&
      (!q.region || normalizeVi(f.region).includes(normalizeVi(q.region))) &&
      (!q.specialty_id || f.expertise[q.specialty_id] != null) &&
      (!q.accepting || (f.operating_status === 'ACTIVE' && !isOverCapacity(f, sp))),
  )
    .map((f) => scoreFacility(f, sp, DEFAULT_WEIGHTS, origin))
    .filter((r) => (q.price_min == null || r.reference_cost >= q.price_min) && (q.price_max == null || r.reference_cost <= q.price_max));
  const cmpNull = (a: number | string | null, b: number | string | null) => (a == null ? 1 : b == null ? -1 : a > b ? 1 : a < b ? -1 : 0);
  if (q.sort === 'distance') rows = rows.sort((a, b) => cmpNull(a.distance_km, b.distance_km));
  else if (q.sort === 'cost') rows = rows.sort((a, b) => a.reference_cost - b.reference_cost);
  else if (q.sort === 'earliest_slot') rows = rows.sort((a, b) => cmpNull(a.next_available_slot, b.next_available_slot));
  else rows = rows.sort((a, b) => b.score - a.score);
  // Cơ sở tạm ngưng hoặc hết lịch luôn xếp cuối
  const bookable = (r: RankedFacility) =>
    FACILITIES.find((f) => f.facility_id === r.facility_id)?.operating_status === 'ACTIVE' && !!r.next_available_slot;
  rows = [...rows.filter(bookable), ...rows.filter((r) => !bookable(r))];
  rows.forEach((r, i) => (r.rank = i + 1));
  return ok(paginate(rows, { page: q.page, page_size: q.page_size }));
}

// GET /maps/facilities (GeoJSON)
export function getMapFacilities(q: { bbox?: string; recommendation_id?: string } = {}) {
  if (MOCK_CONFIG.mapStatus === 'DOWN') return failAsync(503, 'MAP_SERVICE_UNAVAILABLE', 'Dịch vụ bản đồ tạm thời không khả dụng');
  let list: { f: FacilitySeed; rank: number | null }[] = FACILITIES.map((f) => ({ f, rank: null }));
  if (q.recommendation_id) {
    const r = db.recommendations.get(q.recommendation_id);
    if (!r) return failAsync(400, 'VALIDATION_ERROR', 'recommendation_id không hợp lệ', [{ field: 'recommendation_id', issue: 'INVALID_FORMAT' }]);
    list = r.items.map((it) => ({ f: FACILITIES.find((x) => x.facility_id === it.facility_id)!, rank: it.rank }));
  } else if (q.bbox) {
    const b = q.bbox.split(',').map(Number);
    if (b.length !== 4 || b.some(isNaN)) return failAsync(400, 'VALIDATION_ERROR', 'bbox sai định dạng', [{ field: 'bbox', issue: 'INVALID_FORMAT' }]);
    const [minLng, minLat, maxLng, maxLat] = b;
    list = list.filter(({ f }) => f.location.lng >= minLng && f.location.lng <= maxLng && f.location.lat >= minLat && f.location.lat <= maxLat);
  }
  const fc: FacilityFeatureCollection = {
    type: 'FeatureCollection',
    features: list.map(({ f, rank }) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [f.location.lng, f.location.lat] },
      properties: { facility_id: f.facility_id, name: f.name, address: f.address, rank },
    })),
  };
  return ok(fc);
}

function hoursToText(h: Facility['operating_hours']) {
  const weekday = h.filter((x) => x.day_of_week <= 5);
  const sat = h.find((x) => x.day_of_week === 6);
  const parts: string[] = [];
  if (weekday.length) parts.push(`T2–T6 ${weekday[0].open}–${weekday[0].close}`);
  if (sat) parts.push(`T7 ${sat.open}–${sat.close}`);
  return parts.join('; ') || 'Không có thông tin';
}

// POST /facilities/compare
export function compareFacilities(body: { facility_ids: string[]; specialty_id?: string }, origin?: LatLng | null) {
  const ids = body.facility_ids ?? [];
  if (ids.length < 2 || ids.length > 4) return failAsync(400, 'VALIDATION_ERROR', 'Chọn từ 2 đến 4 cơ sở để so sánh', [{ field: 'facility_ids', issue: 'OUT_OF_RANGE' }]);
  const fs = ids.map((id) => FACILITIES.find((f) => f.facility_id === id));
  if (fs.some((f) => !f)) return failAsync(404, 'NOT_FOUND', 'Không tìm thấy cơ sở');
  const sp = body.specialty_id ? [body.specialty_id] : [];
  const items: FacilityCompareItem[] = (fs as FacilitySeed[]).map((f) => {
    const s = scoreFacility(f, sp, DEFAULT_WEIGHTS, origin ?? db.profileLocation);
    return {
      facility_id: f.facility_id,
      name: f.name,
      distance_km: s.distance_km,
      travel_time_min: s.travel_time_min,
      reference_cost: s.reference_cost,
      next_available_slot: s.next_available_slot,
      operating_hours: hoursToText(f.operating_hours),
      booking_url: `/booking?facility_id=${f.facility_id}${body.specialty_id ? `&specialty_id=${body.specialty_id}` : ''}`,
    };
  });
  return ok({ items });
}

// GET /system/status (công khai)
export function getSystemStatus() {
  const t = nowIso();
  const s: SystemStatus = {
    ai_service: { status: MOCK_CONFIG.aiStatus, checked_at: t },
    map_service: { status: MOCK_CONFIG.mapStatus, checked_at: t },
    manual_mode_recommended: MOCK_CONFIG.aiStatus === 'DOWN' || MOCK_CONFIG.mapStatus === 'DOWN',
  };
  return ok(s);
}

/* =====================================================================
 * Trạng thái phía máy khách dùng chung giữa các tab (không phải endpoint)
 * ===================================================================== */
export const clientState = {
  getLastSharedSummary: () => db.client.lastSharedSummary,
  getLastSuggestedSpecialtyIds: () => db.client.lastSuggestedSpecialtyIds,
  getLastSafetyAlert: () => db.client.lastSafetyAlert,
  clearSession: () => {
    db.client.lastSafetyAlert = null;
  },
  getProfileLocation: () => db.profileLocation,
};

// Chuyển nội dung tóm tắt thành văn bản (giữ tương thích prop aiSummary: string cũ)
export function summaryToText(content: SummaryContent, alerts: SafetyAlert[] = []) {
  const flags = alerts.flatMap((a) => a.red_flags);
  const lines = [
    flags.length ? `[CẢNH BÁO CỜ ĐỎ: ${Array.from(new Set(flags)).map(redFlagLabel).join('; ')}]` : '',
    `Lý do khám: ${content.chief_complaint}.`,
    ...content.symptoms.map(
      (s) =>
        `- ${s.name}` +
        [s.location && `vị trí: ${s.location}`, s.onset && `khởi phát: ${s.onset}`, s.duration && `thời gian: ${s.duration}`, s.severity && `mức độ: ${s.severity}`, s.frequency && `tần suất: ${s.frequency}`]
          .filter(Boolean)
          .map((x) => `; ${x}`)
          .join(''),
    ),
    content.risk_factors.length ? `Yếu tố nguy cơ: ${content.risk_factors.join(', ')}.` : '',
    content.relevant_history.length ? `Tiền sử liên quan: ${content.relevant_history.join(', ')}.` : '',
  ];
  return lines.filter(Boolean).join('\n');
}
