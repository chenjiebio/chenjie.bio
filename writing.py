#!/usr/bin/env python3
"""Turn posts/*.md (articles) and notes/*.md (short updates) into the Writing pages.
Runs on GitHub after every save, and from build.py on this computer."""
import datetime, html, pathlib, re

ROOT = pathlib.Path(__file__).parent

def markdown(text):
    try:
        import markdown as md
        return md.markdown(text, extensions=["extra", "sane_lists"])
    except ImportError:  # enough for a local preview; GitHub installs the real library
        return "\n".join("<p>" + html.escape(b) + "</p>" for b in re.split(r"\n\s*\n", text.strip()) if b)

def read(path):
    """Split a file into its front matter and its body."""
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"---\n(.*?)\n---\n?(.*)", text, re.S)
    if not m:
        return {}, text
    try:
        import yaml
        meta = yaml.safe_load(m[1]) or {}
    except ImportError:
        meta = {k: v.strip().strip("\"'") for k, v in re.findall(r"^(\w+):[ \t]*(.*)$", m[1], re.M)}
    return meta, m[2]

def entries(folder):
    out = []
    for f in (ROOT / folder).glob("*.md"):
        meta, body = read(f)
        if f.name.startswith("_") or str(meta.get("draft", "")).lower() == "true":
            continue
        stamp = re.match(r"\d{4}-\d{2}-\d{2}", str(meta.get("date") or f.name))
        if not stamp:
            continue
        out.append((datetime.date.fromisoformat(stamp[0]), f.stem, meta, body.strip()))
    return sorted(out, key=lambda e: (e[0], e[1]), reverse=True)

def build():
    home = (ROOT / "index.html").read_text(encoding="utf-8")
    head = home[:home.index("</head>")]
    head = re.sub(r'<meta (?:name="description"|property="og:)[^>]*>\n|<script type="application/ld\+json">.*?</script>\n', "", head)
    nav = re.search(r"<nav>.*?</nav>", home, re.S)[0]
    nav = nav.replace('href="#"', 'href="../index.html"').replace('href="#', 'href="../index.html#')

    def page(title, body):
        h = re.sub(r"<title>.*?</title>", lambda m: f"<title>{html.escape(title)} · Chenjie Shen</title>", head)
        return f'{h}</head>\n<body>\n{nav}\n<main class="post">\n{body}\n</main>\n</body>\n</html>\n'

    posts, notes = entries("posts"), entries("notes")
    blog = ROOT / "blog"
    blog.mkdir(exist_ok=True)
    for old in blog.glob("*.html"):
        old.unlink()

    def slug(stem):
        return re.sub(r"[^\w-]+", "-", stem).strip("-")

    def post_rows(prefix, items):
        return "".join(
            f'<li><span class="y">{d:%b %Y}</span><span><a href="{prefix}{slug(s)}.html">'
            f'<b>{html.escape(str(meta.get("title") or "Untitled"))}</b></a></span></li>' for d, s, meta, _ in items)

    def note_rows(prefix, items):
        out = []
        for d, _, meta, body in items:
            pic = str(meta.get("image") or "")
            pic = f'<img src="{prefix}{html.escape(pic.lstrip("/"))}" alt="" style="display:block;max-width:min(100%,360px);max-height:200px;margin-top:8px">' if pic else ""
            text = html.escape(body).replace("\n", "<br>")
            out.append(f'<li><span class="y">{d:%b %-d, %Y}</span><span>{text}{pic}</span></li>')
        return "".join(out)

    def ul(rows):
        return f'<ul class="rows">{rows}</ul>' if rows else ""

    for d, stem, meta, body in posts:
        title = str(meta.get("title") or "Untitled")
        inner = markdown(body).replace('src="/', 'src="../')
        (blog / f"{slug(stem)}.html").write_text(page(title,
            f'<p class="cap">{d:%B %-d, %Y}</p>\n<h1>{html.escape(title)}</h1>\n{inner}\n<p><a href="index.html">← All updates</a></p>'), encoding="utf-8")

    everything = "<h1>Updates</h1>\n"
    if notes:
        everything += "<h2>Updates</h2>\n" + ul(note_rows("../", notes)) + "\n"
    if posts:
        everything += "<h2>Articles</h2>\n" + ul(post_rows("", posts))
    if not notes and not posts:
        everything += '<p class="soon">First post coming soon.</p>'
    (blog / "index.html").write_text(page("Writing", everything), encoding="utf-8")

    # the homepage holds one screen: the newest few of each
    new = ul(note_rows("", notes[:2]) + post_rows("blog/", posts[:3]))
    if new:
        new += '<p class="more"><a href="blog/index.html">All updates →</a></p>'
    else:
        new = '<p class="soon">First post coming soon.</p>'
    home = re.sub(r"(<!--posts-->).*?(<!--/posts-->)", lambda m: m[1] + new + m[2], home, flags=re.S)
    (ROOT / "index.html").write_text(home, encoding="utf-8")
    print(f"Built {len(posts)} article(s), {len(notes)} update(s).")

if __name__ == "__main__":
    build()
