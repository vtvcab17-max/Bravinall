// Worker Bravinall.
// Trang vẫn là trang tĩnh trong site/ — Worker chỉ nhận thêm một việc:
// lưu email danh sách chờ vào D1 (POST /api/dang-ky).
// Mọi đường dẫn khác giao lại cho assets (binding ASSETS).

const GIOI_HAN_GIO = 5;        // số lần gửi tối đa trong 1 giờ cho mỗi địa chỉ mạng
const DAI_EMAIL_TOI_DA = 200;
const DAI_NGUON_TOI_DA = 60;
const ADMIN_EMAILS = new Set(["vtvcab17@gmail.com", "admin"]);

function laAdmin(email) {
  return ADMIN_EMAILS.has((email || "").trim().toLowerCase());
}

async function baoDamAdmin(env) {
  const row = await env.DANH_SACH_CHO.prepare(
    "SELECT id FROM tai_khoan_phong_tro WHERE email = 'admin'"
  ).first();
  if (!row) {
    const initPass = env.ADMIN_PASSWORD || "Bravinall@2026";
    const passHash = await bamMatKhau(initPass);
    await env.DANH_SACH_CHO.prepare(
      "INSERT OR IGNORE INTO tai_khoan_phong_tro (id, email, ho_ten, vai_tro, pass_hash) VALUES ('ADMIN-01', 'admin', 'Admin Chủ Nhà', 'chu_nha', ?)"
    ).bind(passHash).run();
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/dang-ky") return dangKy(request, env);
    if (url.pathname === "/api/auth/config") {
      const gid = (env.GOOGLE_CLIENT_ID || "").trim();
      return Response.json({ googleClientId: gid.endsWith(".apps.googleusercontent.com") ? gid : "" });
    }
    if (url.pathname === "/api/auth/register") return dangKyTaiKhoan(request, env);
    if (url.pathname === "/api/auth/login") return dangNhap(request, env);
    if (url.pathname === "/api/auth/google") return dangNhapGoogle(request, env);
    if (url.pathname === "/api/auth/admin-password") return doiMatKhauAdmin(request, env);
    if (url.pathname === "/api/auth/me") return thongTinTaiKhoan(request, env);
    if (url.pathname === "/api/phong-tro") return xuLyPhongTro(request, env, url);
    if (url.pathname === "/api/hop-dong") return xuLyHopDong(request, env, url);
    if (url.pathname === "/api/doc-cong-to") return docAnhCongTo(request, env);
    if (url.pathname === "/api/hoa-don") return xuLyHoaDon(request, env, url);
    if (url.pathname === "/api/phong-gia") return layGiaPhongTheoTaiKhoan(request, env);
    return env.ASSETS.fetch(request);
  },
};

async function baoDamBangPhongTro(env) {
  await env.DANH_SACH_CHO.batch([
    env.DANH_SACH_CHO.prepare(`CREATE TABLE IF NOT EXISTS tai_khoan_phong_tro (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      ho_ten TEXT NOT NULL,
      vai_tro TEXT NOT NULL DEFAULT 'khach_thue',
      pass_hash TEXT,
      tao_luc TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    env.DANH_SACH_CHO.prepare(`CREATE TABLE IF NOT EXISTS phong_tro (
      id TEXT PRIMARY KEY,
      so_phong TEXT NOT NULL,
      ten_nha TEXT NOT NULL,
      gia_thue TEXT NOT NULL,
      trang_thai TEXT NOT NULL DEFAULT 'trong',
      owner_id TEXT NOT NULL,
      tenant_email TEXT,
      hop_dong_id TEXT,
      tao_luc TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    env.DANH_SACH_CHO.prepare(`CREATE TABLE IF NOT EXISTS hop_dong_thue_nha (
      id TEXT PRIMARY KEY,
      so_phong TEXT,
      owner_id TEXT,
      tenant_email TEXT,
      data_json TEXT NOT NULL,
      trang_thai TEXT NOT NULL DEFAULT 'cho_khach_ky',
      sha256 TEXT,
      tao_luc TEXT NOT NULL DEFAULT (datetime('now')),
      cap_nhat TEXT NOT NULL DEFAULT (datetime('now'))
    )`),
    env.DANH_SACH_CHO.prepare(`CREATE TABLE IF NOT EXISTS hoa_don_phong_tro (
      id TEXT PRIMARY KEY,
      so_phong TEXT NOT NULL,
      nguoi_thue TEXT,
      ky_thu TEXT NOT NULL,
      chi_so_cu INTEGER NOT NULL,
      chi_so_moi INTEGER NOT NULL,
      kwh INTEGER NOT NULL,
      tong_tien INTEGER NOT NULL,
      chi_tiet_json TEXT NOT NULL,
      anh_cong_to TEXT,
      anh_hoa_don TEXT,
      ngay_chup TEXT,
      ghi_chu_chup TEXT,
      drive_url TEXT,
      trang_thai TEXT NOT NULL DEFAULT 'chua_thanh_toan',
      nguoi_gui TEXT,
      tao_luc TEXT NOT NULL DEFAULT (datetime('now'))
    )`)
  ]);
  // Tự nâng cấp cột mới an toàn nếu bảng hoa_don_phong_tro đã tồn tại trước đó
  for (const col of ["anh_hoa_don TEXT", "ngay_chup TEXT", "ghi_chu_chup TEXT", "drive_url TEXT"]) {
    try { await env.DANH_SACH_CHO.prepare(`ALTER TABLE hoa_don_phong_tro ADD COLUMN ${col}`).run(); } catch {}
  }
}

async function bamMatKhau(matKhau) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("bravinall-pwd:" + matKhau));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
}

async function kyToken(payloadObj, env) {
  const secret = env.SESSION_SECRET || "bravinall-phong-tro-secret-2026";
  const payloadB64 = btoa(unescape(encodeURIComponent(JSON.stringify(payloadObj))));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payloadB64));
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sig)));
  return `${payloadB64}.${sigB64}`;
}

async function xacThucUser(request, env) {
  const auth = request.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const token = auth.slice(7).trim();
  const [payloadB64, sigB64] = token.split(".");
  if (!payloadB64 || !sigB64) return null;
  const secret = env.SESSION_SECRET || "bravinall-phong-tro-secret-2026";
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const sigBytes = Uint8Array.from(atob(sigB64), c => c.charCodeAt(0));
  const ok = await crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(payloadB64));
  if (!ok) return null;
  try {
    const user = JSON.parse(decodeURIComponent(escape(atob(payloadB64))));
    if (user.exp && Date.now() > user.exp) return null;
    return user;
  } catch {
    return null;
  }
}

async function dangKyTaiKhoan(request, env) {
  return Response.json(
    { ok: false, loiNhan: "Khách thuê không cần tạo mật khẩu — vui lòng bấm 'Đăng nhập bằng Google (Gmail)'." },
    { status: 403 }
  );
}

async function dangNhap(request, env) {
  if (request.method !== "POST") return Response.json({ ok: false, loiNhan: "Chỉ nhận POST." }, { status: 405 });
  if (!env.DANH_SACH_CHO) return Response.json({ ok: false, loiNhan: "D1 chưa được bật." }, { status: 503 });
  await baoDamBangPhongTro(env);
  await baoDamAdmin(env);
  const body = await request.json().catch(() => ({}));
  const email = (body.email || "").trim().toLowerCase();
  const matKhau = body.mat_khau || "";
  if (email !== "admin") {
    return Response.json(
      { ok: false, loiNhan: "Tất cả khách thuê chỉ được đăng nhập bằng nút Google (Gmail). Tài khoản/mật khẩu chỉ dành cho Admin." },
      { status: 403 }
    );
  }
  const row = await env.DANH_SACH_CHO.prepare("SELECT id, email, ho_ten, vai_tro, pass_hash FROM tai_khoan_phong_tro WHERE email = 'admin'").first();
  if (!row || !row.pass_hash || row.pass_hash !== await bamMatKhau(matKhau)) {
    return Response.json({ ok: false, loiNhan: "Sai mật khẩu Admin." }, { status: 401 });
  }
  const user = { id: row.id, email: row.email, ho_ten: row.ho_ten, vai_tro: "chu_nha", is_admin: true, exp: Date.now() + 7 * 86400 * 1000 };
  const token = await kyToken(user, env);
  return Response.json({ ok: true, token, user });
}

