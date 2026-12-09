'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = __dirname;
const context = vm.createContext({});
for (const name of ['catalog.js', 'service-scenes.js', 'service-content.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, name), 'utf8'), context, {filename: name});
}
const data = vm.runInContext(`({site, works, workFrames, groups: [...groups, ...brands].map(group => ({name: group.name,
  entries: group.entries.map(([title, route]) => ({title, route,
    ...servicePresentation(route, {group}), ...serviceDetails(route, group), photo: catalogPhoto(route)}))}))})`, context);
const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const dist = data.groups.flatMap(group => group.entries);
if (new Set(dist.map(item => item.route)).size !== dist.length ||
    dist.some(item => item.photo && !fs.existsSync(path.join(root, 'assets', item.photo)))) {
  throw new Error('Incomplete service pages');
}
const source = JSON.parse(fs.readFileSync(path.join(root, 'tilda-content.json'), 'utf8'));
const legal = new Set(['/politika-konfidentsialnosti', '/soglasie-na-obrabotku-personalnyh-dannyh', '/cookie']);
const consent = '/soglasie-na-obrabotku-personalnyh-dannyh';
const hasConsent = Boolean(source[consent]?.blocks.length);
if (!hasConsent) source[consent] = {heading:'Согласие на обработку персональных данных', blocks:[]};
const services = new Set(dist.map(item => item.route));
const allRoutes = new Set(['/services', ...services, ...Object.keys(source).filter(route => route !== '/')]);
const articleRoutes = source['/stati']?.children ?? [];
if (articleRoutes.some(route => !source[route]?.article || !source[route].blocks.length)) {
  throw new Error('Article feed is missing content');
}
const foot = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/<template id="site-footer">\s*([\s\S]*?)\s*<\/template>/)[1];
const phone = '+79267929970';
const sections = [['Каталог','services'],['Работы','works'],['Кузов','home'],['Покраска деталей','details'],['Салон','interior'],['Статьи','articles'],['Контакты','contacts']];
const standaloneNav = {services:'services.html', articles:'stati.html'};
function render({title, description, relative, body, canonical, photo, selected, type = 'website', date}) {
  const home = relative + 'index.html';
  const navLinks = sections.map(([label, hash]) => `<a href="${standaloneNav[hash] ? relative + standaloneNav[hash] : home + '#' + hash}"${selected === hash ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  const header = `<header class="header"><a class="brand" href="${home}" aria-label="SupRemCar, главная"><img src="${relative}assets/logo.png" width="690" height="162" alt="SupRemCar"></a>
    <nav class="tabs" aria-label="Разделы">${navLinks}</nav>
    <details class="mobile-menu"><summary aria-label="Меню"><span aria-hidden="true"></span></summary><nav aria-label="Разделы сайта">${navLinks}</nav></details>
    <a class="price" href="tel:${phone}" aria-label="Позвонить в SupRemCar: +7 926 792-99-70">+7 926 792-99-70</a></header>`;
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escape(title)}</title><meta name="description" content="${escape(description)}">
${canonical ? `<link rel="canonical" href="${escape(canonical)}">
<meta property="og:type" content="${type}"><meta property="og:locale" content="ru_RU"><meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${escape(canonical)}">
${date ? `<meta property="article:published_time" content="${escape(date)}">` : ''}
${photo ? `<meta property="og:image" content="${data.site}/${escape(photo)}">` : ''}` : ''}
<link rel="icon" href="${relative}assets/favicon.ico">
${['vanta-stage','suprem-stage','stage-library','service-page'].map(file => `<link rel="stylesheet" href="${relative}${file}.css">`).join('\n')}
</head><body class="static-service">${header}<main>${body}</main>
${foot.replace(/(href|src)="(?:\.\/|(?=assets\/))/g, '$1="' + relative)}
</body></html>\n`;
}

function write(route, page) {
  const output = path.join(root, route.slice(1) + '.html');
  fs.mkdirSync(path.dirname(output), {recursive: true});
  fs.writeFileSync(output, render(page).replace(/^[\t ]+$/gm, ''));
}

const relativeFor = route => '../'.repeat(route.split('/').length - 2) || './';
const linkTo = (relative, route) => route === '/' ? relative + 'index.html' :
  allRoutes.has(route) ? relative + route.slice(1) + '.html' : data.site + route;
const sourceLinks = (html, relative) => html.replace(/href="(\/[a-z0-9/-]*)"/g,
  (_, route) => `href="${escape(linkTo(relative, route))}"`);
const dateLabel = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
function articleDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ?
    `<time datetime="${date}">${dateLabel.format(new Date(date + 'T12:00:00Z'))}</time>` : '';
}
function articleImage(cover, relative, lazy = true, alt = '') {
  return cover?.src ? `<img src="${relative}${escape(cover.src)}" width="${cover.width}" height="${cover.height}"
    alt="${escape(alt)}"${lazy ? ' loading="lazy"' : ''} decoding="async">` : '';
}
function articleIndex(relative) {
  return `<ul class="article-index">${articleRoutes.map((route, index) => {
    const item = source[route].article;
    return `<li><a href="${linkTo(relative, route)}">${articleImage(item.cover, relative, index > 2)}
      <div class="article-card-copy">${articleDate(item.date)}<h2>${escape(item.title)}</h2>
      ${item.summary ? `<p>${escape(item.summary)}</p>` : ''}</div></a></li>`;
  }).join('')}</ul>`;
}
function editorial(page, relative, introFirst = false) {
  const rows = (page?.blocks ?? []).filter(row =>
    row.type !== 'image' || row.src !== page?.article?.cover?.src);
  if (introFirst && rows[0]?.type === 'image' && rows[1]?.type === 'text') {
    const firstMedia = rows.shift();
    rows.splice(1, 0, firstMedia);
  }
  const blocks = rows.map(row => {
    if (row.type === 'image') return `<figure class="editorial-image"><img src="${relative}${escape(row.src)}" width="${row.width}" height="${row.height}" alt="${escape(row.alt)}" loading="lazy" decoding="async"></figure>`;
    if (row.type === 'table') return `${row.title ? `<h2>${escape(row.title)}</h2>` : ''}<table class="editorial-prices"><thead><tr>${row.head.slice(0, 2).map(cell => `<th scope="col">${escape(cell)}</th>`).join('')}</tr></thead><tbody>${row.rows.map(cells =>
      cells.length === 1 ? `<tr><th colspan="2">${escape(cells[0])}</th></tr>` :
        `<tr><td>${escape(cells[0])}</td><td>${escape(cells.slice(1).join(' · '))}</td></tr>`).join('')}</tbody></table>
        ${row.notes?.includes ? `<details class="price-notes"><summary>Что входит в стоимость</summary>
          <p>${escape(row.notes.includes)}</p><h3>От чего зависит цена</h3><p>${escape(row.notes.depends)}</p>
          <h3>Как проходят работы</h3><p>${escape(row.notes.process)}</p></details>` : ''}`;
    const body = sourceLinks(row.html, relative);
    if (row.type === 'article-table') return `<div class="article-table">${body}</div>`;
    if (row.type === 'faq') return `<details class="article-faq"><summary>${sourceLinks(row.question, relative)}</summary><div>${body}</div></details>`;
    if (row.type === 'heading') return `<h2>${body}</h2>`;
    return /^\s*<(?:p|ul|ol|div|h[2-6]|blockquote)\b/i.test(body) ? body : `<p>${body}</p>`;
  });
  if (!page?.article) return `<div class="tilda-editorial">${blocks.join('\n')}</div>`;
  const grouped = [];
  for (let i = 0; i < blocks.length; i++) {
    if (rows[i].type !== 'image') {
      grouped.push(blocks[i]);
      continue;
    }
    let end = i + 1;
    while (rows[end]?.type === 'image') end++;
    grouped.push(end - i === 1 ? blocks[i] :
      `<div class="article-gallery">${blocks.slice(i, end).join('')}</div>`);
    i = end - 1;
  }
  return `<div class="tilda-editorial">${grouped.join('\n')}</div>`;
}

