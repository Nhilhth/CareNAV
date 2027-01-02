// src/services/auth.api.ts

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.VITE_API_URL ||
  'http://localhost:8080';

// ===== Types khớp với AuthDto (snake_case) =====

export type Gender = 'MALE' | 'FEMALE' | 'OTHER';

export interface RegisterRequest {
  full_name: string;
  email?: string;
  phone?: string;
  password: string;
  dob?: string; // YYYY-MM-DD
  gender?: Gender;
  terms_version?: string; // tùy chọn, nếu gửi phải khớp phiên bản hiện hành ("2026-01")
}

export interface RegisterResponse {
  verify_channel: string;
  otp_expires_in_seconds: number;
  resend_after_seconds: number;
}

export interface VerifyRequest {
  email?: string;
  phone?: string;
  otp: string; // 6 chữ số
}

export interface ResendOtpRequest {
  email?: string;
  phone?: string;
}

export interface PatientResponse {
  patient_id: number;
  full_name: string;
  email?: string | null;
  phone?: string | null;
  dob?: string | null; // YYYY-MM-DD
  gender?: Gender | null;
}

export interface LoginRequest {
  identifier: string; // email hoặc phone
  password: string;
}

export interface RefreshRequest {
  refresh_token: string;
}

export interface LogoutRequest {
  refresh_token: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface ErrorResponse {
  code: string;
  message: string;
  timestamp: string;
}

// ===== HTTP Helper =====

export class ApiError extends Error {
  status: number;
  code?: string;
  timestamp?: string;

  constructor(status: number, message: string, code?: string, timestamp?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.timestamp = timestamp;
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const accessToken =
    typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorData: Partial<ErrorResponse> | null = null;
    try {
      errorData = await response.json();
    } catch {
      // Response không có JSON body
    }
    throw new ApiError(
      response.status,
      errorData?.message || `HTTP Error ${response.status}`,
      errorData?.code,
      errorData?.timestamp
    );
  }

  // Xử lý 204 No Content hoặc response rỗng (vd: /auth/logout)
  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

// ===== Auth API Client =====

export const authApi = {
  /** POST /auth/register */
  register: (payload: RegisterRequest) =>
    request<RegisterResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /** POST /auth/verify */
  verify: (payload: VerifyRequest) =>
    request<PatientResponse>('/auth/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /** POST /auth/resend-otp */
  resendOtp: (payload: ResendOtpRequest) =>
    request<RegisterResponse>('/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /** POST /auth/login */
  login: (payload: LoginRequest) =>
    request<TokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /** POST /auth/logout */
  logout: (payload: LogoutRequest) =>
    request<void>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  /** POST /auth/refresh */
  refresh: (payload: RefreshRequest) =>
    request<TokenResponse>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
