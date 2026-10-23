// Worker Bravinall.
// Trang vẫn là trang tĩnh trong site/ — Worker chỉ nhận thêm một việc:
// lưu email danh sách chờ vào D1 (POST /api/dang-ky).
// Mọi đường dẫn khác giao lại cho assets (binding ASSETS).

const GIOI_HAN_GIO = 5;        // số lần gửi tối đa trong 1 giờ cho mỗi địa chỉ mạng
const DAI_EMAIL_TOI_DA = 200;
const DAI_NGUON_TOI_DA = 60;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/dang-ky") return dangKy(request, env);
    return env.ASSETS.fetch(request);
  },
};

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
