#!/usr/bin/env python3
"""Render the paper's bilingual reading guide without changing benchmark records."""
import csv
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / 'blog/levels-of-embodied-intelligence'
REPOSITORY = 'https://github.com/Roban-AI/levels-of-embodied-intelligence'
VIDEO_URL = 'https://media.mm-lab.cn/papers/LoEI/LoEI_Roban_4K60_master.mp4'
VIDEO_POSTER_URL = 'https://media.mm-lab.cn/papers/LoEI/LoEI_Roban_poster.jpg?v=2'
VIDEO_HLS_MASTER = 'https://media.mm-lab.cn/papers/LoEI/hls/master.m3u8'
VIDEO_HLS_4K = 'https://media.mm-lab.cn/papers/LoEI/hls/4k/playlist.m3u8'
VIDEO_HLS_1080 = 'https://media.mm-lab.cn/papers/LoEI/hls/1080p/playlist.m3u8'


def esc(value):
    return html.escape(str(value), quote=True)


def pair(en, zh):
    return {'en': en, 'zh': zh}


def bi(value):
    return ''.join(f'<span data-lang="{lang}">{esc(value[lang])}</span>' for lang in ('en', 'zh'))


def links(works):
    return ' '.join(f'<a href="{esc(w["url"])}" target="_blank" rel="noopener">{esc(w["name"])}</a>' for w in works)


def section_head(number, title, intro=None):
    return (f'<h2 class="sec-h">{bi(title)}</h2>'
            + (f'<p class="sec-sub">{bi(intro)}</p>' if intro else ''))


def render_hero(data):
    paper = data['paper']
    titles = {lang: paper['title'][lang].split(':' if lang == 'en' else '：', 1) for lang in ('en', 'zh')}
    headline = {lang: value[0] for lang, value in titles.items()}
    deck = {lang: value[1].strip() for lang, value in titles.items()}
    arxiv_id = paper.get('arxiv_id', '2612.05701')
    arxiv_url = paper.get('arxiv', f'https://arxiv.org/abs/{arxiv_id}')
    nav = [('#news', pair('News', '最新动态')),
           ('#video', pair('Video', '视频概览')),
           ('#framework', pair('Framework', '六级框架')),
           ('#technical-map', pair('Technical map', '技术地图')),
           ('#research-landscape', pair('Trends', '研究趋势')),
           ('#workbench', pair('Roadmap', '演进路线')),
           ('#leaderboard', pair('Benchmarks', '基准榜单')),
           ('#cite', pair('Cite', '作者与引用'))]
    arxiv_pdf = paper.get('arxiv_pdf', f'https://arxiv.org/pdf/{arxiv_id}')
    return f'''<div class="read-progress" aria-hidden="true"><span></span></div>
<header class="survey-hero shell">
<canvas class="ambient-scene" data-ambient-scene="paper" aria-hidden="true"></canvas>
<div class="paper-meta"><!-- site:publication:levels-of-embodied-intelligence:start --><!-- site:publication:levels-of-embodied-intelligence:end --><a class="paper-arxiv-pill" href="{esc(arxiv_url)}" target="_blank" rel="noopener"><span class="paper-arxiv-dot" aria-hidden="true"></span><span>arXiv:{esc(arxiv_id)}</span><span aria-hidden="true">↗</span></a></div>
<h1>{bi(headline)}</h1><p class="paper-deck">{bi(deck)}</p>
<p class="hero-sub">{bi(paper['summary'])}</p>
<div class="hero-toolbar"><div class="badges" data-count-badges><span class="badge">{bi(pair('85 systems + 17 components', '85 个系统 + 17 个组件'))}</span><span class="badge">{bi(pair('44 benchmarks', '44 个基准'))}</span><span class="badge">{bi(pair('24 audited · 0 full L3', '24 项审计 · 0 完整 L3'))}</span></div>
<div class="hero-actions"><a class="btn btn-primary" href="{esc(arxiv_url)}" target="_blank" rel="noopener">{bi(pair('arXiv:' + arxiv_id, 'arXiv 预印本'))}<span aria-hidden="true">↗</span></a><a class="btn btn-ghost" href="{esc(arxiv_pdf)}" target="_blank" rel="noopener">{bi(pair('arXiv PDF', 'arXiv PDF'))}<span aria-hidden="true">↗</span></a><a class="btn btn-ghost" href="#video">{bi(pair('Overview Video', '视频概览'))}</a><a class="btn btn-ghost" href="{REPOSITORY}" data-project-repository target="_blank" rel="noopener">GitHub<span aria-hidden="true">↗</span></a></div></div>
<figure class="paper-figure"><img src="media/learning-autonomy.png" width="2156" height="644" decoding="async" fetchpriority="high" alt="Six levels of learning autonomy, from scripted control to improving the learning system." data-alt-en="Six levels of learning autonomy, from scripted control to improving the learning system." data-alt-zh="学习自主性的六个等级：从预设程序控制到改进学习系统。"><figcaption>{bi(pair('From fixed control to self-improving learning systems. L3–L5 define research goals requiring deployment evidence.', '从预设程序控制到改进学习流程本身；L3—L5 为需要部署证据的研究目标。'))}</figcaption></figure>
</header>
<nav class="paper-nav" aria-label="On this page" data-aria-label-en="On this page" data-aria-label-zh="本页导航"><div class="shell paper-nav-inner">{''.join(f'<a href="{url}">{bi(label)}</a>' for url, label in nav)}</div></nav>'''


def render_news(data):
    items = data.get('news', [])
    if not items:
        return ''
    rows = []
    for i, item in enumerate(items):
        link = item.get('link')
        link_html = (
            f'<a class="news-link" href="{esc(link["url"])}" target="_blank" rel="noopener">{bi(link["label"])} <span aria-hidden="true">↗</span></a>'
            if link else ''
        )
        dot_html = '<span class="news-dot" aria-hidden="true"></span>' if i == 0 else ''
        rows.append(
            f'''<li class="news-item"><time class="news-date" datetime="{esc(item['date'])}">{dot_html}{esc(item['date'])}</time><span class="news-tag">{bi(item['tag'])}</span><p class="news-text">{bi(item['text'])}{' ' + link_html if link_html else ''}</p></li>'''
        )
    return f'''<section class="sec shell news-section" id="news">
{section_head('00', pair('News & updates', '最新动态'))}
<ul class="news-list">{''.join(rows)}</ul>
</section>'''


