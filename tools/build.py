#!/usr/bin/env python3
"""
Build the static site from src/content.html.

The source file is the whole portfolio as one document. This splits it into a
home page, one page per project, and an about page, so each project has a URL
worth sending to one specific employer.

Head, nav and footer are written once here rather than living in eleven files.

    python3 tools/build.py
"""
import io, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC  = os.path.join(ROOT, 'src', 'content.html')
OUT  = os.path.join(ROOT, 'public')
SITE = 'https://zachary-rosen.vercel.app'

# id -> (slug, nav/tab title, meta description, index thumbnail)
PROJECTS = [
    ('p01', 'salt-brick-tool',      'Salt Brick Tool',
     'A purpose-built salt carving tool: plastilina studies translated into precise digital fabrication.',
     'assets/p06-1.webp'),
    ('p02', 'ladder-climber',       'Ladder Climber',
     'A motor-driven machine engineered to climb a runged ladder, built with a joint-based gripping mechanism.',
     'assets/p11-1.webp'),
    ('p03', 'observational-drawing','Observational Drawing',
     'Charcoal and soft pastel studies of figure and still life, from observation toward expression.',
     'assets/draw-1.webp'),
    ('p04', 'empire-shade',         'The Empire Shade',
     'An Art Deco lampshade whose folds block glare, guide light down, and release it upward.',
     'assets/p22-1.webp'),
    ('p05', 'lithophane-lamp',      'Lithophane Lamp',
     'A trophy-like lamp whose embedded imagery only emerges when lit. SolidWorks, CNC, soldering, 3D print.',
     'assets/p27-1.webp'),
    ('p06', 'led-stadium',          'LED Stadium',
     'A coded, ring-shaped LED installation built like a miniature stadium.',
     'assets/p28-1.webp'),
    ('p07', 'modular-seating',      'Modular Seating',
     'A modular beach chair designed through a regenerative lens, from posture research to materiality.',
     'assets/p36-1.webp'),
    ('p08', 'type-in-motion',       'Type in Motion',
     'A hand-built typeface, op-art compositions and photographic collage. Type, image and movement.',
     'assets/p41-1.webp'),
]

# ---------------------------------------------------------------- source parts

def read_source():
    s = io.open(SRC, encoding='utf-8').read()
    def block(pattern):
        m = re.search(pattern, s, re.S)
        if not m:
            sys.exit('build: could not find ' + pattern[:40])
        return m.group(0)
    parts = {
        'hero':    block(r'<header class="hero wrap" id="top">.*?</header>'),
        'intro':   block(r'<section class="intro wrap" id="about-intro">.*?</section>'),
        'caps':    block(r'<section class="caps" id="capabilities">.*?\n</section>'),
        'edu':     block(r'<section class="edu wrap" id="about">.*?\n</section>'),
        'contact': block(r'<footer class="contact wrap" id="contact">.*?</footer>'),
    }
    for pid, *_ in PROJECTS:
        parts[pid] = block(r'<section class="project wrap" id="%s">.*?\n</section>' % pid)
    return parts

def rootify(html):
    """Make every asset reference root-absolute so it resolves at any depth.

    poster= matters as much as src=: a relative poster on /work/x resolves to
    /work/assets/... and 404s, and it never shows up in document.images.
    """
    html = re.sub(r'(src|href|poster|srcset)="assets/', r'\1="/assets/', html)
    html = re.sub(r'(src|href|poster|srcset)="fonts/',  r'\1="/fonts/',  html)
    return html

# ---------------------------------------------------------------- page shell

def head(title, desc, canonical, og_image='assets/p30-1.jpg', extra=''):
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{title}</title>
<meta name="description" content="{desc}" />
<meta name="author" content="Zachary Rosen" />
<meta name="theme-color" content="#0a0e1d" />

<meta property="og:type" content="website" />
<meta property="og:title" content="{title}" />
<meta property="og:description" content="{desc}" />
<meta property="og:url" content="{canonical}" />
<meta property="og:image" content="{SITE}/{og_image}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="{title}" />
<meta name="twitter:description" content="{desc}" />
<meta name="twitter:image" content="{SITE}/{og_image}" />

