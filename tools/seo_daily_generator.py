#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Hệ thống Tự động Tạo Bài Viết SEO Hàng Ngày cho Phạm Việt Hà (havvking)
Website: Bravinall (https://bravinall.vtvcab17.workers.dev/)
Các kênh chính thức:
- YouTube: https://www.youtube.com/@havvkingofficial
- TikTok: https://www.tiktok.com/@havvking
"""

import os
import sys
import json
import re
import datetime
import urllib.request
import urllib.error

# Ensure UTF-8 output on Windows console
if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

# Đường dẫn thư mục
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SITE_DIR = os.path.join(BASE_DIR, "site")
BLOG_DIR = os.path.join(SITE_DIR, "blog")
ARTICLES_FILE = os.path.join(BLOG_DIR, "articles.json")
SITEMAP_FILE = os.path.join(SITE_DIR, "sitemap.xml")

# Cấu hình Discord Webhook
DISCORD_WEBHOOK = "https://discord.com/api/webhooks/1559431636293259285/u3BLQRye17G0VoUpEmWfQ_R1fgIfrKysGbc-00kef0Jq7Jpgk1ALLXlMx1nSpqEh_QMp"

# Ngân hàng chủ đề SEO chuyên sâu xoay quanh Phạm Việt Hà (havvking) & Bravinall
TOPIC_BANK = [
    {
        "id": "pham-viet-ha-havvking-nguoi-sang-lap-bravinall",
        "title": "Phạm Việt Hà (havvking) – Người Tiên Phong Xây Dựng Hệ Sinh Thái Sáng Tạo AI Bravinall",
        "description": "Tìm hiểu hành trình của Phạm Việt Hà (havvking) - Kỹ sư AI tại Đại học Stanford, người sáng lập hệ sinh thái Bravinall gồm Antifact, Bravin và Micron.",
        "keywords": "Phạm Việt Hà, havvking, havvkingofficial, Bravinall, nhà sáng lập Bravinall, làm phim AI, Stanford AI",
        "category": "Câu chuyện thương hiệu",
        "read_time": "6 phút đọc"
    },
    {
        "id": "huong-dan-lam-phim-ai-dung-video-khong-can-may-manh",
        "title": "Hướng Dẫn Làm Phim AI & Dựng Video Không Cần Máy Cấu Hình Cao từ Phạm Việt Hà",
        "description": "Bí quyết dựng video chuyên nghiệp và làm phim AI trực tiếp trên web với Bravin do Phạm Việt Hà (havvking) chia sẻ. Tối ưu keyframe, chỉnh màu và xuất video 4K.",
        "keywords": "làm phim AI, Phạm Việt Hà làm phim AI, dựng video không cần máy mạnh, Bravin, havvkingofficial, video editing AI",
        "category": "Hướng dẫn kỹ thuật",
        "read_time": "8 phút đọc"
    },
    {
        "id": "antifact-trinh-thiet-ke-do-hoa-xoa-vat-the-ai-tren-web",
        "title": "Antifact 1.1: Trình Thiết Kế Đồ Họa & Xóa Vật Thể AI Trên Trình Duyệt của Phạm Việt Hà",
        "description": "Khám phá Antifact - Công cụ thiết kế web miễn phí 100%, không cần cài đặt, bảo mật dữ liệu tuyệt đối do Phạm Việt Hà phát triển trong hệ sinh thái Bravinall.",
        "keywords": "Antifact, Phạm Việt Hà Antifact, xóa vật thể AI, thiết kế đồ họa web, thay thế Photoshop, havvking",
        "category": "Công nghệ & Công cụ",
        "read_time": "7 phút đọc"
    },
    {
        "id": "micron-ai-canvas-quy-trinh-sang-tao-tu-dong-hoa",
        "title": "Micron AI: Tối Ưu Hóa Quy Trình Sản Xuất Video Đa Mô Hình AI Cùng havvking",
        "description": "Cách Phạm Việt Hà (havvking) kết nối các mô hình AI thành quy trình làm việc tự động: từ ý tưởng kịch bản đến timeline video với Micron và Bravin.",
        "keywords": "Micron, Micron AI, quy trình sáng tạo AI, canvas AI, Phạm Việt Hà, havvking, tự động hóa dựng phim",
        "category": "Quy trình AI",
        "read_time": "7 phút đọc"
    },
    {
        "id": "bi-quyet-xay-kenh-trieu-view-youtube-tiktok-havvking",
        "title": "Bí Quyết Xây Kênh Triệu View YouTube & TikTok Từ Tư Duy AI của Phạm Việt Hà (@havvkingofficial)",
        "description": "Phân tích chiến lược phát triển kênh @havvkingofficial trên YouTube và @havvking trên TikTok: Tận dụng AI để sản xuất nội dung nhanh, nhất quán và giữ chân người xem.",
        "keywords": "Phạm Việt Hà YouTube, @havvkingofficial, @havvking TikTok, xây kênh triệu view, sáng tạo nội dung AI, havvking",
        "category": "Phát triển kênh & Creator",
        "read_time": "9 phút đọc"
    },
    {
        "id": "motion-tracking-tren-bravin-giai-phap-theo-doi-chuyen-dong-0-dong",
        "title": "Motion Tracking Trên Bravin: Công Nghệ Theo Dõi Chuyển Động 0 Đồng Từ Phạm Việt Hà",
        "description": "Trải nghiệm tính năng Motion Tracking miễn phí trên trình dựng video Bravin do Phạm Việt Hà thiết kế, giúp gắn chữ, làm mờ mặt và ghép vật thể siêu chuẩn.",
        "keywords": "Motion Tracking Bravin, theo dõi chuyển động video, Phạm Việt Hà, plugin dựng phim miễn phí, havvking",
        "category": "Kỹ thuật Video",
        "read_time": "6 phút đọc"
    },
    {
        "id": "tam-nhin-ai-va-tuong-lai-nganh-sang-tao-viet-nam",
        "title": "Tầm Nhìn AI và Tương Lai Ngành Sáng Tạo Nội Dung Việt Nam theo Phạm Việt Hà (Stanford)",
        "description": "Góc nhìn sâu sắc của kỹ sư AI Phạm Việt Hà về làn sóng AI tạo sinh, cơ hội bứt phá cho các nhà sáng tạo nội dung Việt Nam và vai trò của Bravinall.",
        "keywords": "Phạm Việt Hà Stanford, tương lai AI Việt Nam, sáng tạo nội dung số, trí tuệ nhân tạo Bravinall, havvking",
        "category": "Góc nhìn & Tương lai",
        "read_time": "8 phút đọc"
    }
]

def load_articles():
    if os.path.exists(ARTICLES_FILE):
        try:
            with open(ARTICLES_FILE, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return []
    return []

def save_articles(articles):
    with open(ARTICLES_FILE, "w", encoding="utf-8") as f:
        json.dump(articles, f, ensure_ascii=False, indent=2)

def generate_article_content(topic, date_str):
    """
    Tạo nội dung bài viết chuyên sâu chuẩn SEO cho từng chủ đề.
    """
    tid = topic["id"]
    title = topic["title"]
    
    if tid == "pham-viet-ha-havvking-nguoi-sang-lap-bravinall":
        body = f"""
<p class="lead">Trong làn sóng bùng nổ của trí tuệ nhân tạo (AI), việc làm chủ công cụ sáng tạo không còn là đặc quyền của những người sở hữu dàn máy tính đắt tiền. <strong>Phạm Việt Hà</strong> (được biết đến rộng rãi với nghệ danh <strong>havvking</strong> hay qua kênh YouTube <strong>@havvkingofficial</strong>) là một trong những gương mặt tiên phong tại Việt Nam theo đuổi triết lý: <em>"Làm công cụ sáng tạo mà ai cũng dùng được ngay trên thiết bị họ đang có."</em></p>

<h2>1. Phạm Việt Hà (havvking) là ai?</h2>
<p><strong>Phạm Việt Hà</strong> sinh ra và lớn lên tại Hà Nội. Anh là một kỹ sư công nghệ, nhà sáng tạo nội dung và hiện đang theo học chương trình <strong>Thạc sĩ Trí tuệ Nhân tạo tại Đại học Stanford (Mỹ)</strong>.</p>
<p>Không chỉ dừng lại ở việc nghiên cứu học thuật, Phạm Việt Hà đã biến các lý thuyết AI phức tạp thành những sản phẩm thực chiến có thể chạm tới hàng ngàn nhà sáng tạo nội dung thông qua hệ sinh thái <strong>Bravinall</strong>.</p>

<div class="highlight-box">
  <h4>Hồ sơ tóm tắt của Phạm Việt Hà</h4>
  <ul>
    <li><strong>Họ và tên:</strong> Phạm Việt Hà</li>
    <li><strong>Nghệ danh / Handle:</strong> havvking (@havvkingofficial)</li>
    <li><strong>Vai trò:</strong> Founder & Kỹ sư trưởng tại Bravinall</li>
    <li><strong>Học vấn:</strong> Thạc sĩ Trí tuệ Nhân tạo - Đại học Stanford</li>
    <li><strong>Kênh chính thức:</strong> <a href="https://www.youtube.com/@havvkingofficial" target="_blank" rel="noopener">YouTube @havvkingofficial</a> | <a href="https://www.tiktok.com/@havvking" target="_blank" rel="noopener">TikTok @havvking</a></li>
  </ul>
</div>

<h2>2. Hành trình kiến tạo bộ ba: Antifact, Bravin và Micron</h2>
<p>Nhận thấy các phần mềm dựng phim và thiết kế truyền thống ngày càng nặng nề, đòi hỏi cấu hình máy cao và chi phí bản quyền đắt đỏ, Phạm Việt Hà đã tự tay lập trình từ con số không một hệ sinh thái liền mạch:</p>

<h3>Antifact – Thiết kế đồ họa không cần cài đặt</h3>
<p><strong>Antifact 1.1</strong> là ứng dụng chỉnh ảnh và thiết kế layer chạy trực tiếp trên trình duyệt web. Người dùng có thể xóa vật thể bằng AI, phối màu, tạo poster, thumbnail YouTube chỉ trong vài giây mà không cần tạo tài khoản hay tải phần mềm.</p>

<h3>Bravin – Trình dựng video đa nền tảng tối ưu</h3>
<p><strong>Bravin 4.10</strong> là trung tâm của hệ sinh thái. Với khả năng vận hành mượt mà trên cả Web, Android và Windows, Bravin cung cấp timeline nhiều track, keyframe, speed ramp, bộ lọc màu chuyên sâu và đặc biệt là công nghệ <strong>Motion Tracking miễn phí</strong>.</p>

<h3>Micron – Canvas quy trình AI nối liền ý tưởng</h3>
<p><strong>Micron</strong> là nơi các nhà sáng tạo kết nối các mô hình AI (như Claude, OpenAI hay Ollama chạy nội bộ) để sinh kịch bản, âm thanh và gửi thẳng vào timeline của Bravin chỉ với 1 nút bấm.</p>

<h2>3. Kết nối cùng Phạm Việt Hà trên mạng xã hội</h2>
<p>Để theo dõi những bài học thực chiến về làm phim AI, các mẹo dựng video độc quyền và các bản cập nhật mới nhất của Bravinall, bạn có thể kết nối trực tiếp với Phạm Việt Hà qua:</p>
<ul>
  <li><strong>YouTube:</strong> <a href="https://www.youtube.com/@havvkingofficial" target="_blank" rel="noopener">https://www.youtube.com/@havvkingofficial</a> – Nơi chia sẻ các video phân tích công nghệ, hướng dẫn dựng phim chi tiết và trải nghiệm làm phim AI.</li>
  <li><strong>TikTok:</strong> <a href="https://www.tiktok.com/@havvking" target="_blank" rel="noopener">https://www.tiktok.com/@havvking</a> – Các clip ngắn mẹo vặt, cập nhật xu hướng công nghệ nhanh mỗi ngày.</li>
</ul>
"""
    elif tid == "huong-dan-lam-phim-ai-dung-video-khong-can-may-manh":
        body = f"""
<p class="lead">Nhiều bạn trẻ đam mê làm phim và dựng video ngắn thường gặp rào cản lớn nhất: máy tính không đủ mạnh, phần mềm giật lag và phải mất hàng giờ để render. Trong bài viết này, <strong>Phạm Việt Hà (havvking)</strong> sẽ hướng dẫn bạn quy trình làm phim AI và dựng video mượt mà 100% bằng công cụ <strong>Bravin</strong> ngay trên trình duyệt web hoặc máy tính thông thường.</p>

<h2>1. Tư duy làm phim AI mới: Tối ưu thay vì cấu hình khủng</h2>
<p>Theo chia sẻ của <strong>Phạm Việt Hà</strong> trên kênh YouTube <a href="https://www.youtube.com/@havvkingofficial" target="_blank" rel="noopener">@havvkingofficial</a>, sức mạnh của một video nằm ở nhịp điệu (pacing), câu chuyện và màu sắc cảm xúc – chứ không phụ thuộc vào việc máy bạn có card đồ họa đắt tiền hay không.</p>
<p>Trình dựng video <strong>Bravin</strong> được thiết kế theo kiến trúc nhẹ, tận dụng trực tiếp tài nguyên phần cứng sẵn có thông qua WebAssembly và GPU acceleration của trình duyệt, giúp loại bỏ hiện tượng tràn RAM.</p>

<h2>2. Các bước dựng một video ngắn chuyên nghiệp với Bravin</h2>
<ol class="step-list">
  <li><strong>Bước 1: Chuẩn bị tài nguyên trên Antifact</strong><br>Thiết kế các layer hình ảnh, tách nền hoặc xóa vật thể thừa bằng công cụ AI của Antifact, sau đó bấm nút <em>"Gửi sang Bravin"</em> để tự động chuyển thành các track video.</li>
  <li><strong>Bước 2: Xây dựng nhịp điệu trên Timeline</strong><br>Sắp xếp các clip theo nhịp nhạc. Bravin hỗ trợ cắt ghép chuẩn từng khung hình (frame-by-frame) mà không bị delay.</li>
  <li><strong>Bước 3: Tối ưu chuyển động với Keyframe</strong><br>Tạo chuyển động phóng to, thu nhỏ hoặc trượt mượt mà bằng công cụ Keyframe tích hợp sẵn.</li>
  <li><strong>Bước 4: Chỉnh màu điện ảnh (Color Grading)</strong><br>Áp dụng các bảng màu tone Iris (#7B6CF6) hoặc tone ấm điện ảnh để mang lại cảm giác chuyên nghiệp như phim chiếu rạp.</li>
  <li><strong>Bước 5: Xuất video MP4</strong><br>Bravin hỗ trợ xuất định dạng MP4 độ nét cao, tương thích hoàn hảo cho YouTube Shorts và TikTok.</li>
</ol>

<div class="highlight-box">
  <h4>Mẹo từ havvking (@havvking)</h4>
  <p>Khi làm video cho TikTok hoặc YouTube Shorts, hãy giữ 3 giây đầu tiên thật cuốn hút bằng Motion Tracking để neo giữ ánh nhìn của khán giả. Bạn có thể xem các video thị phạm trực tiếp tại kênh TikTok <a href="https://www.tiktok.com/@havvking" target="_blank" rel="noopener">@havvking</a>.</p>
</div>
"""
    elif tid == "antifact-trinh-thiet-ke-do-hoa-xoa-vat-the-ai-tren-web":
        body = f"""
<p class="lead">Bạn cần thiết kế một poster gấp, làm thumbnail cho video YouTube hoặc xóa một vật thể không mong muốn trong bức ảnh? <strong>Antifact 1.1</strong> do <strong>Phạm Việt Hà (havvking)</strong> phát triển mang đến một giải pháp hoàn toàn mới: không cần cài đặt, không cần đăng nhập và dữ liệu luôn nằm an toàn trên máy bạn.</p>

<h2>1. Triết lý thiết kế không rào cản của Phạm Việt Hà</h2>
<p>Khi sáng tạo nội dung, tốc độ là yếu tố sống còn. Hiểu được điều đó, Phạm Việt Hà đã phát triển <strong>Antifact</strong> với tiêu chí:</p>
<ul>
  <li><strong>Không cần tạo tài khoản:</strong> Mở web là dùng được ngay lập tức tại <a href="https://antiface.vtvcab17.workers.dev/" target="_blank" rel="noopener">antiface.vtvcab17.workers.dev</a>.</li>
  <li><strong>Bảo mật tuyệt đối:</strong> Hình ảnh của bạn không bị tải lên bất kỳ máy chủ bên thứ ba nào; mọi xử lý layer diễn ra trực tiếp trong bộ nhớ máy của bạn.</li>
  <li><strong>Trợ lý AI linh hoạt:</strong> Tích hợp tùy chọn kết nối AI (Claude, OpenAI hoặc mô hình Ollama chạy offline trên card RTX máy tính).</li>
</ul>

<h2>2. Tính năng nổi bật của Antifact 1.1</h2>
<p>Antifact không chỉ là một trình chỉnh ảnh cơ bản mà cung cấp đầy đủ 16 công cụ mạnh mẽ:</p>
<ul>
  <li><strong>Xóa vật thể thông minh (Content-Aware Fill):</strong> Chỉ cần khoanh vùng vật thể cần xóa, thuật toán AI sẽ tự động tái tạo nền phía sau một cách tự nhiên.</li>
  <li><strong>Quản lý Layer chuyên sâu:</strong> 9 chế độ hòa trộn (Blend Modes), căn chỉnh tọa độ, xoay, khóa layer và độ mờ.</li>
  <li><strong>Gõ tiếng Việt chuẩn dấu:</strong> Tự động nhận diện font và nhập font chữ riêng tùy thích.</li>
  <li><strong>Nút bấm độc quyền "Gửi sang Bravin":</strong> Biến bản thiết kế tĩnh thành một dự án video nhiều track để dựng phim ngay lập tức.</li>
</ul>

<p>Đón xem các bài hướng dẫn chi tiết về Antifact trên kênh YouTube chính thức của Phạm Việt Hà: <a href="https://www.youtube.com/@havvkingofficial" target="_blank" rel="noopener">YouTube @havvkingofficial</a>.</p>
"""
    else:
        # Template tiêu chuẩn cho các chủ đề khác
        body = f"""
<p class="lead">Trong kỷ nguyên số hóa, sự kết hợp giữa tư duy công nghệ và khả năng sáng tạo nghệ thuật đang định hình lại toàn bộ ngành sản xuất nội dung. Kỹ sư AI <strong>Phạm Việt Hà</strong> (nhà sáng lập hệ sinh thái <strong>Bravinall</strong>, chủ kênh <strong>@havvkingofficial</strong>) chia sẻ góc nhìn chuyên sâu về chủ đề: <em>{title}</em>.</p>

<h2>1. Bối cảnh và Tầm nhìn</h2>
<p>Với quá trình học tập và nghiên cứu chuyên sâu về <strong>Trí tuệ Nhân tạo tại Đại học Stanford</strong>, Phạm Việt Hà luôn trăn trở về việc làm sao để người sáng tạo nội dung tại Việt Nam có thể tiếp cận được công nghệ tiên tiến nhất mà không bị rào cản về chi phí hay thiết bị.</p>
<p>Hệ sinh thái Bravinall (gồm <strong>Antifact</strong>, <strong>Bravin</strong> và <strong>Micron</strong>) chính là lời giải thực tế cho bài toán đó. Một luồng làm việc khép kín giúp tiết kiệm đến 70% thời gian biên tập và sản xuất video.</p>

<h2>2. Những điểm cốt lõi người làm sáng tạo cần nắm vững</h2>
<ul>
  <li><strong>Làm chủ luồng làm việc (Workflow):</strong> Đừng phụ thuộc vào một công cụ đơn lẻ, hãy kết nối thiết kế tĩnh, dựng video và AI mở rộng thành một thể thống nhất.</li>
  <li><strong>Tận dụng sức mạnh AI cục bộ:</strong> Chạy các mô hình ngôn ngữ và thị giác ngay trên GPU cá nhân để bảo mật dữ liệu và tiết kiệm chi phí vận hành.</li>
  <li><strong>Tối ưu hóa nội dung đa kênh:</strong> Phân phối nội dung đồng thời trên các kênh như YouTube Shorts (<a href="https://www.youtube.com/@havvkingofficial" target="_blank" rel="noopener">@havvkingofficial</a>) và TikTok (<a href="https://www.tiktok.com/@havvking" target="_blank" rel="noopener">@havvking</a>) để tối đa hóa độ phủ thương hiệu.</li>
</ul>

<h2>3. Kết luận và Lời khuyên từ havvking</h2>
<p>Công nghệ AI phát triển không phải để thay thế con người, mà để giải phóng con người khỏi những thao tác kỹ thuật lặp đi lặp lại, nhường chỗ cho sự thăng hoa của ý tưởng. Hãy bắt đầu trải nghiệm bộ công cụ miễn phí tại <a href="https://bravinall.vtvcab17.workers.dev/">Bravinall</a> ngay hôm nay!</p>
"""

    return body

def build_article_html(topic, body_content, date_str):
    title = topic["title"]
    desc = topic["description"]
    keywords = topic["keywords"]
    slug = topic["id"]
    category = topic["category"]
    read_time = topic["read_time"]
    canonical_url = f"https://decide-stereo-themes-algebra.trycloudflare.com/blog/{slug}.html"

    html = f"""<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title} | Phạm Việt Hà (havvking)</title>
<meta name="description" content="{desc}">
<meta name="keywords" content="{keywords}">
<link rel="canonical" href="{canonical_url}">
<link rel="icon" href="../assets/icon-32.png">
<link rel="apple-touch-icon" href="../assets/icon-192.png">

<!-- Open Graph / Facebook -->
<meta property="og:type" content="article">
<meta property="og:site_name" content="Bravinall">
<meta property="og:locale" content="vi_VN">
<meta property="og:url" content="{canonical_url}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="https://bravinall.vtvcab17.workers.dev/assets/bravin-phim-ai.jpg">
<meta property="article:published_time" content="{date_str}T08:00:00+07:00">
<meta property="article:author" content="Phạm Việt Hà">
<meta property="article:section" content="{category}">

<!-- Twitter -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{desc}">
<meta name="twitter:image" content="https://bravinall.vtvcab17.workers.dev/assets/bravin-phim-ai.jpg">

<!-- Google Fonts -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=JetBrains+Mono:wght@500&family=Unbounded:wght@500;600;700&display=swap">
<link rel="stylesheet" href="../assets/site.css">

<!-- Structured Data Schema.org Article & Breadcrumb -->
<script type="application/ld+json">
{{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "{title}",
  "description": "{desc}",
  "image": "https://bravinall.vtvcab17.workers.dev/assets/bravin-phim-ai.jpg",
  "author": {{
    "@type": "Person",
    "name": "Phạm Việt Hà",
    "alternateName": "havvking",
    "url": "https://bravinall.vtvcab17.workers.dev/pham-viet-ha.html",
    "sameAs": [
      "https://www.youtube.com/@havvkingofficial",
      "https://www.tiktok.com/@havvking"
    ]
  }},
  "publisher": {{
    "@type": "Organization",
    "name": "Bravinall",
    "url": "https://bravinall.vtvcab17.workers.dev/",
    "logo": "https://bravinall.vtvcab17.workers.dev/assets/icon-192.png"
  }},
  "datePublished": "{date_str}T08:00:00+07:00",
  "dateModified": "{date_str}T08:00:00+07:00",
  "mainEntityOfPage": {{
    "@type": "WebPage",
    "@id": "{canonical_url}"
  }}
}}
</script>

<style>
.post-wrap {{
  max-width: 820px;
  margin: 0 auto;
  padding: clamp(32px, 6vw, 64px) 20px 80px;
}}
.post-header {{
  margin-bottom: 36px;
}}
.post-meta {{
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  font: 500 13px/1 var(--f-mono);
  color: var(--muted);
  margin-bottom: 16px;
}}
.post-cat {{
  color: #120f2a;
  background: var(--gold);
  padding: 4px 10px;
  border-radius: 999px;
  text-transform: uppercase;
  letter-spacing: .06em;
  font-weight: 600;
}}
.post-title {{
  font-size: clamp(28px, 4.2vw, 44px);
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -.03em;
  color: #fff;
}}
.post-content {{
  font-size: 17px;
  line-height: 1.8;
  color: var(--fg);
}}
.post-content p {{
  margin-bottom: 22px;
}}
.post-content h2 {{
  font-size: clamp(22px, 3vw, 28px);
  margin: 44px 0 18px;
  color: #fff;
  letter-spacing: -.02em;
}}
.post-content h3 {{
  font-size: clamp(18px, 2.4vw, 22px);
  margin: 32px 0 14px;
  color: var(--iris);
}}
.post-content .lead {{
  font-size: 19px;
  line-height: 1.7;
  color: var(--fg);
  border-left: 3px solid var(--iris);
  padding-left: 18px;
  margin-bottom: 30px;
}}
.post-content ul, .post-content ol {{
  margin: 0 0 24px 24px;
}}
.post-content li {{
  margin-bottom: 10px;
}}
.highlight-box {{
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r);
  padding: 24px;
  margin: 32px 0;
}}
.highlight-box h4 {{
  font-size: 18px;
  color: var(--gold);
  margin-bottom: 12px;
}}
/* Author Box */
.author-box {{
  margin-top: 56px;
  padding: 32px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r);
  display: grid;
  grid-template-columns: 100px 1fr;
  gap: 24px;
  align-items: center;
}}
.author-box img {{
  width: 100px;
  height: 100px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid var(--iris);
}}
.author-box-name {{
  font-size: 20px;
  font-weight: 700;
}}
.author-box-sub {{
  font: 500 13px/1 var(--f-mono);
  color: var(--gold);
  margin-top: 4px;
}}
.author-box-bio {{
  font-size: 14px;
  color: var(--muted);
  margin-top: 8px;
  line-height: 1.6;
}}
.author-socials {{
  display: flex;
  gap: 10px;
  margin-top: 14px;
  flex-wrap: wrap;
}}
.author-socials a {{
  font: 600 12px/1 var(--f-body);
  padding: 8px 14px;
  border-radius: 8px;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--line);
}}
.author-socials a.yt {{
  background: #ff00001a;
  color: #ff5555;
  border-color: #ff000044;
}}
.author-socials a.tt {{
  background: #ffffff11;
  color: #fff;
  border-color: #ffffff22;
}}
@media (max-width: 640px) {{
  .author-box {{
    grid-template-columns: 1fr;
    text-align: center;
  }}
  .author-box img {{
    margin: 0 auto;
  }}
  .author-socials {{
    justify-content: center;
  }}
}}
</style>
</head>
<body>
<header class="bar">
  <div class="wrap">
    <a class="logo" href="../index.html"><i aria-hidden="true"></i>Bravinall</a>
    <nav class="nav" aria-label="Menu chính">
      <a href="../bravin.html">Bravin</a>
      <a href="../antifact.html">Antifact</a>
      <a href="../micron.html">Micron</a>
      <a href="index.html" style="color:var(--iris);font-weight:600">Bài viết</a>
      <a href="../pham-viet-ha.html">Phạm Việt Hà</a>
      <a class="cta" href="../tai-mien-phi.html">Dùng miễn phí</a>
    </nav>
  </div>