def render_video():
    return f'''<section class="sec shell video-section" id="video">
{section_head('00b', pair('Overview video', '视频概览'))}
<figure class="paper-figure paper-video-figure"><div class="vp-shell" data-video-player data-hls-master="{esc(VIDEO_HLS_MASTER)}" data-hls-4k="{esc(VIDEO_HLS_4K)}" data-hls-1080="{esc(VIDEO_HLS_1080)}" tabindex="0"><video class="paper-video" controls playsinline preload="none" poster="{esc(VIDEO_POSTER_URL)}" width="1920" height="1080"><source src="{esc(VIDEO_URL)}" type="video/mp4"></video><div class="vp-badge" aria-hidden="true"><span class="vp-badge-dot"></span><span class="vp-badge-label">4K · 60 FPS</span><span class="vp-badge-sep"></span><span>3:58</span></div><button type="button" class="vp-center-play" aria-label="Play video" data-aria-label-en="Play video" data-aria-label-zh="播放视频"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.2 5.4c0-.66.72-1.07 1.28-.72l10.2 6.6c.51.33.51 1.09 0 1.42l-10.2 6.6c-.56.36-1.28-.05-1.28-.71V5.4z"/></svg></button><div class="vp-spinner" aria-hidden="true"><span></span></div><div class="vp-dock"><div class="vp-glass"><div class="vp-progress" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="238" aria-valuenow="0" aria-label="Seek timeline" data-aria-label-en="Seek timeline" data-aria-label-zh="拖动播放进度"><div class="vp-tooltip" aria-hidden="true">0:00</div><div class="vp-track"><div class="vp-buf"></div><div class="vp-fill"><span class="vp-thumb"></span></div></div></div><div class="vp-controls"><div class="vp-left"><button type="button" class="vp-btn vp-btn-play" aria-label="Play" data-aria-label-en="Play" data-aria-label-zh="播放"><svg class="vp-ico-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.5 5.4c0-.64.7-1.03 1.25-.69l10.1 6.2c.52.32.52 1.07 0 1.39l-10.1 6.2c-.55.34-1.25-.05-1.25-.7V5.4z"/></svg><svg class="vp-ico-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="3.8" height="14" rx="1.2"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.2"/></svg></button><button type="button" class="vp-btn vp-btn-skip vp-btn-back" aria-label="Rewind 10 seconds" data-aria-label-en="Rewind 10 seconds" data-aria-label-zh="后退 10 秒"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><text x="12" y="15.2" text-anchor="middle" fill="currentColor" stroke="none" font-size="7.5" font-weight="700" font-family="inherit">10</text></svg></button><button type="button" class="vp-btn vp-btn-skip vp-btn-fwd" aria-label="Forward 10 seconds" data-aria-label-en="Forward 10 seconds" data-aria-label-zh="前进 10 秒"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/><text x="12" y="15.2" text-anchor="middle" fill="currentColor" stroke="none" font-size="7.5" font-weight="700" font-family="inherit">10</text></svg></button><div class="vp-vol-group"><button type="button" class="vp-btn vp-btn-mute" aria-label="Mute" data-aria-label-en="Mute" data-aria-label-zh="静音"><svg class="vp-ico-vol-high" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.6 5.6a9 9 0 0 1 0 12.8"/></svg><svg class="vp-ico-vol-low" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg><svg class="vp-ico-vol-mute" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none"/><path d="m21 9-6 6m0-6 6 6"/></svg></button><input type="range" class="vp-vol" min="0" max="1" step="0.02" value="1" aria-label="Volume" data-aria-label-en="Volume" data-aria-label-zh="音量"></div><div class="vp-time"><span class="vp-cur">0:00</span><span class="vp-sep">/</span><span class="vp-dur">3:58</span></div></div><div class="vp-right"><div class="vp-quality-wrap"><button type="button" class="vp-btn vp-quality-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Video quality" data-aria-label-en="Video quality" data-aria-label-zh="视频清晰度"><span class="vp-q-label">Auto</span></button><div class="vp-quality-menu" role="menu" aria-label="Video quality" data-aria-label-en="Video quality" data-aria-label-zh="视频清晰度"><button type="button" role="menuitemradio" aria-checked="true" class="is-active" data-quality="auto"><span class="vp-q-name"><span data-lang="en">Auto</span><span data-lang="zh">自动</span></span><span class="vp-q-tag">HLS</span></button><button type="button" role="menuitemradio" aria-checked="false" data-quality="4k"><span class="vp-q-name">4K</span><span class="vp-q-tag">2160p60</span></button><button type="button" role="menuitemradio" aria-checked="false" data-quality="1080p"><span class="vp-q-name">1080p</span><span class="vp-q-tag">60fps</span></button></div></div><div class="vp-speed-wrap"><button type="button" class="vp-btn vp-speed-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Playback speed" data-aria-label-en="Playback speed" data-aria-label-zh="播放倍速">1×</button><div class="vp-speed-menu" role="menu" aria-label="Playback speed"><button type="button" role="menuitemradio" aria-checked="false" data-rate="0.75">0.75×</button><button type="button" role="menuitemradio" aria-checked="true" class="is-active" data-rate="1">1×</button><button type="button" role="menuitemradio" aria-checked="false" data-rate="1.25">1.25×</button><button type="button" role="menuitemradio" aria-checked="false" data-rate="1.5">1.5×</button><button type="button" role="menuitemradio" aria-checked="false" data-rate="2">2×</button></div></div><button type="button" class="vp-btn vp-btn-pip" aria-label="Picture in Picture" data-aria-label-en="Picture in Picture" data-aria-label-zh="画中画"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.4"/><rect x="11.5" y="10.5" width="7.2" height="5" rx="1" fill="currentColor" stroke="none"/></svg></button><button type="button" class="vp-btn vp-btn-fs" aria-label="Fullscreen" data-aria-label-en="Fullscreen" data-aria-label-zh="全屏"><svg class="vp-ico-fs-enter" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3"/></svg><svg class="vp-ico-fs-exit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg></button></div></div></div></div></div><figcaption class="vp-caption">{bi(pair('4K 60fps · 3:58 · English narration with bilingual (EN / 中文) subtitles.', '4K 60fps · 3分58秒 · 英文配音，内置中英双语字幕。'))}</figcaption></figure>
</section>'''