<link rel="canonical" href="{canonical}" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="preload" href="/fonts/archivo-2d6953d7.woff2" as="font" type="font/woff2" crossorigin />
<link rel="stylesheet" href="/fonts.css" />
<link rel="stylesheet" href="/styles.css" />
{extra}
<noscript><style>
  .reveal {{ opacity: 1 !important; transform: none !important; }}
  .hero__title .line > span {{ transform: none !important; }}
</style></noscript>
</head>
<body>

<div class="scrollbar" id="scrollbar"></div>

<nav class="nav" id="nav">
  <div class="nav__links">
    <a href="/#work" class="hide-sm">Work</a>
    <a href="/about" class="hide-sm">About</a>
    <a href="#contact" class="nav__cta">Get in touch &rarr;</a>
  </div>
</nav>
'''

JSONLD = '''<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Person",
  "name": "Zachary Rosen",
  "url": "%s/",
  "jobTitle": "Designer, Maker & Engineer",
  "email": "mailto:zrosen2004@gmail.com",
  "alumniOf": { "@type": "CollegeOrUniversity", "name": "Wesleyan University" },
  "knowsAbout": ["Product Design", "Mechanical Design", "Digital Fabrication", "Graphic Design", "Marketing"]
}
</script>''' % SITE

def tail(scripts=''):
    return f'''
<script src="/main.js"></script>
{scripts}
</body>
</html>
'''

HERO_SCRIPTS = '''<script type="importmap">
{
  "imports": {
    "three": "/vendor/three.module.js",
    "three/addons/": "/vendor/addons/"
  }
}
</script>
<script type="module">
  /* The hero scene is decoration with a 1.3 MB dependency: let the page paint
     and settle first, then bring it in. */
  var start = function () { import('/scenes.js'); };
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 });
  else window.addEventListener('load', function () { setTimeout(start, 200); });
</script>
<script defer src="/_vercel/insights/script.js"></script>'''

# ---------------------------------------------------------------- page bodies

def work_index():
    rows = []
    for i, (pid, slug, title, _desc, thumb) in enumerate(PROJECTS, 1):
        course = COURSE[pid]
        rows.append(f'''    <a class="index__row" href="/work/{slug}">
      <span class="n">{i:02d}</span>
      <span class="index__thumb"><img src="/{thumb}" alt="" loading="lazy" decoding="async" style="view-transition-name:proj-{slug}" /></span>
      <span class="t">{title}</span><span class="meta">{course}</span><span class="arrow mono">&rarr;</span>
    </a>''')
    return '''<section class="wrap" id="work">
  <div class="section-head reveal">
    <h2>Selected Work</h2>
    <span class="idx mono">08 Projects &middot; 2022 to 2027</span>
  </div>

  <div class="index" id="indexList">
%s
  </div>
