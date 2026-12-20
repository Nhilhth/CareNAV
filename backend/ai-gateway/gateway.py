import base64
import binascii
import hashlib
import hmac
import json
import os
import re
import secrets
import time
import unicodedata
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from uuid import UUID, uuid4

import httpx
from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from navi import WORKFLOW_VERSION, DifyError, chat, symptoms_from_state
from preprocess import main as prepare_navi_query

CORE_URL = os.getenv("CARENAV_CORE_URL", "http://127.0.0.1:8081").rstrip("/")
DIFY_URL = os.getenv("DIFY_BASE_URL", "https://api.dify.ai/v1").rstrip("/")
DIFY_KEY = os.getenv("DIFY_API_KEY", "").strip()
SESSION_SECRET = os.getenv("CARENAV_SESSION_SECRET", "").encode() or secrets.token_bytes(32)
SESSION_SECONDS = 60 * 60
DISCLAIMER = "Thông tin chỉ hỗ trợ tra cứu và định hướng. Hãy xác nhận nhu cầu khám với cơ sở y tế."
URGENT_ADVICE = "Nếu dấu hiệu nguy hiểm đang xảy ra, hãy gọi 115 hoặc đến cơ sở cấp cứu gần nhất."
CRISIS_ADVICE = "Nếu bạn đang có ý định làm hại bản thân, hãy gọi 115 hoặc đến cơ sở cấp cứu gần nhất ngay, và nhờ một người bạn tin tưởng ở bên bạn."
# Cùng nội dung với node crisis_answer (P01.09) của workflow NAVi v3.6.12.
CRISIS_MESSAGE = '**Cảm ơn bạn đã nói ra điều này với mình.** Có vẻ bạn đang trải qua một giai đoạn rất nặng nề.\n\nNếu bạn đang có ý định làm hại bản thân hoặc đang ở trong tình huống nguy hiểm, hãy gọi **115** (hoặc số cấp cứu nơi bạn sống) hoặc đến cơ sở cấp cứu gần nhất ngay. Hãy nói với một người bạn tin tưởng, như người thân hoặc bạn bè, để họ ở bên bạn lúc này, và nếu được, để những thứ có thể gây nguy hiểm ra xa tầm tay.\n\nBạn không phải một mình đối mặt với cảm giác này. Bác sĩ hoặc chuyên gia sức khỏe tâm thần có thể giúp bạn. Nếu mình hiểu nhầm ý bạn, bạn cứ nhắn lại để mình hỗ trợ tiếp nhé.'
CARE_LEVELS = {"national", "city", "area", "private"}
NO_EVIDENCE_TEXT = "Mình chưa tìm thấy nguồn đã kiểm duyệt đủ phù hợp để giải đáp. Bạn có thể tra cứu cơ sở y tế hoặc trao đổi trực tiếp với nhân viên y tế."
CATALOG_TTL_SECONDS = 600
DIRECTORY_INTENT = re.compile(
    r"\b(?:tim|tra cuu|goi y|danh sach|dia chi|o dau|noi nao|gan day|benh vien nao|chi duong)\b"
)
DIRECTORY_WORD = re.compile(r"\b(?:benh vien|co so y te|phong kham)\b")
REFERRAL_QUESTION = re.compile(r"\bkham\s+(?:(?:o|tai)\s+)?(?:chuyen\s+)?khoa\s+(?:nao|gi)\b")


@asynccontextmanager
async def lifespan(app):
    async with httpx.AsyncClient(timeout=httpx.Timeout(55, connect=5), trust_env=False) as client:
        app.state.http = client
        yield


app = FastAPI(title="CareNAV AI Gateway", lifespan=lifespan)


class SessionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    consent_granted: bool


class MessageRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    content: str = Field(min_length=1, max_length=2000)


