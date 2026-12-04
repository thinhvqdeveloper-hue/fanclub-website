# Góp Sao Thắp Sáng (Fanclub Vương Quốc Thịnh)

Website giúp fandom ghi lại số lượt bình chọn mỗi ngày, theo dõi tiến độ chung của cả fandom và tặng quà tri ân cho fan. Lấy cảm hứng về nghiệp vụ từ trang "Góp Gỗ Hái Mai" nhưng thiết kế lại toàn bộ giao diện.

**Trạng thái: Phase 1, bản demo MVP** để khách hàng duyệt giao diện. Mọi "backend" chạy trong trình duyệt, chưa có máy chủ.

## Tài liệu
- [docs/01-phan-tich-nghiep-vu.md](docs/01-phan-tich-nghiep-vu.md): phân tích trang tham khảo, nghiệp vụ, điểm cải tiến
- [docs/02-cloudflare-free-tier.md](docs/02-cloudflare-free-tier.md): đánh giá free tier của Cloudflare (kết luận: đủ)
- [docs/03-api-va-phase-2.md](docs/03-api-va-phase-2.md): hợp đồng API, lược đồ database, kế hoạch Phase 2

## Hai "cờ" giao diện: phong cách × bảng màu
- **Phong cách thiết kế** (bố cục, kiểu chữ, cách trình bày): `default`, `pro`, `garden`, `taste`. Chọn bằng `?style=<id>` trên đường dẫn, hoặc trong hộp "Giao diện" của trang fan. Bản demo có thêm ô chọn nhanh ở góc dưới bên phải để khách so sánh.
- **Bảng màu** (6 bảng: Biển sao, Giáng sinh, Tết, Ấm áp, Se lạnh, Đêm sao): ban quản trị đặt mặc định cho cả trang, fan tự đổi được.
- 4 × 6 = 24 kiểu nhìn, nhưng chỉ có một backend và một bộ nghiệp vụ. Trang quản trị luôn dùng phong cách Default.
- Khi khách chốt một phong cách, có thể xóa các file `views/<id>.js` và `css/styles/<id>.css` còn lại, rồi sửa danh sách trong `core/styles.js` và đoạn script đầu `index.html`.

## Cấu trúc
```
web/                      <- toàn bộ website, đăng thẳng lên GitHub Pages hoặc Cloudflare
  index.html              trang fan (khung trống, nạp phong cách đang chọn)
  admin.html              trang quản trị
  assets/css/themes.css   6 bảng màu (chỉ gồm các biến màu)
  assets/css/app.css      component dùng chung + toàn bộ phong cách Default
  assets/css/styles/      CSS riêng của từng phong cách khác (pro.css, garden.css, taste.css)
  assets/img/artist.webp  ảnh nghệ sĩ (tạm, khách sẽ gửi ảnh chính thức)
  assets/js/config.js     cấu hình: nghệ sĩ, API_MODE, Google Client ID, nhạc
  assets/js/app.js        nạp phong cách đang chọn
  assets/js/views/        mỗi phong cách một file: chỉ lo bố cục và hiển thị
  assets/js/admin.js      logic trang quản trị
  assets/js/core/fan.js          bộ điều khiển trang fan: dữ liệu + thao tác, dùng chung cho mọi phong cách
  assets/js/core/styles.js       danh sách phong cách
  assets/js/core/api.js          lớp gọi API duy nhất (mock hoặc http)
  assets/js/core/mock-server.js  backend giả lập = đặc tả nghiệp vụ cho Phase 2
  assets/js/core/auth.js         đăng nhập Google (thật hoặc giả lập)
  assets/js/core/theme.js        bảng màu + hiệu ứng nền
  assets/js/core/ui.js           icon, modal, toast...
```

## Chạy trên máy
Trang dùng ES module nên phải mở qua máy chủ web, không mở trực tiếp file được:
```powershell
python -m http.server 5173 --directory web
```
Sau đó mở http://localhost:5173. Nếu sửa code mà trình duyệt chưa nhận, bấm Ctrl+F5.

## Tài khoản demo
Bấm "Đăng nhập", sẽ hiện bộ chọn tài khoản giả lập:
- **Bạn Fan Mới**: lần đầu vào, được hỏi đặt tên
- **Sao Băng**: fan đã có 2 tuần lịch sử
- **Ban Quản Trị**: vào được `admin.html`

Mẹo cho bản demo: thêm `?as=saobang` (hoặc `fan.moi`, `admin`, `out`) vào đường dẫn để vào thẳng bằng tài khoản đó. Tham số này tự tắt khi đã cấu hình Google Client ID.

Muốn tạo lại dữ liệu mẫu: Trang quản trị, mục Cài đặt, bấm "Đặt lại dữ liệu demo".

## Đăng bản demo lên GitHub Pages
1. Tạo repository trên GitHub rồi đẩy thư mục dự án lên.
2. Vào Settings, mục Pages. Ở phần Source chọn **GitHub Actions**, hoặc chọn "Deploy from a branch" và trỏ tới nhánh `main`, thư mục `/web` (GitHub chỉ cho chọn `/` hoặc `/docs`; nếu chọn theo nhánh thì đổi tên `web` thành `docs` hoặc dùng workflow dưới đây).
3. Workflow gợi ý `.github/workflows/pages.yml`:
```yaml
name: Deploy demo
on: { push: { branches: [main] } }
permissions: { pages: write, id-token: write }
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: { name: github-pages }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/upload-pages-artifact@v3
        with: { path: web }
      - uses: actions/deploy-pages@v4
```

## Đổi sang nghệ sĩ khác
Sửa `ARTIST` trong `web/assets/js/config.js`. Hạng mục, nội dung bình chọn, mục tiêu, hướng dẫn và giao diện mặc định thì chỉnh trong trang quản trị.
