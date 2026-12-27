const $=s=>document.querySelector(s), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const monthOrder = [...new Set(works.map(work => work.period))].reverse();
const periodLabel = period => period.slice(0, 4) + ' 年 ' + Number(period.slice(5)) + ' 月';
const contentTypes = ['视频', '图文', '直播', '策划'];
for (const work of works) {
  const sources = work.links.map(url => workMetadata[url]).filter(Boolean);
  const videoRows = [...videoRowsFor(work), ...shortVideosFor(work), ...douyinFor(work)];
  const articleRows = articlesFor(work);
  const description = work.title + ' ' + work.credit;
  const types = [];
  if (work.credit === '直播' || liveFor(work).length) {
    types.push('直播');
  } else {
    if (videoRows.length || sources.some(source => source.kind === 'video') ||
        work.links.some(url => url.includes('/video/')) || /视频|配音|拍摄|分镜/.test(description)) types.push('视频');
    if (articleRows.length || sources.some(source => source.kind === 'article') ||
        work.links.some(url => /\/(opus|read)\//.test(url)) || /图文|公众号|文章/.test(description)) types.push('图文');
    if (!types.length || /提案|策划案|采访问题|周年问题/.test(description)) types.push('策划');
  }
  work.types = types;
  work.searchText = [work.title, work.credit, ...types, ...[...sources, ...videoRows, ...articleRows].map(row => row.title)]
    .filter(Boolean).join(' ').normalize('NFKC').toLowerCase();
}
const selected = [
  { id: 37, titlePhrases: ['8.0|我通关了，', '但我好像只玩了三分之一？', '《红色沙漠》评测 【UCG】'] },
  { personalUrl: 'https://www.bilibili.com/video/BV1WJJpzqETV/', cover: 'covers/BV1WJJpzqETV.jpg' },
  { id: 47, title: '新月的回忆珍藏于此!《新月同行美术设定集》' },
  { id: 64, title: '不出正作的《恶魔城》，日子居然越来越好了？' },
  { id: 55, title: '《刺客信条：黑旗 记忆重置》制作人采访' },
  { id: 75, title: '《游戏机实用技术》开箱' }
];
const number=n=>Number(n).toLocaleString('zh-CN');
function sourceFor(w){return w.links.map(url=>workMetadata[url]).find(m=>m?.status==='ok'&&m.kind==='video')||w.links.map(url=>workMetadata[url]).find(m=>m?.status==='ok')}
function videoRowsFor(work) {
  return videoSheetData.rows.filter(row => row.workIds.includes(work.id));
}

function sourcePanel(label, preview, body, extraClass = '') {
  return `<details class="source-data ${extraClass}">
    <summary>
      <span>${esc(label)}</span>
      <span class="source-preview">${esc(preview)}</span>
      <i class="toggle-mark" aria-hidden="true"></i>
    </summary>
    <div class="source-body">${body}</div>
  </details>`;
}

function publicationHeading(work, title) {
  const normalize = text => text.normalize('NFKC').replace(/\s+/g, '');
  const displayed = selected.find(item => item.id === work.id)?.title || work.title;
  return title && normalize(title) !== normalize(displayed) ? `<h4>${esc(title)}</h4>` : '';
}

function platformTable(rows, columns) {
  const header = columns.map(([, label]) => `<th scope="col">${label}</th>`).join('');
  const body = rows.map(({name, stats, viewNote}) => {
    const cells = columns.map(([key]) => {
      const fallback = key === 'view' && viewNote ? esc(viewNote) : '—';
      return `<td>${stats[key] == null ? fallback : number(stats[key])}</td>`;
    }).join('');
    return `<tr><th scope="row">${esc(name)}</th>${cells}</tr>`;
  }).join('');
  return `<div class="platform-table-wrap"><table class="platform-table">
    <thead><tr><th scope="col">平台</th>${header}</tr></thead><tbody>${body}</tbody>
  </table></div>`;
}

function videoSheetPanel(work) {
  return videoRowsFor(work).map(row => {
    const metrics = [['view','播放'], ['reply','评论'], ['share','分享或转发'], ['impressions','展示'], ['interactions','互动']];
    const columns = metrics.filter(([key]) => row.platforms.some(platform => platform.stats[key] != null));
    const plays = row.platforms.find(p => p.name === 'B站')?.stats.view;
    return sourcePanel('视频平台数据', plays == null ? '' : `B站 ${number(plays)} 播放`, `
      ${publicationHeading(work, row.title)}
      ${platformTable(row.platforms, columns)}
      <p class="data-time">发布于 ${esc(row.publishedDate)}。来源为《${esc(videoSheetData.source)}》${esc(videoSheetData.sheet)}第 ${row.row} 行。破折号表示未提供。${row.workIds.length > 1 ? '两条工作记录共用本视频数据，汇总只计一次。' : ''}</p>`, 'shortvideo-section');
  }).join('');
}

function articleFirst(work, type) {
  return type === '图文' || (work.types.includes('图文') && !work.types.includes('视频'));
}

function shortStats(work, type, platform) {
  const kind = articleFirst(work, type) ? 'article' : type === '视频' ? 'video' : '';
  const source = kind ? work.links.map(url => workMetadata[url]).find(item => item?.status === 'ok' && item.kind === kind) : sourceFor(work);
  const rows = articlesFor(work);
  if (kind === 'article' && rows.length) {
    if (platform !== 'bilibili') return number(articleReads(rows)) + ' 跨平台阅读';
    if (source?.stats?.view == null) {
      const reads = rows.flatMap(row => row.platforms).filter(p => p.name === 'B站' && p.read != null);
      if (reads.length) return number(reads.reduce((sum, p) => sum + p.read, 0)) + ' B站阅读';
    }
  }
  if (source) {
    const {view, like} = source.stats || {};
    return [view != null ? number(view) + (source.kind === 'video' ? ' B站播放' : ' B站阅读') : source.readLabel,
      like != null ? number(like) + ' 赞' : null].filter(Boolean).join(' · ');
  }
  if (kind !== 'article') {
    const plays = videoRowsFor(work).flatMap(row => row.platforms).find(platform => platform.name === 'B站')?.stats.view;
    if (plays != null) return number(plays) + ' B站播放';
    if (type === '视频') return shortVideosFor(work).length ? shortSideStats(work) : '';
  }
  return rows.length ? number(articleReads(rows)) + ' 跨平台阅读' : '';
}
function statMarkup(source) {
  const labels = {view:source.kind === 'video' ? '播放' : '阅读', like:'点赞', coin:'投币', favorite:'收藏', reply:'评论', danmaku:'弹幕', share:'分享'};
  return Object.entries(labels).filter(([key]) => source.stats?.[key] != null)
    .map(([key, label]) => `<div><strong>${number(source.stats[key])}</strong><span>${label}</span></div>`).join('');
}

function douyinFor(work) {
  return douyinWorks.filter(item => item.workIds.includes(work.id));
}

function shortVideosFor(work) {
  return shortVideoData.rows.filter(row => row.workIds.includes(work.id));
}

function shortSideStats(work) {
  const rows = shortVideosFor(work);
  const plays = rows.flatMap(r => r.platforms).filter(p => p.name !== 'B站（表内）')
    .reduce((sum, p) => sum + (p.stats.view ?? 0), 0);
  return rows.length ? number(plays) + ' 短视频播放' : '—';
}

function shortVideoPanel(work) {
  const rows = shortVideosFor(work);
  const columns = [['view','播放'], ['like','点赞'], ['reply','评论'], ['share','转发']];
  const body = rows.map(row => `
    <div class="shortvideo-record">
      ${publicationHeading(work, row.title)}
      ${platformTable(row.platforms, columns)}
      <p class="data-time">来源为《${esc(shortVideoData.source)}》${esc(shortVideoData.sheet)}第 ${row.row} 行。</p>
    </div>`).join('');
  return sourcePanel('短视频侧', shortSideStats(work), body + `
    <p class="data-time">表内未注明统计截止日期。不同平台分别统计，同一作品的多项分工只计一次。破折号表示未提供。</p>`, 'shortvideo-section');
}

function douyinPanel(work) {
  return douyinFor(work).map(video => sourcePanel('抖音', '', `
    ${publicationHeading(work, video.title)}
    <p class="source-byline">${esc(video.author)}</p>
    <div class="metric-grid">${statMarkup({kind:'video', stats:video.stats})}</div>
    <p class="data-time">采集于 ${dateText(video.capturedAt)}。播放量未公开，未计入累计播放。</p>`)).join('');
}

function metadataPanel(work, preferArticle) {
  const sources = work.links.map(url => workMetadata[url]);
  if (preferArticle) sources.sort((a, b) => Number(b?.kind === 'article') - Number(a?.kind === 'article'));
  return sources.map(source => {
    if (source?.status !== 'ok') return '<p class="note">此链接的公开数据暂时无法读取，可通过上方入口查看作品。</p>';
    const isVideo = source.kind === 'video';
    const preview = source.stats?.view == null ? source.readLabel || '' : number(source.stats.view) + (isVideo ? ' 播放' : ' 阅读');
    const byline = [
      source.author,
      source.publishedAt && '发布于 ' + dateText(source.publishedAt * 1000),
      source.duration && Math.floor(source.duration / 60) + ':' + String(source.duration % 60).padStart(2,'0')
    ].filter(Boolean).join(' · ');
    const fetched = new Date(source.fetchedAt).toLocaleString('zh-CN', {timeZone:'Asia/Hong_Kong', hour12:false});
    return sourcePanel(isVideo ? 'B站 · 视频' : 'B站 · 图文', preview, `
      ${publicationHeading(work, source.title)}
      <p class="source-byline">${esc(byline)}</p>
      <div class="metric-grid">${statMarkup(source)}</div>
      ${source.stats?.view == null && source.readLabel ? '<p class="note">' + esc(source.readLabel) + '</p>' : ''}
      <p class="data-time">数据采集于 ${fetched}（香港时间）。</p>`);
  }).join('');
}

function liveFor(work) {
  return liveData.rows.filter(row => row.workIds.includes(work.id));
}

function liveTotals(rows) {
  const valid = rows.flatMap(row => row.platforms).filter(p => p.name === 'B站' || p.name === '视频号');
  return ['viewers','danmaku'].map(key => {
    const values = valid.map(p => p.stats[key]).filter(value => value != null);
    return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
  });
}

function liveStats(work) {
  const rows = liveFor(work);
  if (!rows.length) return '';
  const [views, danmaku] = liveTotals(rows);
  const onlyChannels = !rows.some(row => row.platforms.some(p => p.name === 'B站' && p.stats.viewers != null));
  return [
    views != null ? number(views) + ' 观看人次' + (onlyChannels ? '（仅视频号）' : '') : '',
    danmaku != null ? number(danmaku) + ' 弹幕' : ''
  ].filter(Boolean).join(' · ');
}

function livePanel(work) {
  return liveFor(work).map(row => {
    const platforms = ['B站','视频号'].map(name => row.platforms.find(p => p.name === name) || {name,stats:{}});
    const [views] = liveTotals([row]);
    return sourcePanel('直播 · 观看与弹幕', views == null ? '' : number(views) + ' 人次', `
      ${platformTable(platforms, [['viewers', '观看人数'], ['danmaku', '弹幕数']])}
      <p class="data-time">来源为《${esc(row.source)}》${esc(row.sheet)} 第 ${row.row} 行。破折号表示未提供。${row.workIds.length > 1 ? '本场为“' + esc(row.title) + '”合并直播，两条作品共用本场数据，汇总仅计一次。' : ''}</p>`, 'live-panel');
  }).join('');
}

function articlesFor(work) {
  return articleData.rows.filter(row => row.workIds.includes(work.id));
}

function articleReads(rows) {
  return rows.flatMap(row => row.platforms).reduce((sum,p) => sum + (p.read ?? 0), 0);
}

function articlePanel(work) {
  const rows = articlesFor(work);
  if (!rows.length) return '';
  const body = rows.map(row => {
    const platformRows = row.platforms.map(p => {
      const label = p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.name)}</a>` : esc(p.name);
      return `<tr><th scope="row">${label}</th><td>${p.read == null ? '—' : number(p.read)}</td></tr>`;
    }).join('');
    const source = row.source
      ? esc(row.source) + (row.publishedDate ? ' · 发布于 ' + esc(row.publishedDate) : '')
      : `《${esc(articleData.source)}》${esc(articleData.sheet)} 第 ${row.row} 行`;
    return `${publicationHeading(work, row.title)}
      <div class="platform-table-wrap"><table class="platform-table">
        <thead><tr><th scope="col">平台</th><th scope="col">阅读数</th></tr></thead>
        <tbody>${platformRows}</tbody>
        <tfoot><tr><th scope="row">合计</th><td>${number(articleReads([row]))}</td></tr></tfoot>
      </table></div>
      <p class="data-time">来源为${source}。${row.workIds.length > 1 ? '同一文章关联多项分工，汇总只计一次。' : ''}</p>`;
  }).join('');
  return sourcePanel('文章 · 跨平台阅读', number(articleReads(rows)) + ' 阅读', body + `
    <p class="data-time">采用表内静态阅读数。破折号表示未提供。表内 B站数据与公开快照分别展示，不重复相加。</p>`, 'article-panel');
}


const videos = Object.values(workMetadata).filter(m => m.status === 'ok' && m.kind === 'video' && m.stats?.view != null);
const newBiliPlays = videoSheetData.rows.flatMap(row => row.platforms)
  .filter(platform => platform.name === 'B站')
  .reduce((count, platform) => count + (platform.stats.view ?? 0), 0);
const biliTotal = videos.reduce((sum, video) => sum + video.stats.view, 0) + newBiliPlays;
const liveAggregate = liveTotals(liveData.rows);
const shortPlatforms = shortVideoData.rows.flatMap(row => row.platforms).filter(p => p.name !== 'B站（表内）');
const shortTotal = shortPlatforms.reduce((sum, platform) => sum + (platform.stats.view ?? 0), 0);
const articlePlatforms = articleData.rows.flatMap(row => row.platforms);
const articleTotal = articleReads(articleData.rows);
const totalBrowse = biliTotal + shortTotal + liveAggregate[0] + articleTotal;
const dateText = value => new Date(value).toLocaleDateString('zh-CN', {timeZone:'Asia/Hong_Kong'});

function platformBreakdown(platforms, metric, unit) {
  const names = [...new Set(platforms.map(p => p.name))];
  return names.map(name => {
    const values = platforms.filter(p => p.name === name).map(metric).filter(value => value != null);
    const total = values.reduce((sum, value) => sum + value, 0);
    return `<div><span>${esc(name)}</span><strong>${number(total)}</strong><small>${values.length} ${unit}</small></div>`;
  }).join('');
}

function overview(label, total, body) {
  return `<details class="overview-fold">
    <summary><span class="overview-label">${label}</span><strong>${number(total)}</strong><i class="toggle-mark" aria-hidden="true"></i></summary>
    <div class="overview-body">${body}</div>
  </details>`;
}

const biliDetails = `
  <div class="metric-grid">
    <div><span>视频累计点赞</span><strong>${number(videos.reduce((sum, v) => sum + (v.stats.like ?? 0), 0))}</strong></div>
    <div><span>视频累计收藏</span><strong>${number(videos.reduce((sum, v) => sum + (v.stats.favorite ?? 0), 0))}</strong></div>
  </div>
  <p class="data-time">点赞与收藏取自 ${dateText(videos[0].fetchedAt)} 的 ${videos.length} 条 B站视频快照。播放量另含 UCG 视频统计表中 ${videoSheetData.rows.length} 条视频的 ${number(newBiliPlays)} 次播放。</p>`;
const shortDetails = `
  <div class="metric-grid">${platformBreakdown(shortPlatforms, p => p.stats.view, '条视频')}</div>
  <p class="data-time">来自《短视频侧视频数据一览》，按作品和平台分别累计。表中未标注统计截止日期。</p>`;
const liveDetails = `
  <div class="live-summary-metrics"><span>累计弹幕</span><strong>${number(liveAggregate[1])}</strong></div>
  <div class="live-platforms">${['B站','视频号'].map(name => {
    const rows = liveData.rows.flatMap(row => row.platforms.filter(p => p.name === name));
    const metrics = ['viewers','danmaku'].map((key, index) => {
      const values = rows.map(p => p.stats[key]).filter(value => value != null);
      return `<p>${index ? '弹幕数' : '观看人次'}<strong>${values.length ? number(values.reduce((a,b) => a + b, 0)) : '—'}</strong></p>`;
    });
    return `<div><h4>${name}</h4>${metrics.join('')}</div>`;
  }).join('')}</div>
  <p class="data-time">来自 2025、2026 年直播统计表。共 ${new Set(liveData.rows.flatMap(r => r.workIds)).size} 项记录、${liveData.rows.length} 场直播，按场次和平台累计。B站有 2 场缺少数据，破折号表示未提供。</p>`;
const articleDetails = `
  <div class="metric-grid">${platformBreakdown(articlePlatforms, p => p.read, '篇文章')}</div>
  <p class="data-time">共 ${articleData.rows.length} 篇文章，来自 UCG 新媒体文章阅读量统计表和作者补充数据。每篇文章在每个平台只计一次。</p>`;

$('#data-summary').innerHTML = `
  <div class="combined-summary">
    <h3 class="summary-heading">总浏览量</h3>
    <strong>${number(totalBrowse)}</strong>
    <small>合计视频播放、直播观看人次和文章阅读量。同一作品的多项分工只计一次，跨平台观众未去重。</small>
  </div>
  <div class="breakdown">
    ${overview('B站视频', biliTotal, biliDetails)}
    ${overview('短视频侧', shortTotal, shortDetails)}
    ${overview('直播观看', liveAggregate[0], liveDetails)}
    ${overview('文章阅读', articleTotal, articleDetails)}
  </div>`;

$('#total').textContent=works.length;
function featuredTitle(item, fallback) {
  if (item?.titlePhrases) {
    return item.titlePhrases.map(phrase => `<span class="title-phrase">${esc(phrase)}</span>`).join('');
  }
  return esc(fallback);
}

function featureCard(item) {
  const work = works.find(entry => entry.id === item.id);
  const personal = item.personalUrl && personalAccount.videos.find(video => video.url === item.personalUrl);
  const cover = work ? sourceFor(work).localCover : item.cover;
  const title = featuredTitle(item, work ? item.title : personal.title);
  const format = work ? work.types.join(' · ') : '个人视频';
  const credit = work ? work.credit.replaceAll('/', ' · ') : personalAccount.name + '的 B站账号';
  const content = `
    <div class="cover"><img src="${esc(cover)}" alt="" width="1280" height="720" loading="lazy"></div>
    <h3>${title}</h3>
    <div class="feature-credit">
      <span class="feature-meta">${esc(format)}</span>
      ${format === credit ? '' : `<span>${esc(credit)}</span>`}
    </div>`;
  if (personal) return `<a class="feature" href="${esc(personal.url)}" target="_blank" rel="noopener noreferrer">${content}</a>`;
  return `<button class="feature" data-id="${work.id}" aria-haspopup="dialog">${content}</button>`;
}

$('#features').innerHTML = selected.map(featureCard).join('');

const catalog = $('#catalog');
const filters = $('#catalog form');
const search = $('#search');
const typeGroup = $('#type');
const monthSelect = $('#month-select');
const platformSelect = $('#platform');
const commercialSelect = $('#commercial');
const expandAll = $('#expand-all');
const entries = $('#entries');
const typeCounts = contentTypes.map(type => ({
  type,
  count: works.filter(work => work.types.includes(type)).length
}));
const maxCount = Math.max(...typeCounts.map(item => item.count), 1);
$('#contents-list').innerHTML = typeCounts.map(({type, count}) => `
  <li>
    <a href="#catalog" data-contents-type="${type}">
      <span>${type}</span>
      <span class="meter" aria-hidden="true" style="--ticks:${maxCount};--fill:${100 * count / maxCount}%"></span>
      <span class="contents-count">${count}</span>
    </a>
  </li>`).join('');

for (const {type, count} of [{type:'', count:works.length}, ...typeCounts]) {
  typeGroup.insertAdjacentHTML('beforeend', `
    <label>
      <input type="radio" name="category" value="${type}" ${type ? '' : 'checked'}>
      <span>${type || '全部'}</span><small>${count}</small>
    </label>`);
}
for (const period of monthOrder) {
  monthSelect.add(new Option(period.replace('-', '年') + '月', period));
}

function hasBiliData(work) {
  return work.links.some(url => new URL(url).hostname === 'www.bilibili.com') ||
    videoRowsFor(work).some(row => row.platforms.some(p => p.name === 'B站' && p.stats.view != null)) ||
    liveFor(work).some(row => row.platforms.some(p => p.name === 'B站' && p.stats.viewers != null)) ||
    articlesFor(work).some(row => row.platforms.some(p => p.name === 'B站' && p.read != null));
}


function entryMarkup(work, platform, type) {
  const stats = platform === 'short' ? shortSideStats(work) :
    work.types.includes('直播') ? liveStats(work) : shortStats(work, type, platform);
  const date = work.period + '-' + String(work.day).padStart(2, '0');
  return `<button class="entry" data-id="${work.id}" aria-haspopup="dialog">
    <time datetime="${date}">${date.slice(5).replace('-', '/')}</time>
    <span class="entry-copy">
      <span class="entry-title">${esc(work.title)}${work.commercial ? '<span class="badge">商单</span>' : ''}</span>
      ${work.types.join('') === work.credit ? '' : `<span class="entry-credit">${esc(work.credit.replaceAll('/', ' · '))}</span>`}
    </span>
    <span class="entry-data">
      <span class="category">${esc(work.types.join(' · '))}</span>
      <span class="entry-stats">${esc(stats || '')}</span>
    </span>
    <span class="entry-action" aria-hidden="true">详情</span>
  </button>`;
}

function updateExpansion() {
  const allOpen = !entries.querySelector('.archive-month:not([open])');
  expandAll.textContent = allOpen ? '全部收起' : '全部展开';
  expandAll.setAttribute('aria-expanded', String(allOpen));
}

function render() {
  const terms = search.value.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);
  const type = filters.elements.category.value;
  const month = monthSelect.value;
  const platform = platformSelect.value;
  const commercial = commercialSelect.value;
  const filtering = Boolean(month || terms.length || type || platform || commercial);
  const candidates = works.filter(work => {
    if (month && work.period !== month) return false;
    if (!terms.every(term => work.searchText.includes(term))) return false;
    if (platform === 'short' && !shortVideosFor(work).length && !douyinFor(work).length) return false;
    if (platform === 'bilibili' && !hasBiliData(work)) return false;
    return !commercial || work.commercial === (commercial === 'yes');
  });
  for (const input of filters.elements.category) {
    const count = input.value ? candidates.filter(work => work.types.includes(input.value)).length : candidates.length;
    input.closest('label').querySelector('small').textContent = count;
  }
  const matches = type ? candidates.filter(work => work.types.includes(type)) : candidates;
  $('#result-count').textContent = filtering ? `找到 ${matches.length} 项` : `共 ${works.length} 项`;
  $('#reset').disabled = !filtering;
  const groups = monthOrder.map(period => ({
    period, records: matches.filter(work => work.period === period)
  })).filter(group => group.records.length);
  expandAll.hidden = groups.length < 2;
  entries.innerHTML = groups.map(({period, records}, index) => `
    <details class="archive-month" ${filtering || index === 0 ? 'open' : ''}>
      <summary class="month-heading">
        <span>${periodLabel(period)}</span><small>${records.length} 项</small><i class="toggle-mark" aria-hidden="true"></i>
      </summary>
      ${records.map(work => entryMarkup(work, platform, type)).join('')}
    </details>`).join('') || `
      <div class="empty"><h3>没有匹配的记录</h3><p>试试更短的关键词，或清除筛选条件。</p>
      <button type="button" class="inline-link" id="empty-reset">查看全部记录</button></div>`;
  updateExpansion();
}

function resetFilters(type = '') {
  search.value = '';
  monthSelect.value = '';
  platformSelect.value = '';
  commercialSelect.value = '';
  const category = Array.from(filters.elements.category).find(input => input.value === type);
  (category || filters.elements.category[0]).checked = true;
  render();
}

function keepResultsVisible() {
  if (catalog.getBoundingClientRect().top < $('.masthead').offsetHeight - 1) {
    catalog.scrollIntoView({behavior:'instant'});
  }
}

filters.addEventListener('submit', event => {
  event.preventDefault();
  search.blur();
  catalog.scrollIntoView();
});
filters.addEventListener('reset', event => {
  event.preventDefault();
  resetFilters();
  keepResultsVisible();
});
filters.addEventListener('input', () => {
  render();
  keepResultsVisible();
});
entries.addEventListener('toggle', updateExpansion, true);
expandAll.addEventListener('click', () => {
  const open = Boolean(entries.querySelector('.archive-month:not([open])'));
  entries.querySelectorAll('.archive-month').forEach(group => { group.open = open; });
  keepResultsVisible();
  updateExpansion();
});
function openCatalog(control) {
  if (location.hash !== '#catalog') history.pushState(null, '', '#catalog');
  control.focus({preventScroll:true});
  catalog.scrollIntoView();
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href="#catalog"]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.matches('.search-jump')) {
    openCatalog(search);
  } else {
    resetFilters(link.dataset.contentsType);
    openCatalog(typeGroup.querySelector(':checked'));
  }
});
document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  if ($('#detail').open || event.target.matches('input:not([type="radio"]), select, textarea, [contenteditable]')) return;
  event.preventDefault();
  openCatalog(search);
});
render();

const dialog = $('#detail');
const topics = ['黑旗', 'PUBG', '消光困兽', '红色沙漠', '11bit', 'ARC GAMES'];
function detail(id, fromCatalog) {
  const work = works.find(item => item.id === Number(id));
  if (!work) return;
  const topic = topics.find(name => work.title.includes(name));
  const related = topic ? works.filter(item => item.id !== work.id && item.title.includes(topic)) : [];
  const live = work.types.includes('直播');
  const featured = selected.find(item => item.id === work.id);
  const platform = fromCatalog ? platformSelect.value : '';
  const preferArticle = articleFirst(work, fromCatalog ? filters.elements.category.value : '');
  const hasBiliReads = work.links.some(url => workMetadata[url]?.kind === 'article' && workMetadata[url].stats?.view != null);
  const primary = live ? livePanel(work) : metadataPanel(work, preferArticle) + videoSheetPanel(work);
  const short = shortVideosFor(work).length ? shortVideoPanel(work) : douyinPanel(work);
  const article = articlePanel(work);
  const panels = platform === 'short' ? short + primary + article
    : preferArticle && (platform !== 'bilibili' || !hasBiliReads) ? article + primary + short
    : primary + short + article;
  const links = work.links.map(url => {
    const action = url.includes('/opus/') ? '阅读图文' : live ? '观看直播回放' : '观看视频';
    return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">B站${action}</a>`;
  });
  douyinFor(work).forEach(video => {
    links.push(`<a href="${esc(video.url)}" target="_blank" rel="noopener noreferrer">抖音观看</a>`);
  });
  const note = live && !liveFor(work).length ? '此场直播暂未收录链接或统计数据。' : '此项记录暂未收录作品链接。';
  $('#detail-content').innerHTML = `
    <div class="detail-meta">${work.year}.${String(work.month).padStart(2,'0')}.${String(work.day).padStart(2,'0')}
      <span>${esc(work.types.join(' · '))}</span>${work.commercial ? '<span class="badge">商单</span>' : ''}
    </div>
    <h2 id="detail-title">${featuredTitle(featured, featured?.title || work.title)}</h2>
    ${work.types.join('') === work.credit ? '' : '<p class="my-credit"><span>我的分工</span>' + esc(work.credit.replaceAll('/', ' · ')) + '</p>'}
    ${links.length ? '<div class="work-links">' + links.join('') + '</div>' : '<p class="note">' + note + '</p>'}
    ${panels ? '<div class="detail-sources">' + panels + '</div>' : ''}
    ${related.length ? `<div class="related">
      <h3>同一专题 · ${esc(topic)}</h3>
      ${related.map(item => `<button data-id="${item.id}"><time>${item.date}</time><span>${esc(item.title)}</span></button>`).join('')}
    </div>` : ''}
    ${work.title.includes('等待甲方') ? '<p class="note">修改状态沿用原始记录。</p>' : ''}`;
  const firstSource = dialog.querySelector('.source-data');
  if (firstSource) firstSource.open = true;
  if (!dialog.open) dialog.showModal();
  $('#close').focus({preventScroll:true});
  dialog.scrollTop = 0;
}

document.addEventListener('click', event => {
  const target = event.target.closest('[data-id]');
  if (target) detail(target.dataset.id, entries.contains(target));
  if (event.target.id === 'empty-reset') {
    resetFilters();
    catalog.scrollIntoView();
    search.focus({preventScroll:true});
  }
});
$('#close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});

const personalViews = personalAccount.videos.reduce((sum, video) => sum + video.viewApprox, 0);
$('.personal-account').innerHTML = `
  <div class="personal-heading">
    <h3>磁带雨 · 个人账号</h3><a class="inline-link" href="${esc(personalAccount.url)}" target="_blank" rel="noopener noreferrer">访问 B站主页</a>
  </div>
  <div class="personal-metrics">
    <div><strong>约 ${number(personalViews)}</strong><span>累计播放</span></div>
    <div><strong>${number(personalAccount.followers)}</strong><span>粉丝</span></div>
    <div><strong>${number(personalAccount.likes)}</strong><span>获赞</span></div>
    <div><strong>${number(personalAccount.posts)}</strong><span>投稿</span></div>
  </div>
  <p class="data-time">个人账号累计数据单独统计。账号快照采集于 ${dateText(personalAccount.capturedAt)}，播放量由作者提供。</p>`;
const personalLabels={danmaku:'弹幕',like:'点赞',coin:'硬币',favorite:'收藏',share:'分享'};
$('.personal-account').insertAdjacentHTML('beforeend',`<details class="personal-works overview-fold"><summary><span class="overview-label">个人作品 · ${personalAccount.videos.length} 条</span><i class="toggle-mark" aria-hidden="true"></i></summary><div class="overview-body"><div class="personal-video-grid">${personalAccount.videos.map(v=>`<article class="personal-video"><h4><a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">${esc(v.title)}</a></h4><p class="personal-play">约 ${number(v.viewApprox)} <span>播放</span></p><dl>${Object.entries(personalLabels).map(([k,label])=>`<div><dt>${label}</dt><dd>${number(v[k])}</dd></div>`).join('')}</dl></article>`).join('')}</div><p class="data-time">作品数据由作者提供。播放量由 5.3万、4.7万换算，为约数；两条视频的互动数与账号累计获赞统计范围及采集时间不同，分别展示。</p></div></details>`);

const navLinks = [...document.querySelectorAll('.bar nav a')];
const navSections = navLinks.map(link => document.querySelector(link.hash));
let navFrame = 0;
function updateNav() {
  const top = document.querySelector('.masthead').offsetHeight + 28;
  const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
  const usingFilters = filters.matches(':focus-within') && catalog.getBoundingClientRect().top >= top - 32;
  const current = atEnd && !usingFilters ? navSections.at(-1) : navSections.filter(section => section.getBoundingClientRect().top <= top).at(-1);
  navLinks.forEach(link => {
    if (current && link.hash === '#' + current.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  navFrame = 0;
}
function scheduleNav() {
  if (!navFrame) navFrame = requestAnimationFrame(updateNav);
}
window.addEventListener('scroll', scheduleNav, {passive:true});
window.addEventListener('resize', scheduleNav);
filters.addEventListener('focusin', scheduleNav);
filters.addEventListener('focusout', scheduleNav);
updateNav();
