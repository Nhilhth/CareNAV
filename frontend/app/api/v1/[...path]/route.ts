import { NextRequest } from 'next/server';

const directoryPaths = new Set(['facilities', 'facilities/search', 'specialties', 'wards']);
const chatMessages = /^chat\/sessions\/[0-9a-f-]{36}\/messages$/;
const appointmentPath = /^appointments(?:\/[0-9]+)?(?:\/(?:reschedule|cancel))?$/;

async function forward(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join('/');
  const isRead = request.method === 'GET' && directoryPaths.has(path);
  const isChat = request.method === 'POST' && (path === 'chat/sessions' || chatMessages.test(path));
  const isAvailability = request.method === 'GET' && path === 'availability';
  const isAppointment = appointmentPath.test(path) && (
    (request.method === 'GET' && /^appointments(?:\/[0-9]+)?$/.test(path)) ||
    (request.method === 'POST' && (path === 'appointments' || /\/(reschedule|cancel)$/.test(path)))
  );
  if (!isRead && !isChat && !isAvailability && !isAppointment) {
    return Response.json({ detail: { code: 'NOT_FOUND', message: 'API không tồn tại.' } }, { status: 404 });
  }

  const gateway = (process.env.CARENAV_GATEWAY_URL ?? 'http://127.0.0.1:8080').replace(/\/+$/, '');
  const headers = new Headers();
  for (const name of ['accept', 'content-type', 'authorization']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  try {
    const upstream = await fetch(gateway + '/api/v1/' + path + (isRead || isAvailability || isAppointment ? request.nextUrl.search : ''), {
      method: request.method,
      body: isChat || (isAppointment && request.method === 'POST') ? await request.text() : undefined,
      headers,
      cache: 'no-store',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(120_000)]),
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
        'Cache-Control': 'no-store',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch {
    return Response.json({
      detail: { code: isChat ? 'AI_UNAVAILABLE' : 'CATALOG_UNAVAILABLE', message: 'Chưa kết nối được backend CareNAV.' },
    }, { status: 503 });
  }
}

export { forward as GET, forward as POST };