def render_protocol_diagram():
    pills = [
        ('ckpt', 'Checkpoint', '基线检查点', 'Start two identical copies from the same working checkpoint.', '两套副本从同一已胜任基线工作的检查点出发。'),
        ('branch+p1_work+p1_keep', 'Practice & Keep', '练习与保留', 'Updated copy retains gains; matched control keeps identical work with updates off.', '更新版保留有效修复；配对对照版完成相同任务并关闭更新。'),
        ('p1_test+p2_test+p3_test', 'Held-Out Tests', '保留集测试', 'Interleave held-out tests across operating periods.', '跨运行周期交替测验保留任务集。'),
        ('gain', 'Net Gain', '归因净增益', 'Attributed gain = updated − matched control.', '归因净增益 = 更新版 − 配对对照版。'),
        ('card', 'Evidence Card', '证据卡片', 'Record what changed, human help, held-out results, and prior skills.', '登记改动部位、人工协助、保留集结果与旧技能复测。'),
    ]
    step_buttons = ''.join(
        f'<button type="button" class="fx-step-pill" data-fx-step="{step_id}" data-note-en="{esc(note_en)}" data-note-zh="{esc(note_zh)}" aria-pressed="false">{bi(pair(en, zh))}</button>'
        for step_id, en, zh, note_en, note_zh in pills
    )
    return f'''<div class="fx-card">
<div class="fx-head"><h3>{bi(pair('Matched-control attribution protocol', '配对“不更新对照”归因协议'))}</h3>
<div class="fx-controls">{step_buttons}<button type="button" class="btn btn-ghost btn-sm fx-play-toggle" aria-pressed="true">{bi(pair('Pause loop', '暂停演示'))}</button></div></div>
<p class="fx-status" data-fx-caption aria-live="polite">{bi(pair('Start two identical copies from the same working checkpoint.', '两套副本从同一已胜任基线工作的检查点出发。'))}</p>
<svg id="protocol-svg" class="loei-fx" viewBox="0 0 880 315" role="img" aria-labelledby="protocol-svg-title protocol-svg-desc" data-seq="ckpt branch p1_work p1_keep p1_test p2_work p2_keep p2_test p3_work p3_test gain card">
<title id="protocol-svg-title">{esc('Testing a retained update against a matched control')}</title>
<desc id="protocol-svg-desc">{esc('Diagram showing two copies starting from the same checkpoint, working across three periods with interleaved held-out tests, comparing updated vs control into an evidence card.')}</desc>
<defs>
  <marker id="protocol-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1,2 L8,5 L1,8 z" fill="currentColor"/></marker>
</defs>
<text x="275" y="22" text-anchor="middle" class="fx-sub" data-lang="en">Period 1</text>
<text x="275" y="22" text-anchor="middle" class="fx-sub" data-lang="zh">运行周期 1</text>
<text x="445" y="22" text-anchor="middle" class="fx-sub" data-lang="en">Period 2</text>
<text x="445" y="22" text-anchor="middle" class="fx-sub" data-lang="zh">运行周期 2</text>
<text x="615" y="22" text-anchor="middle" class="fx-sub" data-lang="en">Period 3</text>
<text x="615" y="22" text-anchor="middle" class="fx-sub" data-lang="zh">运行周期 3</text>

<rect x="178" y="42" width="528" height="80" rx="10" class="fx-lane is-accent"/>
<text x="190" y="59" class="fx-sub fx-accent-txt" data-lang="en">Updated copy · keeps retained updates</text>
<text x="190" y="59" class="fx-sub fx-accent-txt" data-lang="zh">更新版 · 保留学到的能力改进</text>

<rect x="178" y="154" width="528" height="80" rx="10" class="fx-lane"/>
<text x="190" y="171" class="fx-sub" data-lang="en">Matched control · identical work and help rules, update off</text>
<text x="190" y="171" class="fx-sub" data-lang="zh">配对对照版 · 相同任务与同规则人工帮助，但关闭更新</text>

<g data-s="ckpt">
  <rect x="14" y="102" width="122" height="76" rx="10" class="fx-box"/>
  <text x="75" y="135" text-anchor="middle" class="fx-title" data-lang="en">Checkpoint</text>
  <text x="75" y="135" text-anchor="middle" class="fx-title" data-lang="zh">相同基线检查点</text>
  <text x="75" y="155" text-anchor="middle" class="fx-sub" data-lang="en">already works</text>
  <text x="75" y="155" text-anchor="middle" class="fx-sub" data-lang="zh">已胜任基准工作</text>
</g>

<g data-s="branch">
  <path d="M136 132 C156 132 156 88 178 88" class="fx-line" marker-end="url(#protocol-arrow)"/>
  <path d="M136 132 C156 132 156 88 178 88" class="fx-flow"/>
  <path d="M136 148 C156 148 156 200 178 200" class="fx-line" marker-end="url(#protocol-arrow)"/>
  <path d="M136 148 C156 148 156 200 178 200" class="fx-flow"/>
</g>

<g data-s="p1_work">
  <rect x="192" y="72" width="58" height="34" rx="6" class="fx-box"/>
  <text x="221" y="93" text-anchor="middle" class="fx-sub" data-lang="en">Work</text>
  <text x="221" y="93" text-anchor="middle" class="fx-sub" data-lang="zh">工作</text>
  <rect x="192" y="184" width="58" height="34" rx="6" class="fx-box"/>
  <text x="221" y="205" text-anchor="middle" class="fx-sub" data-lang="en">Work</text>
  <text x="221" y="205" text-anchor="middle" class="fx-sub" data-lang="zh">工作</text>
</g>

<g data-s="p1_keep">
  <rect x="266" y="72" width="48" height="34" rx="17" class="fx-box"/>
  <text x="290" y="93" text-anchor="middle" class="fx-sub fx-accent-txt" data-lang="en">+Keep</text>
  <text x="290" y="93" text-anchor="middle" class="fx-sub fx-accent-txt" data-lang="zh">+保留</text>
  <rect x="266" y="184" width="48" height="34" rx="17" class="fx-box"/>
  <text x="290" y="205" text-anchor="middle" class="fx-sub" data-lang="en">Off</text>
  <text x="290" y="205" text-anchor="middle" class="fx-sub" data-lang="zh">关闭</text>
</g>

<g data-s="p1_test">
  <line x1="356" y1="106" x2="356" y2="184" class="fx-line" stroke-dasharray="3 3"/>
  <rect x="330" y="72" width="52" height="34" rx="6" class="fx-box"/>
  <text x="356" y="93" text-anchor="middle" class="fx-sub" data-lang="en">✓ Test</text>
  <text x="356" y="93" text-anchor="middle" class="fx-sub" data-lang="zh">✓ 测试</text>
  <rect x="330" y="184" width="52" height="34" rx="6" class="fx-box"/>
  <text x="356" y="205" text-anchor="middle" class="fx-sub" data-lang="en">✓ Test</text>
  <text x="356" y="205" text-anchor="middle" class="fx-sub" data-lang="zh">✓ 测试</text>
</g>

<g data-s="p2_work">
  <rect x="398" y="72" width="58" height="34" rx="6" class="fx-box"/>
  <text x="427" y="93" text-anchor="middle" class="fx-sub" data-lang="en">Work</text>
  <text x="427" y="93" text-anchor="middle" class="fx-sub" data-lang="zh">工作</text>
  <rect x="398" y="184" width="58" height="34" rx="6" class="fx-box"/>
  <text x="427" y="205" text-anchor="middle" class="fx-sub" data-lang="en">Work</text>
  <text x="427" y="205" text-anchor="middle" class="fx-sub" data-lang="zh">工作</text>
</g>

<g data-s="p2_keep">
  <rect x="472" y="72" width="48" height="34" rx="17" class="fx-box"/>
  <text x="496" y="93" text-anchor="middle" class="fx-sub fx-accent-txt" data-lang="en">+Keep</text>
  <text x="496" y="93" text-anchor="middle" class="fx-sub fx-accent-txt" data-lang="zh">+保留</text>
  <rect x="472" y="184" width="48" height="34" rx="17" class="fx-box"/>
  <text x="496" y="205" text-anchor="middle" class="fx-sub" data-lang="en">Off</text>
  <text x="496" y="205" text-anchor="middle" class="fx-sub" data-lang="zh">关闭</text>
</g>

<g data-s="p2_test">
  <line x1="562" y1="106" x2="562" y2="184" class="fx-line" stroke-dasharray="3 3"/>
  <rect x="536" y="72" width="52" height="34" rx="6" class="fx-box"/>
  <text x="562" y="93" text-anchor="middle" class="fx-sub" data-lang="en">✓ Test</text>
  <text x="562" y="93" text-anchor="middle" class="fx-sub" data-lang="zh">✓ 测试</text>
  <rect x="536" y="184" width="52" height="34" rx="6" class="fx-box"/>
  <text x="562" y="205" text-anchor="middle" class="fx-sub" data-lang="en">✓ Test</text>
  <text x="562" y="205" text-anchor="middle" class="fx-sub" data-lang="zh">✓ 测试</text>
</g>

<g data-s="p3_work">
  <rect x="602" y="72" width="42" height="34" rx="6" class="fx-box"/>
  <text x="623" y="93" text-anchor="middle" class="fx-sub" data-lang="en">Work</text>
  <text x="623" y="93" text-anchor="middle" class="fx-sub" data-lang="zh">工作</text>
  <rect x="602" y="184" width="42" height="34" rx="6" class="fx-box"/>
  <text x="623" y="205" text-anchor="middle" class="fx-sub" data-lang="en">Work</text>
  <text x="623" y="205" text-anchor="middle" class="fx-sub" data-lang="zh">工作</text>
</g>

<g data-s="p3_test">
  <line x1="674" y1="106" x2="674" y2="184" class="fx-line" stroke-dasharray="3 3"/>
  <rect x="652" y="72" width="44" height="34" rx="6" class="fx-box"/>
  <text x="674" y="93" text-anchor="middle" class="fx-sub" data-lang="en">✓ Test</text>
  <text x="674" y="93" text-anchor="middle" class="fx-sub" data-lang="zh">✓ 测</text>
  <rect x="652" y="184" width="44" height="34" rx="6" class="fx-box"/>
  <text x="674" y="205" text-anchor="middle" class="fx-sub" data-lang="en">✓ Test</text>
  <text x="674" y="205" text-anchor="middle" class="fx-sub" data-lang="zh">✓ 测</text>
</g>

<text x="459" y="143" text-anchor="middle" class="fx-sub" data-lang="en">interleaved held-out tests</text>
<text x="459" y="143" text-anchor="middle" class="fx-sub" data-lang="zh">跨周期交叉保留测试</text>

<g data-s="gain">
  <path d="M706 88 C722 88 722 132 736 132" class="fx-line" marker-end="url(#protocol-arrow)"/>
  <path d="M706 88 C722 88 722 132 736 132" class="fx-flow"/>
  <path d="M706 200 C722 200 722 148 736 148" class="fx-line" marker-end="url(#protocol-arrow)"/>
  <path d="M706 200 C722 200 722 148 736 148" class="fx-flow"/>
  <rect x="736" y="100" width="130" height="80" rx="10" class="fx-box"/>
  <text x="801" y="135" text-anchor="middle" class="fx-title fx-accent-txt" data-lang="en">Attributed gain</text>
  <text x="801" y="135" text-anchor="middle" class="fx-title fx-accent-txt" data-lang="zh">可归因增益</text>
  <text x="801" y="156" text-anchor="middle" class="fx-sub" data-lang="en">Updated − Control</text>
  <text x="801" y="156" text-anchor="middle" class="fx-sub" data-lang="zh">更新版 − 对照版</text>
</g>

<g data-s="card">
  <path d="M801 180 L801 248" class="fx-line" stroke-dasharray="3 3"/>
  <rect x="14" y="252" width="852" height="48" rx="10" class="fx-box"/>
  <text x="34" y="280" class="fx-title" data-lang="en">Evidence card</text>
  <text x="34" y="280" class="fx-title" data-lang="zh">证据卡片</text>
  <text x="235" y="280" text-anchor="middle" class="fx-sub" data-lang="en">What changed &amp; source</text>
  <text x="235" y="280" text-anchor="middle" class="fx-sub" data-lang="zh">改动部位与来源</text>
  <text x="435" y="280" text-anchor="middle" class="fx-sub" data-lang="en">Human help &amp; resets</text>
  <text x="435" y="280" text-anchor="middle" class="fx-sub" data-lang="zh">人工协助与重置成本</text>
  <text x="630" y="280" text-anchor="middle" class="fx-sub" data-lang="en">Later held-out results</text>
  <text x="630" y="280" text-anchor="middle" class="fx-sub" data-lang="zh">保留集配对结果</text>
  <text x="790" y="280" text-anchor="middle" class="fx-sub" data-lang="en">Prior skills kept</text>
  <text x="790" y="280" text-anchor="middle" class="fx-sub" data-lang="zh">旧技能保留核验</text>
</g>
</svg></div>'''


