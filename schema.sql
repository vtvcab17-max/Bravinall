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
  id         TEXT PRIMARY KEY,
  data_json  TEXT NOT NULL,
  trang_thai TEXT NOT NULL DEFAULT 'cho_khach_ky',
  sha256     TEXT,
  tao_luc    TEXT NOT NULL DEFAULT (datetime('now')),
  cap_nhat   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_hop_dong_tao_luc ON hop_dong_thue_nha (tao_luc);
