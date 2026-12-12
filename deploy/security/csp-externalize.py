#!/usr/bin/env python3
"""CN-005b: make the landing/explorer pages work under `script-src 'self'` (no 'unsafe-inline').

For each page given on the command line:
  1. rewrites every inline on*= handler (in the HTML and inside the page's own JS strings)
     into the declarative data-* attributes handled by js/actions.js;
  2. moves every executable inline <script> into js/<page>.js and references it;
  3. adds <script src="/js/actions.js"> before </body>.
Aborts (writes nothing) if any handler does not match a known pattern.

    python3 deploy/security/csp-externalize.py landing/index.html explorer/ide.html ...
"""
import os
import re
import sys

HANDLER = re.compile(r'''\son(click|change)\s*=\s*(\\?["'])(.*?)\2''', re.S)
CALL = re.compile(r'''^\s*([\w$.{}]+)\((.*)\)\s*;?\s*$''', re.S)
CLASS_OPS = [
    # (regex, builder(match) -> attrs)
    (re.compile(r"""^setLang\('(\w+)'\);this\.closest\('([^']+)'\)\.classList\.(add|remove|toggle)\('([\w-]+)'\)$"""),
     lambda m: {'call': 'setLang', 'args': [f'"{m[1]}"'], 'class': f'{m[3]}:{m[4]}', 'closest': m[2]}),
    (re.compile(r"""^this\.closest\('([^']+)'\)\.classList\.(add|remove|toggle)\('([\w-]+)'\)$"""),
     lambda m: {'class': f'{m[2]}:{m[3]}', 'closest': m[1]}),
    (re.compile(r"""^this\.parentElement\.classList\.(add|remove|toggle)\('([\w-]+)'\)$"""),
     lambda m: {'class': f'{m[1]}:{m[2]}', 'parent': True}),
    (re.compile(r"""^document\.getElementById\('([\w-]+)'\)\.classList\.(add|remove|toggle)\('([\w-]+)'\)$"""),
     lambda m: {'class': f'{m[2]}:{m[3]}', 'target': '#' + m[1]}),
    (re.compile(r"""^document\.querySelector\('([^']+)'\)\.classList\.(add|remove|toggle)\('([\w-]+)'\)$"""),
     lambda m: {'class': f'{m[2]}:{m[3]}', 'target': m[1]}),
    (re.compile(r"""^this\.parentElement\.querySelector\('([^']+)'\)\.style\.display=this\.parentElement\.querySelector\('\1'\)\.style\.display==='none'\?'block':'none'$"""),
     lambda m: {'display': m[1], 'in_parent': True}),
    (re.compile(r"""^document\.getElementById\('([\w-]+)'\)\.style\.display=document\.getElementById\('\1'\)\.style\.display==='none'\?'block':'none'$"""),
     lambda m: {'display': '#' + m[1]}),
]


def split_args(s):
    out, depth, cur, q = [], 0, '', None
    for ch in s:
        if q:
            cur += ch
            if ch == q:
                q = None
            continue
        if ch in "'\"":
            q = ch
        elif ch in '({[':
            depth += 1
        elif ch in ')}]':
            depth -= 1
        elif ch == ',' and depth == 0:
            out.append(cur.strip())
            cur = ''
            continue
        cur += ch
    if cur.strip():
        out.append(cur.strip())
    return out


def json_arg(a):
    if a == 'this':
        return '"$this"'
    if a == 'event':
        return '"$event"'
    if re.fullmatch(r"'[^']*'", a) or re.fullmatch(r"'\$\{.*\}'", a, re.S):
        return '"' + a[1:-1] + '"'  # may contain ${...} inside a template literal
    if re.fullmatch(r'-?\d+(\.\d+)?', a) or re.fullmatch(r'\$\{[^}]*\}', a):
        return a
    if a == "{top:0,behavior:'smooth'}":
        return '{"top":0,"behavior":"smooth"}'
    raise ValueError(f'unsupported argument {a!r}')


def convert(event, code):
    for rx, build in CLASS_OPS:
        m = rx.match(code.strip())
        if m:
            return build(m)
    m = CALL.match(code)
    if not m:
        raise ValueError(f'unsupported handler {code!r}')
    name = m[1].removeprefix('window.')
    if '.' in name:
        raise ValueError(f'unsupported handler {code!r}')
    attrs = {'call' if event == 'click' else 'change': name}
    args = split_args(m[2])
    if args:
        attrs['args'] = [json_arg(a) for a in args]
    return attrs


def render(attrs, q):
    """q is the original attribute delimiter (" or \\" inside a JS string)."""
    parts = []
    for k in ('call', 'change'):
        if k in attrs:
            parts.append(f'data-{k}={q}{attrs[k]}{q}')
    if 'args' in attrs:
        parts.append(f'data-args={q}[' + ','.join(attrs['args']).replace('"', '&quot;') + f']{q}')
    if 'class' in attrs:
        parts.append(f'data-class={q}{attrs["class"]}{q}')
    if 'display' in attrs:
        parts.append(f'data-display-toggle={q}{attrs["display"]}{q}')
    for k, a in (('closest', 'data-closest'), ('target', 'data-target')):
        if k in attrs:
            parts.append(f'{a}={q}{attrs[k]}{q}')
    if attrs.get('parent'):
        parts.append('data-parent')
    if attrs.get('in_parent'):
        parts.append('data-in-parent')
    return ' ' + ' '.join(parts)


SCRIPT = re.compile(r'<script(?P<attrs>[^>]*)>(?P<body>.*?)</script>', re.S | re.I)


def process(path):
    s = open(path, encoding='utf-8', newline='').read()
    crlf = '\r\n' in s
    s = s.replace('\r\n', '\n')

    def fix_handler(m):
        return render(convert(m[1], m[3]), m[2])
    s = HANDLER.sub(fix_handler, s)

    page = os.path.splitext(os.path.basename(path))[0]
    jsdir = os.path.join(os.path.dirname(path), 'js')
    blocks = []

    def fix_script(m):
        attrs, body = m['attrs'], m['body']
        if 'src=' in attrs.lower() or 'application/ld+json' in attrs.lower() or not body.strip():
            return m[0]
        blocks.append(body)
        name = page if len(blocks) == 1 else f'{page}-{len(blocks)}'
        open(os.path.join(jsdir, name + '.js'), 'w', encoding='utf-8', newline='\n').write(
            f'/* Moved out of {os.path.basename(path)} for a strict CSP (CN-005b). */\n' + body.strip('\n') + '\n')
        return f'<script{attrs} src="/js/{name}.js"></script>'
    os.makedirs(jsdir, exist_ok=True)
    s = SCRIPT.sub(fix_script, s)
    if '/js/actions.js' not in s:
        i = s.lower().rfind('</body>')
        s = s[:i] + '<script src="/js/actions.js"></script>\n' + s[i:]
    left = re.findall(r'''\son[a-z]+\s*=\s*\\?["']''', s)
    if left:
        raise SystemExit(f'{path}: {len(left)} inline handlers left')
    if crlf:
        s = s.replace('\n', '\r\n')
    open(path, 'w', encoding='utf-8', newline='').write(s)
    return len(blocks)


if __name__ == '__main__':
    # dry pass first so a single unsupported handler aborts before any file is written
    for p in sys.argv[1:]:
        for m in HANDLER.finditer(open(p, encoding='utf-8').read()):
            convert(m[1], m[3])
    for p in sys.argv[1:]:
        print(p, 'scripts moved:', process(p))
