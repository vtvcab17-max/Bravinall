-- Bảng danh sách chờ Bravinall (Cloudflare D1, gói miễn phí).
-- Tạo bảng:
--   npx wrangler d1 execute bravinall-danh-sach-cho --remote --file=schema.sql
-- Xem danh sách đã thu:
--   npx wrangler d1 execute bravinall-danh-sach-cho --remote --command "SELECT email, nguon, tao_luc FROM danh_sach_cho ORDER BY tao_luc DESC"

CREATE TABLE IF NOT EXISTS danh_sach_cho (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  email   TEXT NOT NULL UNIQUE,      -- mỗi email chỉ lưu một lần
  nguon   TEXT,                      -- trang nào gửi lên (tai-mien-phi, trang-chu, dich-vu)
  ip_hash TEXT,                      -- băm SHA-256 của địa chỉ mạng, chỉ để chặn gửi hàng loạt
  tao_luc TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_danh_sach_cho_tao_luc ON danh_sach_cho (tao_luc);
CREATE INDEX IF NOT EXISTS idx_danh_sach_cho_ip ON danh_sach_cho (ip_hash, tao_luc);

-- Bảng Hợp đồng điện tử cho thuê nhà (cả Chủ nhà & Khách thuê cùng xem và ký online).
CREATE TABLE IF NOT EXISTS hop_dong_thue_nha (
  id           TEXT PRIMARY KEY,
  so_phong     TEXT,
  owner_id     TEXT,
  tenant_email TEXT,
  data_json    TEXT NOT NULL,
  trang_thai   TEXT NOT NULL DEFAULT 'cho_khach_ky',
  sha256       TEXT,
  tao_luc      TEXT NOT NULL DEFAULT (datetime('now')),
  cap_nhat     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_hop_dong_tao_luc ON hop_dong_thue_nha (tao_luc);

-- Bảng Tài khoản người dùng (Tự đặt mật khẩu hoặc Google Sign-In)
CREATE TABLE IF NOT EXISTS tai_khoan_phong_tro (
  id        TEXT PRIMARY KEY,
  email     TEXT NOT NULL UNIQUE,
  ho_ten    TEXT NOT NULL,
  vai_tro   TEXT NOT NULL DEFAULT 'khach_thue', -- 'chu_nha' | 'khach_thue'
  pass_hash TEXT,                               -- NULL nếu chỉ đăng nhập Google
  tao_luc   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Bảng Quản lý Phòng trọ theo Số phòng
CREATE TABLE IF NOT EXISTS phong_tro (
  id           TEXT PRIMARY KEY,
  so_phong     TEXT NOT NULL,
  ten_nha      TEXT NOT NULL,
  gia_thue     TEXT NOT NULL,
  trang_thai   TEXT NOT NULL DEFAULT 'trong', -- 'trong' | 'cho_khach_ky' | 'dang_thue'
  owner_id     TEXT NOT NULL,
  tenant_email TEXT,
  hop_dong_id  TEXT,
  tao_luc      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Bảng Hóa đơn tiền phòng & ảnh chụp công tơ điện hàng tháng
CREATE TABLE IF NOT EXISTS hoa_don_phong_tro (
  id            TEXT PRIMARY KEY,
  so_phong      TEXT NOT NULL,
  nguoi_thue    TEXT,
  ky_thu        TEXT NOT NULL,
  chi_so_cu     INTEGER NOT NULL,
  chi_so_moi    INTEGER NOT NULL,
  kwh           INTEGER NOT NULL,
  tong_tien     INTEGER NOT NULL,
  chi_tiet_json TEXT NOT NULL,
  anh_cong_to   TEXT,
  trang_thai    TEXT NOT NULL DEFAULT 'chua_thanh_toan', -- 'chua_thanh_toan' | 'da_thanh_toan'
  nguoi_gui     TEXT,
  tao_luc       TEXT NOT NULL DEFAULT (datetime('now'))
);
