#!/usr/bin/env python3
"""Synchronize checked-in shared HTML fragments. No packages or deployment.

Pages opt in with <!-- site:header:start --> / <!-- site:header:end -->
and the equivalent footer markers. Publication markers use a manually assigned
date from assets/blog-posts.json, independently of edits and manuscript versions.
"""
import argparse
from datetime import date
from html import escape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
PARTS = ('header', 'footer')
MONTHS = ('January', 'February', 'March', 'April', 'May', 'June',
          'July', 'August', 'September', 'October', 'November', 'December')


def publication_dates():
    """Require an intentional date for every top-level blog, never infer one."""
    posts = json.loads((ROOT / 'assets/blog-posts.json').read_text())['posts']
    article_slugs = {page.parent.name for page in (ROOT / 'blog').glob('*/index.html')}
    if set(posts) != article_slugs:
        raise SystemExit('assets/blog-posts.json must list every top-level blog exactly once')
    for slug, post in posts.items():
        published = post['published']
        if not re.fullmatch(r'\d{4}-\d{2}(?:-\d{2})?', published):
            raise SystemExit(f'Invalid publication date for {slug}: use YYYY-MM-DD or YYYY-MM')
        try:
            date.fromisoformat(published if len(published) == 10 else published + '-01')
        except ValueError as error:
            raise SystemExit(f'Invalid publication date for {slug}: {published}') from error
    return posts


def publication_markup(slug, published):
    """One bilingual, semantic date component for article headers and home rows."""
    parts = [int(part) for part in published.split('-')]
    year, month = parts[:2]
    month_name = MONTHS[month - 1]
    if len(parts) == 3:
        day = parts[2]
        en, zh = f'{day} {month_name[:3]} {year}', f'{year}年{month}月{day}日'
        accessible_en = f'Published {day} {month_name} {year}'
    else:
        en, zh = f'{month_name} {year}', f'{year}年{month}月'
        accessible_en = f'Published {month_name} {year}'
    return (f'<time class="publication-date" data-published="{escape(slug)}" datetime="{published}" '
            f'aria-label="{accessible_en}" data-aria-label-en="{accessible_en}" '
            f'data-aria-label-zh="发布于{zh}">'
            '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.25" '
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
            '<rect x="3" y="4.5" width="14" height="12.5" rx="2"/>'
            '<path d="M6.5 2.5v4m7-4v4M3 8.5h14m-10.5 4h3m-3 2.5h5"/></svg>'
            f'<span data-lang="en">{en}</span><span data-lang="zh">{zh}</span></time>')


def render_publications(markup, page, posts):
    relative = page.relative_to(ROOT).as_posix()
    expected = set(posts) if relative == 'index.html' else {
        slug for slug in posts if relative == f'blog/{slug}/index.html'
    }
    starts = re.findall(r'<!-- site:publication:([a-z0-9-]+):start -->', markup)
    ends = re.findall(r'<!-- site:publication:([a-z0-9-]+):end -->', markup)
    if set(starts) != expected or sorted(starts) != sorted(ends) or len(starts) != len(expected):
        raise SystemExit(f'{relative} needs exactly one publication marker pair per listed blog')
    for slug in expected:
        start = f'<!-- site:publication:{slug}:start -->'
        end = f'<!-- site:publication:{slug}:end -->'
        replacement = start + publication_markup(slug, posts[slug]['published']) + end
        markup = re.sub(re.escape(start) + r'.*?' + re.escape(end),
                        lambda _, replacement=replacement: replacement, markup, flags=re.S)
    return markup


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Fail if generated fragments have drifted')
    parser.add_argument('--page', action='append', help='Limit updates to a repository-relative page path')
    args = parser.parse_args()
    posts = publication_dates()
    changed = []
    pages = [ROOT / 'index.html', *sorted((ROOT / 'blog').glob('**/*.html'))]
    if args.page:
        selected = {(ROOT / name).resolve() for name in args.page}
        if not selected <= {page.resolve() for page in pages}:
            raise SystemExit('Unknown page path')
        pages = [page for page in pages if page.resolve() in selected]
    for page in pages:
        depth = len(page.parent.relative_to(ROOT).parts)
        root_prefix = '../' * depth if depth else './'
        original = page.read_text()
        result = render_publications(original, page, posts)
        # Synchronous bootstrap before CSS, for formatted and single-line HTML.
        result = re.sub(r'<script src="[^"\n]*assets/theme\.js"></script>\s*', '', result)
        result = re.sub(r'(<meta name="theme-color" content=")[^"]*("\s*/?>)', r'\g<1>#ffffff\2', result)
        result = result.replace('<link rel="stylesheet"', f'<script src="{root_prefix}assets/theme.js"></script><link rel="stylesheet"', 1)
        result = re.sub(r'(styles\.css|blog\.css)(?:\?[^" ]*)?(?=")', r'\1?v=editorial-6', result)
        for part in PARTS:
            start, end = f'<!-- site:{part}:start -->', f'<!-- site:{part}:end -->'
            if result.count(start) != 1 or result.count(end) != 1:
                raise SystemExit(f'{page.relative_to(ROOT)} needs exactly one {part} marker pair')
            fragment = (ROOT / 'assets' / 'components' / f'{part}.html').read_text().rstrip().replace('{{root}}', root_prefix)
            replacement = f'{start}\n{fragment}\n    {end}'
            result = re.sub(re.escape(start) + r'.*?' + re.escape(end), lambda _: replacement, result, flags=re.S)
        if result != original:
            changed.append(str(page.relative_to(ROOT)))
            if not args.check:
                page.write_text(result)
    if changed:
        print(('Out of sync: ' if args.check else 'Updated: ') + ', '.join(changed))
    else:
        print('Shared page fragments are synchronized.')
    return 1 if args.check and changed else 0


if __name__ == '__main__':
    raise SystemExit(main())
