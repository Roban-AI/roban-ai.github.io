#!/usr/bin/env python3
"""Offline checks for shared markup, local links, media and result integrity."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
import subprocess, sys, csv, json, re, importlib.util
ROOT = Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids=[]; self.refs=[]; self.videos=[]
        self.scripts={}; self.markers=[]; self._script=None; self._marker=None
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        if attrs.get('id'): self.ids.append(attrs['id'])
        for key in ('src','poster','href'):
            if attrs.get(key): self.refs.append((tag,key,attrs[key]))
        if tag=='video': self.videos.append(attrs)
        if tag=='script':
            self._script=attrs.get('id')
            if self._script:self.scripts[self._script]=''
        for key in ('data-paper-version','data-paper-date','data-audit-cutoff','data-benchmark-snapshot'):
            if key in attrs:
                self._marker={'name':key,'tag':tag,'attrs':attrs,'text':''}
                self.markers.append(self._marker)
    def handle_data(self, data):
        if self._script:self.scripts[self._script]+=data
        if self._marker:self._marker['text']+=data
    def handle_endtag(self, tag):
        if tag=='script':self._script=None
        if self._marker and tag==self._marker['tag']:self._marker=None

def validate_paper_page(survey, content, doc, lb):
    spec=importlib.util.spec_from_file_location('build_loei',ROOT/'scripts/build-loei.py')
    builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)
    paper=json.loads((survey/'data/paper.json').read_text())
    registry=list(csv.DictReader((survey/'data/systems.csv').open()))
    audit=list(csv.DictReader((survey/'data/audit_decisions.csv').open()))
    builder.validate_paper_snapshot(paper,registry,audit)
    assert json.loads(doc.scripts['paper-data'])==paper, 'Embedded paper snapshot drift'
    required_ids={'framework','technical-map','world-models','workbench','annual-landscape','topic-landscape','contribute','leaderboard'}
    assert required_ids<=set(doc.ids), ('Missing paper sections',required_ids-set(doc.ids))
    repository='https://github.com/Roban-AI/levels-of-embodied-intelligence'
    links={ref for tag,attribute,ref in doc.refs if tag=='a' and attribute=='href'}
    contribution_links={repository,repository+'/blob/main/CONTRIBUTING.md',
                        repository+'/issues/new?template=new_resource.yml',
                        repository+'/issues/new?template=correction.yml',
                        repository+'/issues/new?template=classification.yml'}
    assert contribution_links<=links, ('Missing contribution links',contribution_links-links)
    assert 'Research / Vision &amp; roadmap' not in content, 'Redundant hero eyebrow'
    assert 'data-paper-version' not in content and 'data-paper-date' not in content, 'Paper revisions must not drive blog publication'
    for name,value in [('data-audit-cutoff',paper['audit']['cutoff']),('data-benchmark-snapshot',lb['updated'])]:
        matches=[m for m in doc.markers if m['name']==name]
        assert matches, ('Missing snapshot marker',name)
        for marker in matches:
            assert marker['text'].strip()==value, ('Snapshot marker drift',name,marker['text'],value)
            if marker['tag']=='time':assert marker['attrs'].get('datetime')==value, ('Machine-readable date drift',name)
    assert not re.search(r'\b(?:Reflex|Trained once|Never forgets|The axis that matters)\b|终身不忘|发布即巅峰',content,re.I), 'Obsolete level wording'
    landscape=survey/'data/landscape'
    annual=[{key:int(value) for key,value in row.items()} for row in csv.DictReader((landscape/'annual_union.csv').open())]
    palette=json.loads((landscape/'chart_tokens.json').read_text())
    assert json.loads(doc.scripts['loei-annual-data'])=={'rows':annual,'palette':palette}, 'Annual source data drift'
    assert json.loads(doc.scripts['loei-topics-data'])=={
        'counts':json.loads((landscape/'counts.json').read_text()),
        'topics':json.loads((landscape/'topics.json').read_text()),'palette':palette}, 'Co-mention source data drift'
    print(f"Paper snapshot: {paper['paper']['version']} / {paper['paper']['date']}; six levels, selected audit and two source-matched interactive figures.")
def main():
    subprocess.run([sys.executable,str(ROOT/'scripts/build-site.py'),'--check'],check=True)
    pages=[ROOT/'index.html',*ROOT.glob('blog/**/*.html')]
    parsed={}
    for page in pages:
        markup=page.read_text()
        assert markup.count('assets/theme.js') == 1, f'Missing or duplicate theme bootstrap: {page}'
        assert markup.index('assets/theme.js') < markup.index('rel="stylesheet"'), f'Theme must load before CSS: {page}'
        data=Page();data.feed(markup);parsed[page]=data
        assert 'theme-toggle' in data.ids, f'Missing theme control: {page}'
        assert len(data.ids)==len(set(data.ids)),f'Duplicate IDs in {page}'
        for video in data.videos:
            assert 'autoplay' not in video and video.get('preload')=='none'
    for page,data in parsed.items():
        for tag,attr,ref in data.refs:
            url=urlsplit(ref)
            if url.scheme or url.netloc: continue
            assert not url.path.startswith('/'),f'Root-relative path breaks file preview: {page}: {ref}'
            target=(page.parent/unquote(url.path)).resolve() if url.path else page
            if target.is_dir():target=target/'index.html'
            assert target.is_file(),f'Missing {ref} in {page}'
            if url.fragment and target.suffix=='.html':
                doc=parsed.get(target)
                if not doc:doc=Page();doc.feed(target.read_text())
                assert url.fragment in doc.ids,f'Missing anchor {ref}'
    survey=ROOT/'blog/levels-of-embodied-intelligence'
    lb=json.loads((survey/'data/leaderboard.json').read_text())
    content=(survey/'index.html').read_text()
    validate_paper_page(survey,content,parsed[survey/'index.html'],lb)
    embedded=re.search(r'^const LB = (.*);$',content,re.M)
    assert embedded and json.loads(embedded.group(1))==lb
    assert content.count('<tbody id="lbBody">')==1
    fallback=content.split('<tbody id="lbBody">')[1].split('</tbody>')[0]
    fallback_rows=re.findall(r'<tr>.*?</tr>',fallback,re.S)
    assert len(fallback_rows)==len(lb['benchmarks'])
    for b,row in zip(lb['benchmarks'],fallback_rows):
        e=next(iter(b.get('entries',[])),{})
        row_doc=Page();row_doc.feed(row)
        if e.get('source'):assert e['source'] in {url for _,_,url in row_doc.refs}, ('Missing no-JS result source',b['name'])
        if e and not e.get('date'):assert 'Date not recorded' in row, ('Missing no-JS date label',b['name'])
    for b in lb['benchmarks']:
        detail=(survey/'benchmarks'/(b['_slug']+'.html')).read_text()
        doc=Page();doc.feed(detail)
        urls={ref for _,_,ref in doc.refs}
        assert 'Reported results' in detail and 'rank-badge top' not in detail, ('Result-order labeling drift',b['name'])
        assert detail.count('>Not recorded<')==sum(not e.get('date') for e in b.get('entries',[])), ('Missing-date labeling drift',b['name'])
        for e in b.get('entries',[]):
            if e.get('source'):assert e['source'] in urls,('missing source',b['name'])
    for slug in lb['_model_slugs'].values():
        detail=survey/'models'/(slug+'.html')
        assert detail.exists()
        assert '× #1' not in detail.read_text() and 'rank-badge top' not in detail.read_text(), ('Global-winner label',slug)
    assert 'loei-lang' not in (survey/'survey.js').read_text()
    print(f"LoEI data and source links: {len(lb['benchmarks'])} benchmarks, {len(lb['models'])} models.")
    print(f'PASS: {len(pages)} pages; local assets, IDs, anchors, and LoEI data integrity verified.')
if __name__=='__main__':main()
