#!/usr/bin/env python3
"""Regenerate LoEI paper content and source-linked result pages.

Sources of truth:
  - data/leaderboard.json  (benchmarks, entries, model links)
  - data/paper.json        (manuscript version, definitions and selected audit)
  - Shared Roban styles and components define all controls and colors.

Outputs:
  - index.html            (paper renderer, metadata hooks and embedded results)
  - benchmarks/*.html     (one page per benchmark)
  - models/*.html         (one page per model)
"""
import json
import re
import unicodedata
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "blog/levels-of-embodied-intelligence"
DATA = ROOT / "data/leaderboard.json"
PAPER = ROOT / "data/paper.json"
OFFICIAL_LB = "https://robodojo-benchmark.com/leaderboard"

def slugify(name: str) -> str:
    s = unicodedata.normalize("NFKC", name)
    s = s.replace("π", "pi").replace("Δ", "delta").replace("α", "alpha")
    s = re.sub(r"[^0-9a-zA-Z]+", "-", s).strip("-").lower()
    return s or "model"


def type_class(t: str) -> str:
    return re.sub(r"[^0-9a-z]+", "-", t.lower()).strip("-")


def type_text(t: str) -> str:
    return re.sub(r"\s*\+\s*", " + ", t)


def esc(s: str) -> str:
    return (
        s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")
    )


def validate_paper_snapshot(paper: dict, registry: list[dict], audit_rows: list[dict]) -> None:
    """Keep manuscript metadata distinct from the registry and result snapshots."""
    from collections import Counter

    meta = paper["paper"]
    assert re.fullmatch(r"v\d+\.\d+", meta["version"]), "Invalid paper version"
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", meta["date"]), "Paper date must use YYYY-MM-DD"
    date.fromisoformat(meta["date"])
    for lang in ("en", "zh"):
        assert meta["title"][lang].strip(), ("Missing paper title", lang)
    agents = sum(row["level"] != "n/a" for row in registry)
    assert paper["inventory"] == {"agents": agents, "components": len(registry) - agents}, "Paper inventory drift"
    counts = Counter(row["verdict"] for row in audit_rows)
    verdicts = ("full", "provisional", "candidate", "fail")
    assert set(counts) <= set(verdicts), "Unknown audit verdict"
    assert paper["audit"]["verdicts"] == {key: counts[key] for key in verdicts}, "Paper audit-count drift"
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", paper["audit"]["cutoff"]), "Audit cutoff must use YYYY-MM-DD"
    date.fromisoformat(paper["audit"]["cutoff"])
    assert [level["id"] for level in paper["levels"]] == [f"L{i}" for i in range(6)], "Six ordered levels required"
    for level in paper["levels"]:
        for field in ("name", "lead", "description", "distinction", "evidence"):
            assert all(level[field][lang].strip() for lang in ("en", "zh")), ("Missing level text", level["id"], field)


def update_paper_markers(markup: str, paper: dict, leaderboard: dict) -> str:
    """Refresh explicit metadata hooks without rewriting surrounding editorial copy."""
    def replace_marker(name: str, value: str, required: bool = False) -> None:
        nonlocal markup
        count = 0

        def replace(match: re.Match) -> str:
            nonlocal count
            attrs = match.group("attrs")
            if not re.search(r"(?:^|\s)" + re.escape(name) + r"(?=\s|=|$)", attrs):
                return match.group(0)
            count += 1
            if match.group("tag") == "time":
                if re.search(r"\bdatetime\s*=", attrs):
                    attrs = re.sub(r'''\bdatetime\s*=\s*(?:"[^"]*"|'[^']*')''', 'datetime="' + esc(value) + '"', attrs)
                else:
                    attrs += ' datetime="' + esc(value) + '"'
            return "<" + match.group("tag") + attrs + ">" + esc(value) + "</" + match.group("tag") + ">"

        markup = re.sub(r"<(?P<tag>span|time)\b(?P<attrs>[^>]*)>[^<]*</(?P=tag)>", replace, markup)
        assert not required or count, ("Missing paper metadata marker", name)

    # Article publication comes from assets/blog-posts.json, not manuscript revisions.
    # The full manuscript version/date remain in the embedded paper-data snapshot.
    replace_marker("data-audit-cutoff", paper["audit"]["cutoff"])
    replace_marker("data-benchmark-snapshot", leaderboard["updated"])
    return markup


