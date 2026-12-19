"""Gọi workflow NAVi v3.6.12 trên Dify và đọc kết quả có cấu trúc từ các node.

Node được đọc (xem backend/dify/NAVi-CareNAV.yml):
  130  P02.02  route hội thoại (urgent / off_topic / clarify / respond)
  317  P07.01  định hướng chuyên khoa: specialty_code, referral_status, department,
               care_level, priority, facility_names, grounding_mode
  340  P08.02  kiểm tra trích dẫn lần đầu: citation_count, footer
  341  P08.05  kiểm tra trích dẫn lần hai: citation_count, footer
  Các node answer (bảng ANSWER_ROUTES) cho biết nhánh đã trả lời.
"""
import asyncio
import json
import re
import unicodedata
from dataclasses import dataclass, field

import httpx

WORKFLOW_VERSION = "3.6.12"

ANSWER_ROUTES = {
    "crisis_answer": "crisis",
    "urgent_answer": "urgent",
    "extracted_urgent": "urgent",
    "319": "urgent",
    "clarify_answer": "clarify",
    "smalltalk_answer": "off_topic",
    "reset_answer": "reset",
    "invalid_answer": "invalid",
    "catalog_answer": "directory",
    "no_grounding_answer": "no_evidence",
    "source_checked_answer": "grounded_answer",
    "retry_answer": "grounded_answer",
    "system_error_answer": "error",
}
SPECIALTY_CODE = re.compile(r"[a-z][a-z0-9_]{0,39}")
# Chân trang do node 340/341 tạo: "**Nguồn**\n\n- [1] [Tiêu đề](https://...)"
FOOTER = re.compile(r"\n*\*\*Nguồn\*\*[ \t]*\n+((?:[ \t]*-[ \t]*\[[0-9]+\][^\n]*(?:\n|$))+)\s*$")
FOOTER_LINE = re.compile(r"-[ \t]*\[([0-9]+)\][ \t]+(.+)")
MARKDOWN_LINK = re.compile(r"\[((?:\\.|[^\]\\])+)\]\((https?://[^\s()<>]+)\)")
INLINE_CITATIONS = re.compile(r"[ \t]*\[[0-9]+\](?![(:])(?:[ \t]*[,;]?[ \t]*\[[0-9]+\](?![(:]))*")


class DifyError(Exception):
    pass


@dataclass
class Reply:
    text: str = ""
    conversation_id: str = ""
    route: str = ""
    specialty_code: str = ""
    department: str = ""
    referral_status: str = ""
    care_level: str = ""
    priority: str = ""
    facility_names: list[str] = field(default_factory=list)
    grounded: bool | None = None
    citation_count: int = 0
    citations: list[dict] = field(default_factory=list)
    state: dict | None = None  # state_next của node 130: hồ sơ và triệu chứng đã xác nhận


async def read_events(response):
    data_lines = []
    async for line in response.aiter_lines():
        if not line:
            if data_lines:
                event = json.loads("\n".join(data_lines))
                if isinstance(event, dict):
                    yield event
                data_lines.clear()
        elif line.startswith("data:"):
            data_lines.append(line[5:].lstrip(" "))
            if sum(map(len, data_lines)) > 1_000_000:
                raise DifyError("Oversized Dify event")
    if data_lines:
        event = json.loads("\n".join(data_lines))
        if isinstance(event, dict):
            yield event


def unescape_markdown(text: str) -> str:
    return re.sub(r"\\([\\`*_\[\]])", r"\1", text)


def split_sources(answer: str) -> tuple[str, list[dict]]:
    """Tách chân trang "Nguồn" khỏi câu trả lời và trả về danh sách trích dẫn."""
    match = FOOTER.search(answer)
    if not match:
        return answer, []
    citations = []
    for line in match[1].splitlines()[:8]:
        item = FOOTER_LINE.fullmatch(line.strip())
        if not item:
            continue
        label, url = item[2].strip(), None
        link = MARKDOWN_LINK.fullmatch(label)
        if link:
            label, url = link[1], link[2]
        citations.append({"doc_id": f"nguon-{item[1]}", "version": "", "title": unescape_markdown(label)[:250],
                          "url": url})
    return answer[:match.start()].rstrip(), citations