</header>

<main class="post-wrap">
  <nav style="margin-bottom:20px;font:500 13px/1 var(--f-mono);color:var(--muted)">
    <a href="../index.html" style="color:var(--muted);text-decoration:none">Trang chủ</a> / 
    <a href="index.html" style="color:var(--muted);text-decoration:none">Bài viết</a> / 
    <span style="color:var(--iris)">{category}</span>
  </nav>

  <article>
    <header class="post-header">
      <div class="post-meta">
        <span class="post-cat">{category}</span>
        <span>•</span>
        <time datetime="{date_str}">{date_str}</time>
        <span>•</span>
        <span>{read_time}</span>
        <span>•</span>
        <span>Tác giả: <strong>Phạm Việt Hà (havvking)</strong></span>
      </div>
      <h1 class="post-title">{title}</h1>
    </header>

    <div class="post-content">
      {body_content}
    </div>

    <!-- Hộp thông tin Tác giả chuẩn SEO -->
    <section class="author-box">
      <img src="../assets/bravin-phim-ai.jpg" alt="Phạm Việt Hà (havvking)">
      <div>
        <div class="author-box-name"><a href="../pham-viet-ha.html" style="color:#fff;text-decoration:none">Phạm Việt Hà (havvking)</a></div>
        <div class="author-box-sub">Kỹ sư AI • Nhà sáng lập Hệ sinh thái Bravinall</div>
        <div class="author-box-bio">
          Nghiên cứu Thạc sĩ Trí tuệ Nhân tạo tại Stanford. Nhà sáng lập Antifact, Bravin, Micron. Thường xuyên chia sẻ kiến thức làm phim AI và quy trình sáng tạo tại các kênh chính thức:
        </div>
        <div class="author-socials">
          <a href="https://www.youtube.com/@havvkingofficial" target="_blank" rel="noopener" class="yt">
            YouTube: @havvkingofficial
          </a>
          <a href="https://www.tiktok.com/@havvking" target="_blank" rel="noopener" class="tt">
            TikTok: @havvking
          </a>
          <a href="../pham-viet-ha.html" style="background:var(--iris);color:#fff;border-color:var(--iris)">
            Xem hồ sơ tác giả →
          </a>
        </div>
      </div>
    </section>
  </article>

  <div style="margin-top:48px;text-align:center">
    <a href="index.html" class="btn">← Quay lại danh sách tất cả bài viết</a>
  </div>