def render_framework(data):
    rows = []
    pre_pills = []
    post_pills = []
    for level in data['levels']:
        lid = esc(level['id'])
        pill = f'<button type="button" class="rail-pill" data-level="{lid}" aria-pressed="false"><b>{lid}</b>{bi(level["name"])}</button>'
        if level['id'] in ('L0', 'L1', 'L2'):
            pre_pills.append(pill)
        else:
            post_pills.append(pill)
        if level['id'] == 'L0':
            rows.append(f'<tr class="level-band"><th colspan="4">{bi(pair("L0–L2 · Pre-deployment fixed repertoire", "L0—L2 · 部署前固定的能力起点"))}</th></tr>')
        elif level['id'] == 'L3':
            rows.append(f'<tr class="level-band"><th colspan="4">{bi(pair("L3–L5 · Post-deployment retained learning and meta-improvement", "L3—L5 · 部署后持久学习与自我演化"))}</th></tr>')
        rows.append(f'''<tr data-level="{lid}"><th scope="row"><span class="level-id">{lid}</span><span class="level-name">{bi(level['name'])}</span></th>
<td><strong>{bi(level['lead'])}</strong><p>{bi(level['description'])}</p></td><td>{bi(level['distinction'])}</td><td>{bi(level['evidence'])}<div class="source-links">{links(level['works'])}</div></td></tr>''')

    rail_html = f'''<div class="level-rail" role="group" aria-label="Jump to level" data-aria-label-en="Jump to level" data-aria-label-zh="快速定位等级">
<div class="rail-band rail-pre">{''.join(pre_pills)}</div>
<div class="rail-frontier">{bi(pair('Deployment frontier', '部署后学习分界'))}</div>
<div class="rail-band rail-post">{''.join(post_pills)}</div>
</div>'''

    audit = data['audit']
    verdicts = audit['verdicts']
    total_audit = max(1, verdicts['full'] + verdicts['provisional'] + verdicts['candidate'] + verdicts['fail'])
    full_pct = f"{verdicts['full'] / total_audit * 100:.1f}%"
    cand_pct = f"{verdicts['candidate'] / total_audit * 100:.1f}%"
    fail_pct = f"{verdicts['fail'] / total_audit * 100:.1f}%"
    annotations = audit['annotations']

    bars_html = f'''<div class="audit-bars">
<div class="audit-bar-row"><span class="audit-bar-label">{bi(pair('Full L3 protocol pass', '完整通过 L3 协议'))}</span><div class="audit-bar-track"><span class="audit-bar-fill is-accent" data-width="{full_pct}"></span></div><span class="audit-bar-val">{verdicts['full']} / {total_audit}</span></div>
<div class="audit-bar-row"><span class="audit-bar-label">{bi(pair('Candidate evidence (L3 cand.)', '候选证据（L3 候选）'))}</span><div class="audit-bar-track"><span class="audit-bar-fill" data-width="{cand_pct}"></span></div><span class="audit-bar-val">{verdicts['candidate']} / {total_audit}</span></div>
<div class="audit-bar-row"><span class="audit-bar-label">{bi(pair('Fails autonomous-source check', '未满足自主经验来源要求'))}</span><div class="audit-bar-track"><span class="audit-bar-fill is-muted" data-width="{fail_pct}"></span></div><span class="audit-bar-val">{verdicts['fail']} / {total_audit}</span></div>
</div>'''

    return f'''<section class="sec shell" id="framework">
{section_head('01', pair('Six levels of embodied intelligence', '具身智能六级框架'), pair('Classifying how deployed systems acquire and retain capability, alongside initial task breadth.', '刻画已部署系统如何获得并保留能力，并与初始任务广度并行报告。'))}
{rail_html}
<div class="table-wrap framework-wrap" tabindex="0" role="region" aria-label="Six-level framework table" data-aria-label-en="Six-level framework table" data-aria-label-zh="六级框架比较表"><table class="level-table"><caption class="visually-hidden">{bi(pair('Levels of Embodied Intelligence six-level comparison.', '具身智能六级框架比较表。'))}</caption><colgroup><col style="width:15%"><col style="width:28%"><col style="width:27%"><col style="width:30%"></colgroup><thead><tr><th>{bi(pair('Level', '等级'))}</th><th>{bi(pair('What the system does', '系统能做什么'))}</th><th>{bi(pair('What distinguishes it', '关键区别'))}</th><th>{bi(pair('Examples and evidence', '代表工作与证据'))}</th></tr></thead><tbody>{''.join(rows)}</tbody></table></div>
<figure class="paper-figure is-white"><img src="media/l3-candidates.png" width="1536" height="1024" loading="lazy" decoding="async" alt="Landscape of current embodied systems across L0–L5, showing L3 Candidates plateau and no full L3 pass." data-alt-en="Landscape of current embodied systems across L0–L5, showing L3 Candidates plateau and no full L3 pass." data-alt-zh="当前具身系统在 L0—L5 六级框架中的分布图：23 个审计系统停留在 L3 候选高地，尚无完整通过 L3 的系统。"><figcaption>{bi(pair('Current landscape: deployed generalists cluster at L2, while 23 audited systems sit on the L3 Candidates plateau with 0 passing full L3.', '当前分布：主流通用模型集中在 L2，23 项审计系统处于 L3 候选高地，尚无系统完整通过 L3 检验。'))}</figcaption></figure>
{bars_html}
<details class="evidence-details" id="evidence-status"><summary>{bi(pair('Audit details & evidence ledger (24 systems)', '审计细则与证据台账（24 项系统）'))}</summary><div class="evidence-content"><p>{bi(audit['scope'])}</p><p class="audit-counts" data-lang="en">{verdicts['full']} full pass / {verdicts['candidate']} candidate evidence / {verdicts['fail']} fails audit condition</p><p class="audit-counts" data-lang="zh">完整通过 {verdicts['full']} ／ 候选证据 {verdicts['candidate']} ／ 未通过审计条件 {verdicts['fail']}</p><dl class="annotation-list"><div><dt>L1.5</dt><dd>{bi(annotations['l15'])}</dd></div><div><dt>L3 cand.</dt><dd>{bi(annotations['candidate'])}</dd></div><div><dt>Prototype</dt><dd>{bi(annotations['prototype'])}</dd></div></dl><p class="metadata-note">{bi(pair('Audit cutoff:', '审计截止日：'))} <time data-audit-cutoff datetime="{audit['cutoff']}">{audit['cutoff']}</time> · <a href="data/audit_decisions.csv">{bi(pair('Inspect the evidence ledger', '查看证据记录'))}</a></p></div></details>
{render_protocol_diagram()}
</section>'''