def hide_citations(answer: str) -> str:
    answer = INLINE_CITATIONS.sub("", answer)
    answer = re.sub(r"[ \t]+([,.;:!?])", r"\1", answer)
    return re.sub(r"\n{3,}", "\n\n", answer).strip()


def read_node(reply: Reply, node: dict) -> None:
    if node.get("status") not in (None, "succeeded"):
        return
    node_id = str(node.get("node_id", ""))
    if node_id in ANSWER_ROUTES:
        reply.route = ANSWER_ROUTES[node_id]
        return
    outputs = node.get("outputs")
    if not isinstance(outputs, dict):
        return
    if node_id == "130":
        if not reply.route:
            reply.route = str(outputs.get("route", ""))
        try:
            state = json.loads(outputs.get("state_next") or "{}")
        except (TypeError, ValueError):
            state = None
        if isinstance(state, dict):
            reply.state = state
    elif node_id == "317":
        reply.grounded = outputs.get("grounding_mode") == "knowledge_and_general"
        code = outputs.get("specialty_code")
        if isinstance(code, str) and SPECIALTY_CODE.fullmatch(code):
            reply.specialty_code = code
        for key in ("department", "referral_status", "care_level", "priority"):
            value = outputs.get(key)
            if isinstance(value, str):
                setattr(reply, key, value[:120])
        try:
            names = json.loads(outputs.get("facility_names") or "[]")
        except (TypeError, ValueError):
            names = []
        reply.facility_names = [name for name in names if isinstance(name, str)][:3]
    elif node_id in {"340", "341"}:
        count = outputs.get("citation_count")
        if isinstance(count, int) and count > reply.citation_count:
            reply.citation_count = count


UNKNOWN_VALUES = {"", "-", "khong ro", "chua ro", "khong biet", "chua biet", "khong nho", "khong xac dinh",
                  "chua co thong tin", "unknown", "none", "null", "n/a"}
NEGATIVE = re.compile(r"^(?:khong|chua|ko)\b")


def _fold(value: str) -> str:
    text = unicodedata.normalize("NFD", value.casefold().replace("đ", "d"))
    return " ".join("".join(ch for ch in text if not unicodedata.combining(ch)).split())


def _value(raw, limit: int = 120) -> str | None:
    if not isinstance(raw, str):
        return None
    text = " ".join(raw.split())[:limit].strip(" ;,.")
    return None if _fold(text) in UNKNOWN_VALUES else text or None


def _parts(raw) -> list[str]:
    text = _value(raw, 400)
    return [part for part in (_value(item) for item in text.split(";")) if part] if text else []


def symptoms_from_state(state: dict) -> dict:
    """Chuyển hồ sơ của workflow (node 130) thành dữ liệu cho bản tóm tắt triệu chứng.

    Trả về dạng ExtractedSymptoms của frontend, chưa có session_id và extracted_at.
    Chỉ dùng thông tin người dùng đã xác nhận trong hội thoại; không suy đoán.
    """
    profile = state.get("profile") if isinstance(state.get("profile"), dict) else {}
    symptoms: list[dict] = []
    seen: set[str] = set()

    def add(name, record=None):
        name = _value(name, 80)
        if not name or _fold(name) in seen or NEGATIVE.match(_fold(name)):
            return
        seen.add(_fold(name))
        record = record or {}
        symptoms.append({
            "name": name[:1].upper() + name[1:],
            "location": _value(record.get("location")),
            "onset": _value(record.get("onset")),
            # "Thời gian" trên form: đã bị bao lâu; nếu chỉ có thời lượng từng cơn thì dùng thời lượng đó.
            "duration": _value(record.get("time_since_onset")) or _value(record.get("duration")),
            "severity": _value(record.get("severity")),
            "frequency": _value(record.get("frequency")),
            "aggravating_factors": None,
            "relieving_factors": None,
        })

    records = state.get("symptom_records")
    for record in records if isinstance(records, list) else []:
        if isinstance(record, dict):
            add(record.get("name"), record)
    if not symptoms:
        names = _parts(profile.get("symptoms"))
        for index, name in enumerate(names):
            add(name, profile if index == 0 and len(names) == 1 else None)
    associated = _value(profile.get("associated_symptoms"), 400)
    if associated and not NEGATIVE.match(_fold(associated)):
        for name in _parts(associated):
            add(name)

    risk_factors = []
    pregnancy = _value(profile.get("pregnancy"))
    if pregnancy and not NEGATIVE.match(_fold(pregnancy)):
        risk_factors.append(f"Thai kỳ: {pregnancy}")
    history = [item for item in _parts(profile.get("medical_history")) if not NEGATIVE.match(_fold(item))]
    medications = _value(profile.get("medications"), 200)
    if medications and not NEGATIVE.match(_fold(medications)):
        history.append(f"Thuốc đang dùng: {medications}")

    first = symptoms[0] if symptoms else None
    if first:
        chief = first["name"] + (f" ({first['location']})" if first["location"] else "")
        missing = [key for key in ("location", "severity", "duration") if not first[key]]
    else:
        chief, missing = None, ["chief_complaint"]
    return {"chief_complaint": chief, "symptoms": symptoms[:8], "risk_factors": risk_factors,
            "relevant_history": history[:8], "missing_information": missing}


