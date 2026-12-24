import { filterProjects, yamPackages } from './catalog.mjs';
import { projectIcons, categoryIcons } from './icons.mjs';

const icons = {
  ...projectIcons,
  ...categoryIcons,
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  down: '<path d="M12 3v18m-7-7 7 7 7-7"/>',
  star: '<path d="m12 3 2.7 5.7 6.3.8-4.6 4.5 1.1 6.2-5.5-3-5.5 3 1.1-6.2L3 9.5l6.3-.8L12 3Z"/>',
  external: '<path d="M13 4h7v7M20 4l-9 9m7 0v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>'
};

const statuses = {
  tested: 'Проверено на устройстве',
  declared: 'Заявлено автором',
  experimental: 'Экспериментально',
  emulated: 'Проверено на стенде'
};
const filters = document.querySelector('#filters');
const results = document.querySelector('#projects');
const count = document.querySelector('#result-count');
const reset = document.querySelector('#reset');
const dialog = document.querySelector('#details');
const detailContent = document.querySelector('#details-content');
const loading = document.querySelector('#loading');

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (typeof content === 'string') node.textContent = content;
  else if (content) node.append(...content);
  return node;
}

function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = icons[name] || '';
  return svg;
}

for (const node of document.querySelectorAll('[data-icon]')) {
  node.replaceChildren(icon(node.dataset.icon));
}

function projectIcon(project) {
  return element('span', `project-icon category-${project.category}`, [icon(project.icon)]);
}

function categoryLabel(category, label) {
  return element('span', `category-label category-${category || 'all'}`, [
    icon(category), document.createTextNode(label)
  ]);
}

function hasYam(project) {
  return Boolean(project.yamInstall?.command || yamPackages(project.yamInstall, project.release).length);
}

function projectLabels(project, categories) {
  const labels = element('div', 'project-labels', [
    categoryLabel(project.category, categories[project.category])
  ]);
  if (hasYam(project)) {
    const badge = element('span', 'yam-badge', 'YAM');
    badge.title = 'Установка через YAM';
    labels.append(badge);
  }
  return labels;
}

function link(href, label, className, withIcon = false) {
  const node = element('a', className, label);
  node.href = href;
  node.target = '_blank';
  node.rel = 'noopener noreferrer';
  if (withIcon) node.append(icon('external'));
  return node;
}

function starLink(project, showLabel = false) {
  const contents = [icon('star')];
  if (showLabel) contents.push(document.createTextNode('Поставить звезду'));
  contents.push(element('span', 'star-count', String(project.stars)));
  const star = link(project.repo, contents, 'star');
  star.setAttribute('aria-label', `Поставить звезду программе ${project.name} на GitHub. Сейчас звёзд: ${project.stars}`);
  star.title = 'Открыть репозиторий и поставить звезду';
  return star;
}

const releaseDate = new Intl.DateTimeFormat('ru', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
});

function releaseInfo(release, detailed = false) {
  const date = element('time', '', releaseDate.format(new Date(release.publishedAt)));
  date.dateTime = release.publishedAt;
  const version = detailed
    ? link(release.url, release.version, 'release-link', true)
    : element('strong', '', release.version);
  return element('p', 'release-info', [version, date]);
}