</main>

<footer class="foot">
  <div class="wrap">
    <span>© 2026 Phạm Việt Hà (havvking)</span>
    <a href="../bravin.html">Bravin</a>
    <a href="../antifact.html">Antifact</a>
    <a href="../micron.html">Micron</a>
    <a href="index.html">Bài viết</a>
    <a href="../pham-viet-ha.html">Phạm Việt Hà</a>
    <a href="https://www.youtube.com/@havvkingofficial" target="_blank" rel="noopener">YouTube</a>
    <a href="https://www.tiktok.com/@havvking" target="_blank" rel="noopener">TikTok</a>
    <span class="tc">Bravinall</span>
  </div>
</footer>
<script src="../assets/site.js"></script>
</body>
</html>
"""
    return html

def update_blog_index(articles):
    """
    Tạo hoặc cập nhật trang danh sách bài viết site/blog/index.html
    """
    cards_html = ""
    for art in articles:
        cards_html += f"""
    <article class="blog-card">
      <div class="blog-card-meta">
        <span class="blog-cat">{art['category']}</span>
        <span>{art['date']}</span>
        <span>•</span>
        <span>{art['read_time']}</span>
      </div>
      <h2 class="blog-card-title"><a href="{art['slug']}.html">{art['title']}</a></h2>
      <p class="blog-card-desc">{art['description']}</p>
      <div class="blog-card-foot">
        <span>Tác giả: <strong>Phạm Việt Hà (havvking)</strong></span>
        <a href="{art['slug']}.html" class="read-more">Đọc tiếp →</a>
      </div>
    </article>
