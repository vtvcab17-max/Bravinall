#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import os
import glob
import re

site_dir = r"C:\Users\Admin\Documents\Bravinall\repos\Bravinall\site"
files = glob.glob(os.path.join(site_dir, "*.html"))

for fpath in files:
    fname = os.path.basename(fpath)
    if fname in ["pham-viet-ha.html", "cam-on.html", "micon.html"]:
        continue
    
    with open(fpath, "r", encoding="utf-8") as f:
        content = f.read()

    # Thêm link Bài viết và Phạm Việt Hà vào menu nav nếu chưa có
    if "blog/index.html" not in content and '<nav class="nav"' in content:
        nav_items = '<a href="blog/index.html">Bài viết</a>\n      <a href="pham-viet-ha.html">Phạm Việt Hà</a>\n      '
        if '<a class="cta"' in content:
            content = content.replace('<a class="cta"', nav_items + '<a class="cta"', 1)
        else:
            content = content.replace('</nav>', nav_items + '</nav>', 1)
    
    # Thêm link YouTube, TikTok, Bài viết vào footer nếu chưa có
    footer_links = '<a href="blog/index.html">Bài viết</a><a href="pham-viet-ha.html">Phạm Việt Hà</a><a href="https://www.youtube.com/@havvkingofficial" target="_blank" rel="noopener">YouTube</a><a href="https://www.tiktok.com/@havvking" target="_blank" rel="noopener">TikTok</a>'
    if "https://www.youtube.com/@havvkingofficial" not in content and '<footer class="foot">' in content:
        content = re.sub(
            r'(<footer class="foot">[\s\S]*?<div class="wrap">[\s\S]*?)(<span class="tc">)',
            r'\g<1>' + footer_links + r'\g<2>',
            content,
            count=1
        )

    with open(fpath, "w", encoding="utf-8") as f:
        f.write(content)
    print(f"Updated nav and footer in: {fname}")
