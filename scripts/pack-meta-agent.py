#!/usr/bin/env python3
"""يجمع مجلد meta-agent في zip واحد داخل public/downloads/ لتوزيعه على العملاء.
   الاستخدام: python3 scripts/pack-meta-agent.py"""
import os
import sys
import zipfile

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(root, 'meta-agent')
out_dir = os.path.join(root, 'public', 'downloads')
out = os.path.join(out_dir, 'meta-agent.zip')

SKIP_DIRS = {'node_modules', 'profile', 'logs', '.git'}
SKIP_FILES = {'seen.json', 'config.json'}

os.makedirs(out_dir, exist_ok=True)
count = 0
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as zf:
    for base, dirs, files in os.walk(src):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for f in sorted(files):
            if f in SKIP_FILES:
                continue
            full = os.path.join(base, f)
            rel = os.path.relpath(full, src)
            zf.write(full, rel)
            count += 1

print(f'{count} ملف في {out} ({os.path.getsize(out)} بايت)')