</section>''' % '\n'.join(rows)

COURSE = {}   # filled from the source project markup

def project_nav(i):
    prev_ = PROJECTS[i-1] if i > 0 else None
    next_ = PROJECTS[i+1] if i < len(PROJECTS)-1 else None
    a = []
    if prev_:
        a.append(f'<a class="pager__link" href="/work/{prev_[1]}"><span class="mono">Previous</span>{prev_[2]}</a>')
    else:
        a.append('<span></span>')
    if next_:
        a.append(f'<a class="pager__link pager__link--next" href="/work/{next_[1]}"><span class="mono">Next</span>{next_[2]}</a>')
    else:
        a.append('<span></span>')
    return '<nav class="pager wrap" aria-label="More projects">\n  %s\n</nav>' % '\n  '.join(a)

# ---------------------------------------------------------------- build

def main():
    parts = read_source()

    # pull the course label out of each project's sticky bar for the index
    for pid, *_ in PROJECTS:
        m = re.search(r'<span class="project__course">([^<]+)</span>', parts[pid])
        COURSE[pid] = m.group(1) if m else ''

    os.makedirs(os.path.join(OUT, 'work'), exist_ok=True)

    # ---- home
    home = (head('Zachary Rosen &middot; Designer, Maker &amp; Engineer',
                 'Portfolio of Zachary Rosen: product design, mechanical engineering, digital fabrication, drawing, and graphic design. Wesleyan University, Class of 2027.',
                 SITE + '/', extra=JSONLD)
            + rootify(parts['hero']) + '\n\n'
            + rootify(parts['intro']) + '\n\n'
            + work_index() + '\n\n'
            + rootify(parts['contact'])
            + tail(HERO_SCRIPTS))
    io.open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(home)

    # ---- one page per project
    for i, (pid, slug, title, desc, thumb) in enumerate(PROJECTS):
        body = rootify(parts[pid])
        body = body.replace('<section class="project wrap"', '<section class="project project--page wrap"', 1)
        # the lead image morphs from the index thumbnail
        body = body.replace('src="/%s"' % thumb, 'src="/%s" style="view-transition-name:proj-%s"' % (thumb, slug), 1)
        page = (head(f'{title} &middot; Zachary Rosen', desc, f'{SITE}/work/{slug}', og_image=thumb)
                + body + '\n\n' + project_nav(i) + '\n\n'
                + rootify(parts['contact'])
                + tail('<script defer src="/_vercel/insights/script.js"></script>'))
        io.open(os.path.join(OUT, 'work', slug + '.html'), 'w', encoding='utf-8').write(page)

    # ---- about
    about = (head('About &middot; Zachary Rosen',
                  'Zachary Rosen: dual majors in Design & Engineering Studies and Art Studio at Wesleyan University. Capabilities, tools and coursework.',
                  SITE + '/about')
             + '<div class="page-head wrap"><h1 class="page-head__title">About</h1></div>\n\n'
             + rootify(parts['intro']) + '\n\n'
             + rootify(parts['caps']) + '\n\n'
             + rootify(parts['edu']) + '\n\n'
             + rootify(parts['contact'])
             + tail('<script defer src="/_vercel/insights/script.js"></script>'))
    io.open(os.path.join(OUT, 'about.html'), 'w', encoding='utf-8').write(about)

    # ---- sitemap
    urls = [SITE + '/', SITE + '/about'] + [f'{SITE}/work/{s}' for _, s, *_ in PROJECTS]
    body = '\n'.join('  <url><loc>%s</loc><changefreq>monthly</changefreq></url>' % u for u in urls)
    io.open(os.path.join(OUT, 'sitemap.xml'), 'w', encoding='utf-8').write(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n%s\n</urlset>\n' % body)

    check_links()
    print('built: index.html, about.html, %d project pages, sitemap.xml' % len(PROJECTS))

def check_links():
    """Every root-absolute local reference in the output must exist on disk."""
    missing = []
    for base, _dirs, files in os.walk(OUT):
        for f in files:
            if not f.endswith('.html'):
                continue
            path = os.path.join(base, f)
            html = io.open(path, encoding='utf-8').read()
            for m in re.finditer(r'(?:src|href|poster)="(/[^"#?]+\.[a-z0-9]+)"', html):
                if m.group(1).startswith('/_vercel/'):
                    continue          # injected by the platform at the edge
                target = os.path.join(OUT, m.group(1).lstrip('/'))
                if not os.path.exists(target):
                    missing.append('%s -> %s' % (os.path.relpath(path, OUT), m.group(1)))
            # a relative asset reference on a nested page is the bug this catches
            for m in re.finditer(r'(?:src|href|poster)="(assets/[^"]+)"', html):
                missing.append('%s -> RELATIVE %s' % (os.path.relpath(path, OUT), m.group(1)))
    if missing:
        for x in sorted(set(missing)):
            print('  MISSING', x)
        sys.exit('build: %d broken reference(s)' % len(set(missing)))

if __name__ == '__main__':
    main()