def render_routes(data):
    groups = data.get('technical_groups', [])
    counts = {g['id']: 0 for g in groups}
    for r in data['technical_routes']:
        counts[r.get('group', 'substrate')] = counts.get(r.get('group', 'substrate'), 0) + 1

    total_routes = len(data['technical_routes'])
    filter_buttons = [f'<button type="button" class="btn btn-ghost btn-sm" data-filter-group="all" aria-pressed="true">{bi(pair(f"All ({total_routes})", f"全部 ({total_routes})"))}</button>']
    for g in groups:
        gid = g['id']
        filter_buttons.append(
            f'<button type="button" class="btn btn-ghost btn-sm" data-filter-group="{esc(gid)}" aria-pressed="false">{bi(g["title"])} ({counts.get(gid, 0)})</button>'
        )

    routes = []
    for number, route in enumerate(data['technical_routes'], 1):
        gid = route.get('group', 'substrate')
        routes.append(f'''<details class="route" data-group="{esc(gid)}"><summary><span class="route-number">{number:02}</span><span><span class="route-title">{bi(route['title'])}</span><span class="route-question">{bi(route['question'])}</span></span><span class="details-chevron" aria-hidden="true">+</span></summary><div class="route-body"><p>{bi(route['summary'])}</p><dl><dt>{bi(pair('When it is useful', '适用条件'))}</dt><dd>{bi(route['use_when'])}</dd><dt>{bi(pair('An open question', '还需要解决什么'))}</dt><dd>{bi(route['open_question'])}</dd></dl><div class="source-links">{links(route['works'])}</div></div></details>''')

    wm_rows = ''.join(
        f'''<tr><th scope="row"><a href="{esc(row['url'])}" target="_blank" rel="noopener">{esc(row['name'])}</a></th><td>{bi(row['prediction'])}</td><td>{bi(row['control'])}</td><td>{bi(row['setting'])}</td></tr>'''
        for row in data['world_models']
    )

    return f'''<section class="sec shell" id="technical-map">
{section_head('02', pair('Technical architecture', '技术架构与路线'), pair('Four regions separating execution and sensing from producing, verifying, and keeping updates.', '将执行与感知底座同“产生—验证—保留更新”三个学习闭环阶段分开组织。'))}
<figure class="paper-figure is-white"><img src="media/technical-loop.png" width="1280" height="492" loading="lazy" decoding="async" alt="The embodied stack and the learning loop across execution/sensing and producing, verifying, and keeping updates." data-alt-en="The embodied stack and the learning loop across execution/sensing and producing, verifying, and keeping updates." data-alt-zh="具身技术栈与学习闭环：执行与感知底座，以及产生、验证、保留更新三阶段。"><figcaption>{bi(pair('The embodied stack and learning loop: execution and sensing (left) paired with producing, verifying, and keeping updates across 11 core areas.', '具身技术栈与学习闭环：左侧为执行与感知底座，右侧围绕“产生—验证—保留更新”串联 11 个核心方向。'))}</figcaption></figure>
<div class="route-filter"><div class="route-filter-pills" role="group" aria-label="Filter technical routes" data-aria-label-en="Filter technical routes" data-aria-label-zh="按模块筛选技术路线">{''.join(filter_buttons)}</div></div>
<div class="route-grid">{''.join(routes)}</div>
<details class="method-details world-models-details" id="world-models"><summary>{bi(pair('Compare how world models enter robot control (4 systems)', '对比四类世界模型如何进入控制'))}</summary><div class="wm-content"><div class="table-wrap" tabindex="0" role="region" aria-label="World-model mechanism comparison" data-aria-label-en="World-model mechanism comparison" data-aria-label-zh="世界模型机制比较"><table class="world-model-table"><colgroup><col style="width:16%"><col style="width:24%"><col style="width:36%"><col style="width:24%"></colgroup><thead><tr><th>{bi(pair('System', '系统'))}</th><th>{bi(pair('Predictive signal', '预测信号'))}</th><th>{bi(pair('Use in control', '怎样进入控制'))}</th><th>{bi(pair('Training and evaluation', '训练与实验设置'))}</th></tr></thead><tbody>{wm_rows}</tbody></table></div></div></details>
</section>'''


