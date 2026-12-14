<div align="center">

  <h1>Take Ownership</h1>
  <p><strong>Cửa hàng thiết bị công nghệ tân trang</strong></p>
  <p>Từ lựa chọn thiết bị, tư vấn mua sắm đến đặt hàng và quản lý tồn kho.</p>
  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19">
    <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5">
    <img src="https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white" alt="Python 3.12 trở lên">
    <img src="https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white" alt="FastAPI">
    <img src="https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white" alt="SQLite">
  </p>

</div>

**Take Ownership** là ứng dụng web bán laptop, điện thoại, máy tính bảng và phụ kiện tân trang, với thông tin minh bạch về ngoại hình, tình trạng pin, giá và số lượng còn lại. Dự án được thực hiện trong khuôn khổ **Take Ownership Build Challenge**, thử thách xây dựng web shop trong 90 phút với **Kiro** và quy trình **AgentWorks**.

<p align="center">
  <a href="https://take-ownership-aws.vercel.app">
    <img src="https://img.shields.io/badge/Mở_website-Take_Ownership-111111?style=flat&logo=vercel&logoColor=white" alt="Mở website Take Ownership" height="20">
  </a>
</p>

**Trải nghiệm trực tiếp:** [take-ownership-aws.vercel.app](https://take-ownership-aws.vercel.app)

*Bản demo portfolio trên Vercel. Đơn hàng và tồn kho được lưu tạm theo từng phiên máy chủ, có thể được đặt lại hoặc khác nhau giữa các phiên; hãy sử dụng thông tin giả khi thử đặt hàng.*

## Thành tích

**Giải Nhất — Take Ownership Build Challenge**

Người thực hiện: **Huỳnh Trung Nghĩa**

Kết quả được ban tổ chức **AI AWS Cloud Club HUFLIT** xác nhận qua email với tiêu đề *“[Take Ownership Build Challenge] Chúc mừng bạn đạt giải Nhất!”*.

Trong email thông báo kết quả, ban tổ chức ghi nhận ba điểm nổi bật:

- **Trải nghiệm người dùng:** skip link, lỗi theo từng trường, thông báo toast, hai ngôn ngữ, chế độ tối và bố cục phù hợp trên điện thoại.
- **Kiểm thử:** 88 test pytest và 8 test E2E tại thời điểm đánh giá, bao gồm kiểm tra bố cục ở nhiều kích thước màn hình.
- **Trợ lý mua sắm:** sử dụng tồn kho thực tế và vẫn hỗ trợ tư vấn khi không có API key.

*Thông tin giải thưởng được trình bày theo email xác nhận của ban tổ chức; giấy chứng nhận chưa được cấp tại thời điểm cập nhật README.*

## Tính năng

| Khu vực | Chức năng |
| --- | --- |
| **Danh mục thiết bị** | Tìm kiếm, lọc danh mục và tình trạng ngoại hình, sắp xếp theo giá hoặc pin; lọc nhanh thiết bị còn hàng và pin từ 85%. |
| **Chi tiết sản phẩm** | Hiển thị giá, tồn kho, phân loại A/B/C/Parts, tình trạng pin và thông tin chi tiết song ngữ. |
| **Giỏ hàng và đặt hàng** | Lưu giỏ bằng `localStorage`, cập nhật số lượng theo tồn kho, kiểm tra thông tin khách hàng và đặt hàng COD. |
| **Tra cứu đơn** | Xem trạng thái đơn hàng bằng số điện thoại đã dùng khi đặt hàng. |
| **Quản trị sản phẩm** | Thêm, sửa, xóa sản phẩm; chỉnh sửa thông tin chi tiết và xác nhận trước khi xóa. |
| **Quản trị đơn hàng** | Theo dõi đơn, đổi trạng thái, hoàn tồn kho khi hủy; xem tổng quan doanh thu, số đơn và thiết bị tồn thấp. |
| **Trợ lý mua sắm** | Tư vấn từ danh mục và tồn kho SQLite; tích hợp Gemini khi có cấu hình API. |
| **Trải nghiệm sử dụng** | Tiếng Việt / tiếng Anh, giao diện sáng / tối, bố cục desktop / tablet / mobile và thao tác bàn phím. |

Phí vận chuyển là **30.000 ₫** với đơn dưới **500.000 ₫**; miễn phí từ **500.000 ₫**. Backend kiểm tra tồn kho khi tạo đơn, lưu đơn giá tại thời điểm mua và hoàn kho khi đơn được hủy. Đơn đã hủy không thể chuyển lại sang trạng thái đang xử lý.

## Chạy nhanh

Cài **Node.js 22.12+**, **Python 3.12+** và [uv](https://docs.astral.sh/uv/getting-started/installation/) trước khi chạy. **Google Chrome** cần có trên máy nếu chạy kiểm thử E2E.

```powershell
git clone https://github.com/solvarhuynh/take-ownership-aws.git
cd take-ownership-aws
npm install
npm run dev
```

`npm install` cài các gói frontend và tự chạy `uv sync` để cài môi trường Python. Khi khởi động với cơ sở dữ liệu mới, backend tự nạp 10 thiết bị mẫu từ [seed/seed-products.json](seed/seed-products.json).

| Địa chỉ | Nội dung |
| --- | --- |
| [Mở cửa hàng](https://take-ownership-aws.vercel.app) | Giao diện cửa hàng trực tuyến |
| [Quản trị sản phẩm](https://take-ownership-aws.vercel.app/admin/products) | Quản trị sản phẩm demo |
| [Quản trị đơn hàng](https://take-ownership-aws.vercel.app/admin/orders) | Quản trị đơn hàng demo |
| [Tài liệu API](https://take-ownership-aws.vercel.app/docs) | Tài liệu API tương tác của FastAPI |
| [Thông tin cửa hàng](https://take-ownership-aws.vercel.app/api/meta) | Danh mục, phân loại và chính sách vận chuyển |

Bảng trên dẫn đến bản demo online. Khi chạy trên máy bằng `npm run dev`, mở `http://127.0.0.1:5173`; API chạy tại `http://127.0.0.1:8000`. Nhấn `Ctrl+C` trong terminal để dừng cả frontend và backend cục bộ.

### Dữ liệu cục bộ

SQLite mặc định được lưu tại `backend/take_ownership.db`, giữ lại dữ liệu sau khi khởi động lại và không được đưa vào Git. Có thể đặt biến môi trường `TAKE_OWNERSHIP_DB` để dùng đường dẫn khác.

Để đưa dữ liệu về bộ mẫu:

```powershell
npm run seed
```

**Lệnh này xóa toàn bộ đơn hàng và thay dữ liệu sản phẩm bằng bộ mẫu.** Sao lưu cơ sở dữ liệu trước nếu cần giữ dữ liệu hiện tại.

### Cấu hình trợ lý mua sắm

Ứng dụng chạy được mà không cần API key. Khi chưa cấu hình Gemini hoặc dịch vụ không phản hồi thành công, trợ lý dùng logic tư vấn cục bộ dựa trên danh mục thực tế, hỗ trợ gợi ý thiết bị và giải thích chính sách mua hàng.

Để bật tư vấn qua Gemini, tạo `.env` từ mẫu tại thư mục gốc nếu chưa có file này:

```powershell
Copy-Item .env.example .env
```

Điền `GEMINI_API_KEY` và chọn `GEMINI_MODEL` phù hợp với quyền truy cập của tài khoản. File `.env` đã được loại khỏi Git; không đưa API key vào mã frontend. Chế độ tư vấn cục bộ sử dụng quy tắc và tìm kiếm từ khóa, không chạy mô hình ngôn ngữ trên máy.

## Kiến trúc và công nghệ

```mermaid
flowchart LR
    U[Người dùng] --> F[React · TypeScript · Vite]
    F -->|JSON API| B[FastAPI · Python]
    B -->|SQLAlchemy Core| D[(SQLite)]
    B --> I[Ảnh sản phẩm trong seed/images]
    B --> C[Trợ lý mua sắm]
    C --> L[Tư vấn cục bộ]
    C -. Khi có API key .-> G[Gemini API]
```

- **Frontend:** React 19, TypeScript 5, Vite 6, React Router 7 và Lucide React.
- **Backend:** FastAPI, Pydantic, SQLAlchemy Core và Uvicorn; tách xử lý API, kiểm tra nghiệp vụ và dữ liệu.
- **Dữ liệu:** SQLite lưu sản phẩm, thông tin chi tiết, đơn hàng và dòng đơn hàng. Các thao tác ghi phụ thuộc tồn kho dùng transaction để xử lý yêu cầu đồng thời.
- **Kiểm thử:** Vitest và Testing Library cho frontend, pytest cho backend, Playwright với Google Chrome cho các luồng E2E.
- **Quy trình phát triển:** Kiro và AgentWorks; tài liệu yêu cầu, kế hoạch, nhật ký và kiểm chứng được lưu trong repo.

## Triển khai bản demo trên Vercel

Repo có sẵn [vercel.json](vercel.json), entrypoint Python tại [api/index.py](api/index.py) và bước sao chép ảnh sang đầu ra frontend tại [scripts/build-vercel.mjs](scripts/build-vercel.mjs).

Vercel build React thành nội dung tĩnh và chạy FastAPI dưới dạng Python Function. Các đường dẫn `/api/*`, `/docs` và `/openapi.json` được chuyển đến FastAPI; ảnh thiết bị được phục vụ tĩnh; các trang cửa hàng và quản trị dùng định tuyến SPA.

```powershell
npx vercel login
npx vercel --prod
```

Phiên bản này dùng SQLite trong thư mục tạm của từng instance Vercel, tự nạp dữ liệu mẫu khi khởi tạo. Đây là dữ liệu demo, không bảo đảm lưu bền vững hoặc đồng bộ giữa các instance. Khi chạy cục bộ, SQLite vẫn được lưu trên ổ đĩa như mô tả ở trên. Để vận hành cửa hàng thật, cần chuyển sang cơ sở dữ liệu dùng chung có lưu trữ bền vững.

Nếu dùng Gemini trên Vercel, khai báo `GEMINI_API_KEY` và `GEMINI_MODEL` trong Environment Variables của project rồi redeploy. Bản demo mặc định dùng trợ lý tư vấn cục bộ; file `.env` và cơ sở dữ liệu trên máy không được upload.

## Kiểm tra và build

Chạy tại thư mục gốc sau khi cài dependencies:

```powershell
npm test                          # Frontend → backend → E2E
npm run test:frontend              # Vitest
npm run test:backend               # pytest
npm run test:e2e                   # Playwright, tự khởi động server kiểm thử
npm --workspace frontend run build # Kiểm tra TypeScript và build frontend
```

Kiểm thử bao phủ phí vận chuyển, dữ liệu đầu vào, tồn kho, yêu cầu đồng thời, đơn hàng, giỏ hàng, chuyển ngôn ngữ, thao tác quản trị và bố cục ở nhiều kích thước màn hình. E2E dùng các cổng **5174 / 8001** và cơ sở dữ liệu riêng `backend/test_e2e.db`; cần để trống hai cổng này khi chạy.

Số lượng test trong phần thành tích là số được ban tổ chức ghi nhận tại thời điểm đánh giá. Xem kết quả chạy lệnh trên để biết trạng thái bộ kiểm thử ở phiên bản hiện tại.

## Cấu trúc repo

```text
take-ownership-aws/
├── frontend/
│   ├── src/
│   │   ├── components/     Thành phần giao diện và trợ lý mua sắm
│   │   ├── context/        Giỏ hàng và ngôn ngữ
│   │   └── pages/          Cửa hàng, đặt hàng và quản trị
│   └── tests/              Kiểm thử frontend
├── backend/
│   ├── app/                API, schema, nghiệp vụ, dữ liệu và chat
│   ├── data/               Dữ liệu chi tiết sản phẩm
│   ├── tests/              Kiểm thử backend
│   ├── seed.py             Lệnh đặt lại dữ liệu mẫu
│   └── e2e_server.py       Backend riêng cho E2E
├── e2e/                    Kịch bản Playwright
├── seed/                   Dữ liệu mẫu và ảnh thiết bị
├── docs/                   Yêu cầu, công nghệ và nhận diện của đề thi
├── .kiro/                  Cấu hình Kiro và quy trình AgentWorks
├── agentworks-docs/        Yêu cầu, kế hoạch, audit và kiểm chứng
├── .env.example            Mẫu cấu hình Gemini
└── SUBMISSION.md           Thông tin bài nộp cuộc thi
```

## Phạm vi sử dụng

Đây là sản phẩm phục vụ cuộc thi và trình diễn luồng thương mại điện tử. Phiên bản hiện tại sử dụng COD, chưa tích hợp cổng thanh toán trực tuyến; khu vực quản trị và API quản trị chưa có xác thực, phân quyền. Cần bổ sung các phần này trước khi triển khai cửa hàng công khai với dữ liệu khách hàng thực.

## Tài liệu và ghi nhận

- [Yêu cầu cuộc thi](docs/requirements.md), [công nghệ](docs/TECH_STACK.md) và [nhận diện thương hiệu](docs/BRAND.md).
- [Thông tin bài nộp](SUBMISSION.md) và [nhật ký phát triển](agentworks-docs/audit.md).
- [AgentWorks](https://github.com/the-khiem7/AgentWorks), quy trình hỗ trợ phát triển cùng Kiro.
- Ảnh thiết bị lấy từ Wikimedia Commons; nguồn và giấy phép của từng ảnh được ghi trong [seed/images/CREDITS.md](seed/images/CREDITS.md).

Ảnh bìa của đề thi tại `assets/cover.jpg` được tạo bằng AI. Các tài liệu đề thi trong `docs/` và dữ liệu gốc trong `seed/` được lưu để đối chiếu với bài triển khai.