async function doiMatKhauAdmin(request, env) {
  if (request.method !== "POST") return Response.json({ ok: false, loiNhan: "Chỉ nhận POST." }, { status: 405 });
  if (!env.DANH_SACH_CHO) return Response.json({ ok: false, loiNhan: "D1 chưa được bật." }, { status: 503 });
  const user = await xacThucUser(request, env);
  if (!user || !(user.is_admin || laAdmin(user.email))) {
    return Response.json({ ok: false, loiNhan: "Chỉ Admin mới có quyền đổi mật khẩu Admin." }, { status: 403 });
  }
  await baoDamBangPhongTro(env);
  await baoDamAdmin(env);
  const body = await request.json().catch(() => ({}));
  const newPass = (body.mat_khau_moi || "").trim();
  if (newPass.length < 6) {
    return Response.json({ ok: false, loiNhan: "Mật khẩu Admin mới cần tối thiểu 6 ký tự." }, { status: 400 });
  }
  const passHash = await bamMatKhau(newPass);
  await env.DANH_SACH_CHO.prepare(
    "UPDATE tai_khoan_phong_tro SET pass_hash = ? WHERE email = 'admin'"
  ).bind(passHash).run();
  return Response.json({ ok: true, loiNhan: "Đã cập nhật mật khẩu tài khoản 'admin' thành công." });
}

async function dangNhapGoogle(request, env) {
  if (request.method !== "POST") return Response.json({ ok: false, loiNhan: "Chỉ nhận POST." }, { status: 405 });
  if (!env.DANH_SACH_CHO) return Response.json({ ok: false, loiNhan: "D1 chưa được bật." }, { status: 503 });
  await baoDamBangPhongTro(env);
  const body = await request.json().catch(() => ({}));
  const idToken = body.id_token || "";
  if (!idToken) return Response.json({ ok: false, loiNhan: "Thiếu Google id_token." }, { status: 400 });

  const verifyRes = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idToken));
  if (!verifyRes.ok) return Response.json({ ok: false, loiNhan: "Token Google không hợp lệ." }, { status: 401 });
  const gData = await verifyRes.json();
  if (env.GOOGLE_CLIENT_ID && gData.aud !== env.GOOGLE_CLIENT_ID) {
    return Response.json({ ok: false, loiNhan: "Google Client ID không khớp." }, { status: 401 });
  }
  if (gData.email_verified === false || gData.email_verified === "false") {
    return Response.json({ ok: false, loiNhan: "Tài khoản Gmail chưa được xác minh." }, { status: 401 });
  }
  const email = (gData.email || "").trim().toLowerCase();
  if (!(email.endsWith("@gmail.com") || email.endsWith("@googlemail.com"))) {
    return Response.json({ ok: false, loiNhan: "Vui lòng đăng nhập bằng tài khoản Gmail (@gmail.com)." }, { status: 403 });
  }
  const hoTen = gData.name || email;
  const isAdmin = laAdmin(email);
  let row = await env.DANH_SACH_CHO.prepare("SELECT id, email, ho_ten, vai_tro FROM tai_khoan_phong_tro WHERE email = ?").bind(email).first();
  if (!row) {
    const id = "G-" + crypto.randomUUID().slice(0, 8).toUpperCase();
    const vaiTro = isAdmin ? "chu_nha" : "khach_thue";
    await env.DANH_SACH_CHO.prepare(
      "INSERT INTO tai_khoan_phong_tro (id, email, ho_ten, vai_tro, pass_hash) VALUES (?, ?, ?, ?, NULL)"
    ).bind(id, email, hoTen, vaiTro).run();
    row = { id, email, ho_ten: hoTen, vai_tro: vaiTro };
  } else if (isAdmin && row.vai_tro !== "chu_nha") {
    await env.DANH_SACH_CHO.prepare("UPDATE tai_khoan_phong_tro SET vai_tro = 'chu_nha' WHERE id = ?").bind(row.id).run();
    row.vai_tro = "chu_nha";
  }
  const finalRole = isAdmin ? "chu_nha" : "khach_thue";
  const user = { id: row.id, email: row.email, ho_ten: row.ho_ten, vai_tro: finalRole, is_admin: isAdmin, exp: Date.now() + 7 * 86400 * 1000 };
  const token = await kyToken(user, env);
  return Response.json({ ok: true, token, user });
}

async function thongTinTaiKhoan(request, env) {
  const user = await xacThucUser(request, env);
  if (!user) return Response.json({ ok: false, loiNhan: "Chưa đăng nhập." }, { status: 401 });
  return Response.json({ ok: true, user });
}

async function xuLyPhongTro(request, env, url) {
  if (!env.DANH_SACH_CHO) return Response.json({ ok: false, loiNhan: "Cơ sở dữ liệu D1 chưa được bật." }, { status: 503 });
  const user = await xacThucUser(request, env);
  if (!user) return Response.json({ ok: false, loiNhan: "Vui lòng đăng nhập để quản lý phòng trọ." }, { status: 401 });
  await baoDamBangPhongTro(env);
  const userEmail = String(user.email || "").trim().toLowerCase();
  const isAdmin = Boolean(user.is_admin || laAdmin(userEmail));

  if (request.method === "GET") {
    const { results: allRooms } = await env.DANH_SACH_CHO.prepare("SELECT * FROM phong_tro ORDER BY so_phong ASC").all();
    if (isAdmin) {
      return Response.json({ ok: true, rooms: allRooms || [] });
    }
    const { results: contracts } = await env.DANH_SACH_CHO.prepare(
      `SELECT id, so_phong, tenant_email, json_extract(data_json, '$.fields.b_email') AS b_email
       FROM hop_dong_thue_nha`
    ).all();
    const myHdIds = new Set();
    const myRoomNums = new Set();
    (contracts || []).forEach(c => {
      if (laHopDongTest(c.id)) return;
      const cEmail = String(c.tenant_email || "").trim().toLowerCase();
      const bEmail = String(c.b_email || "").trim().toLowerCase();
      if (cEmail === userEmail || bEmail === userEmail) {
        myHdIds.add(c.id);
        const norm = chuanSoPhong(c.so_phong);
        if (norm) myRoomNums.add(norm);
      }
    });
    const rooms = (allRooms || []).filter(r => {
      const rEmail = String(r.tenant_email || "").trim().toLowerCase();
      if (r.owner_id === user.id || rEmail === userEmail) return true;
      if (r.hop_dong_id && myHdIds.has(r.hop_dong_id)) return true;
      const rNorm = chuanSoPhong(r.so_phong);
      return (!rEmail || rEmail === userEmail) && Boolean(rNorm) && myRoomNums.has(rNorm);
    });
    return Response.json({ ok: true, rooms });
  }

  if (request.method === "POST") {
    if (!isAdmin) {
      return Response.json({ ok: false, loiNhan: "Chỉ Admin (Chủ nhà) mới có quyền thêm hoặc sửa phòng." }, { status: 403 });
    }
    const body = await request.json().catch(() => ({}));
    const soPhong = (body.so_phong || "").trim();
    const tenNha = (body.ten_nha || "").trim();
    const giaThue = (body.gia_thue || "").trim();
    const tenantEmail = (body.tenant_email || "").trim().toLowerCase();
    if (!soPhong || !tenNha || !giaThue) {
      return Response.json({ ok: false, loiNhan: "Vui lòng nhập Số phòng, Địa chỉ nhà và Giá thuê." }, { status: 400 });
    }

    const normTarget = chuanSoPhong(soPhong);
    let existingRoom = null;
    if (body.id) {
      existingRoom = await env.DANH_SACH_CHO.prepare("SELECT * FROM phong_tro WHERE id = ?").bind(String(body.id).trim()).first();
    } else if (normTarget) {
      const { results: allRooms } = await env.DANH_SACH_CHO.prepare("SELECT * FROM phong_tro").all();
      existingRoom = (allRooms || []).find(r => chuanSoPhong(r.so_phong) === normTarget) || null;
    }

    const id = String(body.id || existingRoom?.id || ("P-" + crypto.randomUUID().slice(0, 8).toUpperCase())).trim();
    await env.DANH_SACH_CHO.prepare(
      `INSERT INTO phong_tro (id, so_phong, ten_nha, gia_thue, trang_thai, owner_id, tenant_email)
       VALUES (?, ?, ?, ?, 'trong', ?, ?)
       ON CONFLICT(id) DO UPDATE SET so_phong=excluded.so_phong, ten_nha=excluded.ten_nha, gia_thue=excluded.gia_thue, tenant_email=excluded.tenant_email`
    ).bind(id, soPhong, tenNha, giaThue, user.id, tenantEmail).run();

    // Nếu phòng chưa gắn hợp đồng, tự khớp với hợp đồng cùng số phòng đã tồn tại (trừ hợp đồng test).
    const roomAfter = await env.DANH_SACH_CHO.prepare("SELECT hop_dong_id FROM phong_tro WHERE id = ?").bind(id).first();
    if (roomAfter && !roomAfter.hop_dong_id && normTarget) {
      const { results: contracts } = await env.DANH_SACH_CHO.prepare(
        "SELECT id, so_phong, tenant_email, trang_thai FROM hop_dong_thue_nha ORDER BY cap_nhat DESC"
      ).all();
      const matched = (contracts || []).find(c => !laHopDongTest(c.id) && chuanSoPhong(c.so_phong) === normTarget);
      if (matched) {
        const roomStatus = matched.trang_thai === "da_niemphong" ? "dang_thue" : "cho_khach_ky";
        await env.DANH_SACH_CHO.prepare(
          "UPDATE phong_tro SET hop_dong_id = ?, trang_thai = ?, tenant_email = COALESCE(NULLIF(?, ''), tenant_email) WHERE id = ?"
        ).bind(matched.id, roomStatus, matched.tenant_email || "", id).run();
      }
    }

    return Response.json({ ok: true, id });
  }

  if (request.method === "DELETE") {
    if (!isAdmin) {
      return Response.json({ ok: false, loiNhan: "Chỉ Admin (Chủ nhà) mới có quyền xóa phòng." }, { status: 403 });
    }
    const id = (url.searchParams.get("id") || "").trim();
    if (!id) return Response.json({ ok: false, loiNhan: "Thiếu mã phòng." }, { status: 400 });
    await env.DANH_SACH_CHO.prepare("DELETE FROM phong_tro WHERE id = ?").bind(id).run();
    return Response.json({ ok: true });
  }

  return Response.json({ ok: false, loiNhan: "Phương thức không hỗ trợ." }, { status: 405 });
}

