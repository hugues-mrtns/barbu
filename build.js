// Construit le site dans dist/ : un seul index.html (CSS + JS intégrés) + les fichiers statiques.
// Usage : node build.js        (aucune dépendance)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SRC = path.join(__dirname, 'src');
const OUT = path.join(__dirname, 'dist');

const css = fs.readFileSync(path.join(SRC, 'css/app.css'), 'utf8');
const jsDir = path.join(SRC, 'js');
const js = fs
  .readdirSync(jsDir)
  .filter(f => f.endsWith('.js'))
  .sort()
  .map(f => fs.readFileSync(path.join(jsDir, f), 'utf8'))
  .join('\n');

let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
for (const [mark, content] of [['<!-- @css -->', css], ['<!-- @js -->', js]]) {
  if (!html.includes(mark)) throw new Error(`Repère ${mark} absent de src/index.html`);
  html = html.split(mark).join(content);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.cpSync(path.join(__dirname, 'public'), OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), html);

// Version du cache hors ligne = empreinte du contenu : chaque mise en ligne force la mise à jour des postes
const version = crypto.createHash('sha1').update(html).digest('hex').slice(0, 10);
const sw = fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8').replace('__VERSION__', version);
fs.writeFileSync(path.join(OUT, 'sw.js'), sw);

console.log(`dist/ prêt · ${(html.length / 1024).toFixed(0)} Ko · version ${version}`);
