// Trang fan: nạp đúng phong cách thiết kế (views/<id>.js). Mỗi phong cách tự gọi boot() của core/fan.js.
import { currentStyleId } from './core/styles.js';

const id = currentStyleId();
import(`./views/${id}.js`).catch((e) => {
  console.error('Không nạp được phong cách', id, e);
  if (id !== 'default') { try { localStorage.removeItem('gst_style'); } catch (x) { /* bỏ qua */ } import('./views/default.js'); }
});
