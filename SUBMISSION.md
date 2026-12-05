# Submission — Take Ownership Web Shop

## Thành viên nhóm
- Huỳnh Trung Nghĩa

## URL mở ứng dụng
- Chạy `npm run dev` tại thư mục gốc và mở trình duyệt tới: `http://127.0.0.1:5173`
- Backend API chạy tại: `http://127.0.0.1:8000`

## Các mục "Extras, if there's time" đã hoàn thành
1. **Sắp xếp sản phẩm** theo giá (thấp → cao, cao → thấp) và theo phần trăm pin (cao → thấp, thấp → cao).
2. **Lưu giỏ hàng qua refresh** trình duyệt bằng `localStorage`.
3. **Kiểm tra định dạng SĐT và Email khi đặt hàng**: SĐT đúng 10 chữ số bắt đầu bằng `0` (`0901234567`), email hợp lệ (`name@domain.com`).
4. **Xoá sản phẩm trong Quản trị** có hộp thoại xác nhận trước khi xoá.
5. **Đổi trạng thái đơn hàng trong Quản trị**: khi chuyển đơn sang `Đã huỷ` (`Cancelled`), số lượng sản phẩm được hoàn lại vào tồn kho.
6. **Tra cứu đơn hàng theo số điện thoại** tại `/orders/lookup`.
7. **Tổng quan Quản trị (Admin Overview)**: hiển thị doanh thu (trừ đơn đã huỷ, gồm phí vận chuyển), tổng số đơn hàng, và danh sách thiết bị tồn kho thấp (`stock <= 3`, gồm cả máy hết hàng).
8. **Tính năng tự chọn**: Thanh lọc nhanh theo danh mục (pill buttons) cùng bộ lọc nhanh **"Chỉ hiện còn hàng"** và **"Pin tốt ≥ 85%"** ngay trên trang chủ.
9. **Giao diện Việt / Anh**: chuyển bằng nút VI/EN bên phải giỏ hàng, ghi nhớ lựa chọn sau khi tải lại trang và giữ nguyên giỏ hàng, bộ lọc, nội dung đơn đang nhập.
10. **Giao diện sáng / tối và bố cục điện thoại**: trang mua hàng và quản trị thích ứng với màn hình nhỏ; hộp thoại hỗ trợ bàn phím, Escape và trả focus về nút mở.
11. **Chatbox Trợ lý mua sắm AI (Gemini API)**: tư vấn thiết bị trực tiếp từ tồn kho SQLite thực tế, chính sách phí giao hàng và COD qua file cấu hình `.env`.

## Những gì chưa xong
- Không có (đã hoàn thành toàn bộ phần bắt buộc và toàn bộ mục Extras).

## Bước cài đặt thêm
- Không cần cài đặt thêm ngoài `npm install` (đã cấu hình `postinstall` chạy `uv sync` tự động) và Google Chrome có sẵn trên máy để chạy test E2E.