def public_error(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


def now_iso() -> str:
    return datetime.now(UTC).isoformat()


def encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


def sign_session(session_id: UUID, expires: int, conversation_id: str = "") -> str:
    payload = encode(json.dumps([str(session_id), expires, conversation_id], separators=(",", ":")).encode())
    signature = encode(hmac.new(SESSION_SECRET, payload.encode(), hashlib.sha256).digest())
    return f"{payload}.{signature}"


def check_session(session_id: UUID, authorization: str | None) -> tuple[int, str]:
    try:
        if not authorization or len(authorization) > 700 or not authorization.startswith("Bearer "):
            raise ValueError
        payload, signature = authorization[7:].split(".", 1)
        expected = encode(hmac.new(SESSION_SECRET, payload.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(expected, signature):
            raise ValueError
        identifier, expires, conversation = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
        if identifier != str(session_id) or not isinstance(expires, int) or expires <= int(time.time()):
            raise ValueError
        if not isinstance(conversation, str):
            raise ValueError
        return expires, conversation
    except (ValueError, TypeError, binascii.Error):
        raise public_error(401, "SESSION_EXPIRED", "Phiên chat đã hết hiệu lực. Hãy mở lại tab Chat AI.") from None


async def catalog(request: Request, path: str, *, params=None, payload=None) -> dict:
    try:
        response = await request.app.state.http.request(
            "POST" if payload is not None else "GET", f"{CORE_URL}/api/v1/{path}",
            params=params, json=payload, timeout=8,
        )
        if response.status_code == 400:
            raise public_error(400, "VALIDATION_ERROR", "Tham số tra cứu chưa hợp lệ.")
        response.raise_for_status()
        result = response.json()
        if not isinstance(result, dict) or not isinstance(result.get("data", {}).get("items"), list):
            raise ValueError
        return result
    except (httpx.HTTPError, ValueError, AttributeError):
        raise public_error(503, "CATALOG_UNAVAILABLE", "Danh mục cơ sở y tế tạm thời chưa truy cập được.") from None


@app.get("/health")
async def health():
    return {"status": "ok", "dify_configured": bool(DIFY_KEY)}


@app.get("/api/v1/specialties")
async def specialties(request: Request):
    return await catalog(request, "specialties")


@app.get("/api/v1/wards")
async def wards(request: Request):
    return await catalog(request, "wards")


@app.get("/api/v1/facilities")
@app.get("/api/v1/facilities/search")
async def facilities(request: Request, q: str = Query("", max_length=120),
                     specialty: str | None = Query(None, pattern=r"^[a-z][a-z0-9_]{0,39}$"),
                     ward: str = Query("", max_length=60),
                     level: str = Query("", pattern=r"^(?:|national|city|area|private)$"),
                     limit: int = Query(30, ge=1, le=50)):
    parameters = {"q": q, "limit": limit}
    if specialty:
        parameters["specialty"] = specialty
    if ward.strip():
        parameters["ward"] = ward.strip()
    if level:
        parameters["level"] = level
    return await catalog(request, "facilities/search", params=parameters)


_facility_catalog = {"value": "", "expires": 0.0}


async def facility_catalog(request: Request) -> str:
    """Danh mục gọn cho input facility_catalog của workflow (tối đa 4.000 ký tự)."""
    now = time.monotonic()
    if _facility_catalog["expires"] > now:
        return _facility_catalog["value"]
    try:
        items = (await catalog(request, "facility-catalog", params={"per_specialty": 3}))["data"]["items"]
    except HTTPException:
        return _facility_catalog["value"]
    rows = [{"name": item["name"], "specialties": item["specialties"]} for item in items
            if isinstance(item, dict) and isinstance(item.get("name"), str)
            and isinstance(item.get("specialties"), list)]
    text = json.dumps(rows, ensure_ascii=False, separators=(",", ":"))
    while rows and len(text) > 4000:
        rows.pop()
        text = json.dumps(rows, ensure_ascii=False, separators=(",", ":"))
    _facility_catalog.update(value=text if rows else "", expires=now + CATALOG_TTL_SECONDS)
    return _facility_catalog["value"]


@app.post("/api/v1/chat/sessions", status_code=201)
async def create_session(body: SessionRequest):
    if not body.consent_granted:
        raise public_error(403, "CONSENT_REQUIRED", "Bạn cần đồng ý trước khi bắt đầu chat.")
    if not DIFY_KEY:
        raise public_error(503, "AI_UNAVAILABLE", "Dify chưa được cấu hình. Bạn vẫn có thể tra cứu cơ sở y tế.")
    session_id = uuid4()
    expires = int(time.time()) + SESSION_SECONDS
    return {"data": {
        "session_id": str(session_id), "session_token": sign_session(session_id, expires),
        "status": "ACTIVE", "disclaimer": DISCLAIMER, "created_at": now_iso(),
        "retention_expires_at": datetime.fromtimestamp(expires, UTC).isoformat(),
    }}


def fold(value: str) -> str:
    decomposed = unicodedata.normalize("NFD", value.casefold().replace("đ", "d"))
    ascii_text = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", " ", ascii_text).strip()


SPECIALTY_ALIASES = {
    "nhi": "pediatrics", "tre em": "pediatrics", "san": "obgyn", "phu san": "obgyn", "san phu khoa": "obgyn",
    "mat": "ophthalmology", "tai mui hong": "ent", "rang ham mat": "dentistry", "rang": "dentistry",
    "nha khoa": "dentistry", "tim": "cardiology", "tim mach": "cardiology", "da lieu": "dermatology",
    "chan thuong chinh hinh": "orthopedics", "xuong khop": "orthopedics", "chinh hinh": "orthopedics",
    "tam than": "mental_health", "than kinh": "neurology", "tieu hoa": "gastroenterology",
    "phoi": "pulmonology", "ho hap": "pulmonology", "tiet nieu": "urology", "noi tiet": "endocrinology",
    "da khoa": "general_medicine",
}
_wards = {"value": [], "expires": 0.0}


async def ward_in_query(request: Request, normalized: str) -> str | None:
    """Tìm tên phường/xã (sau sắp xếp 1/7/2025) có trong danh mục, đứng sau chữ "phường" hoặc "xã"."""
    now = time.monotonic()
    if _wards["expires"] <= now:
        try:
            items = (await catalog(request, "wards"))["data"]["items"]
            _wards.update(value=[item["name"] for item in items if isinstance(item.get("name"), str)],
                          expires=now + CATALOG_TTL_SECONDS)
        except HTTPException:
            return None
    for name in sorted(_wards["value"], key=len, reverse=True):
        if re.search(r"\b(?:phuong|xa)\s+" + re.escape(fold(name)) + r"\b", normalized):
            return name
    return None


async def directory_lookup(request: Request, query: str) -> list[dict] | None:
    normalized = fold(query)
    if REFERRAL_QUESTION.search(normalized):
        return None
    location = DIRECTORY_WORD.search(normalized)
    if not location or not (
        DIRECTORY_INTENT.search(normalized) or location.start() == 0 or "kham" in normalized.split()
    ):
        return None
    qualified = (await catalog(request, "specialties"))["data"]["items"]
    specialty = next((item for item in sorted(qualified, key=lambda item: -len(item["name"]))
                      if f" {fold(item['name'])} " in f" {normalized} "), None)
    code = specialty["code"] if specialty else None
    ward = await ward_in_query(request, normalized)
    q = normalized[location.end():].strip()
    q = re.sub(r"\b(?:(?:o|tai|gan)\s+)?(?:thanh pho ho chi minh|tp hcm|tphcm|ho chi minh)\b.*$", "", q).strip()
    q = re.sub(r"\b(?:o dau|noi nao|gan day)\b.*$|\bnao$", "", q).strip()
    q = re.sub(r"^(?:(?:nao|kham|chuyen khoa|ve|co)\b\s*)+", "", q).strip()
    specialty_name = fold(specialty["name"]) if specialty else ""
    if specialty and q == specialty_name:
        explicit_name = not re.search(r"\b(?:kham|chuyen khoa|nao)\b", normalized)
        if explicit_name:
            exact = await catalog(request, "facilities/search", params={"q": q, "specialty": code, "limit": 5})
            if exact["data"]["items"]:
                return exact["data"]["items"]
        q = ""
    elif specialty and q.startswith(specialty_name + " "):
        q = re.sub(r"^(?:o|tai|gan)\s+", "", q[len(specialty_name):].strip())
    elif not specialty:
        # Cách gọi ngắn: "bệnh viện nhi ở phường ...", "bệnh viện mắt gần đây".
        for alias, alias_code in sorted(SPECIALTY_ALIASES.items(), key=lambda pair: -len(pair[0])):
            rest = q[len(alias):].strip() if re.match(re.escape(alias) + r"(?:\s|$)", q) else None
            if rest is not None and re.match(r"(?:$|(?:o|tai|gan|phuong|xa)\b)", rest):
                code = alias_code if any(item["code"] == alias_code for item in qualified) else None
                if code:
                    q = re.sub(r"^(?:o|tai|gan)\s+", "", rest)
                break
    parameters = {"q": q[:120], "limit": 5}
    if code:
        parameters["specialty"] = code
    if ward:
        # "phường Chợ Lớn", "xã Tân Nhựt": lọc theo phường/xã sau sắp xếp thay vì tìm chữ.
        parameters["ward"] = ward
        parameters["q"] = re.sub(r"\b(?:(?:o|tai|gan)\s+)?(?:phuong|xa)\s+" + re.escape(fold(ward)) + r"\b", "",
                                 parameters["q"]).strip()
    return (await catalog(request, "facilities/search", params=parameters))["data"]["items"]


def directory_text(items: list[dict]) -> str:
    if not items:
        return "Danh mục CareNAV chưa có cơ sở phù hợp với yêu cầu tra cứu này."
    lines = ["Các cơ sở trong danh mục CareNAV phù hợp với yêu cầu của bạn:"]
    for item in items:
        former = f" (trước đây thuộc {item['former_district']})" if item.get("former_district") else ""
        lines.append(f"- {item['name']}, {item['address']}{former}")
    return "\n".join(lines)


def stream_reply(session_id, expires, conversation_id, content, *, kind="ANSWER",
                 items=(), citations=(), urgent=False, red_flags=("emergency_sign",), advice=URGENT_ADVICE,
                 referral=None, symptoms=...):
    def chunk(event, data):
        return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"

    async def events():
        if urgent:
            yield chunk("safety_alert", {
                "level": "URGENT", "red_flags": list(red_flags),
                "advice": advice, "raised_at": now_iso(),
            })
        message = {
            "message_id": str(uuid4()), "type": kind, "content": content,
            "socrates_missing": [], "citations": list(citations), "disclaimer": DISCLAIMER,
            "referral": referral,
        }
        # extracted_symptoms: bỏ trống = giữ bản tóm tắt cũ; null = đã bắt đầu lại; object = hồ sơ mới.
        if symptoms is not ...:
            message["extracted_symptoms"] = symptoms
        yield chunk("message", message)
        yield chunk("facilities", {"items": list(items)})
        yield chunk("done", {
            "session_id": str(session_id), "completed_at": now_iso(),
            "session_token": sign_session(session_id, expires, conversation_id),
        })
    return StreamingResponse(events(), media_type="text/event-stream", headers={
        "Cache-Control": "no-store", "X-Accel-Buffering": "no",
    })


def crisis_reply(session_id, expires, conversation_id, content=CRISIS_MESSAGE, symptoms=...):
    return stream_reply(session_id, expires, conversation_id, content, urgent=True,
                        red_flags=("self_harm",), advice=CRISIS_ADVICE, symptoms=symptoms)


@app.post("/api/v1/chat/sessions/{session_id}/messages")
async def send_message(session_id: UUID, body: MessageRequest, request: Request,
                       authorization: str | None = Header(None)):
    expires, conversation_id = check_session(session_id, authorization)
    # Chạy cùng luật với node 110 của workflow trước khi gửi bất kỳ nội dung nào tới Dify.
    clean = prepare_navi_query(body.content, "{}")
    if clean["route"] == "crisis":
        return crisis_reply(session_id, expires, conversation_id)
    if clean["route"] == "urgent":
        return stream_reply(session_id, expires, conversation_id, URGENT_ADVICE, urgent=True)
    if clean["route"] == "invalid":
        raise public_error(422, "MESSAGE_REJECTED", "Bạn hãy nhập lại câu hỏi bằng văn bản.")
    if not DIFY_KEY:
        raise public_error(503, "AI_UNAVAILABLE", "Dify chưa được cấu hình.")
    query = clean["cleaned_query"]
    directory = await directory_lookup(request, query)
    catalog_input = await facility_catalog(request)
    try:
        answer = await chat(request.app.state.http, DIFY_URL, DIFY_KEY, f"carenav-{session_id}",
                            conversation_id, query, directory_text(directory) if directory is not None else None,
                            catalog_input)
    except DifyError:
        raise public_error(503, "AI_UNAVAILABLE", "Dify chưa phản hồi. Bạn có thể tra cứu cơ sở y tế ở tab Cơ sở y tế.") from None

    conversation = answer.conversation_id
    symptoms = ...
    if answer.route == "reset":
        symptoms = None
    elif answer.state is not None:
        symptoms = {"session_id": str(session_id), **symptoms_from_state(answer.state), "extracted_at": now_iso()}
    if answer.route == "crisis":
        return crisis_reply(session_id, expires, conversation, answer.text, symptoms)
    if answer.route == "urgent" or answer.specialty_code == "emergency":
        return stream_reply(session_id, expires, conversation, answer.text or URGENT_ADVICE, urgent=True, symptoms=symptoms)
    if directory is not None:
        return stream_reply(session_id, expires, conversation, directory_text(directory), items=directory, symptoms=symptoms)
    if answer.route == "error":
        return stream_reply(session_id, expires, conversation, answer.text, kind="REFUSAL", symptoms=symptoms)
    if answer.route in {"clarify", "off_topic", "invalid", "reset"}:
        kind = "CLARIFYING_QUESTION" if answer.route == "clarify" else "ANSWER"
        return stream_reply(session_id, expires, conversation, answer.text, kind=kind, symptoms=symptoms)

    referral = None
    recommended = []
    if answer.specialty_code and answer.referral_status not in {"", "suppressed"}:
        referral = {
            "specialty_code": answer.specialty_code, "department": answer.department,
            "status": answer.referral_status, "care_level": answer.care_level,
            "priority": answer.priority, "facility_names": answer.facility_names,
            "workflow_version": WORKFLOW_VERSION,
        }
        try:
            # Nội tổng quát: ưu tiên bệnh viện tuyến khu vực gần dân; chuyên khoa: ưu tiên tuyến thành phố.
            prefer = "area" if answer.specialty_code == "general_medicine" else "city"
            result = await catalog(request, "recommendations", payload={
                "specialty_codes": [answer.specialty_code], "prefer_level": prefer, "limit": 4})
            recommended = result["data"]["items"]
        except HTTPException as failure:
            if failure.status_code not in {400, 503}:
                raise
    kind = "ANSWER" if answer.text else "REFUSAL"
    return stream_reply(session_id, expires, conversation, answer.text or NO_EVIDENCE_TEXT, kind=kind,
                        items=recommended, citations=answer.citations, referral=referral, symptoms=symptoms)
