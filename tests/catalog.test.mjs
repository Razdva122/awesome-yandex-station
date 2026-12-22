import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterProjects, yamPackages } from '../catalog.mjs';
import { projectIcons, categoryIcons } from '../icons.mjs';

const { projects, models, categories } = JSON.parse(readFileSync(new URL('../catalog.json', import.meta.url), 'utf8'));

test('filters by model, purpose and firmware together', () => {
  const matches = filterProjects(projects, { model: 'lite2', category: 'voice', query: '0.369.1.46.4778258659' }, models, categories);
  assert.deepEqual(matches.map(project => project.name), ['Pulsar']);
  assert.equal(filterProjects(projects, { model: 'midi', query: '4778258659' }, models, categories).length, 0);
});

test('search recognizes Cyrillic letters and model aliases', () => {
  assert.ok(filterProjects(projects, { query: 'СТАНЦИЯ МИНИ 2' }, models, categories).some(project => project.name === 'Spotiya'));
  assert.ok(filterProjects(projects, { query: '  звезд  ' }, models, categories).length === 0);
});

test('default results are sorted by GitHub stars without changing source order', () => {
  const original = projects.map(project => project.name);
  const stars = filterProjects(projects, {}, models, categories).map(project => project.stars);
  assert.deepEqual(stars, [...stars].sort((a, b) => b - a));
  assert.deepEqual(projects.map(project => project.name), original);
});

test('compatibility references known models and each project has a unique icon and GitHub URL', () => {
  assert.equal(new Set(projects.map(project => project.icon)).size, projects.length);
  assert.equal(new Set(projects.map(project => project.repo)).size, projects.length);
  for (const project of projects) {
    assert.match(project.repo, /^https:\/\/github\.com\/[^/]+\/[^/]+$/);
    assert.ok(project.compatibility.length > 0);
    assert.ok(categories[project.category]);
    for (const item of project.compatibility) {
      assert.ok(models[item.model]);
      assert.ok(['tested', 'declared', 'experimental', 'emulated'].includes(item.status));
      const source = item.source || project.repo;
      if (source !== 'https://docs.neewfpv.com/yajarvis/models/') {
        assert.match(source, /^https:\/\/github\.com\//);
      } else {
        assert.equal(project.repo, 'https://github.com/newfpv/YaJarvis');
      }
    }
  }
});

test('all cards and categories have distinct, non-empty glyphs', () => {
  const glyphs = [
    ...projects.map(project => projectIcons[project.icon]),
    ...['', ...Object.keys(categories)].map(category => categoryIcons[category])
  ];
  for (const glyph of glyphs) assert.match(glyph, /<(path|circle|rect) /);
  assert.equal(new Set(glyphs).size, glyphs.length);
});

test('each screenshot has a local image, dimensions, description and source', () => {
  for (const { screenshot } of projects) {
    if (!screenshot) continue;
    assert.match(screenshot.file, /^assets\/screenshots\/[\w.-]+$/);
    assert.ok(readFileSync(new URL('../' + screenshot.file, import.meta.url)).length > 0);
    assert.ok(screenshot.width > 0 && screenshot.height > 0 && screenshot.alt.trim());
    assert.match(screenshot.source, /^https:\/\/github\.com\//);
  }
});

test('YAM only offers files listed by the current release for the configured model', () => {
  const install = { prefix: 'demo', platforms: { lite1: 'yandexmicro', mini2: 'yandexmini_2' }, afterInstall: 'demo setup' };
  const release = { version: 'v1.2.3', packages: [
    'demo-1.2.3-yandexmicro.yampkg', 'demo-1.2.2-yandexmini_2.yampkg', 'demo-1.2.3-plum.yampkg'
  ] };
  assert.deepEqual(yamPackages(install, release), [{
    model: 'lite1', file: 'demo-1.2.3-yandexmicro.yampkg', command: 'yam install demo-1.2.3-yandexmicro.yampkg\ndemo setup'
  }]);
  assert.deepEqual(yamPackages(install, null), []);
  assert.deepEqual(yamPackages(install, { ...release, version: 'v1.2.4' }), []);
  assert.deepEqual(yamPackages(install, { ...release, version: 'v1.2.3;exit' }), []);
});

test('YAM configuration uses either a registry command or compatible models', () => {
  for (const { yamInstall, compatibility } of projects) {
    if (!yamInstall) continue;
    assert.ok(yamInstall.note && yamInstall.source.startsWith('https://'));
    assert.notEqual(Boolean(yamInstall.command), Boolean(yamInstall.platforms));
    if (yamInstall.command) {
      assert.match(yamInstall.command, /^yam .*install /);
      continue;
    }
    assert.match(yamInstall.prefix, /^[a-z0-9-]+$/);
    for (const [model, platform] of Object.entries(yamInstall.platforms)) {
      assert.ok(compatibility.some(row => row.model === model));
      assert.match(platform, /^[a-z0-9_]+$/);
    }
  }
});