// Các ô thuộc Bên B (Khách thuê). Mọi ô còn lại là điều khoản do Chủ nhà quản lý.
const O_KHACH = ["b_ten", "b_cccd", "b_ngaycap", "b_noicap", "b_sdt", "b_email", "b_diachi", "muc_dich"];
// D1 giới hạn 2.000.000 byte cho một chuỗi / một dòng; chừa lề cho các cột khác.
const DATA_JSON_TOI_DA = 1900000;
const CHU_KY_TRONG = { drawn: false, time: "", img: null };

function chuanSoPhong(s) {
  return String(s || "").trim().replace(/^(phòng|phong|p)\s*[-:.]?\s*/i, "").trim().toLowerCase();
}

function laHopDongTest(id) {
  return /^HD-TEST-[A-Z0-9-]{2,24}$/i.test(String(id || "").trim());
}

function taoDuLieuHopDongTestMau(id) {
  const today = new Date().toISOString().split("T")[0];
  return {
    fields: {
      so_phong: "TEST-101",
      so_hd: `TEST/${id}`,
      noi_ky: "Hà Nội",
      ngay_ky: today,
      tu_ngay: today,
      nha_diachi: "Số 10B, ngách 8/138 Lê Quang Đạo, Từ Liêm, Hà Nội",
      nha_dt: "28",
      thoi_han: "12",
      gia_thue: "2.500.000",
      tien_coc: "2.500.000",
      ky_tt: "01 tháng/lần (từ ngày 01–05)",
      bao_truoc: "30 ngày",
      bank: "STK: 0381 6518 301 - TPBank - Chủ TK: PHAM VIET HA",
      dien_nuoc: "Điện 4.000đ/kWh · Nước, WiFi, Rác theo bảng giá phòng",
      a_ten: "Phạm Việt Hà",
      a_ngaysinh: "13/02/2000",
      a_cccd: "037200000029",
      a_ngaycap: "",
      a_noicap: "Bộ Công an",
      a_sdt: "0971114291",
      a_email: "vtvcab17@gmail.com",
      a_diachi: "Số 10B, ngách 8/138 Lê Quang Đạo, Từ Liêm, Hà Nội",
      muc_dich: "Để ở"
    },
    assets: [
      { name: "Điều hòa", qty: "01", cond: "Hoạt động tốt" },
      { name: "Bình nóng lạnh", qty: "01", cond: "Hoạt động tốt" },
      { name: "Bộ chìa khóa phòng & cổng", qty: "01 bộ", cond: "Đầy đủ" }
    ],
    coTenants: [],
    cccdImages: { front: null, back: null },
    sigA: { ...CHU_KY_TRONG },
    sigB: { ...CHU_KY_TRONG },
    workflow: locWorkflow({ readyA: true, readyB: false, tenantTouched: false, signedA: false, signedB: false }),
    rev: 1
  };
}

function anhHopLe(v) {
  return typeof v === "string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) ? v : null;
}

function locWorkflow(wf) {
  const w = wf && typeof wf === "object" ? wf : {};
  return {
    readyA: Boolean(w.readyA),
    readyB: Boolean(w.readyB),
    tenantTouched: Boolean(w.tenantTouched),
    signedA: Boolean(w.signedA),
    signedB: Boolean(w.signedB),
    signedAtA: String(w.signedAtA || ""),
    signedAtB: String(w.signedAtB || "")
  };
}

function locDuLieu(raw) {
  const d = raw && typeof raw === "object" ? raw : {};
  const chuKy = s => (s?.drawn && anhHopLe(s.img)) ? { drawn: true, time: String(s.time || ""), img: s.img } : { ...CHU_KY_TRONG };
  return {
    fields: d.fields && typeof d.fields === "object" ? d.fields : {},
    assets: Array.isArray(d.assets) ? d.assets : [],
    coTenants: Array.isArray(d.coTenants)
      ? d.coTenants.filter(p => p && typeof p === "object").map(p => ({ ...p, cccdFront: anhHopLe(p.cccdFront), cccdBack: anhHopLe(p.cccdBack) }))
      : [],
    cccdImages: { front: anhHopLe(d.cccdImages?.front), back: anhHopLe(d.cccdImages?.back) },
    sigA: chuKy(d.sigA),
    sigB: chuKy(d.sigB),
    workflow: locWorkflow(d.workflow)
  };
}

function doiDieuKhoan(cu, moi) {
  const oDoi = Object.keys(moi.fields).some(k => !O_KHACH.includes(k) && String(moi.fields[k] ?? "") !== String(cu.fields?.[k] ?? ""));
  const taiSan = list => JSON.stringify((list || []).map(a => [a.name, a.qty, a.cond]));
  return oDoi || taiSan(cu.assets) !== taiSan(moi.assets);
}

function khachGuiDieuKhoanKhac(cu, moi, rawData) {
  const rawFields = rawData?.fields && typeof rawData.fields === "object" ? rawData.fields : {};
  const oDoi = Object.keys(rawFields).some(k => !O_KHACH.includes(k) && String(moi.fields[k] ?? "") !== String(cu.fields?.[k] ?? ""));
  const taiSan = list => JSON.stringify((list || []).map(a => [a.name, a.qty, a.cond]));
  const doiTaiSan = Array.isArray(rawData?.assets) && taiSan(cu.assets) !== taiSan(moi.assets);
  return oDoi || doiTaiSan;
}

async function sha256DayDu(chuoi) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chuoi));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function tuChoi(status, loiNhan, them = {}) {
  return Response.json({ ok: false, loiNhan, ...them }, { status });
}

