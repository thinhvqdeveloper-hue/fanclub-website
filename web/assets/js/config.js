// Cấu hình triển khai. Nội dung có thể thay đổi khi đang chạy (hạng mục, mục tiêu, hướng dẫn,
// giao diện mặc định...) nằm trong "Cài đặt" của trang quản trị, không nằm ở đây.
window.APP_CONFIG = {
  SITE_TITLE: 'Góp Sao Thắp Sáng',

  ARTIST: {
    name: 'Vương Quốc Thịnh',
    fandom: 'Fanclub Vương Quốc Thịnh',
    monogram: 'VQT'
  },

  // 'mock' = bản demo Phase 1: toàn bộ "backend" chạy ngay trong trình duyệt, dữ liệu lưu ở localStorage.
  // 'http' = Phase 2: gọi Worker thật tại API_URL (ví dụ '/api'). Hợp đồng API giống hệt nhau.
  API_MODE: 'mock',
  API_URL: '/api',

  // Điền Client ID (OAuth, loại Web) để dùng nút Google thật. Để trống thì bản demo dùng bộ chọn tài khoản giả lập.
  GOOGLE_CLIENT_ID: '',

  // Nhạc nền (tùy chọn): file mp3 hoặc ID playlist YouTube. Để trống thì ẩn nút nhạc.
  MUSIC_URL: '',
  YOUTUBE_PLAYLIST_ID: '',

  // Tự làm mới bảng tổng hợp (giây), chỉ khi tab đang hiện.
  REFRESH_SECONDS: 60,
  IDLE_MINUTES: 10,          // không thao tác quá số phút này thì ngừng tự làm mới (tiết kiệm request)

  // Chỉ dùng cho bản demo: các email được coi là admin.
  DEMO_ADMIN_EMAILS: ['admin.demo@gmail.com']
};
