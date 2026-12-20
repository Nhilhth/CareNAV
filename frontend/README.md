# CareNAV

CareNAV dùng Next.js cho cổng bệnh nhân, FastAPI cho hội thoại và Spring Boot để đọc danh mục PostgreSQL. Workflow NAVi trên Dify thực hiện hỏi làm rõ, kiểm tra nguồn tri thức và định hướng chuyên khoa với GPT-5. FastAPI nhận mã chuyên khoa đã được workflow kiểm tra, sau đó gọi Spring Boot để lấy danh sách cơ sở.

## Chạy danh mục bệnh viện trên Windows

Cài Docker có Docker Compose và Node.js 24. Mở PowerShell ở thư mục chứa `backend/`, `frontend/` và `database/`.

```powershell
docker compose -f backend/compose.yaml up -d --build
cd frontend
npm ci
npm run dev -- --hostname 127.0.0.1 --port 3001
```

Mở tab **Cơ sở y tế** và thử tìm `Chợ Rẫy` hoặc lọc theo **Tim mạch**. Giao diện chạy tại [http://127.0.0.1:3001](http://127.0.0.1:3001).

Backend chỉ mở cổng FastAPI ở `127.0.0.1:8000`. Spring Boot và PostgreSQL giao tiếp trên mạng Docker. Có thể kiểm tra trực tiếp kết quả danh mục khi các dịch vụ đã khởi động.

```powershell
curl.exe "http://127.0.0.1:8000/api/v1/facilities/search?specialty=cardiology"
```

## Bật Chat AI với Dify

1. Trong Dify Studio, cài model provider **OpenAI**, nhập thông tin xác thực của provider và import [NAVi-CareNAV.yml](../backend/dify/NAVi-CareNAV.yml).
2. Kiểm tra các node LLM dùng `gpt-5`. Ở node **Knowledge Retrieval**, chọn kho tri thức y khoa đã kiểm duyệt của workspace. Nếu bản import ánh xạ đúng kho hiện có, có thể dùng kho đó.
3. Publish Chatflow. Trong **API Access**, tạo app key cho workflow vừa publish và sao chép URL Service API có đuôi `/v1`.
4. Ở thư mục gốc CareNAV, tạo tệp cấu hình từ mẫu.

```powershell
Copy-Item backend/ai-gateway/.env.example backend/ai-gateway/.env
```

Điền `DIFY_API_KEY` và `DIFY_BASE_URL` trong `backend/ai-gateway/.env`. Khóa OpenAI được cấu hình trong Dify. Khóa Dify được FastAPI đọc phía máy chủ.

```powershell
docker compose --env-file backend/ai-gateway/.env -f backend/compose.yaml up -d --build ai-gateway
```

Nếu tự host Dify, dùng địa chỉ mà container FastAPI có thể truy cập. Workflow nhận dữ liệu danh mục qua Service API, vì vậy chỉ gateway cần kết nối tới Dify. Xem [tài liệu Chatflow API](https://docs.dify.ai/en/api-reference/guides/chatflow) và [hướng dẫn import ứng dụng](https://docs.dify.ai/en/cloud/use-dify/workspace/export-import-apps).

Trong tab **Chat AI**, chấp nhận điều khoản chuyển tiếp hội thoại và thử `Tìm bệnh viện khám tim mạch ở TP.HCM`. FastAPI che email, số điện thoại phổ biến và chuỗi 12 chữ số trước khi gọi Dify. Khi phát hiện mẫu dấu hiệu khẩn cấp từ luồng NAVi, gateway trả cảnh báo trước bước gọi mô hình.

## Dữ liệu và phạm vi

- PostgreSQL khởi tạo schema và seed trên volume mới. Seed gồm 8 bệnh viện, 12 chuyên khoa và 19 liên kết có nguồn công bố. Địa chỉ là thông tin cơ sở công bố và giờ khám cần xác nhận qua trang bệnh viện. [Xem dữ liệu và nguồn](../database/02-hcm-hospital-seed.sql).
- Nếu đã có volume với schema CareNAV, có thể nạp seed bằng lệnh dưới đây. Seed hỗ trợ chạy lại trên cùng database.

```powershell
docker compose -f backend/compose.yaml exec postgres psql -U carenav -d carenav -v ON_ERROR_STOP=1 -f /docker-entrypoint-initdb.d/02-catalog.sql
```

- API mới phục vụ tra cứu danh mục và hội thoại điều hướng. Kết quả cơ sở được lọc theo chuyên khoa hoặc từ khóa và có liên kết nguồn. Giao diện đặt lịch và hồ sơ bệnh nhân là luồng mô phỏng.
- Bản nháp triệu chứng được giữ trong phiên trình duyệt. Kho hội thoại trên Dify tuân theo cấu hình của workspace Dify. Dịch vụ email có hướng dẫn riêng. [Xem hướng dẫn dịch vụ thông báo](../backend/notification-service-handoff.md).

## Cập nhật

- Thêm seed PostgreSQL cùng nguồn công bố của các bệnh viện và API danh mục Spring Boot.
- Thêm gateway FastAPI cho Dify, phiên chat có xác nhận đồng ý và phản hồi SSE.
- Cập nhật NAVi theo workflow gốc với nhánh tra cứu đi qua backend và nhánh hỏi đáp có kiểm tra nguồn.
- Kết nối tab Cơ sở y tế và Chat AI với API cùng tên miền của Next.js.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.