async function xuLyHopDong(request, env, url) {
  if (!env.DANH_SACH_CHO) {
    return Response.json(
      { ok: false, loiNhan: "Cơ sở dữ liệu D1 chưa được bật trên Cloudflare Worker." },
      { status: 503 }
    );
  }
  const user = await xacThucUser(request, env);
  if (!user) {
    return Response.json(
      { ok: false, loiNhan: "Bắt buộc phải đăng nhập tài khoản trước khi xem hoặc ký hợp đồng điện tử." },
      { status: 401 }
    );
  }

  await baoDamBangPhongTro(env);
  const userEmail = String(user.email || "").trim().toLowerCase();
  const isAdmin = Boolean(user.is_admin || laAdmin(userEmail));

  if (request.method === "GET") {
    if (url.searchParams.get("list") === "1") {
      const { results: rawRows } = await env.DANH_SACH_CHO.prepare(
        `SELECT id, so_phong, tenant_email, trang_thai, sha256, tao_luc, cap_nhat,
           json_extract(data_json, '$.fields.b_ten') AS b_ten,
           json_extract(data_json, '$.fields.b_email') AS b_email,
           json_extract(data_json, '$.fields.gia_thue') AS gia_thue,
           COALESCE(json_extract(data_json, '$.workflow.signedA'), 0) AS signed_a,
           COALESCE(json_extract(data_json, '$.workflow.signedB'), 0) AS signed_b,
           COALESCE(json_extract(data_json, '$.workflow.tenantTouched'), 0) AS tenant_touched
         FROM hop_dong_thue_nha
         ORDER BY cap_nhat DESC`
      ).all();

      const allContracts = (rawRows || []).map(c => ({
        ...c,
        signed_a: Boolean(c.signed_a),
        signed_b: Boolean(c.signed_b),
        tenant_touched: Boolean(c.tenant_touched)
      }));

      if (isAdmin) {
        return Response.json({ ok: true, contracts: allContracts });
      }

      const { results: myRooms } = await env.DANH_SACH_CHO.prepare(
        "SELECT id, so_phong, hop_dong_id FROM phong_tro WHERE LOWER(TRIM(COALESCE(tenant_email, ''))) = ?"
      ).bind(userEmail).all();

      const myRoomHdIds = new Set((myRooms || []).map(r => r.hop_dong_id).filter(Boolean));
      const myRoomNums = new Set((myRooms || []).map(r => chuanSoPhong(r.so_phong)).filter(Boolean));

      const owned = allContracts.filter(c => {
        const cEmail = String(c.tenant_email || "").trim().toLowerCase();
        const bEmail = String(c.b_email || "").trim().toLowerCase();
        const cRoom = chuanSoPhong(c.so_phong);
        if (cEmail === userEmail || bEmail === userEmail) return true;
        if (!laHopDongTest(c.id) && !cEmail && (!bEmail || bEmail === userEmail)) {
          return myRoomHdIds.has(c.id) || (Boolean(cRoom) && myRoomNums.has(cRoom));
        }
        return false;
      });

      const hasRealOwned = owned.some(c => !laHopDongTest(c.id));
      // Khách mới chưa gắn Gmail trước: trả các hợp đồng đang làm dở chưa gán cho khách khác.
      const unclaimedReal = hasRealOwned
        ? []
        : allContracts.filter(c => {
            if (laHopDongTest(c.id)) return false;
            const cEmail = String(c.tenant_email || "").trim().toLowerCase();
            const bEmail = String(c.b_email || "").trim().toLowerCase();
            return !cEmail && (!bEmail || bEmail === userEmail) && c.trang_thai !== "da_niemphong";
          });

      // Hợp đồng test (HD-TEST-*): luôn hiển thị nếu chưa gán cho Gmail khác.
      const testContracts = allContracts.filter(c => {
        if (!laHopDongTest(c.id)) return false;
        const cEmail = String(c.tenant_email || "").trim().toLowerCase();
        const bEmail = String(c.b_email || "").trim().toLowerCase();
        return cEmail === userEmail || bEmail === userEmail || (!cEmail && !bEmail);
      });

      const seen = new Set();
      const resultContracts = [];
      for (const c of [...owned, ...unclaimedReal, ...testContracts]) {
        if (!seen.has(c.id)) {
          seen.add(c.id);
          resultContracts.push(c);
        }
      }
      return Response.json({ ok: true, contracts: resultContracts });
    }

    const id = (url.searchParams.get("id") || "").trim();
    if (!id) return Response.json({ ok: false, loiNhan: "Thiếu mã hợp đồng." }, { status: 400 });
    let row = await env.DANH_SACH_CHO.prepare(
      "SELECT id, so_phong, owner_id, tenant_email, data_json, trang_thai, sha256, tao_luc, cap_nhat FROM hop_dong_thue_nha WHERE id = ?"
    ).bind(id).first();

    if (!row && laHopDongTest(id)) {
      const testData = taoDuLieuHopDongTestMau(id);
      await env.DANH_SACH_CHO.prepare(
        "INSERT OR IGNORE INTO hop_dong_thue_nha (id, so_phong, owner_id, tenant_email, data_json, trang_thai, sha256) VALUES (?, 'TEST-101', 'ADMIN-01', '', ?, 'cho_khach_ky', NULL)"
      ).bind(id, JSON.stringify(testData)).run();
      row = await env.DANH_SACH_CHO.prepare(
        "SELECT id, so_phong, owner_id, tenant_email, data_json, trang_thai, sha256, tao_luc, cap_nhat FROM hop_dong_thue_nha WHERE id = ?"
      ).bind(id).first();
    }

    if (!row) return Response.json({ ok: false, loiNhan: "Không tìm thấy hợp đồng này." }, { status: 404 });

    const rowTenantEmail = String(row.tenant_email || "").trim().toLowerCase();
    const allowed = isAdmin || (row.owner_id === user.id) || (!rowTenantEmail) || (rowTenantEmail === userEmail);
    if (!allowed) {
      return Response.json(
        { ok: false, loiNhan: "Tài khoản của bạn không có quyền xem hợp đồng phòng này." },
        { status: 403 }
      );
    }

    // Báo sớm cho Khách nếu Gmail này đã đứng tên một hợp đồng thật khác (miễn trừ cho HD-TEST-*).
    const khac = (isAdmin || laHopDongTest(id)) ? null : await env.DANH_SACH_CHO.prepare(
      "SELECT id FROM hop_dong_thue_nha WHERE LOWER(TRIM(COALESCE(tenant_email, ''))) = ? AND id != ? AND UPPER(id) NOT LIKE 'HD-TEST-%' LIMIT 1"
    ).bind(userEmail, id).first();

    return Response.json({
      ok: true,
      existing_id: khac?.id || null,
      id: row.id,
      so_phong: row.so_phong,
      data: JSON.parse(row.data_json),
      trang_thai: row.trang_thai,
      sha256: row.sha256,
      tao_luc: row.tao_luc,
      cap_nhat: row.cap_nhat
    });
  }

  if (request.method === "DELETE") {
    if (!isAdmin) {
      return tuChoi(403, "Chỉ Admin (Chủ nhà) mới có quyền xóa hợp đồng.");
    }
    const id = (url.searchParams.get("id") || "").trim();
    if (!id) return tuChoi(400, "Thiếu mã hợp đồng.");
    await env.DANH_SACH_CHO.prepare(
      "UPDATE phong_tro SET hop_dong_id = NULL, trang_thai = 'trong' WHERE hop_dong_id = ?"
    ).bind(id).run();
    await env.DANH_SACH_CHO.prepare("DELETE FROM hop_dong_thue_nha WHERE id = ?").bind(id).run();
    return Response.json({ ok: true, id });
  }

  if (request.method === "POST" || request.method === "PUT") {
    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ ok: false, loiNhan: "Dữ liệu JSON không hợp lệ." }, { status: 400 });
    }
    const id = (body.id || url.searchParams.get("id") || ("HD-" + crypto.randomUUID().slice(0, 8).toUpperCase())).trim();
    const inc = locDuLieu(body.data);
    const loiBanCu = () => tuChoi(409, "Hợp đồng vừa được cập nhật. Bạn xem lại nội dung mới rồi bấm lại nhé.", { stale: true });

    // Quy tắc bắt buộc: mỗi Khách thuê chỉ được có DUY NHẤT 1 hợp đồng thật (miễn trừ cho HD-TEST-*).
    if (!isAdmin && !laHopDongTest(id)) {
      const otherContract = await env.DANH_SACH_CHO.prepare(
        "SELECT id FROM hop_dong_thue_nha WHERE LOWER(TRIM(COALESCE(tenant_email, ''))) = ? AND id != ? AND UPPER(id) NOT LIKE 'HD-TEST-%' LIMIT 1"
      ).bind(userEmail, id).first();
      if (otherContract) {
        return Response.json(
          { ok: false, existing_id: otherContract.id, loiNhan: `Mỗi khách thuê chỉ được có duy nhất 1 hợp đồng. Tài khoản của bạn đã có hợp đồng mã ${otherContract.id}.` },
          { status: 409 }
        );
      }
    }

    let finalMerged = null;
    let finalSoPhong = "";
    let finalTenantEmail = "";
    let finalTrangThai = "cho_khach_ky";
    let finalSha256 = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const existing = await env.DANH_SACH_CHO.prepare(
        "SELECT trang_thai, owner_id, tenant_email, data_json, so_phong FROM hop_dong_thue_nha WHERE id = ?"
      ).bind(id).first();

      if (!isAdmin && !existing) {
        return tuChoi(403, "Chỉ Chủ nhà được tạo hợp đồng mới. Bạn hãy mở đúng link hợp đồng Chủ nhà gửi.");
      }

      const prev = existing ? JSON.parse(existing.data_json || "{}") : {};
      const prevWf = locWorkflow(prev.workflow);

      if (existing && (existing.trang_thai === "da_niemphong" || (prevWf.signedA && prevWf.signedB))) {
        return tuChoi(409, "Hợp đồng này đã được niêm phong SHA-256, không thể chỉnh sửa.");
      }
      if (existing) {
        const existingTenantEmail = String(existing.tenant_email || "").trim().toLowerCase();
        const allowed = isAdmin || (existing.owner_id === user.id) || (!existingTenantEmail) || (existingTenantEmail === userEmail);
        if (!allowed) {
          return tuChoi(403, "Bạn không có quyền ký hoặc sửa hợp đồng này.");
        }
      }

      const rev = Number(prev.rev || 0);
      const dungBanMoiNhat = Number(body.base_rev) === rev;
      const kyA = isAdmin && Boolean(inc.workflow.signedA);
      const kyB = !isAdmin && Boolean(inc.workflow.signedB);

      let mergedData;
      if (!isAdmin) {
        // Khách thuê: có thể lưu nháp từng phần bất kỳ lúc nào hoặc ký khóa 1 lần; đã ký thì khóa cứng vĩnh viễn.
        if (prevWf.signedB) {
          return tuChoi(409, "Bạn đã ký hợp đồng này rồi, thông tin và chữ ký đã được khóa vĩnh viễn, không thể chỉnh sửa.");
        }
        if (kyB) {
          if (!dungBanMoiNhat) return loiBanCu();
          if (khachGuiDieuKhoanKhac(prev, inc, body.data)) return loiBanCu();
          const bTenCheck = String((inc.fields.b_ten !== undefined ? inc.fields.b_ten : prev.fields?.b_ten) || "").trim();
          const bCccdCheck = String((inc.fields.b_cccd !== undefined ? inc.fields.b_cccd : prev.fields?.b_cccd) || "").trim();
          const frontImg = inc.cccdImages.front || anhHopLe(prev.cccdImages?.front);
          const backImg = inc.cccdImages.back || anhHopLe(prev.cccdImages?.back);
          const thieu = [];
          if (!bTenCheck) thieu.push("Họ tên");
          if (!bCccdCheck) thieu.push("Số CCCD");
          if (!frontImg) thieu.push("Ảnh CCCD mặt trước");
          if (!backImg) thieu.push("Ảnh CCCD mặt sau");
          if (!inc.sigB.drawn) thieu.push("Chữ ký");
          if (thieu.length) return tuChoi(400, "Còn thiếu: " + thieu.join(", ") + ".");
        }

        const fields = { ...(prev.fields || {}) };
        O_KHACH.forEach(k => { if (inc.fields[k] !== undefined) fields[k] = inc.fields[k]; });
        if (!String(fields.b_email || "").trim()) fields.b_email = userEmail;

        const nextCccd = (body.data?.cccdImages && typeof body.data.cccdImages === "object")
          ? inc.cccdImages
          : { front: anhHopLe(prev.cccdImages?.front), back: anhHopLe(prev.cccdImages?.back) };
        const nextCoTenants = Array.isArray(body.data?.coTenants) ? inc.coTenants : (prev.coTenants || []);
        const signedAtB = kyB ? (inc.sigB.time || inc.workflow.signedAtB || new Date().toISOString()) : "";
        const sigBOut = kyB ? { ...inc.sigB, time: inc.sigB.time || signedAtB } : { ...CHU_KY_TRONG };

        mergedData = {
          fields,
          assets: prev.assets || [],
          coTenants: nextCoTenants,
          cccdImages: nextCccd,
          sigA: prev.sigA || { ...CHU_KY_TRONG },
          sigB: sigBOut,
          workflow: {
            readyA: Boolean(prevWf.readyA),
            readyB: kyB || Boolean(prevWf.readyB),
            tenantTouched: true,
            signedA: Boolean(prevWf.signedA),
            signedB: kyB,
            signedAtA: prevWf.signedAtA || "",
            signedAtB
          }
        };
      } else {
        // Chủ nhà: nếu Chủ nhà đã ký thì khóa cứng vĩnh viễn; nếu Khách đã ký thì khóa điều khoản, chỉ cho Chủ nhà ký.
        if (prevWf.signedA) {
          return tuChoi(409, "Chủ nhà đã ký hợp đồng này rồi, điều khoản và chữ ký đã được khóa vĩnh viễn, không thể chỉnh sửa.");
        }

        if (prevWf.signedB) {
          if (!kyA) {
            return tuChoi(409, "Khách thuê đã ký nên điều khoản đã khóa, không thể sửa. Chủ nhà chỉ có thể ký xác nhận.", { stale: true });
          }
          if (!dungBanMoiNhat) return loiBanCu();
          if (!inc.sigA.drawn) return tuChoi(400, "Chủ nhà chưa vẽ chữ ký.");
          const signedAtA = inc.sigA.time || inc.workflow.signedAtA || new Date().toISOString();
          mergedData = {
            fields: prev.fields || {},
            assets: prev.assets || [],
            coTenants: prev.coTenants || [],
            cccdImages: prev.cccdImages || { front: null, back: null },
            sigA: { ...inc.sigA, time: inc.sigA.time || signedAtA },
            sigB: prev.sigB || { ...CHU_KY_TRONG },
            workflow: {
              readyA: true,
              readyB: true,
              tenantTouched: true,
              signedA: true,
              signedB: true,
              signedAtA,
              signedAtB: prevWf.signedAtB || prev.sigB?.time || ""
            }
          };
        } else {
          if (kyA) {
            if (existing && !dungBanMoiNhat) return loiBanCu();
            if (!inc.sigA.drawn) return tuChoi(400, "Chủ nhà chưa vẽ chữ ký.");
            const checkSoPhong = String(body.so_phong || inc.fields.so_phong || existing?.so_phong || "").trim();
            const checkATen = String(inc.fields.a_ten ?? prev.fields?.a_ten ?? "").trim();
            if (!checkSoPhong || !checkATen) {
              return tuChoi(400, "Vui lòng nhập Số phòng và Họ tên Chủ nhà trước khi ký khóa.");
            }
          }

          const khachDaNhap = Boolean(prevWf.tenantTouched || prevWf.readyB);
          const fields = { ...(prev.fields || {}), ...inc.fields };
          if (khachDaNhap) {
            O_KHACH.forEach(k => {
              if (prev.fields?.[k] !== undefined) fields[k] = prev.fields[k];
              else delete fields[k];
            });
          }

          const nextAssets = Array.isArray(body.data?.assets) ? inc.assets : (prev.assets || []);
          const nextCoTenants = khachDaNhap
            ? (prev.coTenants || [])
            : (Array.isArray(body.data?.coTenants) ? inc.coTenants : (prev.coTenants || []));
          const nextCccd = khachDaNhap
            ? (prev.cccdImages || { front: null, back: null })
            : ((body.data?.cccdImages && typeof body.data.cccdImages === "object")
              ? inc.cccdImages
              : (prev.cccdImages || { front: null, back: null }));
          const signedAtA = kyA ? (inc.sigA.time || inc.workflow.signedAtA || new Date().toISOString()) : "";
          const sigAOut = kyA ? { ...inc.sigA, time: inc.sigA.time || signedAtA } : { ...CHU_KY_TRONG };

          mergedData = {
            fields,
            assets: nextAssets,
            coTenants: nextCoTenants,
            cccdImages: nextCccd,
            sigA: sigAOut,
            sigB: khachDaNhap ? (prev.sigB || { ...CHU_KY_TRONG }) : { ...CHU_KY_TRONG },
            workflow: {
              readyA: Boolean(kyA || inc.workflow.readyA || prevWf.readyA),
              readyB: Boolean(prevWf.readyB),
              tenantTouched: Boolean(prevWf.tenantTouched || prevWf.readyB),
              signedA: kyA,
              signedB: false,
              signedAtA,
              signedAtB: ""
            }
          };
        }
      }

      mergedData.rev = rev + 1;
      const wf = mergedData.workflow;
      const bothSigned = Boolean(wf.signedA && wf.signedB);
      const soPhong = isAdmin
        ? String(body.so_phong || mergedData.fields.so_phong || existing?.so_phong || "").trim()
        : (existing.so_phong || "");

      let tenantEmail;
      if (!isAdmin) {
        tenantEmail = userEmail;
      } else if (prevWf.tenantTouched || prevWf.readyB || prevWf.signedB) {
        tenantEmail = String(existing?.tenant_email || prev.fields?.b_email || "").trim().toLowerCase();
      } else {
        tenantEmail = String(body.tenant_email || mergedData.fields.b_email || existing?.tenant_email || "").trim().toLowerCase();
        if (!tenantEmail) {
          let phongRow = null;
          if (body.phong_id) {
            phongRow = await env.DANH_SACH_CHO.prepare("SELECT tenant_email FROM phong_tro WHERE id = ?").bind(String(body.phong_id).trim()).first();
          }
          if (!phongRow) {
            phongRow = await env.DANH_SACH_CHO.prepare("SELECT tenant_email FROM phong_tro WHERE hop_dong_id = ?").bind(id).first();
          }
          if (!phongRow && soPhong) {
            const { results: allRooms } = await env.DANH_SACH_CHO.prepare("SELECT so_phong, tenant_email FROM phong_tro").all();
            const target = chuanSoPhong(soPhong);
            const matched = (allRooms || []).filter(r => chuanSoPhong(r.so_phong) === target && String(r.tenant_email || "").trim());
            if (matched.length === 1) phongRow = matched[0];
          }
          if (phongRow?.tenant_email) {
            tenantEmail = String(phongRow.tenant_email).trim().toLowerCase();
            if (!String(mergedData.fields.b_email || "").trim()) {
              mergedData.fields.b_email = tenantEmail;
            }
          }
        }
      }

      const trangThai = bothSigned
        ? "da_niemphong"
        : wf.signedA
          ? "da_ky_chu_nha"
          : wf.signedB
            ? "da_ky_khach"
            : "cho_khach_ky";

      const dataJson = JSON.stringify(mergedData);
      if (new TextEncoder().encode(dataJson).length > DATA_JSON_TOI_DA) {
        return tuChoi(413, "Ảnh quá nặng nên không lưu được. Bạn chụp lại CCCD (ảnh nhỏ hơn) hoặc bớt ảnh người ở cùng.");
      }

      const anySigned = Boolean(wf.signedA || wf.signedB);
      const sha256 = anySigned ? await sha256DayDu(dataJson) : null;

      if (existing) {
        const kq = await env.DANH_SACH_CHO.prepare(
          "UPDATE hop_dong_thue_nha SET so_phong = ?, tenant_email = ?, data_json = ?, trang_thai = ?, sha256 = ?, cap_nhat = datetime('now') WHERE id = ? AND data_json = ?"
        ).bind(soPhong, tenantEmail, dataJson, trangThai, sha256, id, existing.data_json).run();
        if (kq.meta?.changes) {
          finalMerged = mergedData;
          finalSoPhong = soPhong;
          finalTenantEmail = tenantEmail;
          finalTrangThai = trangThai;
          finalSha256 = sha256;
          break;
        }
        if (kyA || kyB || attempt === 2) return loiBanCu();
      } else {
        try {
          await env.DANH_SACH_CHO.prepare(
            "INSERT INTO hop_dong_thue_nha (id, so_phong, owner_id, tenant_email, data_json, trang_thai, sha256) VALUES (?, ?, ?, ?, ?, ?, ?)"
          ).bind(id, soPhong, user.id, tenantEmail, dataJson, trangThai, sha256).run();
          finalMerged = mergedData;
          finalSoPhong = soPhong;
          finalTenantEmail = tenantEmail;
          finalTrangThai = trangThai;
          finalSha256 = sha256;
          break;
        } catch (err) {
          if (kyA || kyB || attempt === 2) return loiBanCu();
        }
      }
    }

    await dongBoPhong(env, {
      id,
      soPhong: finalSoPhong,
      tenantEmail: finalTenantEmail,
      trangThai: finalTrangThai,
      phongId: isAdmin ? body.phong_id : null,
      isAdmin
    });

    // Tự động lưu trọn bộ Hợp đồng + Ảnh CCCD 2 mặt (tất cả người ở) + Chữ ký về Google Drive khi 2 bên ký khóa xong
    let driveUrl = null;
    if (finalTrangThai === "da_niemphong" && env.DRIVE_WEBHOOK_URL) {
      try {
        const dResp = await fetch(env.DRIVE_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "hop_dong",
            id,
            so_phong: finalSoPhong,
            tenant_email: finalTenantEmail,
            sha256: finalSha256,
            data: finalMerged
          })
        });
        if (dResp.ok) {
          const dJson = await dResp.json().catch(() => ({}));
          if (dJson.folderUrl) driveUrl = dJson.folderUrl;
        }
      } catch {}
    }

    return Response.json({
      ok: true,
      id,
      trang_thai: finalTrangThai,
      sha256: finalSha256,
      drive_url: driveUrl,
      data: finalMerged
    });
  }

  return Response.json({ ok: false, loiNhan: "Phương thức không được hỗ trợ." }, { status: 405 });
}