def finish(reply: Reply) -> None:
    answer, citations = split_sources(reply.text.rstrip())
    if reply.route == "grounded_answer":
        reply.citations = citations
        reply.grounded = bool(citations) or reply.citation_count > 0
    if reply.route in {"grounded_answer", "no_evidence", "clarify"}:
        answer = hide_citations(answer)
    reply.text = answer


async def chat(client: httpx.AsyncClient, url: str, key: str, user: str, conversation_id: str,
               query: str, directory_answer: str | None, facility_catalog: str = "") -> Reply:
    payload = {
        "query": query,
        "inputs": {
            "catalog_route": "directory" if directory_answer is not None else "chat",
            "catalog_answer": (directory_answer or "")[:4000],
            "facility_catalog": facility_catalog[:4000],
        },
        "response_mode": "streaming",
        "conversation_id": conversation_id,
        "user": user,
        "auto_generate_name": False,
    }
    reply = Reply()
    ended = False
    workflow_started = False
    workflow_finished = False
    try:
        async with asyncio.timeout(100), client.stream(
            "POST", f"{url}/chat-messages", json=payload,
            headers={"Authorization": f"Bearer {key}", "Accept": "text/event-stream"},
        ) as response:
            response.raise_for_status()
            async for packet in read_events(response):
                event = packet.get("event")
                current_id = packet.get("conversation_id")
                if isinstance(current_id, str) and re.fullmatch(r"[0-9a-f-]{36}", current_id):
                    reply.conversation_id = current_id
                if event in {"message", "agent_message", "message_replace"}:
                    answer = packet.get("answer")
                    if isinstance(answer, str):
                        reply.text = answer if event == "message_replace" else reply.text + answer
                        if len(reply.text) > 14000:
                            raise DifyError("Oversized Dify answer")
                elif event in {"workflow_started", "node_started", "node_finished"}:
                    workflow_started = True
                    if event == "node_finished" and isinstance(packet.get("data"), dict):
                        read_node(reply, packet["data"])
                elif event == "error":
                    raise DifyError("Dify reported a chat error")
                elif event == "workflow_finished":
                    data = packet.get("data")
                    if isinstance(data, dict) and data.get("status") in {"failed", "stopped"}:
                        raise DifyError("Dify workflow did not complete")
                    workflow_finished = True
                elif event == "message_end":
                    ended = True
                if ended and (workflow_finished or not workflow_started):
                    break
    except (httpx.HTTPError, UnicodeError, ValueError, TimeoutError) as exc:
        raise DifyError("Dify request failed") from exc
    if (not ended or (workflow_started and not workflow_finished)
            or not reply.text.strip() or not (reply.conversation_id or conversation_id)):
        raise DifyError("Incomplete Dify reply")
    reply.conversation_id = reply.conversation_id or conversation_id
    finish(reply)
    return reply
