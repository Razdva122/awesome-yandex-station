import { filterProjects, withSnapshot } from './catalog.mjs';
import { categoryLabel, icon, projectCard, projectDetails } from './views.mjs';
import { enhanceInstall } from './install.mjs';

const filters = document.querySelector('#filters');
const results = document.querySelector('#projects');
const count = document.querySelector('#result-count');
const reset = document.querySelector('#reset');
const dialog = document.querySelector('#details');
const detailContent = document.querySelector('#details-content');
const loading = document.querySelector('#loading');
const prerendered = Boolean(results.querySelector('article'));

for (const node of document.querySelectorAll('[data-icon]')) {
  if (!node.children.length) node.innerHTML = icon(node.dataset.icon);
}

function showDetails(project, data) {
  const close = dialog.querySelector('.dialog-close');
  detailContent.innerHTML = projectDetails(project, data);
  detailContent.querySelector('.detail-top').append(close);
  if (!prerendered) detailContent.querySelector('.permalink').remove();
  enhanceInstall(detailContent);
  const image = detailContent.querySelector('.screenshot');
  image?.addEventListener('error', () => image.closest('.screenshot-section').remove(), { once: true });
  dialog.showModal();
  dialog.scrollTop = 0;
}

function initialize(data) {
  const { projects, models, categories, checkedAt, githubCheckedAt } = data;
  const controls = filters.elements;
  const plural = new Intl.PluralRules('ru');
  const pluralNames = { one: 'программа', few: 'программы', many: 'программ', other: 'программ' };
  const options = document.querySelector('#category-options');
  for (const [value, label] of [['', 'Все'], ...Object.entries(categories)]) {
    const radio = document.createElement('input');
    radio.className = 'category-radio';
    radio.type = 'radio';
    radio.name = 'category';
    radio.value = value;
    radio.defaultChecked = value === '';
    const option = document.createElement('label');
    option.className = 'category-option';
    option.append(radio);
    option.insertAdjacentHTML('beforeend', categoryLabel(value,label));
    options.append(option);
  }
  const formatDate = new Intl.DateTimeFormat('ru', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  });
  const dates = [`Карточки проверены ${formatDate.format(new Date(checkedAt))}`];
  if (githubCheckedAt && githubCheckedAt.slice(0, 10) !== checkedAt) {
    dates.push(`GitHub обновлён ${formatDate.format(new Date(githubCheckedAt))}`);
  }
  document.querySelector('#catalog-date').textContent = dates.join(' · ');

  const bySlug = new Map(projects.map(p => [p.slug, p]));
  if (!prerendered) {
    results.innerHTML = filterProjects(projects, {}, models, categories).map(p => projectCard(p, data)).join('');
  }
  const cards = [...results.querySelectorAll('.project')];
  for (const card of cards) {
    const link = card.querySelector('.detail-button');
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      // Keep native link behaviour for opening a standalone page in a new tab.
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
      const project = bySlug.get(card.dataset.slug);
      if (!project) return;
      event.preventDefault();
      showDetails(project, data);
    });
  }

  const empty = document.createElement('div');
  empty.className = 'empty';
  empty.innerHTML = '<h3>Программы не найдены</h3><p class="muted">Попробуйте другой запрос или модель.</p><button type="button" class="text-button">Сбросить фильтры</button>';
  empty.querySelector('button').addEventListener('click', clear);
  results.append(empty);

  function clear() {
    filters.reset();
    render();
    controls.query.focus();
  }

  function render() {
    const { category, query } = Object.fromEntries(new FormData(filters));
    const matched = filterProjects(projects, { category, query }, models, categories);
    const visible = new Set(matched.map(p => p.slug));
    for (const card of cards) card.hidden = !visible.has(card.dataset.slug);
    empty.hidden = matched.length !== 0;
    count.textContent = `${matched.length} ${pluralNames[plural.select(matched.length)]}`;
    reset.hidden = !(category || query.trim());
    document.querySelector('#sort-note').hidden = !matched.length;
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
  initialize(withSnapshot(catalog, github));
} catch (error) {
  loading.hidden = false;
  loading.textContent = prerendered ? 'Поиск недоступен. Все программы перечислены ниже.' : 'Не удалось загрузить каталог.';
  console.error(error);
}