function articleLayout(page, relative, back) {
  const post = page.article;
  const sections = [];
  const headings = editorial(page, relative);
  const level = /<h2>/.test(headings) ? 'h2' : 'h3';
  const content = headings.replace(new RegExp(`<${level}>([\\s\\S]*?)</${level}>`, 'g'), (_, heading) => {
    sections.push(heading.replace(/<[^>]*>/g, ''));
    return `<${level} id="article-section-${sections.length}">${heading}</${level}>`;
  });
  const links = `<ul>${sections.map((label, index) =>
    `<li><a href="#article-section-${index + 1}">${label}</a></li>`).join('')}</ul>`;
  const outline = sections.length > 1 ? `<nav class="post-outline" aria-label="Содержание статьи">
    <details><summary>В этой статье</summary>${links}</details></nav>` : '';
  return `<article class="editorial-article editorial-post">
    <header class="post-heading"><a class="post-back" href="${back}">Все статьи</a>
    <h1>${escape(page.heading || page.title)}</h1>${post ? articleDate(post.date) : ''}</header>
    ${post?.cover?.src ? `<figure class="article-cover">${articleImage(post.cover, relative, false, post.cover.alt || '')}</figure>` : ''}
    ${outline}${content}
    <a class="post-return" href="${back}">Все статьи</a></article>`;
}

