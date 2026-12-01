// Tests de bout en bout de la caisse, sans réseau : le vrai site (dist/) avec un faux Supabase.
// Lancer : npm test   (il faut Google Chrome installé ; sinon CHROME=/chemin/vers/chrome npm test)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const ROOT = path.resolve('dist');
const MOCK = fs.readFileSync(path.resolve('tests/mock-supabase.js'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/vendor/supabase.js') return res.end(MOCK); // faux Supabase
  const f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream');
  fs.createReadStream(f).pipe(res);
}).listen(0);
const URL0 = `http://localhost:${server.address().port}/index.html#caisse`;

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });
let ok = 0, ko = 0;
async function test(nom, fn) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; page.on('pageerror', e => errs.push(String(e)));
  try {
    await page.goto(URL0); await page.waitForSelector('#cq');
    await fn(page);
    if (errs.length) throw new Error('Erreur JavaScript : ' + errs[0]);
    console.log('  ✔', nom); ok++;
  } catch (e) { console.log('  ✘', nom, '\n     ', e.message); ko++; }
  await page.close();
}
const vendre = async (page, client, pid = 'p45') => {
  await page.click('#cq'); await page.keyboard.type(client); await page.keyboard.press('Enter');
  await page.click(`[data-pid="${pid}"]`); await page.click('#pay');
};
const attendre = (page, js, ms = 15000) => page.waitForFunction(js, null, { timeout: ms });
const egal = (a, b, m) => { if (a !== b) throw new Error(`${m} : attendu ${b}, obtenu ${a}`); };

await test('une vente part au serveur et le solde est mis à jour', async page => {
  await vendre(page, 'Alice');
  egal(await page.evaluate(() => JSON.parse(localStorage.barbu_outbox).length), 1, 'vente en file au moment du clic');
  await attendre(page, () => __mock.DB.transactions.length === 1);
  egal(await page.evaluate(() => __mock.DB.profiles[1].solde), 1870, 'solde serveur');
  await attendre(page, () => !document.getElementById('syncpill'));
});

await test('serveur muet : voyant rouge, puis envoi au retour', async page => {
  await page.evaluate(() => (__mock.mode = 'hang'));
  await vendre(page, 'Bob');
  await attendre(page, () => document.getElementById('syncpill')?.className === 'bad', 30000);
  await page.evaluate(() => (__mock.mode = 'ok'));
  await attendre(page, () => __mock.DB.transactions.length === 1, 40000);
  await attendre(page, () => !document.getElementById('syncpill'));
});

await test('réseau coupé puis page rechargée : la vente est gardée et repart', async page => {
  await page.evaluate(() => (__mock.mode = 'down'));
  await vendre(page, 'Alice');
  await page.waitForTimeout(500);
  egal(await page.evaluate(() => JSON.parse(localStorage.barbu_outbox).length), 1, 'vente gardée sur le poste');
  await page.reload(); await page.waitForSelector('#cq');
  await attendre(page, () => __mock.DB.transactions.length === 1);
  egal(await page.evaluate(() => JSON.parse(localStorage.barbu_outbox || '[]').length), 0, 'file vidée');
});

await test('annulation d’une vente : le client est recrédité côté serveur', async page => {
  await vendre(page, 'Alice');
  await attendre(page, () => __mock.DB.transactions.length === 1);
  await page.click('#cq'); await page.keyboard.type('Alice'); await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Annuler', exact: true }).first().click();
  await page.getByRole('button', { name: 'Confirmer l’annulation' }).click();
  await attendre(page, () => __mock.DB.transactions.some(t => t.type === 'annulation'));
  egal(await page.evaluate(() => __mock.DB.profiles[1].solde), 2000, 'solde après annulation');
});

await test('vue tuiles et navigation aux flèches', async page => {
  await page.click('[data-vue="tuiles"]');
  await page.click('#cq'); await page.keyboard.type('Bob'); await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight');
  egal(await page.evaluate(() => document.activeElement.dataset.pid), 'p13', 'article sélectionné');
});

console.log(`\n${ok} réussi(s), ${ko} échoué(s)`);
await browser.close(); server.close();
process.exit(ko ? 1 : 0);
