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
    ('p09', 'clawed-hopper',        'The Clawed Hopper',
     'A hopper that stores elastic potential energy in its legs and releases it through a trigger to launch itself.',
     'assets/claw-final.webp'),
    ('p10', 'hopper-mechanism',     'Gear & Pendulum Hopper',
     'A timed hopping mechanism: a gear and pendulum pops a balloon after an eight second delay. Hopped 11 cm at 23.4 percent efficiency.',
     'assets/hop-final.webp'),
    ('p11', 'brasilia-cathedral',   'Cathedral of Brasilia',
     'A structural study of Oscar Niemeyer\u2019s Metropolitan Cathedral of Brasilia: sixteen concrete ribs, a 60 metre tension ring, and a scaled prototype.',
     'assets/bras-sketches.webp'),
    ('p12', 'long-span-roof',      'Long Span Roof System',
     'A long span roof designed from four built precedents and prototyped as a working scale model with masts, ribs, cables and netting.',
     'assets/roof-final.webp'),
    ('p13', 'architectural-observation', 'Architectural Observation',
     'Measuring, drawing and analysing a real site in analog and digital studies: the observation discipline the rest of the course was built on.',
     'assets/pd-siteplan.webp'),
    ('p14', 'form-studies',          'Form Studies',
     'Rectilinear, curvilinear and compound forms, planar construction driven by a verb, and the eleven elemental curves in copper wire.',
     'assets/pd-droop.webp'),
    ('p15', 'wright-precedent',     'Wright: A Precedent Study',
     'Research into Frank Lloyd Wright and the Taliesin Barrel Chair, made before designing a chair of my own.',
     'assets/p33-2.webp'),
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
  <a class="nav__home" href="/" aria-label="Zachary Rosen, home">Zachary Rosen</a>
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
    <span class="idx mono">15 Projects &middot; 2022 to 2027</span>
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


