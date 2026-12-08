'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const prefix = process.argv[2] || '/supremcar/';
if (!/^\/[a-z\d][a-z\d-]*\/$/.test(prefix)) throw new Error('Expected a project path, e.g. /supremcar/');
const root = __dirname;
const output = path.join(root, 'dist-pages');
const routes = new Set(JSON.parse(fs.readFileSync(path.join(root, 'service-routes.json'), 'utf8')));
const scripts = ['catalog.js', 'service-scenes.js', 'service-content.js', 'service-clips.js',
  'clip-player.js', 'catalog-search.js', 'editorial.js', 'stage-library.js', 'suprem-stage.js'];
const styles = ['vanta-stage.css', 'suprem-stage.css', 'stage-library.css', 'service-page.css'];
const bundles = new Map([...scripts, ...styles].map(name => {
  const contents = fs.readFileSync(path.join(root, name));
  const hash = createHash('sha256').update(contents).digest('hex').slice(0, 12);
  const extension = path.extname(name);
  return [name, {file: path.basename(name, extension) + '.' + hash + extension, contents}];
}));

function outputFile(relative, content) {
  const filename = path.join(output, relative);
  fs.mkdirSync(path.dirname(filename), {recursive: true});
  fs.writeFileSync(filename, content);
}

function render(filename) {
  const sourceURL = new URL(filename, 'https://preview.invalid/');
  const html = fs.readFileSync(path.join(root, filename), 'utf8');
  return html.replace('<head>', '<head><meta name="pages-preview" content="true">')
    .replace(/\b(href|src)="([^"]+)"/g, (original, attribute, value) => {
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value)) return original;
      const url = new URL(value, sourceURL);
      let pathname = url.pathname;
      const bundle = bundles.get(pathname.slice(1));
      if (bundle) pathname = '/' + bundle.file;
      if (pathname === '/index.html') pathname = '/';
      const route = pathname.endsWith('.html') ? pathname.slice(0, -5) : pathname;
      if (routes.has(route)) pathname = route + '/';
      return `${attribute}="${prefix.slice(0, -1)}${pathname}${url.search}${url.hash}"`;
    });
}

for (const [name, {file, contents}] of bundles) {
  outputFile(file, contents);
  outputFile(name, contents);
}
for (const name of ['index.html', '404.html']) outputFile(name, render(name));
for (const route of routes) {
  if (!/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]+$/.test(route)) throw new Error('Unsupported route: ' + route);
  const filename = route.slice(1) + '.html';
  const html = render(filename);
  outputFile(route.slice(1) + '/index.html', html);
  outputFile(filename, html);
}
fs.cpSync(path.join(root, 'assets'), path.join(output, 'assets'), {
  recursive: true,
  filter: src => fs.statSync(src).isDirectory() || /\.(?:webp|jpe?g|png|mp4|ico|woff2|svg)$/i.test(src)
});
outputFile('.nojekyll', '');
console.log(`Built Pages preview for ${prefix} (${routes.size} routes).`);
