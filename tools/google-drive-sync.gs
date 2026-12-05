// Google Apps Script — Tự động lưu Ảnh Công Tơ (theo ngày tháng) + Ảnh Hóa Đơn về Google Drive
// Dán file này vào https://script.google.com -> Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone)
// Sau đó copy Web App URL dán vào Secret DRIVE_WEBHOOK_URL trên Cloudflare Worker `bravinall`.

const ROOT_FOLDER_ID = "1IaI1mSHPzUN2OF3WXM45zIAaDkGqOLah";

function getOrCreateFolder(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function saveBase64Image(folder, dataUrl, fileName) {
  if (!dataUrl || dataUrl.indexOf("base64,") === -1) return "";
  const parts = dataUrl.split("base64,");
  const mime = (parts[0].match(/data:(.*?);/) || [])[1] || "image/jpeg";
  const bytes = Utilities.base64Decode(parts[1]);
  const blob = Utilities.newBlob(bytes, mime, fileName);
  const file = folder.createFile(blob);
  return file.getUrl();
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const root = DriveApp.getFolderById(ROOT_FOLDER_ID);
    const roomName = "Phong_" + (data.so_phong || "Khac");
    const roomFolder = getOrCreateFolder(root, roomName);
    const dateStamp = (data.ngay_chup || Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM-dd_HHmm")).replace(/[:\s/]/g, "-");
    const monthFolderName = (data.ngay_chup || Utilities.formatDate(new Date(), "Asia/Ho_Chi_Minh", "yyyy-MM")).slice(0, 7);
    const monthFolder = getOrCreateFolder(roomFolder, monthFolderName);

    const meterUrl = saveBase64Image(monthFolder, data.anh_cong_to, `CongTo_P${data.so_phong}_${dateStamp}.jpg`);
    const billUrl = saveBase64Image(monthFolder, data.anh_hoa_don, `HoaDon_P${data.so_phong}_${dateStamp}.png`);

    // Ghi file ghi chú TXT theo ngày tháng chụp
    const noteContent = [
      `Mã hóa đơn: ${data.id}`,
      `Phòng: ${data.so_phong} - ${data.nguoi_thue || ""}`,
      `Kỳ thu: ${data.ky_thu || ""}`,
      `Ngày giờ chụp: ${data.ngay_chup || ""}`,
      `Ghi chú: ${data.ghi_chu_chup || ""}`,
      `Chỉ số điện: ${data.chi_so_cu} -> ${data.chi_so_moi} (${data.kwh} kWh)`,
      `Tổng tiền: ${data.tong_tien} VND`,
      `Ảnh công tơ: ${meterUrl}`,
      `Ảnh hóa đơn: ${billUrl}`
    ].join("\n");
    monthFolder.createFile(`GhiChu_P${data.so_phong}_${dateStamp}.txt`, noteContent, MimeType.PLAIN_TEXT);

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