function yamInstallSection({ yamInstall, release, repo }, models) {
  const { command, note, source } = yamInstall;
  const code = element('code', '', command);
  const copy = element('button', 'yam-copy', 'Копировать');
  copy.type = 'button';
  copy.setAttribute('aria-label', 'Копировать команду YAM');
  const status = element('span', 'yam-copy-status');
  status.setAttribute('role', 'status');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = 'Команда скопирована';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Команда выделена. Скопируйте её вручную.';
    }
  });

  const commands = element('div', 'yam-command', [element('pre', '', [code]), copy]);
  const section = element('section', 'yam-install', [
    element('h3', 'detail-section-title', 'Установка через YAM'),
    element('p', 'compatibility-note', note)
  ]);
  if (yamInstall.platforms) {
    const packages = yamPackages(yamInstall, release);
    if (!packages.length) {
      section.append(link(source, 'Проверьте доступность пакета в инструкции проекта', 'proof', true));
      return section;
    }
    const select = element('select', 'yam-model');
    select.setAttribute('aria-label', 'Модель Станции для пакета YAM');
    if (packages.length > 1) select.add(new Option('Выберите модель', ''));
    for (const { model } of packages) select.add(new Option(models[model], model));
    const download = link('', 'Скачать .yampkg', 'proof', true);
    const refresh = () => {
      const pkg = packages.find(item => item.model === select.value);
      status.textContent = '';
      commands.hidden = download.hidden = !pkg;
      code.textContent = pkg?.command || '';
      if (pkg) download.href = `${repo}/releases/download/${release.version}/${pkg.file}`;
    };
    select.addEventListener('change', refresh);
    refresh();
    section.append(
      element('p', 'compatibility-note', 'Скачайте файл для своей модели и перенесите его на Станцию. Выполните команду в папке с файлом.'),
      element('div', 'yam-package', [packages.length > 1 ? select : element('strong', '', models[packages[0].model]), download])
    );
  }
  section.append(commands, element('div', 'yam-install-footer', [
    link(source, 'Инструкция проекта', 'proof', true), status
  ]));
  return section;
}

function showDetails(project, data) {
  const { models, categories } = data;
  const title = element('h2', '', project.name);
  title.id = 'project-title';
  const head = element('div', 'detail-top', [
    projectIcon(project),
    element('div', '', [title, projectLabels(project, categories)]),
    dialog.querySelector('.dialog-close')
  ]);
  const intro = element('p', 'detail-intro', project.description);
  const github = link(project.repo, 'Открыть на GitHub', 'repo-link', true);
  const hasFirmware = project.compatibility.some(item => item.firmware);
  const rows = project.compatibility.map(item => {
    const modelName = item.variant ? `${models[item.model]} (${item.variant})` : models[item.model];
    const row = element('li', '', [
      element('div', 'compatibility-row', [
        element('strong', '', modelName),
        element('span', `compatibility-status ${item.status}`, statuses[item.status])
      ])
    ]);
    if (item.firmware) row.append(element('p', 'firmware', item.firmware));
    else if (hasFirmware && item.status === 'tested') {
      row.append(element('p', 'firmware-missing', 'Прошивка не указана'));
    }
    if (item.note) row.append(element('p', 'compatibility-note', item.note));
    row.append(link(item.source || project.repo, 'Источник', 'proof'));
    return row;
  });
  detailContent.replaceChildren(head, intro);
  if (project.release) {
    detailContent.append(element('section', '', [
      element('h3', 'detail-section-title', 'Последний релиз'),
      releaseInfo(project.release, true)
    ]));
  } else if (project.release === null) {
    detailContent.append(element('p', 'release-info', 'Стабильных релизов в GitHub Releases пока нет.'));
  }
  if (project.features?.length) {
    detailContent.append(
      element('ul', 'feature-list', project.features.map(feature =>
        element('li', '', [icon('chevron'), document.createTextNode(feature)])))
    );
  }
  if (project.requirements) {
    detailContent.append(element('p', 'requirements', [
      element('strong', '', 'Что понадобится'), document.createTextNode(project.requirements)
    ]));
  }
  if (project.yamInstall) detailContent.append(yamInstallSection(project, models));
  detailContent.append(
    element('div', 'detail-actions', [github, starLink(project, true)]),
    element('details', 'compatibility-disclosure', [
      element('summary', '', 'Модели и прошивки'),
      ...(!hasFirmware ? [element('p', 'firmware-missing', 'Версии прошивок не указаны.')] : []),
      ...(project.compatibilityNote ? [element('p', 'compatibility-note', project.compatibilityNote)] : []),
      element('ul', 'compatibility-list', rows)
    ])
  );
  if (project.screenshot) {
    const { file, alt, source, width, height, credit } = project.screenshot;
    const image = element('img', 'screenshot');
    image.alt = alt;
    image.width = width;
    image.height = height;
    image.decoding = 'async';
    const frame = link(source, '', 'screenshot-link');
    frame.append(image);
    image.addEventListener('error', () => frame.remove(), { once: true });
    image.src = file;
    detailContent.append(element('section', 'screenshot-section', [
      element('h3', 'detail-section-title', 'Как выглядит'),
      frame,
      ...(credit ? [link('assets/screenshots/credits.txt', credit, 'proof')] : [])
    ]));
  }
  dialog.showModal();
  dialog.scrollTop = 0;
}

