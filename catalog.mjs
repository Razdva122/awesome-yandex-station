export function withSnapshot(catalog, github) {
  if (!github) return catalog;
  return {
    ...catalog,
    githubCheckedAt: github.checkedAt,
    projects: catalog.projects.map(project => ({ ...project, ...github.repositories[project.repo] }))
  };
}

function normalize(value) {
  return value.toLocaleLowerCase('ru').replaceAll('ё', 'е');
}

// Platform IDs are specific to the project. Only offer files present in this release.
export function yamPackages(install, release) {
  if (!install?.platforms || !release?.version?.match(/^v?\d+(?:\.\d+)+$/)) return [];
  const version = release.version.replace(/^v/, '');
  return Object.entries(install.platforms).flatMap(([model, platform]) => {
    const file = `${install.prefix}-${version}-${platform}.yampkg`;
    if (!/^[a-z0-9][a-z0-9._-]+\.yampkg$/.test(file) || !release.packages?.includes(file)) return [];
    const command = [`yam install ${file}`, install.afterInstall].filter(Boolean).join('\n');
    return [{ model, file, command }];
  });
}

export function filterProjects(projects, filters, models, categories) {
  const words = normalize(filters.query || '').trim().split(/\s+/).filter(Boolean);

  return projects.filter(project => {
    if (filters.category && project.category !== filters.category) return false;
    const compatibility = project.compatibility.filter(item => !filters.model || item.model === filters.model);
    if (!compatibility.length) return false;

    const text = normalize([
      project.name,
      project.repo,
      project.description,
      ...(project.features || []),
      project.requirements,
      project.compatibilityNote,
      project.yamInstall ? 'YAM' : '',
      categories[project.category],
      ...compatibility.flatMap(item => [`Станция ${models[item.model]}`, item.variant, item.firmware, item.note])
    ].join(' '));

    return words.every(word => text.includes(word));
  }).sort((first, second) => second.stars - first.stars);
}
