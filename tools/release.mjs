/* Trägt Version, Dateiliste und den Namen des Spiels überall ein, wo sie gebraucht werden.
   Aufruf: npm run release. Mit --check wird nur geprüft, ob alles aktuell ist. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, NAME, manifestFile } from '../js/config.js';
import { de } from '../js/i18n/de.js';
import { en } from '../js/i18n/en.js';
import { es } from '../js/i18n/es.js';
import { fr } from '../js/i18n/fr.js';

const ABOUT = { de: de.about, en: en.about, fr: fr.about, es: es.about };

const root = fileURLToPath(new URL('..', import.meta.url));
const read = file => readFileSync(join(root, file), 'utf8');

const walk = dir =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );

export const appFiles = () =>
  [
    './',
    './index.html',
    ...LANGS.map(manifestFile),
    ...readdirSync(root)
      .filter(f => /^icon-[\w-]+\.png$/.test(f))
      .map(f => `./${f}`),
    ...['assets', 'css', 'js']
      .flatMap(walk)
      .filter(f => /\.(js|css|woff2|webp|png|svg)$/.test(f))
      .map(f => `./${relative(root, join(root, f)).replaceAll('\\', '/')}`),
  ].sort();

export const appVersion = () => /APP_VERSION = '([^']+)'/.exec(read('js/config.js'))[1];

const html = s => s.replaceAll('&', '&amp;');

export const expected = () => ({
  'sw.js': read('sw.js')
    .replace(/const VERSION = '[^']*';/, `const VERSION = '${appVersion()}';`)
    .replace(
      /const FILES = \[[^\]]*\];/,
      `const FILES = [\n${appFiles()
        .map(f => `  '${f}',\n`)
        .join('')}];`,
    ),
  /* Solange die App noch nicht läuft, steht alles auf Englisch da. Danach gilt die Sprache des Geräts. */
  'index.html': read('index.html')
    .replace(/<title>[^<]*</, `<title>${html(NAME.en)}<`)
    .replace(/(apple-mobile-web-app-title" content=")[^"]*/, `$1${html(NAME.en)}`)
    .replace(/(name="description"\s+content=")[^"]*/, `$1${html(`${NAME.en}: ${ABOUT.en}`)}`),
  ...Object.fromEntries(
    LANGS.map(lang => [
      manifestFile(lang).slice(2),
      JSON.stringify(
        {
          ...JSON.parse(read('manifest.webmanifest')),
          name: NAME[lang],
          short_name: NAME[lang],
          description: ABOUT[lang][0].toUpperCase() + ABOUT[lang].slice(1),
          lang,
        },
        null,
        2,
      ) + '\n',
    ]),
  ),
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const [file, content] of Object.entries(expected())) {
    let now = '';
    try {
      now = read(file);
    } catch {}
    if (now === content) continue;
    stale++;
    if (!check) writeFileSync(join(root, file), content);
    console.log(check ? `${file} ist nicht aktuell` : `${file} geschrieben`);
  }
  console.log(`Version ${appVersion()}, ${appFiles().length} Dateien`);
  if (check && stale) process.exit(1);
}