for (const item of dist) {
  const relative = relativeFor(item.route);
  const original = source[item.route];
  const title = original?.title || `${item.title} в Москве | SupRemCar`;
  const description = original?.description || `${item.title} в SupRemCar (Москва, СВАО). ${item.description}`;
  const figure = item.photo ? `<figure class="service-figure"><img class="service-image" src="${relative}assets/${escape(item.photo)}" width="1672" height="941" alt="Иллюстрация: ${escape(item.title.toLocaleLowerCase('ru'))}"><figcaption>Иллюстрация</figcaption></figure>` : '';
  const fallback = !original?.blocks.length && item.article ? `<h2>Что учитывают при работе</h2><p>${escape(item.article[0])}</p>
    <h2>От чего зависит стоимость</h2><p>${escape(item.article[1])}</p>` : '';
  const body = `<a class="library-back" href="${relative}services.html">К каталогу</a>
    <article><div class="${figure ? 'library-detail-grid' : 'editorial-heading'}">${figure}
    <div class="library-detail-copy"><h1>${escape(original?.heading || item.title)}</h1><p>${escape(item.description)}</p><a class="command" href="tel:${phone}">Уточнить стоимость</a></div></div>
    <div class="service-more">${editorial(original, relative, true)}${fallback}
    <h2>Связанные услуги</h2><ul>${item.related.map(([label, route]) => `<li><a href="${linkTo(relative, route)}">${escape(label)}</a></li>`).join('')}</ul></div></article>`;
  write(item.route, {title, description, relative, body, canonical: data.site + item.route,
    photo: item.photo ? 'assets/' + item.photo : original?.blocks.find(row => row.type === 'image')?.src, selected:'services'});
}

const catalogBody = `<h1>Каталог услуг SupRemCar</h1><div class="static-catalog-list">${data.groups.slice(0, 8).map(group =>
  `<section><h2>${escape(group.name)}</h2><ul>${group.entries.map(item =>
    `<li><a href=".${item.route}.html">${escape(item.title)}</a></li>`).join('')}</ul></section>`).join('')}</div>
  <div class="editorial-heading"><h2>По маркам автомобилей</h2><ul class="editorial-links">${data.groups.slice(8).map(group =>
    `<li><a href=".${group.entries[0].route}.html">${escape(group.name)}</a></li>`).join('')}</ul></div>
  ${editorial(source['/services'], './')}`;
write('/services', {title:source['/services']?.title || 'Услуги автосервиса в Москве | SupRemCar',
  description:source['/services']?.description || 'Каталог услуг SupRemCar: кузовной ремонт, покраска, тюнинг, детейлинг, полировка, химчистка и мойка.',
  relative:'./', body:catalogBody, canonical:data.site + '/services', selected:'services'});

