# -*- coding: utf-8 -*-
"""把 src/ 下的样式、页面、脚本内联成单文件 index.html。"""
import json, pathlib

root = pathlib.Path(__file__).resolve().parent
src = root / 'src'

pages = {'__shared.css': (src / 'shared.css').read_text('utf-8')}
for f in sorted((src / 'pages').glob('*.html')):
    pages[f.name] = f.read_text('utf-8')

shell = (src / 'shell.html').read_text('utf-8')
app = (src / 'app.js').read_text('utf-8')

payload = json.dumps(pages, ensure_ascii=False, separators=(',', ':'))
payload = payload.replace('<', '\\u003c').replace('>', '\\u003e')

out = shell.replace('/*__PAGES__*/', payload).replace('/*__APP__*/', app)
(root / 'index.html').write_text(out, 'utf-8')
print('built index.html', len(out), 'bytes,', len(pages) - 1, 'pages')