function projectCard(project, data) {
  const github = link(project.repo, 'GitHub', 'repo-link', true);
  github.setAttribute('aria-label', `${project.name} на GitHub`);
  const details = element('button', 'detail-button', [document.createTextNode('Подробнее'), icon('chevron')]);
  details.type = 'button';
  details.setAttribute('aria-label', `Подробнее о программе ${project.name}`);
  details.setAttribute('aria-haspopup', 'dialog');
  details.addEventListener('click', () => showDetails(project, data));
  return element('article', 'project', [
    element('div', 'project-top', [
      projectIcon(project),
      element('div', '', [
        element('h3', '', project.name),
        projectLabels(project, data.categories)
      ]),
      starLink(project)
    ]),
    element('p', 'project-description', project.description),
    ...(project.release ? [releaseInfo(project.release)] : []),
    element('div', 'project-actions', [details, github])
  ]);
}

function initialize(data) {
  const { projects, models, categories, checkedAt, githubCheckedAt } = data;
  const controls = filters.elements;
  const plural = new Intl.PluralRules('ru');
  const pluralNames = { one: 'программа', few: 'программы', many: 'программ', other: 'программ' };

  const options = document.querySelector('#category-options');
  for (const [value, label] of [['', 'Все'], ...Object.entries(categories)]) {
    const radio = element('input', 'category-radio');
    radio.type = 'radio';
    radio.name = 'category';
    radio.value = value;
    radio.defaultChecked = value === '';
    options.append(element('label', 'category-option', [radio, categoryLabel(value, label)]));
  }
  const formatDate = new Intl.DateTimeFormat('ru', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  });
  const dates = [`Карточки проверены ${formatDate.format(new Date(checkedAt))}`];
  if (githubCheckedAt && githubCheckedAt.slice(0, 10) !== checkedAt) {
    dates.push(`GitHub обновлён ${formatDate.format(new Date(githubCheckedAt))}`);
  }
  document.querySelector('#catalog-date').textContent = dates.join(' · ');

  function clear() {
    filters.reset();
    render();
    controls.query.focus();
  }

  function render() {
    const { category, query } = Object.fromEntries(new FormData(filters));
    const matched = filterProjects(projects, { category, query }, models, categories);
    count.textContent = `${matched.length} ${pluralNames[plural.select(matched.length)]}`;
    reset.hidden = !(category || query.trim());
    document.querySelector('#sort-note').hidden = matched.length === 0;

    if (matched.length) {
      results.replaceChildren(...matched.map(project => projectCard(project, data)));
    } else {
      const button = element('button', 'text-button', 'Сбросить фильтры');
      button.type = 'button';
      button.addEventListener('click', clear);
      results.replaceChildren(element('div', 'empty', [
        element('h3', '', 'Программы не найдены'),
        element('p', 'muted', 'Попробуйте другой запрос или модель.'),
        button
      ]));
    }
  }

  filters.addEventListener('input', render);
  filters.addEventListener('submit', event => event.preventDefault());
  reset.addEventListener('click', clear);
  filters.hidden = false;
  document.querySelector('#result-bar').hidden = false;
  loading.hidden = true;
  render();
}

async function loadJson(file) {
  const url = new URL(file, import.meta.url);
  url.search = new URL(import.meta.url).search;
  const response = await fetch(url, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

try {
  const [catalog, github] = await Promise.all([
    loadJson('catalog.json'),
    loadJson('github.json').catch(() => null)
  ]);
  if (github) {
    catalog.projects = catalog.projects.map(project => ({
      ...project,
      ...github.repositories[project.repo]
    }));
    catalog.githubCheckedAt = github.checkedAt;
  }
  initialize(catalog);
} catch (error) {
  loading.replaceChildren(document.createTextNode('Не удалось загрузить каталог. '),
    element('a', 'proof', 'Открыть данные каталога'));
  loading.querySelector('a').href = 'catalog.json';
  console.error(error);
}