// Đồng bộ trạng thái hợp đồng sang thẻ Phòng, theo phong_id, hop_dong_id, hoặc số phòng.
async function dongBoPhong(env, { id, soPhong, tenantEmail, trangThai, phongId, isAdmin }) {
  if (laHopDongTest(id) && !phongId) return;
  const db = env.DANH_SACH_CHO;
  const roomStatus = trangThai === "da_niemphong" ? "dang_thue" : "cho_khach_ky";
  const capNhat = roomId => db.prepare(
    "UPDATE phong_tro SET hop_dong_id = ?, trang_thai = ?, tenant_email = COALESCE(NULLIF(?, ''), tenant_email) WHERE id = ?"
  ).bind(id, roomStatus, tenantEmail, roomId).run();

  if (phongId) return capNhat(phongId);
  const { results: daGan } = await db.prepare("SELECT id FROM phong_tro WHERE hop_dong_id = ?").bind(id).all();
  if (daGan?.length) {
    for (const r of daGan) await capNhat(r.id);
    return;
  }
  if (!soPhong) return;
  const target = chuanSoPhong(soPhong);
  if (!target) return;
  // Chỉ tự khớp khi đúng MỘT phòng mang số này và phòng đó chưa gắn hợp đồng nào.
  const { results: allRooms } = await db.prepare("SELECT id, so_phong, hop_dong_id FROM phong_tro").all();
  const cungSo = (allRooms || []).filter(r => chuanSoPhong(r.so_phong) === target);
  if (cungSo.length === 1 && !cungSo[0].hop_dong_id) await capNhat(cungSo[0].id);
}