for (const [route, page] of Object.entries(source)) {
  if (route === '/' || route === '/services' || services.has(route)) continue;
  const relative = relativeFor(route);
  const children = page.children?.filter(child => allRoutes.has(child)) ?? [...allRoutes]
    .filter(child => child.startsWith(route + '/') && child.split('/').length === route.split('/').length + 1);
  const article = /^\/(?:stati|tpost)\//.test(route);
  const post = page.article;
  const parent = article ? '/stati' : route.slice(0, route.lastIndexOf('/'));
  const caseItem = data.works.find(work => route === '/vypolnennye-raboty/' + work.path);
  const docs = legal.has(route);
  const linkList = route === '/stati' ? articleIndex(relative) : children.length ?
    `<ul class="editorial-links">${children.map(child => `<li><a href="${linkTo(relative, child)}">${escape(source[child]?.heading || child)}</a></li>`).join('')}</ul>` : '';
  const caseImages = caseItem ? `<div class="portfolio-pair">${data.workFrames[caseItem.path].map(([photo, label]) =>
    `<figure><img src="${relative}assets/${photo}" alt="${escape(label)}"><figcaption>${escape(label)}</figcaption></figure>`).join('')}</div>` : '';
  const notice = docs ? `<p class="editorial-notice">${route === '/cookie'
    ? 'Эта тестовая версия не устанавливает cookie и не загружает счётчики или сторонние виджеты. Ниже приведён документ действующего сайта SupRemCar.'
    : route === consent && !hasConsent
    ? 'В этой версии сайта нет форм для отправки персональных данных. Отдельный документ согласия пока не опубликован. <a href="./politika-konfidentsialnosti.html">Читать политику конфиденциальности</a>.'
    : 'Ниже приведён документ действующего сайта SupRemCar. Формы отправки данных в тестовой версии не подключены.'}</p>` :
    route === '/calculator' ? `<p class="editorial-notice">Онлайн-расчёт пока недоступен. <a href="./tseny.html">Посмотреть цены</a> или <a href="tel:${phone}">уточнить стоимость по телефону</a>.</p>` : '';
  const about = route === '/o-kompanii' && source['/']?.blocks.length
    ? `<section class="editorial-heading" id="supremcar"><h2>Кузовной сервис SupRemCar</h2>${editorial(source['/'], relative)}</section>` : '';
  const body = article ? articleLayout(page, relative, linkTo(relative, '/stati')) :
    `${parent && allRoutes.has(parent) ? `<a class="library-back" href="${linkTo(relative, parent)}">${escape(source[parent]?.heading || 'К разделу')}</a>` : ''}
    <article class="editorial-article"><h1>${escape(caseItem ? caseItem.car + ': ' + caseItem.title : page.heading || page.title)}</h1>${notice}
    ${caseImages}${linkList}${editorial(page, relative, route === '/o-kompanii')}${about}</article>`;
  write(route, {title:page.title || page.heading, description:page.description || page.heading, body, relative,
    canonical:data.site + route, photo:post?.cover?.src || page.blocks.find(row => row.type === 'image')?.src, date:post?.date,
    selected: article || route === '/stati' ? 'articles' : route.startsWith('/vypolnennye-raboty') ? 'works' : route === '/kontakty' ? 'contacts' : '',
    type:article ? 'article' : 'website'});
}
fs.writeFileSync(path.join(root, '404.html'), render({title:'Страница не найдена | SupRemCar',
  description:'Эта страница не найдена. Откройте каталог SupRemCar.', relative:'/',
  body:'<h1>Страница не найдена</h1><p><a href="/services">Открыть каталог услуг</a></p>'}));
fs.writeFileSync(path.join(root, 'service-routes.json'), JSON.stringify([...allRoutes], null, 2) + '\n');
console.log(`Built ${allRoutes.size} routes, including ${dist.length} service and brand pages; preview remains noindex.`);