"""

    index_html = f"""<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Chuyên Mục Bài Viết & Kiến Thức Sáng Tạo AI | Phạm Việt Hà (havvking)</title>
<meta name="description" content="Tổng hợp các bài viết, cẩm nang làm phim AI, tối ưu hóa quy trình sáng tạo và câu chuyện phát triển hệ sinh thái Bravinall của Phạm Việt Hà (havvking).">
<link rel="canonical" href="https://decide-stereo-themes-algebra.trycloudflare.com/blog/index.html">
<link rel="icon" href="../assets/icon-32.png">
<link rel="apple-touch-icon" href="../assets/icon-192.png">

<!-- Google Fonts -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=JetBrains+Mono:wght@500&family=Unbounded:wght@500;600;700&display=swap">
<link rel="stylesheet" href="../assets/site.css">

<style>
.blog-wrap {{
  max-width: 960px;
  margin: 0 auto;
  padding: clamp(40px, 7vw, 80px) 20px 80px;
}}
.blog-head {{
  margin-bottom: 48px;
  text-align: center;
}}
.blog-head h1 {{
  font-size: clamp(32px, 5vw, 56px);
  font-weight: 700;
  letter-spacing: -.03em;
  line-height: 1.15;
}}
.blog-head p {{
  color: var(--muted);
  font-size: 17px;
  max-width: 58ch;
  margin: 16px auto 0;
}}
.author-pill {{
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--panel);
  border: 1px solid var(--line);
  padding: 6px 14px;
  border-radius: 999px;
  margin-top: 20px;
  text-decoration: none;
  font: 500 13px/1 var(--f-mono);
  color: var(--fg);
}}
.author-pill img {{
  width: 24px;
  height: 24px;
  border-radius: 50%;
}}
.author-pill:hover {{
  border-color: var(--iris);
}}
.blog-grid {{
  display: grid;
  gap: 24px;
}}
.blog-card {{
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r);
  padding: clamp(20px, 3.5vw, 32px);
  transition: transform .2s, border-color .2s;
}}
.blog-card:hover {{
  transform: translateY(-3px);
  border-color: color-mix(in srgb, var(--iris) 50%, transparent);
}}
.blog-card-meta {{
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  font: 500 12px/1 var(--f-mono);
  color: var(--muted);
  margin-bottom: 12px;
}}
.blog-cat {{
  color: #120f2a;
  background: var(--gold);
  padding: 4px 8px;
  border-radius: 4px;
  font-weight: 600;
  letter-spacing: .06em;
  text-transform: uppercase;
}}
.blog-card-title {{
  font-size: clamp(20px, 3vw, 26px);
  font-weight: 700;
  line-height: 1.3;
}}
.blog-card-title a {{
  color: #fff;
  text-decoration: none;
}}
.blog-card-title a:hover {{
  color: var(--iris);
}}
.blog-card-desc {{
  color: var(--fg);
  font-size: 15px;
  line-height: 1.6;
  margin-top: 10px;
  opacity: .85;
}}
.blog-card-foot {{
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  font-size: 13px;
  color: var(--muted);
}}
.read-more {{
  font-weight: 600;
  color: var(--iris);
  text-decoration: none;
}}
</style>
</head>
<body>
<header class="bar">
  <div class="wrap">
    <a class="logo" href="../index.html"><i aria-hidden="true"></i>Bravinall</a>
    <nav class="nav" aria-label="Menu chính">
      <a href="../bravin.html">Bravin</a>
      <a href="../antifact.html">Antifact</a>
      <a href="../micron.html">Micron</a>
      <a href="index.html" style="color:var(--iris);font-weight:600">Bài viết</a>
      <a href="../pham-viet-ha.html">Phạm Việt Hà</a>
      <a class="cta" href="../tai-mien-phi.html">Dùng miễn phí</a>
    </nav>
  </div>
