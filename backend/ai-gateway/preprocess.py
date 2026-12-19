# Đồng bộ nguyên văn từ node 110 ("P01.02 · Làm sạch và sàng lọc") của workflow
# NAVi v3.6.12 (backend/dify/NAVi-CareNAV.yml). Gateway chạy cùng luật trước khi gửi
# bất kỳ nội dung nào tới Dify. Khi sửa workflow, chạy lại scripts/sync_preprocess.py.
import html
import json
import re
import unicodedata


def text_clean(value):
    value = unicodedata.normalize('NFKC', html.unescape(str(value or '')))
    value = re.sub(r'<(script|style)\b[^>]*>.*?</\1\s*>', ' ', value, flags=re.I | re.S)
    value = re.sub(r'<!--.*?-->|<[^>]+>', ' ', value, flags=re.S)
    value = ''.join(c for c in value if not unicodedata.category(c).startswith('C') or c in '\n\t')
    return re.sub(r'\s+', ' ', value).strip()


def fold(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', value.lower().replace('đ','d')) if not unicodedata.combining(c))


def blank_state():
    return {'profile': {}, 'topic': '', 'clarify_turns': 0, 'pending_fields': [], 'turn': 0}


def current_sign(text, pattern):
    for hit in re.finditer(pattern, text):
        before = text[max(0, hit.start() - 35):hit.start()]
        if hit.group() in ('khong tho duoc','khong the tho duoc'):
            return True
        if not re.search(r'\b(?:khong|chua|het)\s+(?:(?:he|con|co|bi|gap|thay|dau hieu|trieu chung)\s+){0,4}$', before) and not re.search(r'\b(?:tung bi|tien su|truoc day bi)\s*$', before):
            return True
    return False


# Self-harm / suicide signals (folded, no diacritics). Bare 'tu tu' is avoided because it
# also means 'tu tu' (slowly); bare 'muon chet' is avoided because 'dau muon chet' is a
# common figure of speech.
CRISIS_PHRASES = ['muon tu tu','dinh tu tu','nghi den tu tu','nghi toi tu tu','y dinh tu tu',
    'muon tu sat','tu sat','ket lieu cuoc doi','ket lieu ban than','ket lieu doi minh',
    'khong muon song','chan song','khong con ly do de song','khong con muon song',
    'muon chet di cho xong','chi muon chet','muon bien mat khoi the gian',
    'tu lam hai ban than','tu lam dau ban than','tu hai ban than','rach tay','cat co tay',
    'uong thuoc de chet','uong thuoc tu tu','nhay lau tu tu','muon treo co','dinh treo co','treo co tu tu']


def crisis_sign(text, phrase):
    for hit in re.finditer(r'\b' + re.escape(phrase) + r'\b', text):
        before = text[max(0, hit.start() - 40):hit.start()]
        if re.search(r'\b(?:khong|chua|chang|ko)\s+(?:(?:he|co|con|y|dinh|nghi|bao gio|tung|muon)\s+){0,4}$', before):
            continue
        return True
    return False


def main(query: str, state_json: str) -> dict:
    original = str(query or '')
    cleaned = text_clean(original)
    # Basic redaction only. Dify itself may still retain the original chat message.
    cleaned, emails = re.subn(r'[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}', '[email]', cleaned)
    cleaned, phones = re.subn(r'(?<!\d)(?:\+84|0)(?:[ .-]?\d){9}(?!\d)', '[điện thoại]', cleaned)
    cleaned, ids = re.subn(r'(?<!\d)\d{12}(?!\d)', '[mã định danh]', cleaned)
    normalized = fold(cleaned)
    try:
        state = json.loads(state_json or '{}')
        if not isinstance(state, dict) or not isinstance(state.get('profile', {}), dict): state = blank_state()
    except (ValueError, TypeError):
        state = blank_state()
    route = 'normal'
    if normalized in ['/reset','bat dau lai','xoa hoi thoai','chu de moi']:
        state = blank_state(); route = 'reset'
    elif not cleaned or len(cleaned) > 4000 or not re.search(r'[\w]', cleaned):
        route = 'invalid'
    elif any(crisis_sign(normalized, p) for p in CRISIS_PHRASES):
        route = 'crisis'
    else:
        phrases = ['dau bung du doi','dau bung rat du doi','dau bung dot ngot va du doi','dau bung ngay cang du doi','dau quanh ron du doi','dau bung kem ngat','non ra mau','oi ra mau','dau bung dot ngot du doi','dau bung du doi dot ngot','di ngoai phan den nhu hac in','dau nguc du doi','kho tho nang','khong tho duoc','khong the tho duoc','bat tinh','chay mau khong cam','meo mieng','yeu liet','uong qua lieu','co giat','mat thi luc dot ngot','dot ngot mat thi luc','dau dau dot ngot du doi','yeu liet dot ngot','kho noi dot ngot']
        headache = r'\b(?:dau dau(?!\s+goi)|nhuc dau|dau (?:o |vung )?dinh dau)\b'
        walking_difficulty = r'\b(?:khong the (?:tu )?di lai|khong (?:tu )?di lai duoc|kho di lai|mat thang bang)\b'
        if any(current_sign(normalized, re.escape(phrase)) for phrase in phrases) or (
            current_sign(normalized, headache) and current_sign(normalized, walking_difficulty)
        ):
            route = 'urgent'
    return {'reset_count':0,'cleaned_query': cleaned[:4000], 'normalized_query': normalized[:4000], 'state_json': json.dumps(state,ensure_ascii=False), 'route': route,
            'input_quality': json.dumps({'length_before':len(original),'length_after':len(cleaned),'email_redactions':emails,'phone_redactions':phones,'id_redactions':ids},ensure_ascii=False)}
