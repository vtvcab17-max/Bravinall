// Google Apps Script — Tự động lưu TRỌN BỘ HỒ SƠ (Hợp đồng + Ảnh CCCD 2 mặt + Chữ ký + Công tơ + Hóa đơn) về Google Drive
// Dán vào https://script.google.com -> Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone)
// Dán Web App URL vào Secret DRIVE_WEBHOOK_URL trên Cloudflare Worker `bravinall`.

const ROOT_FOLDER_ID = "1IaI1mSHPzUN2OF3WXM45zIAaDkGqOLah";

function getOrCreateFolder(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function saveBase64Image(folder, dataUrl, fileName) {
  if (!dataUrl || String(dataUrl).indexOf("base64,") === -1) return "";
  const parts = String(dataUrl).split("base64,");
  const mime = (parts[0].match(/data:(.*?);/) || [])[1] || "image/jpeg";
  const bytes = Utilities.base64Decode(parts[1]);
  const blob = Utilities.newBlob(bytes, mime, fileName);
  const file = folder.createFile(blob);
  return file.getUrl();
}

function findRoomFolder(root, soPhong) {
  const cleanSoPhong = String(soPhong || "")
    .trim()
    .replace(/^(phòng|phong|p)\s*[-:.]?\s*/i, "")
    .trim();
  const prefix = "Phong_" + (cleanSoPhong || "Khac");
  const all = root.getFolders();
  while (all.hasNext()) {
    const f = all.next();
    if (f.getName().indexOf(prefix) === 0) return f;
  }
  return getOrCreateFolder(root, prefix);
}

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const root = DriveApp.getFolderById(ROOT_FOLDER_ID);
    const roomFolder = findRoomFolder(root, payload.so_phong);

    // 1. LƯU TRỌN BỘ HỒ SƠ HỢP ĐỒNG + CCCD 2 MẶT + CHỮ KÝ
    if (payload.type === "hop_dong") {
      const d = payload.data || {};
      const f = d.fields || {};
      const hdFolder = getOrCreateFolder(roomFolder, "Ho_So_Hop_Dong_" + payload.id);

      const cccdFrontUrl = saveBase64Image(hdFolder, d.cccdImages && d.cccdImages.front, "CCCD_Nguoi1_MatTruoc.jpg");
      const cccdBackUrl = saveBase64Image(hdFolder, d.cccdImages && d.cccdImages.back, "CCCD_Nguoi1_MatSau.jpg");
      const sigAUrl = saveBase64Image(hdFolder, d.sigA && d.sigA.img, "ChuKy_ChuNha.png");
      const sigBUrl = saveBase64Image(hdFolder, d.sigB && d.sigB.img, "ChuKy_KhachThue.png");

      const coLines = [];
      (d.coTenants || []).forEach((p, idx) => {
        const n = idx + 2;
        const cf = saveBase64Image(hdFolder, p.cccdFront, `CCCD_Nguoi${n}_MatTruoc.jpg`);
        const cb = saveBase64Image(hdFolder, p.cccdBack, `CCCD_Nguoi${n}_MatSau.jpg`);
        coLines.push(`Người ở cùng ${n}: ${p.name || ""} | CCCD: ${p.cccd || ""} | Ngày cấp: ${p.ngaycap || ""} | SĐT: ${p.sdt || ""} | ĐC: ${p.diachi || ""} | Ảnh trước: ${cf} | Ảnh sau: ${cb}`);
      });

      const summary = [
        `MÃ HỢP ĐỒNG: ${payload.id} (Số HĐ: ${f.so_hd || ""})`,
        `PHÒNG: ${payload.so_phong} - ${f.nha_diachi || ""}`,
        `GIÁ THUÊ: ${f.gia_thue || ""} VNĐ/tháng | ĐẶT CỌC: ${f.tien_coc || ""}`,
        `THỜI HẠN: ${f.thoi_han || ""} tháng (từ ${f.tu_ngay || ""}) | KỲ TT: ${f.ky_tt || ""}`,
        `ĐIỆN NƯỚC & DỊCH VỤ: ${f.dien_nuoc || ""}`,
        `--- BÊN A (CHỦ NHÀ) ---`,
        `Họ tên: ${f.a_ten || ""} | Ngày sinh: ${f.a_ngaysinh || ""} | CCCD: ${f.a_cccd || ""} | SĐT: ${f.a_sdt || ""}`,
        `--- BÊN B (KHÁCH THUÊ) ---`,
        `Họ tên: ${f.b_ten || ""} | CCCD: ${f.b_cccd || ""} | Ngày cấp: ${f.b_ngaycap || ""} | SĐT: ${f.b_sdt || ""} | Email: ${f.b_email || ""} | ĐC: ${f.b_diachi || ""}`,
        `Ảnh CCCD trước: ${cccdFrontUrl}`,
        `Ảnh CCCD sau: ${cccdBackUrl}`,
        ...coLines,
        `--- CHỮ KÝ & NIÊM PHONG ---`,
        `Chữ ký Chủ nhà (${d.sigA && d.sigA.time || ""}): ${sigAUrl}`,
        `Chữ ký Khách thuê (${d.sigB && d.sigB.time || ""}): ${sigBUrl}`,
        `MÃ XÁC THỰC SHA-256: ${payload.sha256 || ""}`
      ].join("\n");

      hdFolder.createFile(`HoSo_HopDong_P${payload.so_phong}_${payload.id}.txt`, summary, MimeType.PLAIN_TEXT);
      hdFolder.createFile(`DuLieuGoc_${payload.id}.json`, JSON.stringify(payload, null, 2), MimeType.PLAIN_TEXT);

      return ContentService.createTextOutput(JSON.stringify({
        ok: true,
        folderUrl: hdFolder.getUrl()
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // 2. LƯU ẢNH CÔNG TƠ + ẢNH HÓA ĐƠN HÀNG THÁNG THEO NGÀY THÁNG
    const dateStamp = (payload.ngay_chup || Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM-dd_HHmm")).replace(/[:\s/]/g, "-");
    const monthFolderName = (payload.ngay_chup || Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM")).slice(0, 7);
    const monthFolder = getOrCreateFolder(roomFolder, "Hoa_Don_" + monthFolderName);

    const meterUrl = saveBase64Image(monthFolder, payload.anh_cong_to, `CongTo_P${payload.so_phong}_${dateStamp}.jpg`);
    const billUrl = saveBase64Image(monthFolder, payload.anh_hoa_don, `HoaDon_P${payload.so_phong}_${dateStamp}.jpg`);

    const noteContent = [
      `Mã hóa đơn: ${payload.id}`,
      `Phòng: ${payload.so_phong} - ${payload.nguoi_thue || ""}`,
      `Kỳ thu: ${payload.ky_thu || ""}`,
      `Ngày chụp công tơ: ${payload.ngay_chup || ""}`,
      `Ghi chú: ${payload.ghi_chu_chup || ""}`,
      `Chỉ số điện: ${payload.chi_so_cu} -> ${payload.chi_so_moi} (${payload.kwh} kWh)`,
      `Tổng tiền: ${payload.tong_tien} VND`,
      `Ảnh công tơ: ${meterUrl}`,
      `Ảnh hóa đơn: ${billUrl}`
    ].join("\n");
    monthFolder.createFile(`GhiChu_P${payload.so_phong}_${dateStamp}.txt`, noteContent, MimeType.PLAIN_TEXT);

    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      folderUrl: monthFolder.getUrl(),
      meterUrl,
      billUrl
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