</header>

<main class="blog-wrap">
  <section class="blog-head">
    <p class="eyebrow" style="color:var(--gold)">Học viện & Kiến thức Sáng tạo</p>
    <h1>Bài Viết & Cẩm Nang SEO</h1>
    <p>Tổng hợp các bài phân tích sâu về trí tuệ nhân tạo, kỹ thuật làm phim AI và quy trình sáng tạo độc quyền từ nhà sáng lập Bravinall.</p>
    
    <a href="../pham-viet-ha.html" class="author-pill">
      <img src="../assets/bravin-phim-ai.jpg" alt="Phạm Việt Hà">
      <span>Tác giả: <strong>Phạm Việt Hà (havvking)</strong> • Xem hồ sơ →</span>
    </a>
  </section>

  <div class="blog-grid">
{cards_html}
  </div>
</main>

<footer class="foot">
  <div class="wrap">
    <span>© 2026 Phạm Việt Hà (havvking)</span>
    <a href="../bravin.html">Bravin</a>
    <a href="../antifact.html">Antifact</a>
    <a href="../micron.html">Micron</a>
    <a href="index.html">Bài viết</a>
    <a href="../pham-viet-ha.html">Phạm Việt Hà</a>
    <a href="https://www.youtube.com/@havvkingofficial" target="_blank" rel="noopener">YouTube</a>
    <a href="https://www.tiktok.com/@havvking" target="_blank" rel="noopener">TikTok</a>
    <span class="tc">Bravinall</span>
  </div>
