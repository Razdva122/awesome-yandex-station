import { escape, modelName, packagesFor, projectPath, statuses } from '../views.mjs';

export const site = 'https://razdva122.github.io/awesome-yandex-station/';

export function record(p, data) {
  const url = site + projectPath(p);
  const files = packagesFor(p);
  const install = p.yamInstall;
  return {
    slug: p.slug, name: p.name, url, markdown: url + 'index.md', repo: p.repo,
    category: data.categories[p.category], description: p.description,
    features: p.features, requirements: p.requirements,
    stars: p.stars, release: p.release && {
      version: p.release.version, publishedAt: p.release.publishedAt, url: p.release.url
    },
    compatibilityNote: p.compatibilityNote,
    compatibility: p.compatibility.map(row => ({
      ...row, name: modelName(row, data.models), source: row.source || p.repo
    })),
    yam: install ? {
      note: install.note, source: install.source, command: install.command,
      files: files.map(f => ({...f, name: data.models[f.model]}))
    } : null,
    screenshot: p.screenshot && {url: site + p.screenshot.file, alt: p.screenshot.alt, source: p.screenshot.source}
  };
}

export function discoveryTags(title, description, url, image, structured, markdown) {
  return `<link rel="canonical" href="${url}">
  <link rel="sitemap" type="application/xml" href="${site}sitemap.xml">
  <link rel="describedby" type="text/plain" href="${site}llms.txt">
  <link rel="alternate" type="text/markdown" href="${markdown}">
  ${url === site ? `<link rel="alternate" type="application/json" href="${site}programs.json">` : ''}
  <meta name="robots" content="index,follow,max-image-preview:large">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="awesome-yandex-station">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${escape(image?.url || site+'assets/station.jpg')}">
  <meta property="og:image:alt" content="${escape(image?.alt || 'Яндекс Станция')}">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify(structured).replaceAll('<', '\\u003c')}</script>`;
}

export function collection(title, description, programs) {
  return {
    '@context':'https://schema.org', '@type':'CollectionPage', inLanguage:'ru',
    name:title, description, url:site,
    mainEntity: {
      '@type':'ItemList', numberOfItems:programs.length,
      itemListElement: programs.map(({name,url},i) => ({'@type':'ListItem',position:i+1,name,url}))
    }
  };
}

export function software(p, title) {
  return {
    '@context':'https://schema.org', '@type':'WebPage', inLanguage:'ru',
    name:title, description:p.description, url:p.url,
    isPartOf: {'@type':'CollectionPage',name:'Программы для Яндекс Станций',url:site},
    mainEntity: {
      '@type':'SoftwareApplication', name:p.name, url:p.url, sameAs:p.repo,
      applicationCategory:p.category, description:p.description, featureList:p.features,
      softwareRequirements:p.requirements, screenshot:p.screenshot?.url,
      softwareVersion:p.release?.version, releaseNotes:p.release?.url
    }
  };
}

export function sitemap(programs) {
  const urls = [site, ...programs.map(p => p.url)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url><loc>${escape(url)}</loc></url>`).join('\n')}
</urlset>
`;
}

const scope = 'Сведения собраны по документации и отчётам участников. Статус проверки относится к указанной модели, версии и функции. Наличие пакета не подтверждает работу на устройстве.';
export function markdown(p, data) {
  const lines = [
    `# ${p.name}`, '', p.description, '',
    `[Страница программы](${p.url}) · [GitHub](${p.repo}) · [Каталог](${site})`, '',
    `Категория — ${p.category}. Звёзд на GitHub — ${p.stars}.`,
    p.release ? `Последний стабильный релиз — [${p.release.version}](${p.release.url}), ${p.release.publishedAt.slice(0,10)}.` :
      'Стабильный релиз в GitHub Releases не указан.',
    '', '## Возможности', '', ...p.features.map(f => '- ' + f),
    '', '## Что понадобится', '', p.requirements,
    '', '## Модели и прошивки', '', scope, ''
  ];
  if (p.compatibilityNote) lines.push(p.compatibilityNote, '');
  for (const row of p.compatibility) {
    lines.push(`- **${row.name}** — ${statuses[row.status]}. Прошивка — ${row.firmware || 'не указана'}. ${row.note || ''} [Источник](${row.source})`);
  }
  if (p.yam) {
    lines.push('', '## Установка через YAM', '', p.yam.note, '', `[Инструкция проекта](${p.yam.source})`);
    if (p.yam.command) lines.push('', '~~~sh', p.yam.command, '~~~');
    for (const file of p.yam.files) {
      lines.push('', `### ${file.name}`, '', `[Скачать ${file.file}](${file.download})`, '', '~~~sh', file.command, '~~~');
    }
    if (!p.yam.command && !p.yam.files.length) lines.push('', 'Для текущего релиза пакет не подтверждён.');
  }
  if (p.screenshot) lines.push('', `[${p.screenshot.alt}](${p.screenshot.source})`);
  lines.push('', `Сведения о совместимости проверены ${data.checkedAt}. Данные GitHub от ${data.githubCheckedAt.slice(0,10)}.`, '');
  return lines.join('\n');
}

export function llms(programs, categories) {
  const lines = [
    '# awesome-yandex-station', '',
    '> Каталог программ для Яндекс Станций с Алисой. Музыка, голосовые помощники, умный дом, управление и пакеты YAM.', '',
    scope, '', '## Каталог', '',
    `- [Каталог с поиском](${site})`,
    `- [Все программы в Markdown](${site}catalog.md)`,
    `- [Структурированные данные JSON](${site}programs.json) — статусы совместимости, модели, прошивки, ссылки на отчёты, релизы и команды YAM.`
  ];
  for (const name of Object.values(categories)) {
    lines.push('', '## '+name,'');
    for (const p of programs.filter(p => p.category === name)) {
      lines.push(`- [${p.name}](${p.markdown}): ${p.description}`);
    }
  }
  return lines.join('\n') + '\n';
}

export function feed(programs, data) {
  return {version:1, url:site, language:'ru', checkedAt:data.checkedAt, githubCheckedAt:data.githubCheckedAt,
    compatibility:scope, statuses, projects:programs};
}
