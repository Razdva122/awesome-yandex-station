import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { filterProjects, withSnapshot } from '../catalog.mjs';
import { escape, icon, projectCard, projectDetails, projectPath } from '../views.mjs';
import { site, collection, discoveryTags, feed, llms, markdown, record, sitemap, software } from './discovery.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFile(join(root,file), 'utf8');

function resourceLinks(markdown, prefix = '') {
  return `<nav class="data-links" aria-label="Данные каталога">
      <a href="${markdown}">Markdown</a>
      <a href="${prefix}programs.json">JSON</a>
      <a href="${prefix}llms.txt">llms.txt</a>
    </nav>`;
}

function projectPage(p, data, info, version) {
  const title = `${p.name} — возможности и совместимость с Яндекс Станциями`;
  const description = p.description + ' Модели, прошивки и требования к установке.';
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)}</title>
  <meta name="description" content="${escape(description)}">
  <meta name="theme-color" content="#101015">
  ${discoveryTags(title, description, info.url, info.screenshot, software(info, title), info.markdown)}
  <link rel="icon" href="../../assets/station-mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="../../styles.css${version}">
  ${p.yamInstall ? `<script type="module" src="../../install.mjs${version}"></script>` : ''}
</head>
<body>
  <header class="site-header">
    <div class="frame header-inner">
      <a href="../../" class="wordmark"><img src="../../assets/station-mark.svg" alt="" width="29" height="29">awesome-yandex-station</a>
    </div>
  </header>
  <main class="frame project-page">
    <a class="back" href="../../#catalog">← Все программы для Яндекс Станций</a>
    <article>${projectDetails(p,data,true)}</article>
  </main>
  <footer class="frame site-footer">
    <p>Совместимость указана по документации и отчётам участников. Сведения проверены <time datetime="${data.checkedAt}">${data.checkedAt.split('-').reverse().join('.')}</time>.</p>
    ${resourceLinks('index.md','../../')}
  </footer>
</body>
</html>
`;
}

function homePage(template, data, records) {
  const title = template.match(/<title>(.+?)<\/title>/)[1];
  const description = template.match(/<meta name="description" content="([^"]+)"/)[1];
  const meta = discoveryTags(title, description, site, null, collection(title,description,records), site+'catalog.md');
  const cards = data.projects.map(p => projectCard(p,data)).join('\n');
  return template
    .replace('<!-- discovery -->', () => meta)
    .replace('<!-- resources -->', resourceLinks('catalog.md'))
    .replace(/(<span data-icon="([^"]+)"[^>]*>)(<\/span>)/g, (_,start,key,end) => start+icon(key)+end)
    .replace('id="loading"', 'id="loading" hidden')
    .replace('id="projects"></div>', () => `id="projects">${cards}</div>`);
}

export async function build(output, revision = '') {
  const version = revision ? '?v=' + encodeURIComponent(revision) : '';
  const data = withSnapshot(JSON.parse(await read('catalog.json')), JSON.parse(await read('github.json')));
  data.projects = filterProjects(data.projects, {}, data.models, data.categories);
  const slugs = new Set();
  for (const p of data.projects) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug || '') || slugs.has(p.slug)) {
      throw new Error(`Invalid or repeated project slug: ${p.slug}`);
    }
    slugs.add(p.slug);
  }
  const records = data.projects.map(p => record(p,data));
  const articles = records.map(p => markdown(p,data));
  const save = (file, contents) => writeFile(join(output,file), contents);
  await mkdir(output, {recursive:true});
  for (const entry of ['assets','catalog.json','github.json','styles.css']) {
    await cp(join(root,entry), join(output,entry), {recursive:true});
  }
  for (const file of ['app.mjs','catalog.mjs','views.mjs','install.mjs','icons.mjs']) {
    const source = await read(file);
    await save(file,source.replace(/from '(\.\/[\w-]+\.mjs)'/g, (_,path) => `from '${path}${version}'`));
  }
  const template = (await read('index.html')).replace('styles.css"',`styles.css${version}"`).replace('app.mjs"',`app.mjs${version}"`);
  await save('index.html',homePage(template,data,records));
  await save('sitemap.xml',sitemap(records));
  await save('llms.txt',llms(records,data.categories));
  await save('programs.json',JSON.stringify(feed(records,data),null,2)+'\n');
  await save('catalog.md',`# Программы для Яндекс Станций с Алисой\n\n[Каталог](${site})\n\n` +
    articles.map(md => md.replace(/^#/gm,'##')).join('\n---\n\n'));
  for (const [i,p] of data.projects.entries()) {
    const dir = projectPath(p);
    await mkdir(join(output,dir), {recursive:true});
    await save(dir+'index.html',projectPage(p,data,records[i],version));
    await save(dir+'index.md',articles[i]);
  }
  return records.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const total = await build(join(root,'_site'), process.argv[2]);
  console.log(`Built home, ${total} project pages, sitemap and machine-readable catalog.`);
}