def render_case(data):
    loops = data.get('roadmap_loops', [])
    loop_cards = ''.join(
        f'''<article class="roadmap-card"><span class="roadmap-step-tag">{esc(lp['from'])} → {esc(lp['to'])}</span><h3>{bi(lp['name'])}: {bi(lp['goal'])}</h3><p>{bi(lp['test'])}</p></article>'''
        for lp in loops
    )
    roadmap_svg = f'''<div class="fx-card">
<div class="fx-head"><h3>{bi(pair('Three learning loops & cross-body transfer', '从经验闭环到跨本体迁移'))}</h3>
<div class="fx-controls"><button type="button" class="btn btn-ghost btn-sm fx-play-toggle" aria-pressed="true">{bi(pair('Pause loop', '暂停演示'))}</button></div></div>
<svg id="roadmap-svg" class="loei-fx" viewBox="0 0 880 198" role="img" aria-labelledby="roadmap-svg-title roadmap-svg-desc" data-seq="l2l3 l2l3_arc l3l4 l3l4_arc l4l5 tegi">
<title id="roadmap-svg-title">{esc('Three escalating learning loops and cross-body transfer')}</title>
<desc id="roadmap-svg-desc">{esc('Experience loop (L2 to L3), Memory loop (L3 to L4), Learner loop (L4 to L5), and cross-body TEGI evaluation.')}</desc>
<defs>
  <marker id="roadmap-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1,2 L8,5 L1,8 z" fill="currentColor"/></marker>
</defs>

<g class="loop-node" data-s="l2l3" data-roadmap-loop="l2l3" role="button" tabindex="0" aria-label="Experience loop L2 to L3">
  <circle cx="130" cy="99" r="74" class="orbit-ring"/>
  <circle cx="130" cy="99" r="62" class="fx-box"/>
  <text x="130" y="76" text-anchor="middle" class="fx-sub fx-accent-txt">L2 → L3</text>
  <text x="130" y="98" text-anchor="middle" class="fx-title" data-lang="en">Experience loop</text>
  <text x="130" y="98" text-anchor="middle" class="fx-title" data-lang="zh">经验闭环</text>
  <text x="130" y="118" text-anchor="middle" class="fx-sub" data-lang="en">Retained repair</text>
  <text x="130" y="118" text-anchor="middle" class="fx-sub" data-lang="zh">配对验证持久修复</text>
</g>

<g data-s="l2l3_arc">
  <path d="M210 99 L288 99" class="fx-line" marker-end="url(#roadmap-arrow)"/>
  <path d="M210 99 L288 99" class="fx-flow"/>
</g>

<g class="loop-node" data-s="l3l4" data-roadmap-loop="l3l4" role="button" tabindex="0" aria-label="Memory loop L3 to L4">
  <circle cx="370" cy="99" r="74" class="orbit-ring"/>
  <circle cx="370" cy="99" r="62" class="fx-box"/>
  <text x="370" y="76" text-anchor="middle" class="fx-sub fx-accent-txt">L3 → L4</text>
  <text x="370" y="98" text-anchor="middle" class="fx-title" data-lang="en">Memory loop</text>
  <text x="370" y="98" text-anchor="middle" class="fx-title" data-lang="zh">记忆闭环</text>
  <text x="370" y="118" text-anchor="middle" class="fx-sub" data-lang="en">Grow &amp; retain skills</text>
  <text x="370" y="118" text-anchor="middle" class="fx-sub" data-lang="zh">自选扩技不遗忘</text>
</g>

<g data-s="l3l4_arc">
  <path d="M450 99 L528 99" class="fx-line" marker-end="url(#roadmap-arrow)"/>
  <path d="M450 99 L528 99" class="fx-flow"/>
</g>

<g class="loop-node" data-s="l4l5" data-roadmap-loop="l4l5" role="button" tabindex="0" aria-label="Learner loop L4 to L5">
  <circle cx="610" cy="99" r="74" class="orbit-ring"/>
  <circle cx="610" cy="99" r="62" class="fx-box"/>
  <text x="610" y="76" text-anchor="middle" class="fx-sub fx-accent-txt">L4 → L5</text>
  <text x="610" y="98" text-anchor="middle" class="fx-title" data-lang="en">Learner loop</text>
  <text x="610" y="98" text-anchor="middle" class="fx-title" data-lang="zh">学习器闭环</text>
  <text x="610" y="118" text-anchor="middle" class="fx-sub" data-lang="en">Better future learning</text>
  <text x="610" y="118" text-anchor="middle" class="fx-sub" data-lang="zh">改进新学习者效率</text>
</g>

<g class="loop-node" data-s="tegi" data-roadmap-loop="tegi" role="button" tabindex="0" aria-label="Cross-body TEGI transfer">
  <path d="M688 99 L724 99" class="fx-line" stroke-dasharray="4 4" marker-end="url(#roadmap-arrow)"/>
  <path d="M688 99 L724 99" class="fx-flow"/>
  <rect x="730" y="57" width="136" height="84" rx="12" class="fx-box"/>
  <text x="798" y="81" text-anchor="middle" class="fx-sub fx-accent-txt">TEGI</text>
  <text x="798" y="102" text-anchor="middle" class="fx-title" data-lang="en">Across bodies</text>
  <text x="798" y="102" text-anchor="middle" class="fx-title" data-lang="zh">跨本体迁移</text>
  <text x="798" y="122" text-anchor="middle" class="fx-sub" data-lang="en">Carry gains cleanly</text>
  <text x="798" y="122" text-anchor="middle" class="fx-sub" data-lang="zh">新本体数据与复测</text>
</g>
</svg></div>'''

    case = data['case']
    step_loops = ['l2l3', 'l2l3', 'l3l4', 'l4l5', 'tegi']
    steps = ''.join(
        f'''<li><details name="workbench-step" data-loop="{step_loops[i] if i < len(step_loops) else 'l2l3'}"{' open' if i == 0 else ''}><summary><span class="case-number">{i+1:02}</span><span>{bi(step['title'])}</span><span class="details-chevron" aria-hidden="true">+</span></summary><p>{bi(step['text'])}</p></details></li>'''
        for i, step in enumerate(case['steps'])
    )
    return f'''<section class="sec shell" id="workbench">{section_head('04', pair('Roadmap toward self-evolution', '迈向自进化的演进路线'), pair('Three escalating loops—Experience, Memory, and Learner—plus cross-body continuity (TEGI).', '通过经验闭环、记忆闭环、学习器闭环逐级演进，并延伸至跨本体迁移（TEGI）。'))}
{roadmap_svg}
<div class="roadmap-cards">{loop_cards}</div>
<details class="method-details workbench-case-details"><summary>{bi(pair('Worked example: tracing a recurring workbench failure across L2–L5', '说明性案例：沿 L2—L5 追踪一次工作台重复故障'))}</summary><div class="case-layout"><div class="case-intro"><span class="badge">{bi(case['label'])}</span><h3>{bi(case['title'])}</h3><p>{bi(case['intro'])}</p></div><ol class="case-flow">{steps}</ol></div></details></section>'''


def landscape_payloads():
    folder = PAGE / 'data/landscape'
    rows = [{key: int(value) for key, value in row.items()} for row in csv.DictReader((folder / 'annual_union.csv').open())]
    palette = json.loads((folder / 'chart_tokens.json').read_text())
    annual = {'rows': rows, 'palette': palette}
    topics = {'counts': json.loads((folder / 'counts.json').read_text()), 'topics': json.loads((folder / 'topics.json').read_text()), 'palette': palette}
    return annual, topics