async function docAnhCongTo(request, env) {
  if (request.method !== "POST") return Response.json({ ok: false, loiNhan: "Chỉ nhận POST." }, { status: 405 });
  const user = await xacThucUser(request, env);
  if (!user) return Response.json({ ok: false, loiNhan: "Vui lòng đăng nhập để dùng tính năng đọc ảnh công tơ." }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  const dataUrl = body.image || "";
  if (!dataUrl.startsWith("data:image/")) {
    return Response.json({ ok: false, loiNhan: "Thiếu ảnh công tơ điện." }, { status: 400 });
  }
  const apiKey = (env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return Response.json({
      ok: false,
      needsKey: true,
      loiNhan: "Chưa gắn GEMINI_API_KEY trên Cloudflare nên chưa tự OCR ảnh — bạn nhập tay chỉ số điện nhìn thấy trên ảnh nhé (ảnh vẫn được lưu làm bằng chứng)."
    });
  }
  try {
    const [meta, b64] = dataUrl.split(",");
    const mimeType = (meta.match(/data:(.*?);base64/) || [])[1] || "image/jpeg";
    const reqBody = JSON.stringify({
      contents: [{
        role: "user",
        parts: [
          { text: "Đọc chỉ số điện kWh trên ảnh công tơ điện Việt Nam này. Nếu là công tơ cơ có chữ số cuối màu đỏ (số thập phân/lẻ) thì BỎ số màu đỏ đó, chỉ lấy phần số nguyên kWh. Trả về đúng 1 số nguyên duy nhất, không thêm chữ gì khác." },
          { inline_data: { mime_type: mimeType, data: b64 } }
        ]
      }]
    });
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: reqBody
      });
      if (!resp.ok) continue;
      const json = await resp.json().catch(() => null);
      const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const match = rawText.replace(/[.,\s]/g, "").match(/\d+/);
      if (match) {
        return Response.json({ ok: true, chi_so: parseInt(match[0], 10), raw: rawText.trim(), model });
      }
    }
    return Response.json({ ok: false, loiNhan: "AI chưa đọc rõ số trên ảnh, bạn vui lòng nhập tay chỉ số giúp nhé." });
  } catch (e) {
    return Response.json({ ok: false, loiNhan: "Lỗi kết nối AI đọc ảnh, bạn vui lòng nhập tay chỉ số nhé." });
  }
}

async function layTapPhongCuaKhach(env, user) {
  const userEmail = String(user.email || "").trim().toLowerCase();
  const allowed = new Set();
  const { results: rRows } = await env.DANH_SACH_CHO.prepare(
    "SELECT so_phong FROM phong_tro WHERE owner_id = ? OR LOWER(TRIM(COALESCE(tenant_email, ''))) = ?"
  ).bind(user.id, userEmail).all();
  (rRows || []).forEach(r => {
    const n = chuanSoPhong(r.so_phong);
    if (n) allowed.add(n);
  });
  const { results: cRows } = await env.DANH_SACH_CHO.prepare(
    `SELECT id, so_phong FROM hop_dong_thue_nha
     WHERE LOWER(TRIM(COALESCE(tenant_email, ''))) = ?
        OR LOWER(TRIM(COALESCE(json_extract(data_json, '$.fields.b_email'), ''))) = ?`
  ).bind(userEmail, userEmail).all();
  (cRows || []).forEach(c => {
    if (laHopDongTest(c.id)) return;
    const n = chuanSoPhong(c.so_phong);
    if (n) allowed.add(n);
  });
  return allowed;
}

