#!/usr/bin/env python3
"""Build public/loko/loko-offline.html: the whole game in one file that plays without internet.

All scripts are inlined and the Hebrew fonts are embedded as base64, so the file can be sent
(e-mail, USB) and opened in a computer browser. On phones, share the web address instead:
after one visit the service worker keeps the game for offline play.
Run: python3 scripts/build-loko-offline.py
"""
import base64, os, re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'loko')


def embedded_fonts():
    """fonts/fonts.css with every woff2 file turned into a data: URL."""
    css = open(os.path.join(ROOT, 'fonts', 'fonts.css'), encoding='utf-8').read()
    def data(m):
        raw = open(os.path.join(ROOT, 'fonts', m.group(1)), 'rb').read()
        return 'url(data:font/woff2;base64,' + base64.b64encode(raw).decode() + ')'
    return re.sub(r'url\(([\w.-]+\.woff2)\)', data, css)


def embedded_voices():
    """The recorded voices (voice/*.mp3) as base64, so characters talk in the single file too."""
    d = os.path.join(ROOT, 'voice')
    data = {f[:-4]: base64.b64encode(open(os.path.join(d, f), 'rb').read()).decode()
            for f in sorted(os.listdir(d)) if f.endswith('.mp3')}
    return 'self.LOKO_VOICE_DATA = {' + ','.join(f'"{k}":"{v}"' for k, v in data.items()) + '};'


def main():
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    fonts = embedded_fonts()
    # drop the online-only head entries
    html = re.sub(r'<link rel="(manifest|apple-touch-icon|preconnect)"[^>]*>\n?', '', html)
    html = html.replace('<link rel="stylesheet" href="fonts/fonts.css">\n', '')
    html = html.replace('<style>', '<style>\n' + fonts + '\n', 1)
    # inline every script
    def inline(m):
        src = open(os.path.join(ROOT, m.group(1)), encoding='utf-8').read()
        if m.group(1) == 'voice/clips.js':
            src += '\n' + embedded_voices()
        return '<script>\n' + src.replace('</script', '<\\/script') + '\n</script>'
    html = re.sub(r'<script src="([^"]+)"></script>', inline, html)
    html = html.replace('<html lang="he" dir="rtl">', '<html lang="he" dir="rtl" data-offline="1">', 1)
    out = os.path.join(ROOT, 'loko-offline.html')
    open(out, 'w', encoding='utf-8').write(html)
    print(out, round(os.path.getsize(out) / 1024), 'KB')


if __name__ == '__main__':
    main()