def render_landscape(annual, topics):
    rows_list = annual['rows']
    sample_size = topics['counts']['sample_size']
    narrow_total = sum(r['physical_robot_subset'] for r in rows_list)
    years = ''.join(f'<tr><th scope="row">{r["year"]}</th><td>{r["six_query_union"]:,}</td><td>{r["physical_robot_subset"]:,}</td></tr>' for r in rows_list)
    nodes = ''.join(f'<tr><th scope="row">{bi(pair(n["label"].replace(" terms", ""), n["label_cn"].replace("部分用语", "").replace("用语", "")))}</th><td>{n["count"]:,}</td></tr>' for n in topics['counts']['nodes'])
    return f'''<section class="sec shell" id="research-landscape">{section_head('03', pair('Research trends', '研究趋势'), pair(f'{sample_size:,} broad arXiv candidates ({narrow_total:,} physical-robot narrow subset), 2010–2026*.', f'2010—2026* 年 {sample_size:,} 篇广义 arXiv 候选论文与 {narrow_total:,} 篇物理机器人子集。'))}
<section class="landscape-panel" id="annual-landscape"><h3>{bi(pair('Annual arXiv literature growth', '年度论文增长趋势'))}</h3><div class="landscape-chart"></div><details class="data-fallback"><summary>{bi(pair('Annual values table', '逐年统计表'))}</summary><div class="table-wrap"><table><thead><tr><th>{bi(pair('Year', '年份'))}</th><th>{bi(pair('Broad scope', '广义具身'))}</th><th>{bi(pair('Narrow scope', '狭义具身'))}</th></tr></thead><tbody>{years}</tbody></table></div></details></section>
<section class="landscape-panel" id="topic-landscape"><h3>{bi(pair('Topic co-mentions', '研究方向共现关系'))}</h3><div class="landscape-chart"></div><details class="data-fallback"><summary>{bi(pair('Topic counts table', '方向计数表'))}</summary><div class="table-wrap"><table><thead><tr><th>{bi(pair('Topic group', '方向'))}</th><th>{bi(pair('Count', '数量'))}</th></tr></thead><tbody>{nodes}</tbody></table></div></details></section>
<details class="method-details"><summary>{bi(pair('Data & methodology', '数据口径与方法'))}</summary><p>{bi(pair(f'These are keyword-selected arXiv candidates, not a census or complete classification of the field. Broad scope covers physical, virtual, and general-agent candidates ({sample_size:,} records, 2010–2026); narrow scope covers its physical-robot subset ({narrow_total:,} records; 848 in 2023 rising to 2,208 in 2025, and 4,943 in partial 2026 out of 8,013 broad). Records are counted by first-version year. Watermark: 1 December 2026.', f'来自按标题与摘要检索的 arXiv 候选集，并非全领域普查。广义样本涵盖物理、虚拟及通用智能体相关候选（{sample_size:,} 篇，2010—2026），狭义样本为其物理机器人子集（{narrow_total:,} 篇；由 2023 年 848 篇升至 2025 年 2,208 篇，截至 2026 年 12 月 1 日达 4,943 / 广义 8,013 篇）。按首版年份计数；数据库水位 2026 年 12 月 1 日。'))}</p><p>{bi(pair('Co-mentions show the union of each group’s two strongest eligible overlaps (22 links). Dexterity–manipulation is omitted because its matching rules overlap by definition.', '共现图展示各方向两条最强合格共现边的并集（22 条连线）；灵巧操作与操作一对因检索规则包含而省略。'))}</p><div class="source-links"><a href="data/landscape/queries.json">{bi(pair('Exact queries', '完整检索式'))}</a><a href="data/landscape/README.md">{bi(pair('Data and methods', '数据与方法'))}</a></div></details></section>'''


def render_collection_notes():
    return f'''<section class="sec shell collection-notes" id="data-notes"><details class="method-details"><summary>{bi(pair('Dates, sources, and comparison settings', '关于日期、来源与比较设置'))}</summary><p>{bi(pair('The paper version, audit cutoff, literature-sample watermark, and benchmark-entry dates describe separate snapshots. Collection metadata below is retained from the benchmark dataset; some records were entered later or have no result date recorded. It is not a claim that every result was rechecked on that date.', '论文版本、审计截止日、论文样本元数据水位、基准结果日期，分别对应不同快照。下方保留基准数据集原有的集合日期；部分条目后来录入，或未记录结果日期。该日期不表示所有结果都已在当天重新核实。'))}</p><p>{bi(pair('Collection metadata:', '集合日期：'))} <time data-benchmark-snapshot datetime="2026-10-20">2026-10-20</time>. {bi(pair('Entry order follows the curated records. Compare scores only when tasks, observations, training/adaptation, timing, and budgets are compatible; the first listed result need not be the latest or the best under another protocol.', '条目顺序沿用已整理记录。只有任务、观测、训练或适应方式、时序与预算兼容时，分数才适合比较；首列结果不保证是最新结果，也不代表另一协议下的最优。'))}</p><div class="source-links"><a href="data/systems.csv">{bi(pair('System registry', '系统登记'))}</a><a href="data/audit_decisions.csv">{bi(pair('Audit evidence', '审计证据'))}</a><a href="data/leaderboard.json">{bi(pair('Benchmark source records', '基准来源记录'))}</a></div></details></section>'''


def render_contribute():
    actions = [
        (f'{REPOSITORY}/issues/new?template=new_resource.yml', pair('Suggest a resource', '推荐研究与资源')),
        (f'{REPOSITORY}/issues/new?template=correction.yml', pair('Correct a record', '纠正记录或分数')),
        (f'{REPOSITORY}/issues/new?template=classification.yml', pair('Discuss a placement', '讨论分级落点')),
        (f'{REPOSITORY}/blob/main/CONTRIBUTING.md', pair('Contribution guide', '贡献指南')),
        (f'{REPOSITORY}/pulls', pair('Pull requests', '提交 PR')),
    ]
    links_html = ''.join(
        f'<a class="btn btn-ghost btn-sm" href="{url}" target="_blank" rel="noopener">{bi(label)} <span aria-hidden="true">↗</span></a>'
        for url, label in actions
    )
    return f'''<section class="sec shell contribution-strip" id="contribute">
<div class="contrib-bar"><h3>{bi(pair('Contribute to the registry', '参与维护数据与榜单'))}</h3><div class="contrib-actions">{links_html}</div></div>
</section>'''


def render_cite(data):
    cite = data.get('citation', {})
    paper = data['paper']
    authors = cite.get('authors', [])
    affs = cite.get('affiliations', [])
    author_html = ', '.join(
        f'<span class="author-chip">{("<a class=\"author-link\" href=\"" + esc(a["url"]) + "\" target=\"_blank\" rel=\"noopener\">" + esc(a["name"]) + "</a>") if a.get("url") else esc(a["name"])}<sup>{esc(",".join(a["affs"]))}</sup></span>'
        for a in authors
    )
    aff_html = ' &nbsp;·&nbsp; '.join(f'<span><sup>{i}</sup> {esc(inst)}</span>' for i, inst in enumerate(affs, 1))
    arxiv_id = cite.get('arxiv_id', paper.get('arxiv_id', '2612.05701'))
    arxiv_url = cite.get('arxiv_url', paper.get('arxiv', f'https://arxiv.org/abs/{arxiv_id}'))
    arxiv_pdf = cite.get('arxiv_pdf', paper.get('arxiv_pdf', f'https://arxiv.org/pdf/{arxiv_id}'))
    bibtex = esc(cite.get('bibtex', ''))
    return f'''<section class="sec shell cite-section" id="cite">
<div class="cite-card">
{section_head('07', pair('Authors & citation', '作者与引用'))}
<div class="cite-links"><a class="btn btn-primary btn-sm" href="{esc(arxiv_url)}" target="_blank" rel="noopener">arXiv:{esc(arxiv_id)} <span aria-hidden="true">↗</span></a><a class="btn btn-ghost btn-sm" href="{esc(arxiv_pdf)}" target="_blank" rel="noopener">{bi(pair('arXiv PDF', 'arXiv PDF'))} <span aria-hidden="true">↗</span></a><a class="btn btn-ghost btn-sm" href="{REPOSITORY}" target="_blank" rel="noopener">GitHub <span aria-hidden="true">↗</span></a></div>
<div class="authors-block">
<p class="authors-list">{author_html}</p>
<p class="affiliations-list">{aff_html} &nbsp;·&nbsp; <sup>‡</sup> {bi(pair('Project lead', '项目负责人'))} &nbsp;·&nbsp; <sup>†</sup> {bi(pair('Corresponding author', '通讯作者'))}</p>
</div>
<div class="bibtex-box">
<div class="bibtex-head"><h3>BibTeX</h3><button type="button" class="btn btn-ghost btn-sm" id="copy-bibtex-btn">{bi(pair('Copy BibTeX', '复制 BibTeX'))}</button></div>
<pre id="loei-bibtex">{bibtex}</pre>
</div>
</div>
</section>'''


