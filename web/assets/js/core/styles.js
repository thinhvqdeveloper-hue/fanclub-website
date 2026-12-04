// Danh sách phong cách thiết kế (trục thứ 2, độc lập với bảng màu).
// Mỗi phong cách = 1 file views/<id>.js (bố cục + render) + 1 file assets/css/styles/<id>.css (tùy chọn).
// Chọn phong cách: ?style=<id> trên URL, hoặc localStorage 'gst_style'. Đổi phong cách thì tải lại trang.
export const STYLES = [
  { id: 'default', badge: 'Default', name: 'Biển sao', desc: 'Bản thiết kế đầu tiên: thẻ bo tròn, thanh năng lượng có ngôi sao.' },
  { id: 'pro', badge: 'UI UX Pro Max', name: 'Bảng điều khiển', desc: 'Bố cục kiểu ứng dụng: thanh điều hướng bên, ô số liệu dạng bento và biểu đồ gọn như một phòng điều khiển.' },
  { id: 'garden', badge: 'Garden', name: 'Tạp chí', desc: 'Trang báo in: măng-sét chữ có chân, mỗi hạng mục là một bài báo, bảng xếp hạng như bảng in và biểu đồ tối giản.' },
  { id: 'taste', badge: 'Taste', name: 'Sân khấu', desc: 'Ảnh nghệ sĩ trong khung sân khấu, chữ lớn; mỗi hạng mục là một tiết mục, tiến độ sáng dần như hàng lightstick.' }
];
const KEY = 'gst_style';

export function currentStyleId() {
  try {
    const q = new URLSearchParams(location.search).get('style');
    if (q && STYLES.some(s => s.id === q)) { localStorage.setItem(KEY, q); return q; }
    const v = localStorage.getItem(KEY);
    return STYLES.some(s => s.id === v) ? v : 'default';
  } catch (e) { return 'default'; }
}
export const currentStyle = () => STYLES.find(s => s.id === currentStyleId()) || STYLES[0];

export function setStyle(id) {
  try { localStorage.setItem(KEY, id); } catch (e) { /* bỏ qua */ }
  const u = new URL(location.href);
  u.searchParams.set('style', id);
  location.href = u.toString();
}
