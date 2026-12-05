# Góp Sao Thắp Sáng (Fanclub Vương Quốc Thịnh)

Website giúp fan cùng nhau bình chọn cho nghệ sĩ mỗi ngày và báo cáo kết quả. Mỗi fan dùng **tài khoản bình chọn của chính mình**; website chỉ hướng dẫn, đếm lượt, xếp hạng và tri ân.

**Trạng thái: Phase 1, bản demo MVP.** Mọi "backend" chạy trong trình duyệt (localStorage), chưa có máy chủ. Giao diện có một phong cách duy nhất, bảng màu mặc định "Biển sao" (còn 5 bảng màu khác để đổi).

## Cách hoạt động
1. Fan đăng nhập bằng Gmail, đặt tên Zalo (tên duy nhất trong fandom).
2. Ban quản trị duyệt (có thể tắt bước duyệt trong Cài đặt).
3. Fan bấm **Bắt đầu phiên bình chọn**: phiên liệt kê các hạng mục đang mở, kèm nội dung cần nhập (có nút sao chép).
4. Fan tự bình chọn trên trang chính thức, rồi đánh dấu từng hạng mục ✓ thành công / ✗ lỗi và lưu báo cáo.
5. Giới hạn: tối đa N phiên mỗi ngày, nghỉ M phút giữa hai phiên (mặc định 6 phiên, 30 phút). Phiên chưa báo cáo hết hạn lúc 0h.
6. Bảng Vinh Danh theo ngày / tuần / tất cả; chuỗi ngày liên tiếp; huy hiệu (chuỗi 3/7/30 ngày, Chính xác, Dậy sớm, Top 3 tuần).

Trang quản trị: tổng quan 14 ngày, duyệt / khóa / đổi tên thành viên, sửa hạng mục và nội dung bình chọn, giới hạn phiên, thông báo, bảng màu mặc định.

## Cấu trúc
```
web/                      <- toàn bộ website, đăng thẳng lên GitHub Pages hoặc Cloudflare
  index.html              trang fan
  admin.html              trang quản trị
  assets/css/themes.css   6 bảng màu (chỉ gồm các biến màu)
  assets/css/app.css      toàn bộ giao diện
  assets/img/artist.webp  ảnh nghệ sĩ
  assets/js/config.js     cấu hình: nghệ sĩ, API_MODE, Google Client ID
  assets/js/app.js        trang fan
  assets/js/admin.js      trang quản trị
  assets/js/core/api.js          lớp gọi API duy nhất (mock hoặc http)
  assets/js/core/mock-server.js  backend giả lập = đặc tả nghiệp vụ cho Phase 2
  assets/js/core/auth.js         đăng nhập Google (thật hoặc giả lập)
  assets/js/core/theme.js        bảng màu + hiệu ứng nền
  assets/js/core/ui.js           icon, modal, toast...
```

## Chạy trên máy
Trang dùng ES module nên phải mở qua máy chủ web:
```powershell
python -m http.server 5173 --directory web
```
Sau đó mở http://localhost:5173 (Ctrl+F5 nếu trình duyệt chưa nhận code mới).

## Tài khoản demo
Thêm `?as=<tên>` vào đường dẫn để vào thẳng (tự tắt khi đã cấu hình Google Client ID):

| `?as=`    | Tài khoản         | Tình huống                              |
|-----------|-------------------|-----------------------------------------|
| `fan`     | Bạn Fan Mới       | lần đầu vào, phải đặt tên Zalo          |
| `saobang` | Sao Băng          | fan đã duyệt, có 2 tuần lịch sử         |
| `cho`     | Hoa Hướng Dương   | đang chờ duyệt                          |
| `bi`      | Gió Lạ            | bị khóa                                 |
| `admin`   | Ban Quản Trị      | vào được `admin.html`                   |
| `out`     | (đăng xuất)       |                                         |

Tạo lại dữ liệu mẫu: Trang quản trị, mục Cài đặt, "Đặt lại dữ liệu demo".

## API (hợp đồng cho Phase 2)
Mọi lời gọi là `POST /api` với `{ action, ...payload }` và header `Authorization: Bearer <Google ID token>`. `mock-server.js` là bản chạy được của đúng hợp đồng này.

| action | Ai gọi | Payload | Ghi chú |
|---|---|---|---|
| `config` | công khai | | tên trang, bảng màu, thông báo, số liệu công khai |
| `me` | fan | | trạng thái, hạn mức hôm nay, phiên hôm nay, chuỗi, huy hiệu |
| `register` | fan | `{ zalo }` | 2–40 ký tự, không trùng |
| `start` | fan đã duyệt | | mở phiên mới (kiểm tra hạn mức, thời gian nghỉ, phiên đang mở) |
| `report` | fan | `{ sessionId, items:[{catId, report}] }` | `report`: `none` chưa, `ok` thành công, `err` lỗi |
| `leaderboard` | fan | | top ngày / tuần / tất cả + hạng của mình |
| `adminOverview`, `adminUsers`, `adminSetStatus`, `adminRename`, `adminSettings`, `adminSaveSettings`, `adminResetDemo` | admin | | quản trị |

## Phase 2: Cloudflare (miễn phí)
- Cloudflare Pages phục vụ `web/`; một Worker xử lý `/api`, kiểm tra Google ID token, lưu vào D1 (SQLite).
- Bảng D1: `users`, `categories`, `sessions` (các hạng mục của một phiên lưu chung một dòng JSON), `settings`.
- Ước tính 50 người dùng cùng lúc, ~500 fan/ngày: khoảng 10–20 nghìn request/ngày (giới hạn miễn phí 100 nghìn), vài nghìn dòng ghi/ngày (giới hạn 100 nghìn). Gói miễn phí dư sức, chưa cần VPS.

## Đăng bản demo lên GitHub Pages
Workflow `.github/workflows/pages.yml` tự đăng thư mục `web/` mỗi lần đẩy lên nhánh `main` (Settings → Pages → Source: GitHub Actions).

## Đổi sang nghệ sĩ khác
Sửa `ARTIST` trong `web/assets/js/config.js`. Hạng mục, nội dung bình chọn, giới hạn phiên, thông báo và bảng màu mặc định chỉnh trong trang quản trị.
