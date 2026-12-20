import { ApiError } from './constants';
import type { ChatStreamEvent, ChatSession } from './constants';

export interface DirectorySpecialty {
  specialty_id: number;
  code: string;
  name: string;
  source_url: string | null;
}

export type CareLevel = 'national' | 'city' | 'area' | 'private';

export const CARE_LEVEL_LABEL: Record<CareLevel, string> = {
  national: 'Bệnh viện bộ, ngành',
  city: 'Bệnh viện thành phố',
  area: 'Bệnh viện khu vực (quận/huyện cũ)',
  private: 'Bệnh viện ngoài công lập',
};

export interface DirectoryFacility {
  facility_id: number;
  name: string;
  address: string;
  ward: string | null; // phường/xã sau sắp xếp đơn vị hành chính 1/7/2025
  former_district: string | null; // quận/huyện trước 1/7/2025
  aliases: string[]; // tên cũ, tên gọi tắt
  care_level: CareLevel | null;
  insurance_code: string | null; // mã cơ sở KCB BHYT
  website: string | null;
  source_url: string;
  verified_on: string | null;
  specialties: DirectorySpecialty[];
}

export interface DirectoryWard {
  name: string;
  facility_count: number;
}

type LiveSession = ChatSession & { session_token: string };
type Done = { session_id: string; completed_at: string; session_token: string };
type LiveEvent = Exclude<ChatStreamEvent, { event: 'done' }>
  | { event: 'facilities'; data: { items: DirectoryFacility[] } }
  | { event: 'done'; data: Done };

function failure(status: number, code: string, message: string) {
  return new ApiError(status, { status: 'error', error: { code, message, details: [], request_id: '' } });
}

async function request(path: string, options: RequestInit = {}) {
  const response = await fetch('/api/v1/' + path, { ...options, cache: 'no-store' });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw failure(response.status, payload?.detail?.code ?? 'REQUEST_FAILED',
      payload?.detail?.message ?? 'Yêu cầu chưa được xử lý. Vui lòng thử lại.');
  }
  return response;
}

export async function liveSpecialties(signal?: AbortSignal): Promise<DirectorySpecialty[]> {
  const response = await request('specialties', { signal });
  return (await response.json()).data.items;
}

export async function liveWards(signal?: AbortSignal): Promise<DirectoryWard[]> {
  const response = await request('wards', { signal });
  return (await response.json()).data.items;
}

export interface DirectoryFilter {
  q: string;
  specialty: string;
  ward: string;
  level: CareLevel | '';
}

export async function searchDirectory(filter: DirectoryFilter, signal?: AbortSignal): Promise<DirectoryFacility[]> {
  const params = new URLSearchParams({ q: filter.q });
  if (filter.specialty) params.set('specialty', filter.specialty);
  if (filter.ward) params.set('ward', filter.ward);
  if (filter.level) params.set('level', filter.level);
  const response = await request('facilities/search?' + params, { signal });
  return (await response.json()).data.items;
}

export async function beginLiveSession(): Promise<LiveSession> {
  const response = await request('chat/sessions', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ consent_granted: true }),
  });
  return (await response.json()).data;
}

export async function* streamLiveMessage(
  id: string, token: string, content: string, signal?: AbortSignal,
): AsyncGenerator<LiveEvent> {
  const response = await request('chat/sessions/' + encodeURIComponent(id) + '/messages', {
    method: 'POST', signal,
    headers: {
      'Content-Type': 'application/json', Accept: 'text/event-stream', Authorization: 'Bearer ' + token,
    },
    body: JSON.stringify({ content }),
  });
  if (!response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
    throw failure(502, 'INVALID_RESPONSE', 'Backend không trả luồng phản hồi hội thoại.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let completed = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() ?? '';
      for (const block of blocks) {
        const lines = block.split(/\r?\n/);
        const event = lines.find((line) => line.startsWith('event:'))?.slice(6).trim();
        const data = lines.filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart()).join('\n');
        if (!event || !data) continue;
        if (event === 'done') completed = true;
        yield { event, data: JSON.parse(data) } as LiveEvent;
      }
      if (done) break;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
  if (!completed) throw failure(502, 'INCOMPLETE_RESPONSE', 'Luồng hội thoại kết thúc sớm. Hãy thử lại.');
}
