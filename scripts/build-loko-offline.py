#!/usr/bin/env python3
"""Build public/loko/loko-offline.html: the whole game in one file that plays without internet.

All scripts are inlined and the Hebrew fonts are embedded as base64, so the file can be sent
(WhatsApp, e-mail, USB) and opened straight from the phone or computer.
Run: python3 scripts/build-loko-offline.py
"""
import base64, os, re, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'loko')
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
FONT_CSS = 'https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700;900&family=Secular+One&display=swap'
KEEP = ('hebrew', 'latin')  # the subsets the game uses


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30).read()


def embedded_fonts():
    css = get(FONT_CSS).decode()
    out = []
    for subset, block in re.findall(r'/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})', css, re.S):
        if subset not in KEEP:
            continue
        url = re.search(r'url\((https://[^)]+\.woff2)\)', block).group(1)
        data = base64.b64encode(get(url)).decode()
        out.append(block.replace(url, 'data:font/woff2;base64,' + data))
    return '\n'.join(out)


def main():
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    try:
        fonts = embedded_fonts()
    except Exception as e:  # without network the game falls back to system fonts
        print('fonts not embedded:', e)
        fonts = ''
    # drop the online-only head entries
    html = re.sub(r'<link rel="(manifest|apple-touch-icon|preconnect)"[^>]*>\n?', '', html)
    html = re.sub(r'<link href="https://fonts\.googleapis\.com[^>]*>\n?', '', html)
    html = html.replace('<style>', '<style>\n' + fonts + '\n', 1)
    # inline every script
    def inline(m):
        src = open(os.path.join(ROOT, m.group(1)), encoding='utf-8').read()
        return '<script>\n' + src.replace('</script', '<\\/script') + '\n</script>'
    html = re.sub(r'<script src="([^"]+)"></script>', inline, html)
    html = html.replace('<html lang="he" dir="rtl">', '<html lang="he" dir="rtl" data-offline="1">', 1)
    out = os.path.join(ROOT, 'loko-offline.html')
    open(out, 'w', encoding='utf-8').write(html)
    print(out, round(os.path.getsize(out) / 1024), 'KB')


if __name__ == '__main__':
    main()