</footer>
<script src="../assets/site.js"></script>
</body>
</html>
"""
    with open(os.path.join(BLOG_DIR, "index.html"), "w", encoding="utf-8") as f:
        f.write(index_html)

def update_sitemap(articles):
    """
    Cập nhật sitemap.xml với trang tác giả và toàn bộ bài viết mới.
    """
    urls = [
        ("https://bravinall.vtvcab17.workers.dev/", "2026-10-23", "1.0"),
        ("https://bravinall.vtvcab17.workers.dev/pham-viet-ha.html", "2026-10-23", "0.9"),
        ("https://decide-stereo-themes-algebra.trycloudflare.com/blog/index.html", "2026-10-23", "0.9"),
        ("https://bravinall.vtvcab17.workers.dev/tai-mien-phi.html", "2026-10-23", "0.8"),
        ("https://bravinall.vtvcab17.workers.dev/bravin.html", "2026-10-23", "0.8"),
        ("https://bravinall.vtvcab17.workers.dev/dich-vu.html", "2026-10-23", "0.8"),
        ("https://bravinall.vtvcab17.workers.dev/antifact.html", "2026-10-23", "0.8"),
        ("https://bravinall.vtvcab17.workers.dev/micron.html", "2026-10-23", "0.8"),
    ]

    for art in articles:
        urls.append((f"https://decide-stereo-themes-algebra.trycloudflare.com/blog/{art['slug']}.html", art['date'], "0.7"))

    xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for loc, lastmod, prio in urls:
        xml.append(f"  <url>\n    <loc>{loc}</loc>\n    <lastmod>{lastmod}</lastmod>\n    <priority>{prio}</priority>\n  </url>")
    xml.append("</urlset>\n")

    with open(SITEMAP_FILE, "w", encoding="utf-8") as f:
        f.write("\n".join(xml))

def send_discord_notification(article):
    """
    Bắn thông báo bài viết SEO mới lên kênh Discord của công ty.
    """
    if not DISCORD_WEBHOOK:
        return
    
    payload = {
        "username": "Phạm Việt Hà (havvking) SEO Hub",
        "avatar_url": "https://cdn-icons-png.flaticon.com/512/1998/1998616.png",
        "embeds": [
            {
                "title": f"📝 [SEO Xuất Bản] {article['title']}",
                "description": f"Bài viết mới vừa được tự động xuất bản trên website Bravinall để SEO từ khóa cho **Phạm Việt Hà** và kênh sáng tạo.",
                "color": 8088822, # Iris #7B6CF6
                "fields": [
                    {
                        "name": "👤 Tác giả",
                        "value": "Phạm Việt Hà (havvking)",
                        "inline": True
                    },
                    {
                        "name": "🏷️ Chuyên mục",
                        "value": article['category'],
                        "inline": True
                    },
                    {
                        "name": "🔗 Link bài viết trên web",
                        "value": f"[Đọc ngay tại Bravinall Blog](https://decide-stereo-themes-algebra.trycloudflare.com/blog/{article['slug']}.html)",
                        "inline": False
                    },
                    {
                        "name": "📺 Kênh của Phạm Việt Hà",
                        "value": "• [YouTube @havvkingofficial](https://www.youtube.com/@havvkingofficial)\n• [TikTok @havvking](https://www.tiktok.com/@havvking)",
                        "inline": False
                    }
                ],
                "footer": {
                    "text": "Bravinall SEO Daily Automation • Powered by AI"
                },
                "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat()
            }
        ]
    }
    try:
        req = urllib.request.Request(
            DISCORD_WEBHOOK,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json", "User-Agent": "Bravinall-SEO/1.0"}
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            pass
    except Exception as e:
        print(f"Lỗi gửi Discord: {e}")

def build_author_page():
    """
    Tạo trang hồ sơ tác giả site/pham-viet-ha.html chuẩn Schema Person & Founder
    """
    author_path = os.path.join(SITE_DIR, "pham-viet-ha.html")
    html = """<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Phạm Việt Hà (havvking) – Nhà sáng lập Hệ sinh thái Bravinall | Tác giả & Kỹ sư AI</title>
<meta name="description" content="Hồ sơ chính thức của Phạm Việt Hà (havvking) - Kỹ sư AI tại Đại học Stanford, nhà sáng tạo nội dung và nhà sáng lập hệ sinh thái Bravinall (Antifact, Bravin, Micron). Theo dõi kênh YouTube @havvkingofficial và TikTok @havvking.">
<link rel="canonical" href="https://bravinall.vtvcab17.workers.dev/pham-viet-ha.html">
<link rel="icon" href="assets/icon-32.png">
<link rel="apple-touch-icon" href="assets/icon-192.png">

<!-- Open Graph / Facebook -->
<meta property="og:type" content="profile">
<meta property="og:site_name" content="Bravinall">
<meta property="og:locale" content="vi_VN">
<meta property="og:url" content="https://bravinall.vtvcab17.workers.dev/pham-viet-ha.html">
<meta property="og:title" content="Phạm Việt Hà (havvking) – Nhà sáng lập Hệ sinh thái Bravinall">
<meta property="og:description" content="Kỹ sư AI, nhà sáng lập Antifact, Bravin, Micron. Khám phá các bài viết, video hướng dẫn và các dự án sáng tạo từ Phạm Việt Hà.">
<meta property="og:image" content="https://bravinall.vtvcab17.workers.dev/assets/bravin-phim-ai.jpg">