def main():
    data = json.loads((PAGE / 'data/paper.json').read_text())
    annual, topics = landscape_payloads()
    index = (PAGE / 'index.html').read_text()
    content = '\n'.join([render_hero(data), render_news(data), render_video(), render_framework(data), render_routes(data), render_landscape(annual, topics), render_case(data)])
    replacement = '<main id="main-content">\n<!-- loei:paper:start -->\n' + content + '\n<!-- loei:paper:end -->\n<section class="sec shell" id="leaderboard">'
    index, count = re.subn(r'<main id="main-content">.*?<section class="sec shell" id="leaderboard">', lambda _: replacement, index, count=1, flags=re.S)
    assert count == 1
    index = re.sub(r'(<section class="sec shell" id="leaderboard">).*?(?=<div class="lb-toolbar">)', lambda m: m[1] + section_head('05', pair('Benchmark explorer', '基准榜单'), pair('44 benchmarks with source links. Open any benchmark for per-protocol entries.', '44 个基准，均附原始来源与评测记录，点击任意条目查看详情。')) + '\n', index, count=1, flags=re.S)
    index = index.replace('<span data-lang="en">SOTA Model</span><span data-lang="zh">SOTA 模型</span>', bi(pair('Reported model', '报告模型')))
    index = index.replace('<span data-lang="en">Score</span><span data-lang="zh">分数</span>', bi(pair('Reported score / source', '报告分数 / 来源')))
    notes = render_collection_notes()
    if '<section class="cta shell">' in index:
        index = re.sub(r'<section class="cta shell">.*?</section>', lambda _: notes, index, count=1, flags=re.S)
    elif '<section class="sec shell collection-notes" id="data-notes">' in index:
        index = re.sub(r'<section class="sec shell collection-notes" id="data-notes">.*?</section>', lambda _: notes, index, count=1, flags=re.S)
    else:
        raise AssertionError('Missing collection notes insertion point')
    cite_html = render_contribute() + '\n' + render_cite(data)
    cite_pattern = r'<!-- loei:cite:start -->.*?<!-- loei:cite:end -->'
    cite_block = f'<!-- loei:cite:start -->\n{cite_html}\n<!-- loei:cite:end -->'
    if re.search(cite_pattern, index, re.S):
        index = re.sub(cite_pattern, lambda _: cite_block, index, count=1, flags=re.S)
    else:
        index = index.replace('</main>', cite_block + '\n</main>', 1)

    title = data['paper']['title']
    index = re.sub(r'<title .*?</title>', lambda _: f'<title data-title-en="{esc(title["en"])}" data-title-zh="{esc(title["zh"])}">{esc(title["en"])}</title>', index, count=1)
    descriptions = pair('Levels of Embodied Intelligence (arXiv:2612.05701): a six-level vision, evaluation protocol, roadmap, and benchmark map toward self-evolving robots.', '具身智能分级（arXiv:2612.05701）：面向自进化机器人的六级框架、配对归因协议、路线图与来源可查基准地图。')
    index = re.sub(r'<meta name="description"[^>]*>', lambda _: f'<meta name="description" content="{esc(descriptions["en"])}" data-description-en="{esc(descriptions["en"])}" data-description-zh="{esc(descriptions["zh"])}">', index, count=1)
    index = re.sub(r'<meta property="og:title"[^>]*>', lambda _: f'<meta property="og:title" content="{esc(title["en"])}">', index, count=1)
    if not re.search(r'href="landscape\.css(?:\?[^\"]*)?"', index):
        index = re.sub(r'(<link rel="stylesheet" href="survey\.css(?:\?[^\"]*)?">)', r'\1<link rel="stylesheet" href="landscape.css">', index, count=1)
    if not re.search(r'src="landscape\.js(?:\?[^\"]*)?"', index):
        index = re.sub(r'(<script src="survey\.js(?:\?[^\"]*)?" defer></script>)', r'\1<script src="landscape.js" defer></script>', index, count=1)
    if not re.search(r'src="loei-motion\.js(?:\?[^\"]*)?"', index):
        index = re.sub(r'(<script src="landscape\.js(?:\?[^\"]*)?" defer></script>)', r'\1<script src="loei-motion.js" defer></script>', index, count=1)
    if 'hls-1.5.20.light.min.js' not in index:
        index = re.sub(r'(<script src="loei-motion\.js(?:\?[^\"]*)?" defer></script>)', r'<script src="../../assets/vendor/hls-1.5.20.light.min.js" defer></script>\1', index, count=1)
    if 'assets/ambient-scene.css' not in index:
        index = index.replace('</head>', '<link rel="stylesheet" href="../../assets/ambient-scene.css?v=1"></head>')
    if 'assets/ambient-scene.js' not in index:
        index = index.replace('</head>', '<script src="../../assets/vendor/three-0.181.0.min.js" defer></script><script src="../../assets/ambient-scene.js?v=1" defer></script></head>')
    # Existing browser tabs must not keep a previous paper revision's UI code.
    revision = 'paper-' + data['paper']['version'].removeprefix('v') + '-motion-11'
    for asset in ('survey.css', 'survey.js', 'landscape.css', 'landscape.js', 'loei-motion.js'):
        index = re.sub(r'((?:href|src)=")' + re.escape(asset) + r'(?:\?[^\"]*)?"', lambda m: m[1] + asset + '?v=' + revision + '"', index)
    payloads = {'paper-data': data, 'loei-annual-data': annual, 'loei-topics-data': topics}
    for identifier, payload in payloads.items():
        encoded = json.dumps(payload, ensure_ascii=False, separators=(',', ':')).replace('<', '\u003c')
        block = f'<script type="application/json" id="{identifier}">{encoded}</script>'
        pattern = rf'<script type="application/json" id="{identifier}">.*?</script>'
        if re.search(pattern, index, re.S):
            index = re.sub(pattern, lambda _: block, index, count=1, flags=re.S)
        else:
            index = index.replace('</body>', block + '\n</body>')
    (PAGE / 'index.html').write_text(index)
    print(f'LoEI reading guide: {data["paper"]["version"]} (arXiv:{data["paper"].get("arxiv_id","")}), {len(data["levels"])} levels, {len(data["technical_routes"])} routes, animated figures')


if __name__ == '__main__':
    main()