def rebuild_indexes(data: dict, old_slugs: dict[str, str]) -> None:
    models: dict[str, list[dict]] = {}
    slugs: dict[str, str] = {}
    for b in data["benchmarks"]:
        for i, e in enumerate(b.get("entries", []), 1):
            m = e.get("model", "")
            if not m:
                continue
            models.setdefault(m, []).append(
                {
                    "benchmark": b["name"],
                    "domain": b["domain"],
                    "score": e.get("score", "—"),
                    "rank": i,
                }
            )
            # keep previously published URLs stable; slugify only new names
            slugs[m] = old_slugs.get(m) or slugify(m)
    data["models"] = {m: v for m, v in sorted(models.items())}
    data["_model_slugs"] = slugs

    links = data.get("_model_links", {})
    official_only = {
        "PhysicalRSI", "Simate-beta", "Awomo-0.5", "Rex-M1 Preview", "VPP2-Preview",
        "InternW0-Δ", "Liber-0 Preview", "Liber-0 Lite", "ME-Brain-1.0",
        "GalaxeaVLA G0.5", "MachEmbodied-U0", "Meituan-Robotics-0", "HWM-CogWAM",
        "Hy-Embodied-0.5-VLA", "KinRT",
    }
    kept = {}
    for m in data["models"]:
        if m in links and links[m]:
            kept[m] = links[m]
        elif m in official_only:
            kept[m] = OFFICIAL_LB
    data["_model_links"] = kept

    with_sota = sum(1 for b in data["benchmarks"] if b.get("entries"))
    data["stats"] = {
        "benchmarks_with_sota": with_sota,
        "benchmarks_total": len(data["benchmarks"]),
        "unique_models": len(data["models"]),
    }


# ---------------------------------------------------------------- templates

DETAIL_TMPL = '<!doctype html><html lang="en" class="lang-en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{title} — LoEI / Roban AI</title><link rel="icon" href="../../../assets/logo-mark.png"><link rel="stylesheet" href="../../../styles.css"><link rel="stylesheet" href="../survey.css"><script src="../../../assets/site.js" defer></script></head><body class="survey-page"><!-- site:header:start --><!-- site:header:end --><main id="main-content" class="detail shell">{back}<h1>{title}</h1>{meta}{desc}{heading}{table}</main><!-- site:footer:start --><!-- site:footer:end --></body></html>'

def build_benchmark_page(b: dict, css: str, slugs: dict) -> str:
    rows = []
    for i, e in enumerate(b.get("entries", []), 1):
        m = e.get("model", "")
        slug = slugs.get(m)
        if m and slug:
            model_html = f'<a href="../models/{esc(slug)}.html">{esc(m)}</a>'
        elif m:
            model_html = esc(m)
        else:
            model_html = (
                '<span class="empty-cell">'
                '<span data-lang="en">see source</span><span data-lang="zh">见来源</span></span>'
            )
        t = e.get("type")
        type_html = (
            f'<span class="type-tag {type_class(t)}">{esc(type_text(t))}</span>' if t else "—"
        )
        source = e.get("source", "")
        evidence = f'<a href="{esc(source)}" target="_blank" rel="noopener"><span data-lang="en">Source</span><span data-lang="zh">来源</span> ↗</a>' if source else '—'
        recorded_date = esc(e["date"]) if e.get("date") else '<span data-lang="en">Not recorded</span><span data-lang="zh">未记录</span>'
        rows.append(
            f'<tr><td><span class="rank-badge" aria-label="Entry {i}" data-aria-label-en="Entry {i}" data-aria-label-zh="条目 {i}">{i}</span></td>'
            f'<td class="sota-model">{model_html}</td><td>{type_html}</td>'
            f"<td>{esc(e.get('score') or '—')}</td><td>{evidence}<br>{recorded_date}</td></tr>"
        )
    if not rows:
        rows.append(
            '<tr><td colspan="5" class="empty-cell">'
            '<span data-lang="en">No verified entry yet — contribute via PR</span>'
            '<span data-lang="zh">暂无核实条目 — 欢迎 PR 补充</span></td></tr>'
        )
    table = (
        '<div class="table-wrap"><table><thead><tr><th><span data-lang="en">Entry</span><span data-lang="zh">条目</span></th>'
        '<th><span data-lang="en">Model</span><span data-lang="zh">模型</span></th>'
        '<th><span data-lang="en">Type</span><span data-lang="zh">类型</span></th>'
        '<th><span data-lang="en">Score</span><span data-lang="zh">分数</span></th>'
                '<th><span data-lang="en">Evidence / date</span><span data-lang="zh">来源 / 日期</span></th>'
f'</tr></thead><tbody>{"".join(rows)}</tbody></table></div>'
    )
    meta = (
        '<div class="detail-meta">'
        f'<span class="tag">{esc(b["domain"])}</span>'
        f'<span class="tag">{b["year"]}</span>'
        f'<a class="tag" href="{esc(b.get("link", "#"))}" target="_blank">Paper ↗</a></div>'
    )
    desc = f'<p class="detail-desc">{esc(b.get("suites", ""))}</p>'
    heading = (
        '<h2><span data-lang="en">Reported results</span><span data-lang="zh">报告结果</span></h2>'
        '<p class="sec-sub"><span data-lang="en">Selected source-linked results. Compare scores only within matching evaluation settings.</span>'
        '<span data-lang="zh">附原始来源的结果选录；分数仅应在相同评测设置下比较。</span></p>'
    )
    back = (
        '<a class="back-link" href="../index.html#leaderboard">← '
        '<span data-lang="en">Back to Leaderboard</span>'
        '<span data-lang="zh">返回排行榜</span></a>'
    )
    return DETAIL_TMPL.format(
        title=esc(b["name"]), css=css, back=back, meta=meta, desc=desc,
        heading=heading, table=table,
    )