# ------------------------------------------------------------------- process
# Assembled from the descriptions and image captions already on each project,
# not invented. Each step should be checkable against the copy beside it.
PROCESS = {
 'p01': [
  ('Study the material', 'Carved studies in curved and rectilinear form, working out what the salt would and would not allow.'),
  ('Build the inspiration board', 'Moodboards collected into a single board that set the direction for the tool.'),
  ('Model in Rhino', 'Digital 3D exploration of the tools that could do the job.'),
  ('Shape it in plastilina', 'Hand-formed studies of the tool body, judged in the hand rather than on screen.'),
  ('Translate to digital fabrication', 'The hand-formed studies redrawn as precise models and exploded axonometric views in Rhino and Illustrator.'),
 ],
 'p02': [
  ('Prototype simply', 'First builds to find out how a machine could hold onto a rung at all.'),
  ('Sketch the mechanism', 'Engineering sketches and design iterations, worked through as a team.'),
  ('Find the joint-based mechanism', 'A joint that could grip, pull, and carry the weight of the build up a rung.'),
  ('Laser cut and assemble', 'The chosen mechanism cut and built into a working assembly.'),
  ('Test on the ladder', 'Run against the rungs until it climbed under its own power.'),
 ],
 'p03': [
  ('Soft pastel, live figure', 'Studies from live models: figure in coral and green, seated figures, raised arms, reclining forms.'),
  ('Push toward abstraction', 'The same observation taken further from the literal, on kraft and black grounds.'),
  ('Charcoal, tonal observation', 'Portrait study and a pear still life, working in light and mass rather than colour.'),
  ('Self-portrait', 'A full-length study closing the term, drawing on Picasso and Matisse.'),
 ],
 'p04': [
  ('Dissect a 20th-century lamp', 'A team teardown to understand how a shade limits a bulb and diffuses it into an intentional light source.'),
  ('Sketch every component', 'Each piece drawn to map where it sat and why it was there.'),
  ('Draw the folding template', 'The Art Deco silhouette unified into one cut-and-fold pattern in Illustrator.'),
  ('Cut and score', 'A simpler, more cohesive take on the previous design.'),
  ('Bend the folds', 'Folding to give the form its depth and character.'),
  ('Mount and test the light', 'The shade mounted against a bulb and judged on how the light actually read.'),
 ],
 'p05': [
  ('Model in SolidWorks', 'The trophy-like shade and the circuit-board traces drawn together in one model.'),
  ('CNC-rout the base', 'Pocket and traces cut into the base.'),
  ('Solder the electronics', 'Wiring, LEDs, resistors and a dimmer installed into the routed pocket.'),
  ('3D-print the shade', 'The translucent lithophane printed so the image lives in the wall thickness.'),
  ('Assemble and light it', 'Everything brought together into a working lamp.'),
 ],
 'p06': [
  ('Sketch the ring', 'The stadium bowl worked out on paper first.'),
  ('3D-print the structure', 'The ring printed as the body the lights sit in.'),
  ('Wire the addressable LEDs', 'Each LED wired so it can be driven individually.'),
  ('Program the animation', 'Code written to move light around the bowl.'),
  ('Test and iterate', 'Hours of testing before the ring ran the way the code intended.'),
 ],
 'p07': [
  ('Posture research and bodystorming', 'Posture studies, recline mechanics and cardboard bending diagrams to define how people actually recline.'),
  ('Prototyping and fabrication', 'Many prototypes to develop the joints and handles for maximum user flexibility.'),
  ('Line drawings', 'Scale, angular configurations and component assembly drawn out.'),
  ('Testing and renderings', 'Balance and support tests, then 3D modelling of the assembled form.'),
  ('Materiality for the beach', 'Material studies judged on durability, weight, and resistance to water, sand and salt.'),
  ('Portability and multifunctionality', 'Carryability, and panels that double as compartments.'),
 ],
 'p08': [
  ('Draw the typeface', 'A hand-built alphabet, "Found Objects", drawn from everyday forms.'),
  ('Op-art compositions', 'Stark black and white studies in optical movement.'),
  ('Photographic collage', 'Found imagery cut and recomposed into a grid.'),
  ('Colour and cut-out studies', 'Figures in motion set against patterned and wave-formed fields.'),
 ],
 'p09': [
  ('Set the objective', 'A hopper that gets its height from elastic energy stored in the legs rather than from added mass.'),
  ('Sketch the timer', 'Two directions: an inverse clock-like escapement, and wheel stoppers adding friction to the unwinding motion.'),
  ('Sketch the hopper', 'The frame and launching platform worked out on paper.'),
  ('Prototype in Rhino', 'Digital models used to push the design toward lighter, more aerodynamic, more elastic.'),
  ('Cut and build', 'The frame laser cut and assembled into the finished clawed hopper.'),
 ],
 'p10': [
  ('Read the constraints', 'Hop after a delay of at least eight seconds, using only a supplied kit plus adhesives, a rocket ignitor, 3D printing and laser-cut fiberboard.'),
  ('Set a personal goal', 'Use a balloon as part of the hopping mechanism.'),
  ('Sketch timer and hop', 'A gear and pendulum for the delay, with a safety pin that pops the balloon to trigger the hop.'),
  ('Build the gear and pendulum', 'The catch did not turn the gear on its own as expected, so the mechanism was reshaped until it did.'),
  ('First prototype', 'Moved the weight to the back of the wire holding the gear to line up with the planned hop.'),
  ('Second prototype', 'A 3D-printed cylinder added as a spindle for the weight, which cut the time the safety pin took to reach the balloon.'),
  ('Final build and measure', 'Graphite on the gear and catch to cut friction, an interlocking frame that could take the load, then energy calculations against the measured hop.'),
 ],
 'p15': [
  ('Early influences', 'Where Wright\u2019s way of designing came from, before the buildings anyone knows.'),
  ('The principles', 'Organic architecture and integration with nature; functionality and harmony as tests a design has to pass.'),
  ('The buildings', 'Fallingwater as residential architecture, the Robie House as Prairie School, the Guggenheim as an argument for the spiral.'),
  ('One object', 'The Taliesin Barrel Chair, and the construction drawings that explain how it is put together.'),
  ('Carry it forward', 'The study finished; designing a chair of my own started.'),
 ],
 'p13': [
  ('Observe the site', 'Architectural observation and sketching, before any design decisions.'),
  ('Measure and dimension', 'The site plan drawn accurately, every dimension recorded.'),
  ('Work analog and digital', 'The same site studied both by hand and on screen, each catching what the other missed.'),
  ('Translate into strategy', 'The analysis turned into approaches that carried into later projects.'),
 ],
 'p14': [
  ('Rectilinear forms', 'Dominant, subdominant and subordinate elements worked out on the simplest geometry first.'),
  ('Curvilinear forms', 'The same hierarchy applied once the geometry stops being straight.'),
  ('Compound forms', 'Both combined, through plastilina, orthographic drawing and photographic collage.'),
  ('Planar construction', 'A verb, "droop", chosen as the design statement, then driven from concept sketch through 2D and 3D paper models to a final object.'),
  ('Lines in space', 'Eleven elemental curves identified and built in copper wire, to examine how an object interacts with its environment and to read positive against negative space.'),
 ],
 'p12': [
  ('Study four precedents', 'The Zarzuela Hippodrome, the Hamburg Historical Museum, the Pavilion of the Future in Seville, and the Munich 1972 Olympic Stadium, each solving a long span differently.'),
  ('Sketch and analyse', 'Initial designs drawn out with the structural analysis alongside, pulling from all four precedents.'),
  ('Render and model', 'Renderings and 3D models to see what the design would look like and what could actually be assembled.'),
  ('Prototype', 'Fabrication and assembly, with trial and error deciding the number of ribbed roofs, the connectors, and whether cables and netting earned their place.'),
  ('Revise and finalise', 'The final assembly: two masts, spectator seating, five ribbed roofs, a ground plane, roof connectors and netting.'),
 ],
 'p11': [
  ('Study the architect', 'Oscar Niemeyer, and the language running through the rest of his portfolio.'),
  ('Trace the construction', 'Ground broken 12 September 1958: sixteen reinforced-concrete ribs, stained glass by Marianne Peretti between them.'),
  ('Analyse the structure', 'A 60 metre tension ring at the base and a compression ring at the crown holding a hyperboloid of revolution.'),
  ('Draw it out', 'Annotated sketches setting height, diameter and capacity against the load paths.'),
  ('Account for the environment', 'Tropical sun and heavy rain driving weathering and waterproofing, plus wind and seismic loads.'),
  ('Build a scaled prototype', 'Sixteen columns tied by two rings, glazed between, to show the rings working against the columns.'),
 ],
}

def process_block(pid):
    steps = PROCESS.get(pid)
    if not steps:
        return ''
    items = '\n'.join(
        '    <li><h3>%s</h3><p>%s</p></li>' % (t, d) for t, d in steps)
    return ('<section class="process wrap reveal" aria-label="Process">\n'
            '  <h2 class="process__title mono">Process &middot; step by step</h2>\n'
            '  <ol class="process__list">\n%s\n  </ol>\n</section>' % items)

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
        # the step list sits after the header, as a roadmap for the media below
        head_end = body.index('</div>\n\n', body.index('class="project__head"'))
        body = body[:head_end+8] + '\n' + process_block(pid) + '\n' + body[head_end+8:]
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