async function xuLyHoaDon(request, env, url) {
  if (!env.DANH_SACH_CHO) return Response.json({ ok: false, loiNhan: "D1 chưa được bật." }, { status: 503 });
  const user = await xacThucUser(request, env);
  if (!user) return Response.json({ ok: false, loiNhan: "Vui lòng đăng nhập để lưu hoặc xem hóa đơn." }, { status: 401 });
  await baoDamBangPhongTro(env);
  const userEmail = String(user.email || "").trim().toLowerCase();
  const isAdmin = Boolean(user.is_admin || laAdmin(userEmail));

  if (request.method === "GET") {
    if (isAdmin) {
      const { results } = await env.DANH_SACH_CHO.prepare(
        "SELECT * FROM hoa_don_phong_tro ORDER BY tao_luc DESC LIMIT 60"
      ).all();
      return Response.json({ ok: true, bills: results || [] });
    }
    const allowedRooms = await layTapPhongCuaKhach(env, user);
    const { results: allBills } = await env.DANH_SACH_CHO.prepare(
      "SELECT * FROM hoa_don_phong_tro ORDER BY tao_luc DESC LIMIT 100"
    ).all();
    const bills = (allBills || []).filter(b => {
      if (String(b.nguoi_gui || "").trim().toLowerCase() === userEmail) return true;
      const roomNorm = chuanSoPhong(b.so_phong);
      return Boolean(roomNorm) && allowedRooms.has(roomNorm);
    }).slice(0, 40);
    return Response.json({ ok: true, bills });
  }

  if (request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const soPhong = String(body.so_phong || "").trim();
    if (!soPhong) {
      return Response.json({ ok: false, loiNhan: "Thiếu số phòng." }, { status: 400 });
    }
    if (!isAdmin) {
      const allowedRooms = await layTapPhongCuaKhach(env, user);
      if (!allowedRooms.has(chuanSoPhong(soPhong))) {
        return Response.json({ ok: false, loiNhan: "Tài khoản của bạn chưa được gán vào phòng này để gửi hóa đơn." }, { status: 403 });
      }
    }

    const id = "BILL-" + soPhong + "-" + crypto.randomUUID().slice(0, 6).toUpperCase();
    const ngayChup = String(body.ngay_chup || new Date().toISOString().slice(0, 16).replace("T", " "));
    const ghiChuChup = String(body.ghi_chu_chup || "");
    let driveUrl = null;

    // Tự động đẩy ảnh công tơ + ảnh hóa đơn về Google Drive (nếu đã gắn DRIVE_WEBHOOK_URL)
    if (env.DRIVE_WEBHOOK_URL) {
      try {
        const dResp = await fetch(env.DRIVE_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id,
            so_phong: soPhong,
            nguoi_thue: String(body.nguoi_thue || ""),
            ky_thu: String(body.ky_thu || ""),
            ngay_chup: ngayChup,
            ghi_chu_chup: ghiChuChup,
            chi_so_cu: Number(body.chi_so_cu || 0),
            chi_so_moi: Number(body.chi_so_moi || 0),
            kwh: Number(body.kwh || 0),
            tong_tien: Number(body.tong_tien || 0),
            anh_cong_to: body.anh_cong_to || null,
            anh_hoa_don: body.anh_hoa_don || null
          })
        });
        if (dResp.ok) {
          const dJson = await dResp.json().catch(() => ({}));
          if (dJson.folderUrl || dJson.url) driveUrl = dJson.folderUrl || dJson.url;
        }
      } catch {}
    }

    await env.DANH_SACH_CHO.prepare(
      `INSERT INTO hoa_don_phong_tro (id, so_phong, nguoi_thue, ky_thu, chi_so_cu, chi_so_moi, kwh, tong_tien, chi_tiet_json, anh_cong_to, anh_hoa_don, ngay_chup, ghi_chu_chup, drive_url, trang_thai, nguoi_gui)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'chua_thanh_toan', ?)`
    ).bind(
      id,
      soPhong,
      String(body.nguoi_thue || ""),
      String(body.ky_thu || ""),
      Number(body.chi_so_cu || 0),
      Number(body.chi_so_moi || 0),
      Number(body.kwh || 0),
      Number(body.tong_tien || 0),
      JSON.stringify(body.chi_tiet || []),
      body.anh_cong_to || null,
      body.anh_hoa_don || null,
      ngayChup,
      ghiChuChup,
      driveUrl,
      userEmail
    ).run();
    return Response.json({ ok: true, id, drive_url: driveUrl });
  }

  if (request.method === "PUT") {
    if (!isAdmin) return Response.json({ ok: false, loiNhan: "Chỉ Admin mới được xác nhận đã thanh toán." }, { status: 403 });
    const body = await request.json().catch(() => ({}));
    const id = (body.id || "").trim();
    const st = body.trang_thai === "da_thanh_toan" ? "da_thanh_toan" : "chua_thanh_toan";
    await env.DANH_SACH_CHO.prepare("UPDATE hoa_don_phong_tro SET trang_thai = ? WHERE id = ?").bind(st, id).run();
    return Response.json({ ok: true, id, trang_thai: st });
  }

  if (request.method === "DELETE") {
    if (!isAdmin) return Response.json({ ok: false, loiNhan: "Chỉ Admin mới có quyền xóa hóa đơn." }, { status: 403 });
    const id = (url.searchParams.get("id") || "").trim();
    if (!id) return Response.json({ ok: false, loiNhan: "Thiếu mã hóa đơn." }, { status: 400 });
    await env.DANH_SACH_CHO.prepare("DELETE FROM hoa_don_phong_tro WHERE id = ?").bind(id).run();
    return Response.json({ ok: true, id });
  }

  return Response.json({ ok: false, loiNhan: "Phương thức không hỗ trợ." }, { status: 405 });
}

const DEFAULT_ROOM_PROFILES = {
  "202": {
    so_phong: "202", tenant: "Hoàng Thùy Ngân", rent: 2000000, elecRate: 4000, lastElec: 2566,
    fixed: [
      { name: "Mạng WiFi", sub: "Cố định", amt: 80000, bg: "linear-gradient(135deg,#6366f1,#4f46e5)" },
      { name: "Nước", sub: "Cố định", amt: 50000, bg: "linear-gradient(135deg,#0ea5e9,#0284c7)" },
      { name: "Dọn WC", sub: "Cố định", amt: 200000, bg: "linear-gradient(135deg,#a855f7,#7c3aed)" },
      { name: "Rác", sub: "Cố định", amt: 50000, bg: "linear-gradient(135deg,#22c55e,#16a34a)" }
    ]
  },
  "301": {
    so_phong: "301", tenant: "Thùy Linh", rent: 2200000, elecRate: 4000, lastElec: 0,
    fixed: [
      { name: "Điện WC", sub: "Cố định", amt: 100000, ico: "💡", bg: "#0ea5e9" },
      { name: "Nước", sub: "75.000đ × 1 người (uống + sinh hoạt)", amt: 75000, ico: "💧", bg: "#eab308" },
      { name: "Rác", sub: "Cố định", amt: 100000, ico: "♻️", bg: "#a855f7" },
      { name: "Bếp", sub: "Bếp chung", amt: 100000, ico: "🍳", bg: "#ef4444" },
      { name: "Sinh hoạt chung", sub: "Máy giặt + dọn hành lang cuối tuần", amt: 200000, ico: "🧺", bg: "#22c55e" },
      { name: "Mạng WiFi", sub: "Cố định", amt: 70000, ico: "📶", bg: "#6366f1" }
    ]
  },
  "401": {
    so_phong: "401", tenant: "Huế", rent: 2100000, elecRate: 4000, lastElec: 273,
    fixed: [
      { name: "Điện WC", sub: "Cố định", amt: 100000, ico: "💡", bg: "#0ea5e9" },
      { name: "Nước", sub: "75.000đ × 2 người", amt: 150000, ico: "💧", bg: "#eab308" },
      { name: "Rác", sub: "Cố định", amt: 100000, ico: "♻️", bg: "#a855f7" },
      { name: "Bếp", sub: "Cố định", amt: 100000, ico: "🍳", bg: "#ef4444" },
      { name: "Sinh hoạt chung", sub: "Cố định", amt: 200000, ico: "🧺", bg: "#22c55e" }
    ]
  },
  "302": {
    so_phong: "302", tenant: "Cường", rent: 2100000, elecRate: 4000, lastElec: 2584,
    fixed: [
      { name: "Bếp & Sinh hoạt chung", sub: "Cố định", amt: 300000, ico: "🧺", bg: "#22c55e" },
      { name: "Điện WC", sub: "Cố định", amt: 100000, ico: "💡", bg: "#0ea5e9" },
      { name: "Rác", sub: "50k + 20k tăng giá", amt: 70000, ico: "♻️", bg: "#a855f7" },
      { name: "Dọn vệ sinh", sub: "Cố định", amt: 200000, ico: "🧹", bg: "#ef4444" }
    ]
  },
  "402": {
    so_phong: "402", tenant: "Phương (My Phương Trần)", rent: 2200000, elecRate: 4000, lastElec: 2920,
    fixed: [
      { name: "Nước", sub: "Cố định", amt: 70000, ico: "💧", bg: "#eab308" },
      { name: "Điện WC", sub: "Cố định", amt: 70000, ico: "💡", bg: "#0ea5e9" },
      { name: "Mạng WiFi", sub: "Cố định", amt: 20000, ico: "📶", bg: "#6366f1" },
      { name: "Bếp tầng 1", sub: "Cố định", amt: 10000, ico: "🍳", bg: "#ef4444" },
      { name: "Rác", sub: "Cố định", amt: 50000, ico: "♻️", bg: "#a855f7" },
      { name: "Dọn WC", sub: "Cố định", amt: 200000, ico: "🧹", bg: "#22c55e" }
    ]
  }
};