def build_model_page(name: str, results: list[dict], css: str, link: str, bm_slugs: dict) -> str:
    rows = []
    for r in sorted(results, key=lambda x: x["rank"]):
        rows.append(
            f'<tr><td><span class="rank-badge" aria-label="Entry {r["rank"]}" data-aria-label-en="Entry {r["rank"]}" data-aria-label-zh="条目 {r["rank"]}">{r["rank"]}</span></td>'
            f'<td><a href="../benchmarks/{esc(bm_slugs[r["benchmark"]])}.html">'
            f'{esc(r["benchmark"])}</a></td>'
            f'<td><span class="tag">{esc(r["domain"])}</span></td>'
            f'<td>{esc(r["score"])}</td></tr>'
        )
    table = (
        '<div class="table-wrap"><table><thead><tr><th><span data-lang="en">Entry</span><span data-lang="zh">条目</span></th>'
        '<th><span data-lang="en">Benchmark</span><span data-lang="zh">基准</span></th>'
        '<th><span data-lang="en">Domain</span><span data-lang="zh">领域</span></th>'
        '<th><span data-lang="en">Score</span><span data-lang="zh">分数</span></th>'
        f'</tr></thead><tbody>{"".join(rows)}</tbody></table></div>'
    )
    meta_tags = [f'<span class="tag"><span data-lang="en">{len(results)} benchmark{"s" if len(results) > 1 else ""}</span><span data-lang="zh">{len(results)} 个基准</span></span>']
    if link:
        label = "arXiv ↗" if "arxiv.org" in link else '<span data-lang="en">Source</span><span data-lang="zh">来源</span> ↗'
        meta_tags.append(f'<a class="tag" href="{esc(link)}" target="_blank">{label}</a>')
    meta = f'<div class="detail-meta">{"".join(meta_tags)}</div>'
    heading = (
        '<h2><span data-lang="en">Benchmark Results</span><span data-lang="zh">榜单成绩</span></h2>'
    )
    back = (
        '<a class="back-link" href="../index.html#leaderboard">← '
        '<span data-lang="en">Back</span><span data-lang="zh">返回</span></a>'
    )
    return DETAIL_TMPL.format(
        title=esc(name), css=css, back=back, meta=meta, desc="",
        heading=heading, table=table,
    )


