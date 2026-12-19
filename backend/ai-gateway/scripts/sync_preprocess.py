"""Chép code node 110 của workflow NAVi sang ai-gateway/preprocess.py.

Cách dùng (cần PyYAML):  python scripts/sync_preprocess.py ../dify/NAVi-CareNAV.yml
"""
import pathlib
import sys

import yaml

HEADER = '''# Đồng bộ nguyên văn từ node 110 ("P01.02 · Làm sạch và sàng lọc") của workflow
# NAVi v3.6.12 (backend/dify/NAVi-CareNAV.yml). Gateway chạy cùng luật trước khi gửi
# bất kỳ nội dung nào tới Dify. Khi sửa workflow, chạy lại scripts/sync_preprocess.py.
'''


def main(path: str) -> None:
    data = yaml.safe_load(pathlib.Path(path).read_text(encoding="utf-8"))
    nodes = {node["id"]: node["data"] for node in data["workflow"]["graph"]["nodes"]}
    target = pathlib.Path(__file__).resolve().parent.parent / "preprocess.py"
    target.write_text(HEADER + nodes["110"]["code"].rstrip() + "\n", encoding="utf-8")
    print(f"Đã cập nhật {target}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "../dify/NAVi-CareNAV.yml")