function parseVndNum(val) {
  const digits = String(val || "").replace(/[^\d]/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

async function layGiaPhongTheoTaiKhoan(request, env) {
  if (!env.DANH_SACH_CHO) return Response.json({ ok: false, loiNhan: "D1 chưa được bật." }, { status: 503 });
  const user = await xacThucUser(request, env);
  if (!user) return Response.json({ ok: false, loiNhan: "Bắt buộc đăng nhập để xem bảng giá phòng của bạn." }, { status: 401 });
  await baoDamBangPhongTro(env);
  const userEmail = String(user.email || "").trim().toLowerCase();
  const isAdmin = Boolean(user.is_admin || laAdmin(userEmail));

  // Lấy chỉ số điện từ hóa đơn gần nhất của từng phòng (chuẩn hóa số phòng).
  const { results: latestBills } = await env.DANH_SACH_CHO.prepare(
    "SELECT so_phong, chi_so_moi FROM hoa_don_phong_tro WHERE chi_so_moi > 0 ORDER BY tao_luc DESC, rowid DESC"
  ).all();
  const latestMap = {};
  (latestBills || []).forEach(b => {
    const key = chuanSoPhong(b.so_phong);
    if (key && !Object.prototype.hasOwnProperty.call(latestMap, key)) {
      latestMap[key] = Number(b.chi_so_moi || 0);
    }
  });

  const { results: dbRooms } = isAdmin
    ? await env.DANH_SACH_CHO.prepare("SELECT * FROM phong_tro ORDER BY so_phong ASC").all()
    : await env.DANH_SACH_CHO.prepare(
        "SELECT * FROM phong_tro WHERE owner_id = ? OR LOWER(TRIM(COALESCE(tenant_email, ''))) = ? ORDER BY so_phong ASC"
      ).bind(user.id, userEmail).all();

  const { results: rawContracts } = await env.DANH_SACH_CHO.prepare(
    `SELECT id, so_phong, tenant_email,
       json_extract(data_json, '$.fields.b_ten') AS b_ten,
       json_extract(data_json, '$.fields.b_email') AS b_email,
       json_extract(data_json, '$.fields.gia_thue') AS gia_thue
     FROM hop_dong_thue_nha
     ORDER BY cap_nhat DESC`
  ).all();

  const dbContracts = (rawContracts || []).filter(c => {
    if (laHopDongTest(c.id)) return false;
    if (isAdmin) return true;
    const cEmail = String(c.tenant_email || "").trim().toLowerCase();
    const bEmail = String(c.b_email || "").trim().toLowerCase();
    return cEmail === userEmail || bEmail === userEmail;
  });

  const allowedNorms = new Set();
  if (isAdmin) {
    Object.keys(DEFAULT_ROOM_PROFILES).forEach(k => allowedNorms.add(chuanSoPhong(k)));
  }
  (dbRooms || []).forEach(r => {
    const n = chuanSoPhong(r.so_phong);
    if (n) allowedNorms.add(n);
  });
  dbContracts.forEach(c => {
    const n = chuanSoPhong(c.so_phong);
    if (n) allowedNorms.add(n);
  });

  const rooms = [];
  for (const norm of allowedNorms) {
    const base = DEFAULT_ROOM_PROFILES[norm];
    const dbR = (dbRooms || []).find(r => chuanSoPhong(r.so_phong) === norm);
    const dbC = dbContracts.find(c => chuanSoPhong(c.so_phong) === norm);
    const displayCode = base?.so_phong || dbR?.so_phong || dbC?.so_phong || norm;
    const hasBillElec = Object.prototype.hasOwnProperty.call(latestMap, norm);
    const latestElec = hasBillElec ? latestMap[norm] : 0;

    if (base) {
      const rentVal = (dbR && parseVndNum(dbR.gia_thue) > 0)
        ? parseVndNum(dbR.gia_thue)
        : (dbC && parseVndNum(dbC.gia_thue) > 0 ? parseVndNum(dbC.gia_thue) : base.rent);
      rooms.push({
        ...base,
        so_phong: displayCode,
        tenant: (dbC?.b_ten && String(dbC.b_ten).trim()) || base.tenant,
        rent: rentVal,
        lastElec: hasBillElec ? latestElec : base.lastElec
      });
    } else if (dbR || dbC) {
      const rentVal = (dbR && parseVndNum(dbR.gia_thue) > 0)
        ? parseVndNum(dbR.gia_thue)
        : parseVndNum(dbC?.gia_thue);
      const tenantName = (dbC?.b_ten && String(dbC.b_ten).trim())
        || dbR?.tenant_email
        || dbC?.tenant_email
        || "Khách thuê";
      rooms.push({
        so_phong: displayCode,
        tenant: tenantName,
        rent: rentVal,
        elecRate: 4000,
        lastElec: latestElec,
        fixed: [
          { name: "Điện WC", sub: "Cố định", amt: 100000, ico: "💡", bg: "#0ea5e9" },
          { name: "Nước", sub: "75.000đ / người", amt: 75000, ico: "💧", bg: "#eab308" },
          { name: "Rác", sub: "Cố định", amt: 100000, ico: "♻️", bg: "#a855f7" },
          { name: "Bếp", sub: "Bếp chung", amt: 100000, ico: "🍳", bg: "#ef4444" },
          { name: "Sinh hoạt chung", sub: "Máy giặt + dọn cuối tuần", amt: 200000, ico: "🧺", bg: "#22c55e" },
          { name: "Mạng WiFi", sub: "Cố định", amt: 70000, ico: "📶", bg: "#6366f1" }
        ]
      });
    }
  }

  return Response.json({ ok: true, is_admin: isAdmin, rooms });
}

async function dangKy(request, env) {
  const muonHtml = (request.headers.get("accept") || "").includes("text/html");
  if (request.method !== "POST") return traLoi(muonHtml, 405, "Chỉ nhận POST.");

  // Chỉ nhận form gửi từ chính trang này.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return traLoi(muonHtml, 403, "Yêu cầu không đến từ trang Bravinall.");
  }

  let data;
  try {
    data = await docThanBai(request);
  } catch {
    return traLoi(muonHtml, 400, "Không đọc được dữ liệu gửi lên.");
  }

  // Ô bẫy: người thật không nhìn thấy nên luôn để trống. Bot điền thì coi như xong, không lưu.
  if ((data.website || "").trim() !== "") return traLoi(muonHtml, 200, "Đã nhận.", true);

  const email = (data.email || "").trim().toLowerCase();
  if (!hopLe(email)) return traLoi(muonHtml, 400, "Email chưa đúng. Bạn kiểm tra lại giúp mình nhé.");

  const nguon = (data.nguon || "khong-ro").trim().slice(0, DAI_NGUON_TOI_DA);

  if (!env.DANH_SACH_CHO) {
    // Chủ chưa tạo cơ sở dữ liệu D1 — nói thật, không nuốt email.
    return traLoi(muonHtml, 503, "Danh sách chờ chưa bật. Bạn quay lại sau giúp mình nhé.");
  }

  const ipHash = await bam(request.headers.get("cf-connecting-ip") || "khong-ro");

  try {
    const { results } = await env.DANH_SACH_CHO.prepare(
      "SELECT COUNT(*) AS n FROM danh_sach_cho WHERE ip_hash = ? AND tao_luc > datetime('now','-1 hour')"
    ).bind(ipHash).all();
    if ((results?.[0]?.n ?? 0) >= GIOI_HAN_GIO) {
      return traLoi(muonHtml, 429, "Bạn gửi hơi nhiều lần. Thử lại sau một giờ nhé.");
    }

    await env.DANH_SACH_CHO.prepare(
      "INSERT OR IGNORE INTO danh_sach_cho (email, nguon, ip_hash) VALUES (?, ?, ?)"
    ).bind(email, nguon, ipHash).run();
  } catch (e) {
    return traLoi(muonHtml, 500, "Lưu không thành công. Bạn thử lại sau giúp mình nhé.");
  }

  return traLoi(muonHtml, 200, "Xong rồi! Có bản mới mình sẽ báo bạn qua email.", true);
}

async function docThanBai(request) {
  const kieu = request.headers.get("content-type") || "";
  if (kieu.includes("application/json")) return await request.json();
  const form = await request.formData();
  return Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
}

function hopLe(email) {
  return email.length <= DAI_EMAIL_TOI_DA && /^[^\s@,;]+@[^\s@,;.]+(\.[^\s@,;.]+)+$/.test(email);
}

async function bam(chuoi) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("bravinall:" + chuoi));
  return [...new Uint8Array(bytes)].slice(0, 16).map(b => b.toString(16).padStart(2, "0")).join("");
}

function traLoi(muonHtml, ma, loiNhan, thanhCong = false) {
  if (muonHtml) {
    // Gửi form không có JavaScript: đưa người dùng sang trang cảm ơn.
    const dich = thanhCong ? "/cam-on.html" : "/cam-on.html?loi=" + encodeURIComponent(loiNhan);
    return new Response(null, { status: 303, headers: { Location: dich } });
  }
  return Response.json({ ok: thanhCong, loiNhan }, { status: ma });
}
