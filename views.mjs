// Static pages and the interactive catalogue use the same markup.
import { yamPackages } from './catalog.mjs';
import { projectIcons, categoryIcons } from './icons.mjs';

export const statuses = {
  tested: 'Проверено на устройстве',
  declared: 'Заявлено автором',
  experimental: 'Экспериментально',
  emulated: 'Проверено на стенде'
};

const icons = {
  ...projectIcons, ...categoryIcons,
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  down: '<path d="M12 3v18m-7-7 7 7 7-7"/>',
  star: '<path d="m12 3 2.7 5.7 6.3.8-4.6 4.5 1.1 6.2-5.5-3-5.5 3 1.1-6.2L3 9.5l6.3-.8L12 3Z"/>',
  external: '<path d="M13 4h7v7M20 4l-9 9m7 0v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>'
};

export function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

export function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || ''}</svg>`;
}

export const projectPath = p => `projects/${p.slug}/`;

export function categoryLabel(key, label) {
  return `<span class="category-label category-${escape(key || 'all')}">${icon(key)}${escape(label)}</span>`;
}

function heading(p, data, tag) {
  const yam = p.yamInstall?.command || yamPackages(p.yamInstall, p.release).length;
  return `<span class="project-icon category-${escape(p.category)}">${icon(p.icon)}</span>
    <div><${tag}${tag === 'h2' ? ' id="project-title"' : ''}>${escape(p.name)}</${tag}>
    <div class="project-labels">${categoryLabel(p.category, data.categories[p.category])}
    ${yam ? '<span class="yam-badge" title="Установка через YAM">YAM</span>' : ''}</div></div>`;
}

const external = 'target="_blank" rel="noopener noreferrer"';
function star(p, detailed = false) {
  return `<a class="star" href="${escape(p.repo)}" ${external} title="Открыть репозиторий и поставить звезду"
    aria-label="Поставить звезду программе ${escape(p.name)} на GitHub. Сейчас звёзд: ${Number(p.stars)}">${icon('star')}${detailed ? 'Поставить звезду' : ''}<span class="star-count">${Number(p.stars)}</span></a>`;
}

const date = new Intl.DateTimeFormat('ru', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'});
function releaseInfo(r, detailed = false) {
  if (!r) return detailed && r === null ? '<p class="release-info">Стабильных релизов в GitHub Releases пока нет.</p>' : '';
  const version = detailed
    ? `<a class="release-link" href="${escape(r.url)}" ${external}>${escape(r.version)}${icon('external')}</a>`
    : `<strong>${escape(r.version)}</strong>`;
  return `<p class="release-info">${version}<time datetime="${escape(r.publishedAt)}">${date.format(new Date(r.publishedAt))}</time></p>`;
}

export function projectCard(p, data) {
  return `<article class="project" data-slug="${escape(p.slug)}">
    <div class="project-top">${heading(p,data,'h3')}${star(p)}</div>
    <p class="project-description">${escape(p.description)}</p>${releaseInfo(p.release)}
    <div class="project-actions">
      <a class="detail-button" href="${escape(projectPath(p))}">Подробнее<span class="visually-hidden"> о программе ${escape(p.name)}</span>${icon('chevron')}</a>
      <a class="repo-link" href="${escape(p.repo)}" ${external} aria-label="${escape(p.name)} на GitHub">GitHub${icon('external')}</a>
    </div></article>`;
}

export function packagesFor(p) {
  return yamPackages(p.yamInstall, p.release).map(pkg => ({
    ...pkg, download: `${p.repo}/releases/download/${p.release.version}/${pkg.file}`
  }));
}

function command(value) {
  return `<div class="yam-command"><pre><code>${escape(value)}</code></pre>
    <button class="yam-copy" type="button" aria-label="Копировать команду YAM" hidden>Копировать</button></div>`;
}

function installation(p, models, section) {
  const install = p.yamInstall;
  if (!install) return '';
  const files = packagesFor(p);
  const items = files.map(f => `<div class="yam-entry" data-model="${escape(f.model)}">
    <div class="yam-package"><strong>${escape(models[f.model])}</strong>
    <a class="proof" href="${escape(f.download)}" ${external}>Скачать .yampkg${icon('external')}</a></div>
    ${command(f.command)}</div>`).join('');
  return `<section class="yam-install">${section('Установка через YAM')}
    <p class="compatibility-note">${escape(install.note)}</p>
    ${install.command ? command(install.command) : files.length
      ? `<p class="compatibility-note">Скачайте файл для своей модели и перенесите его на Станцию. Выполните команду в папке с файлом.</p>${items}`
      : '<p class="compatibility-note">Проверьте доступность пакета в инструкции проекта.</p>'}
    <div class="yam-install-footer"><a class="proof" href="${escape(install.source)}" ${external}>Инструкция проекта${icon('external')}</a>
    <span class="yam-copy-status" role="status"></span></div></section>`;
}

export function modelName(row, models) {
  return models[row.model] + (row.variant ? ` (${row.variant})` : '');
}

function compatibility(p, models, page, section) {
  const hasFirmware = p.compatibility.some(item => item.firmware);
  const rows = p.compatibility.map(item => `<li>
    <div class="compatibility-row"><strong>${escape(modelName(item,models))}</strong>
      <span class="compatibility-status ${escape(item.status)}">${statuses[item.status]}</span></div>
    ${item.firmware ? `<p class="firmware">${escape(item.firmware)}</p>` :
      hasFirmware && item.status === 'tested' ? '<p class="firmware-missing">Прошивка не указана</p>' : ''}
    ${item.note ? `<p class="compatibility-note">${escape(item.note)}</p>` : ''}
    <a class="proof" href="${escape(item.source || p.repo)}" ${external}>Источник</a></li>`).join('');
  const content = `${!hasFirmware ? '<p class="firmware-missing">Версии прошивок не указаны.</p>' : ''}
    ${p.compatibilityNote ? `<p class="compatibility-note">${escape(p.compatibilityNote)}</p>` : ''}
    <ul class="compatibility-list">${rows}</ul>`;
  return page ? `<section id="compatibility">${section('Модели и прошивки')}${content}</section>` :
    `<details class="compatibility-disclosure"><summary>Модели и прошивки</summary>${content}</details>`;
}

export function projectDetails(p, data, page = false) {
  const tag = page ? 'h2' : 'h3';
  const section = title => `<${tag} class="detail-section-title">${title}</${tag}>`;
  const root = page ? '../../' : '';
  const shot = p.screenshot;
  const screenshot = shot ? `<section class="screenshot-section">${section('Как выглядит')}
    <a href="${escape(shot.source)}" class="screenshot-link" ${external}>
      <img class="screenshot" loading="lazy" decoding="async" src="${root}${escape(shot.file)}" width="${Number(shot.width)}" height="${Number(shot.height)}" alt="${escape(shot.alt)}"></a>
    ${shot.credit ? `<a class="proof" href="${root}assets/screenshots/credits.txt" ${external}>${escape(shot.credit)}</a>` : ''}</section>` : '';
  return `<div class="detail-top">${heading(p,data,page ? 'h1' : 'h2')}</div>
    <p class="detail-intro">${escape(p.description)}</p>
    ${page ? '<a class="jump-models" href="#compatibility">Модели и прошивки ↓</a><div class="program-columns"><div>' : ''}
    ${p.release ? section('Последний релиз') : ''}${releaseInfo(p.release,true)}
    ${page ? section('Что добавляет Станции') : ''}
    <ul class="feature-list">${p.features.map(feature=>`<li>${icon('chevron')}${escape(feature)}</li>`).join('')}</ul>
    <p class="requirements"><strong>Что понадобится</strong>${escape(p.requirements)}</p>
    ${installation(p, data.models, section)}
    <div class="detail-actions"><a class="repo-link" href="${escape(p.repo)}" ${external}>Открыть на GitHub${icon('external')}</a>
      ${star(p,true)}
      ${page ? '' : `<a class="repo-link permalink" href="${escape(projectPath(p))}">Страница программы${icon('chevron')}</a>`}
    </div>
    ${page ? screenshot + '</div>' : ''}
    ${compatibility(p,data.models,page,section)}${page ? '</div>' : screenshot}`;
}
