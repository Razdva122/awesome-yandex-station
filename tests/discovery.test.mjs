import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../scripts/build-site.mjs';
import { discoveryTags, site } from '../scripts/discovery.mjs';
import { escape, projectCard, projectDetails } from '../views.mjs';

const catalog = JSON.parse(await readFile(new URL('../catalog.json',import.meta.url)));
const read = name => readFile(join(dir,name),'utf8');
const ld = html => JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
let dir, home, feed;
before(async () => {
  dir = await mkdtemp(join(tmpdir(),'station-test-'));
  await build(dir,'test-revision');
  home = await read('index.html');
  feed = JSON.parse(await read('programs.json'));
});
after(async () => {
  if (dir) await rm(dir,{recursive:true,force:true});
});

test('static catalog, sitemap and structured data link to the same canonical URLs',async () => {
  const count = catalog.projects.length;
  const urls = feed.projects.map(p => p.url);
  const map = await read('sitemap.xml');
  assert.equal(new Set(urls).size,count);
  assert.equal((home.match(/<article class="project"/g) || []).length,count);
  assert.ok(home.includes(`rel="canonical" href="${site}"`));
  assert.deepEqual([...map.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]),[site,...urls]);
  assert.deepEqual(ld(home).mainEntity.itemListElement.map(item=>item.url),urls);
  assert.deepEqual([...home.matchAll(/class="detail-button" href="([^"]+)"/g)].map(m=>site+m[1]),urls);
  assert.ok(home.includes('app.mjs?v=test-revision'));
  assert.ok((await read('views.mjs')).includes('icons.mjs?v=test-revision'));
});

test('without JS, each project has a unique page, sources, compatibility, Markdown and YAM details',async () => {
  const llms = await read('llms.txt');
  const full = await read('catalog.md');
  const titles = new Set();
  for (const p of catalog.projects) {
    const dir = `projects/${p.slug}/`;
    const html = await read(dir+'index.html');
    const md = await read(dir+'index.md');
    const item = feed.projects.find(item=>item.slug === p.slug);
    assert.equal(item.url,site+dir);
    assert.equal(item.markdown,item.url+'index.md');
    assert.ok(llms.includes(item.markdown));
    assert.ok(full.includes(item.url));
    assert.ok(html.includes(`rel="canonical" href="${item.url}"`));
    assert.ok(html.includes(`rel="alternate" type="text/markdown" href="${item.markdown}"`));
    assert.equal(ld(html).mainEntity.sameAs,p.repo);
    assert.equal(ld(html).mainEntity.name,p.name);
    titles.add(html.match(/<title>(.+?)<\/title>/)[1]);
    assert.ok(html.includes(`<h1>${escape(p.name)}</h1>`));
    assert.ok(html.includes(escape(p.description)) && md.includes(p.description));
    assert.equal(item.compatibility.length,p.compatibility.length);
    for (const [i,row] of p.compatibility.entries()) {
      const expected = row.source || p.repo;
      assert.equal(item.compatibility[i].status,row.status);
      assert.equal(item.compatibility[i].source,expected);
      assert.ok(html.includes(escape(expected)) && md.includes(expected));
      if (row.firmware) assert.ok(html.includes(escape(row.firmware)) && md.includes(row.firmware));
    }
    assert.equal(item.yam?.command,p.yamInstall?.command);
    if (item.yam) {
      for (const file of item.yam.files) {
        assert.ok(html.includes(escape(file.download)) && md.includes(file.download));
        assert.ok(html.includes(escape(file.command)) && md.includes(file.command));
      }
      if (item.yam.command) assert.ok(html.includes(escape(item.yam.command)) && md.includes(item.yam.command));
    }
  }
  assert.equal(titles.size,catalog.projects.length);
});

test('text in catalog fields and release tags stays text in HTML and JSON-LD',() => {
  const value = 'A & "</script><b>title</b>';
  const p = {...catalog.projects[0],name:value, release:{version:value,url:'https://github.com/',publishedAt:'2026-01-01'}};
  const tags = discoveryTags(value,value,site,null,{name:value},site+'catalog.md');
  assert.equal(ld(tags).name,value);
  for (const html of [tags,projectCard(p,catalog),projectDetails(p,catalog,true)]) {
    assert.ok(html.includes(escape(value)));
    assert.ok(!html.includes('<b>title'));
  }
});