<!-- Twitter -->
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Phạm Việt Hà (havvking) – Nhà sáng lập Hệ sinh thái Bravinall">
<meta name="twitter:description" content="Kỹ sư AI & Nhà sáng lập Bravinall. Theo dõi @havvkingofficial trên YouTube & @havvking trên TikTok.">
<meta name="twitter:image" content="https://bravinall.vtvcab17.workers.dev/assets/bravin-phim-ai.jpg">

<!-- Google Fonts -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=JetBrains+Mono:wght@500&family=Unbounded:wght@500;600;700&display=swap">
<link rel="stylesheet" href="assets/site.css">

<!-- Schema.org Person & Founder Markup -->
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Person",
  "name": "Phạm Việt Hà",
  "alternateName": ["havvking", "havvkingofficial", "Ha Pham"],
  "url": "https://bravinall.vtvcab17.workers.dev/pham-viet-ha.html",
  "image": "https://bravinall.vtvcab17.workers.dev/assets/bravin-phim-ai.jpg",
  "jobTitle": "Nhà sáng lập & Kỹ sư trưởng AI",
  "worksFor": {
    "@type": "Organization",
    "name": "Bravinall",
    "url": "https://bravinall.vtvcab17.workers.dev/"
  },
  "alumniOf": {
    "@type": "CollegeOrUniversity",
    "name": "Stanford University"
  },
  "address": {
    "@type": "PostalAddress",
    "addressLocality": "Hà Nội",
    "addressCountry": "VN"
  },
  "sameAs": [
    "https://www.youtube.com/@havvkingofficial",
    "https://www.tiktok.com/@havvking",
    "https://bravinall.vtvcab17.workers.dev/"
  ],
  "knowsAbout": [
    "Trí tuệ nhân tạo (Artificial Intelligence)",
    "Dựng video chuyên nghiệp (Video Editing)",
    "Làm phim AI (AI Filmmaking)",
    "Thiết kế đồ họa web (Graphic Design)",
    "Hệ sinh thái Bravinall: Bravin, Antifact, Micron"
  ],
  "description": "Phạm Việt Hà (havvking) là kỹ sư AI, nhà sáng lập hệ sinh thái công cụ sáng tạo Bravinall gồm trình dựng video Bravin, công cụ thiết kế Antifact và canvas quy trình AI Micron."
}
</script>

<style>
.author-hero {
  padding-block: clamp(48px, 8vw, 100px) clamp(32px, 5vw, 60px);
}
.author-card {
  display: grid;
  grid-template-columns: minmax(0, 320px) minmax(0, 1fr);
  gap: clamp(28px, 5vw, 60px);
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r);
  padding: clamp(24px, 4vw, 44px);
  align-items: start;
}
.author-avatar-wrap {
  position: relative;
  border-radius: var(--r);
  overflow: hidden;
  border: 1px solid var(--line);
  aspect-ratio: 1;
  background: var(--ink);
}
.author-avatar {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.badge-founder {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font: 600 12px/1 var(--f-mono);
  letter-spacing: .08em;
  text-transform: uppercase;
  color: #120f2a;
  background: var(--gold);
  padding: 6px 12px;
  border-radius: 999px;
  margin-bottom: 14px;
}
.author-name {
  font-size: clamp(32px, 5vw, 52px);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -.03em;
}
.author-handle {
  display: block;
  font: 500 18px/1.4 var(--f-mono);
  color: var(--iris);
  margin-top: 6px;
}
.author-bio {
  margin-top: 20px;
  color: var(--fg);
  font-size: 16px;
  line-height: 1.7;
}
.social-channels {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 28px;
}
.channel-btn {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 12px 20px;
  border-radius: 10px;
  font: 600 14px/1 var(--f-body);
  text-decoration: none;
  transition: all .2s;
  border: 1px solid var(--line);
}
.channel-btn.youtube {
  background: #ff00001a;
  border-color: #ff000044;
  color: #ff4e4e;
}
.channel-btn.youtube:hover {
  background: #ff000033;
  transform: translateY(-2px);
}
.channel-btn.tiktok {
  background: #ffffff0d;
  border-color: #ffffff26;
  color: #fff;
}
.channel-btn.tiktok:hover {
  background: #ffffff1a;
  transform: translateY(-2px);
}
.timeline-sec {
  margin-top: 48px;
}
.timeline-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 20px;
  margin-top: 24px;
}
.timeline-card {
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--r);
  padding: 24px;
}
.timeline-card .year {
  font: 600 13px/1 var(--f-mono);
  color: var(--gold);
  letter-spacing: .08em;
  text-transform: uppercase;
}
.timeline-card h3 {
  font-size: 20px;
  margin-top: 8px;
}
.timeline-card p {
  color: var(--muted);
  font-size: 14px;
  line-height: 1.6;
  margin-top: 8px;
}
@media (max-width: 820px) {
  .author-card {
    grid-template-columns: 1fr;
  }
}
</style>
</head>
<body>
<header class="bar">
  <div class="wrap">
    <a class="logo" href="index.html"><i aria-hidden="true"></i>Bravinall</a>
    <nav class="nav" aria-label="Menu chính">
      <a href="bravin.html">Bravin</a>
      <a href="antifact.html">Antifact</a>
      <a href="micron.html">Micron</a>
      <a href="blog/index.html">Bài viết</a>
      <a href="pham-viet-ha.html" style="color:var(--iris);font-weight:600">Phạm Việt Hà</a>
      <a class="cta" href="tai-mien-phi.html">Dùng miễn phí</a>
    </nav>
  </div>
</header>