def main():
    import csv, subprocess, sys
    from collections import Counter
    data=json.loads(DATA.read_text())
    registry=list(csv.DictReader((ROOT/"data/systems.csv").open()))
    audit_rows=list(csv.DictReader((ROOT/"data/audit_decisions.csv").open()))
    paper=json.loads(PAPER.read_text())
    validate_paper_snapshot(paper, registry, audit_rows)
    # The paper renderer owns only its marked editorial region. Refresh it before
    # reading the page so benchmark regeneration cannot restore obsolete copy.
    subprocess.run([sys.executable,str(ROOT.parents[1]/'scripts/build-loei-paper.py')],check=True)
    old={**data.get("_model_slugs",{}), **{b["name"]:b.get("_slug",slugify(b["name"])) for b in data["benchmarks"]}}
    for b in data["benchmarks"]: b["_slug"]=old[b["name"]]
    rebuild_indexes(data,old)
    DATA.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
    for kind in ["benchmarks","models"]: (ROOT/kind).mkdir(exist_ok=True)
    slugs=data["_model_slugs"]; bm={b["name"]:b["_slug"] for b in data["benchmarks"]}
    for b in data["benchmarks"]:
        (ROOT/"benchmarks"/(b["_slug"]+".html")).write_text(build_benchmark_page(b,"",slugs))
    for m,results in data["models"].items():
        (ROOT/"models"/(slugs[m]+".html")).write_text(build_model_page(m,results,"",data["_model_links"].get(m,""),bm))
    idx=(ROOT/"index.html").read_text()
    idx=update_paper_markers(idx,paper,data)
    idx,n=re.subn(r"^const LB = .*$",lambda _:"const LB = "+json.dumps(data,ensure_ascii=False,separators=(",",":"))+";",idx,count=1,flags=re.M)
    assert n==1
    counts=Counter(r["verdict"] for r in audit_rows)
    agents=sum(r["level"]!="n/a" for r in registry)
    idx=re.sub(r"\d+ systems \+ \d+ components",f"{agents} systems + {len(registry)-agents} components",idx)
    idx=re.sub(r"\d+ 个系统 \+ \d+ 个组件",f"{agents} 个系统 + {len(registry)-agents} 个组件",idx)
    idx=re.sub(r"\d+ 个基准",f"{len(data['benchmarks'])} 个基准",idx)
    idx=re.sub(r"\d+ benchmarks",f"{len(data['benchmarks'])} benchmarks",idx)
    idx=re.sub(r"\d+ full pass / \d+ candidate evidence / \d+ fails audit condition",f"{counts['full']} full pass / {counts['candidate']} candidate evidence / {counts['fail']} fails audit condition",idx)
    idx=re.sub(r"完整通过 \d+ ／ 候选证据 \d+ ／ 未通过审计条件 \d+",f"完整通过 {counts['full']} ／ 候选证据 {counts['candidate']} ／ 未通过审计条件 {counts['fail']}",idx)
    # The table remains usable without JavaScript. Filtering progressively enhances it.
    rows=[]
    for i,b in enumerate(data['benchmarks'],1):
        e=next(iter(b.get('entries',[])),{})
        m=e.get('model','')
        model=f'<a href="models/{slugs[m]}.html">{esc(m)}</a>' if m else '—'
        score=esc(e.get('score','—'))
        if e:
            source=(f'<a href="{esc(e["source"])}" target="_blank" rel="noopener"><span data-lang="en">Source</span><span data-lang="zh">来源</span> ↗</a>' if e.get('source') else '')
            recorded_date=(esc(e['date']) if e.get('date') else '<span data-lang="en">Date not recorded</span><span data-lang="zh">未记录日期</span>')
            score+=f'<span class="score-source">{source}{recorded_date}</span>'
        rows.append(f'<tr><td>{i}</td><td><a href="benchmarks/{b["_slug"]}.html">{esc(b["name"])}</a></td><td>{b.get("year", "—")}</td><td>{model}</td><td>{score}</td><td>{esc(e.get("type","—"))}</td></tr>')
    idx=re.sub(r'<tbody id="lbBody">.*?</tbody>',lambda _:'<tbody id="lbBody">'+''.join(rows)+'</tbody>',idx,flags=re.S)
    (ROOT/'index.html').write_text(idx)
    subprocess.run([sys.executable,str(ROOT.parents[1]/'scripts/build-site.py')],check=True)
    print(f"LoEI: {len(data['benchmarks'])} benchmarks, {len(data['models'])} models")

if __name__=='__main__': main()
