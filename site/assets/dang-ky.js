// Form danh sách chờ: gửi nền bằng fetch cho mượt.
// Không có JavaScript thì form vẫn gửi bình thường và sang trang cam-on.html.
(function () {
  document.querySelectorAll("form[data-dangky]").forEach(function (form) {
    var bao = form.parentElement.querySelector(".bao");
    var nut = form.querySelector("button");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var fd = new FormData(form);
      nut.disabled = true;
      hien("", "");
      fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email: fd.get("email"), nguon: fd.get("nguon"), website: fd.get("website") })
      })
        .then(function (r) { return r.json().catch(function () { return { ok: false, loiNhan: "Máy chủ chưa trả lời đúng." }; }); })
        .then(function (d) {
          hien(d.loiNhan || (d.ok ? "Xong rồi!" : "Chưa gửi được."), d.ok ? "ok" : "loi");
          if (d.ok) form.reset();
        })
        .catch(function () { hien("Không nối được mạng. Bạn thử lại giúp mình nhé.", "loi"); })
        .finally(function () { nut.disabled = false; });
    });
    function hien(chu, loai) {
      if (!bao) return;
      bao.textContent = chu;
      bao.className = "bao" + (chu ? " hien " + loai : "");
    }
  });
})();