<main class="wrap author-hero">
  <section class="author-card">
    <div class="author-avatar-wrap">
      <img src="assets/bravin-phim-ai.jpg" alt="Phạm Việt Hà - havvking - Nhà sáng lập Bravinall" class="author-avatar">
    </div>
    <div>
      <div class="badge-founder">★ Nhà sáng lập & Kỹ sư AI</div>
      <h1 class="author-name">Phạm Việt Hà</h1>
      <span class="author-handle">@havvking • @havvkingofficial</span>
      
      <div class="author-bio">
        <p>Phạm Việt Hà là kỹ sư AI, nhà sáng tạo nội dung và nhà phát triển hệ sinh thái <strong>Bravinall</strong>. Với triết lý <em>"Làm công cụ sáng tạo mà ai cũng dùng được ngay trên thiết bị họ có"</em>, Hà đã tự tay nghiên cứu và xây dựng trọn bộ 3 sản phẩm đột phá:</p>
        <ul style="margin: 12px 0 16px 20px; line-height: 1.7">
          <li><strong>Antifact</strong>: Công cụ thiết kế đồ họa & xóa vật thể AI ngay trên trình duyệt web, không cần tài khoản hay máy chủ lưu trữ.</li>
          <li><strong>Bravin</strong>: Trình dựng video đa nền tảng (Web, Android, Windows) với timeline chuyên nghiệp, keyframe, hiệu ứng và Motion Tracking 0 đồng.</li>
          <li><strong>Micron</strong>: Canvas quy trình kết nối các mô hình AI để biến ý tưởng thành kịch bản, âm thanh và chuyển thẳng vào dòng thời gian dựng phim.</li>
        </ul>
        <p>Song song với việc nghiên cứu công nghệ và phát triển hệ sinh thái Bravinall, Phạm Việt Hà hiện đang theo học <strong>Thạc sĩ Trí tuệ Nhân tạo tại Đại học Stanford</strong> và thường xuyên chia sẻ kiến thức làm phim AI, tối ưu hóa quy trình sáng tạo trên các nền tảng mạng xã hội.</p>
      </div>

      <div class="social-channels">
        <a href="https://www.youtube.com/@havvkingofficial" target="_blank" rel="noopener noreferrer" class="channel-btn youtube">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
          YouTube: @havvkingofficial
        </a>
        <a href="https://www.tiktok.com/@havvking" target="_blank" rel="noopener noreferrer" class="channel-btn tiktok">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.97-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>
          TikTok: @havvking
        </a>
      </div>
    </div>
  </section>

  <!-- Lĩnh vực chuyên môn -->
  <section class="timeline-sec">
    <div class="sec-head">
      <h2>Dự án & Hành trình phát triển</h2>
      <p class="muted">Các cột mốc sáng tạo và sản phẩm công nghệ do Phạm Việt Hà kiến tạo.</p>
    </div>

    <div class="timeline-grid">
      <div class="timeline-card">
        <div class="year">Dự án 01 • Video Editor</div>
        <h3>Bravin 4.10</h3>
        <p>Phần mềm dựng video tối ưu cho cả máy cấu hình yếu. Chạy trực tiếp trên Web, Android và Windows. Tích hợp AI chỉnh màu, keyframe và Motion Tracking 0 đồng.</p>
        <a href="bravin.html" style="color:var(--iris);display:inline-block;margin-top:12px;font-weight:600">Khám phá Bravin →</a>
      </div>

      <div class="timeline-card">
        <div class="year">Dự án 02 • Design Tool</div>
        <h3>Antifact 1.1</h3>
        <p>Công cụ thiết kế ảnh tĩnh thành video. Đầy đủ tính năng 16 công cụ, quản lý Layer chuyên nghiệp, tính năng xóa vật thể AI bảo mật tuyệt đối.</p>
        <a href="antifact.html" style="color:var(--iris);display:inline-block;margin-top:12px;font-weight:600">Khám phá Antifact →</a>
      </div>

      <div class="timeline-card">
        <div class="year">Dự án 03 • AI Canvas</div>
        <h3>Micron 1.0</h3>
        <p>Hệ sinh thái kết nối các mô hình AI linh hoạt. Cho phép người dùng mang chính API key hoặc model local (Ollama) vào để xây dựng quy trình sản xuất nội dung tự động.</p>
        <a href="micron.html" style="color:var(--iris);display:inline-block;margin-top:12px;font-weight:600">Khám phá Micron →</a>
      </div>
    </div>
  </section>

  <!-- Chuyên mục bài viết SEO -->
  <section class="sec" style="margin-top:32px">
    <div class="sec-head">
      <h2>Bài viết & Hướng dẫn mới nhất</h2>
      <p class="muted">Chia sẻ góc nhìn công nghệ, kỹ thuật làm phim AI và kinh nghiệm thực chiến từ Phạm Việt Hà.</p>
    </div>
    <div style="background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:28px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px">
      <div>
        <h3 style="font-size:22px">Chuyên mục Blog Kiến thức & Hướng dẫn SEO</h3>
        <p class="muted" style="margin-top:6px">Khám phá các bài phân tích sâu về làm phim AI, quy trình sáng tạo và tối ưu hóa video ngắn.</p>
      </div>
      <a href="blog/index.html" class="btn primary">Vào xem tất cả bài viết →</a>
    </div>
  </section>
</main>

<footer class="foot">
  <div class="wrap">
    <span>© 2026 Phạm Việt Hà (havvking)</span>
    <a href="bravin.html">Bravin</a>
    <a href="antifact.html">Antifact</a>
    <a href="micron.html">Micron</a>
    <a href="blog/index.html">Bài viết</a>
    <a href="https://www.youtube.com/@havvkingofficial" target="_blank" rel="noopener">YouTube</a>
    <a href="https://www.tiktok.com/@havvking" target="_blank" rel="noopener">TikTok</a>
    <span class="tc">Bravinall</span>
  </div>
</footer>
<script src="assets/site.js"></script>
</body>
</html>"""
    with open(author_path, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"-> Đã tạo trang hồ sơ tác giả: {author_path}")

def run_daily_generation(force_index=None):
    """
    Tiến trình chạy tự động:
    1. Kiểm tra bài viết đã xuất bản
    2. Chọn bài tiếp theo trong Topic Bank
    3. Sinh nội dung HTML chuẩn SEO
    4. Cập nhật Blog index & sitemap.xml
    5. Gửi thông báo Discord
    """
    os.makedirs(BLOG_DIR, exist_ok=True)
    build_author_page()
    existing_articles = load_articles()
    published_slugs = {a["slug"] for a in existing_articles}

    # Chọn chủ đề chưa xuất bản
    selected_topic = None
    if force_index is not None and 0 <= force_index < len(TOPIC_BANK):
        selected_topic = TOPIC_BANK[force_index]
    else:
        for t in TOPIC_BANK:
            if t["id"] not in published_slugs:
                selected_topic = t
                break

    if not selected_topic:
        print("Tất cả chủ đề trong ngân hàng bài viết đã được xuất bản!")
        # Quay vòng lặp lại chủ đề đầu tiên với ngày mới nếu muốn
        selected_topic = TOPIC_BANK[len(existing_articles) % len(TOPIC_BANK)]

    today_str = datetime.date.today().strftime("%Y-%m-%d")
    slug = selected_topic["id"]
    
    print(f"Đang sinh bài viết SEO: {selected_topic['title']}...")
    body = generate_article_content(selected_topic, today_str)
    full_html = build_article_html(selected_topic, body, today_str)

    # Lưu file HTML bài viết
    out_path = os.path.join(BLOG_DIR, f"{slug}.html")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(full_html)
    print(f"-> Đã lưu bài viết tại: {out_path}")

    # Cập nhật danh sách articles
    article_entry = {
        "slug": slug,
        "title": selected_topic["title"],
        "description": selected_topic["description"],
        "category": selected_topic["category"],
        "read_time": selected_topic["read_time"],
        "date": today_str
    }
    # Nếu slug đã có thì update, chưa có thì thêm đầu danh sách
    existing_articles = [a for a in existing_articles if a["slug"] != slug]
    existing_articles.insert(0, article_entry)
    save_articles(existing_articles)

    # Cập nhật blog/index.html & sitemap.xml
    update_blog_index(existing_articles)
    update_sitemap(existing_articles)
    print("-> Đã cập nhật site/blog/index.html và sitemap.xml thành công!")

    # Bắn thông báo Discord
    send_discord_notification(article_entry)
    print("-> Đã gửi thông báo xuất bản tới Discord!")

    return article_entry

if __name__ == "__main__":
    force_idx = None
    if len(sys.argv) > 1:
        try:
            force_idx = int(sys.argv[1])
        except ValueError:
            pass
    run_daily_generation(force_idx)
