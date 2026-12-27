/* Spielt die App im Browser durch. Einmalig vorher: npm install && npx playwright install chromium */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { chromium } from 'playwright';
import { serve } from '../tools/serve.mjs';

let server, browser, url;

before(async () => {
  server = await serve();
  url = `http://localhost:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => {
  await browser.close();
  server.close();
});

const player = done => ({
  id: 'p1',
  name: 'Mia',
  av: 1,
  done: Object.fromEntries((done || []).map(id => [id, { coin: 3 }])),
  task: {},
});

async function open({
  data,
  hash = '',
  width = 390,
  height = 844,
  motion = 'reduce',
  scheme = 'light',
  model = false,
} = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    locale: 'de-DE',
    reducedMotion: motion,
    colorScheme: scheme,
    serviceWorkers: 'block',
  });
  /* Ohne bewegte Bilder laufen die Tests schneller */
  if (motion === 'reduce')
    data = {
      v: 1,
      lang: null,
      theme: 'auto',
      sound: true,
      haptic: true,
      players: [],
      ...data,
      motion: false,
    };
  if (data)
    await context.addInitScript(
      d => localStorage.getItem('schatztruhe1') || localStorage.setItem('schatztruhe1', d),
      JSON.stringify(data),
    );
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  /* Die gezeichnete Truhe ist im Test schneller, das 3D-Modell hat eigene Tests */
  await page.goto(url + (model ? '' : '?3d=0') + hash);
  await page.waitForSelector('#app > *');
  await page.evaluate(async () => {
    const [router, state, tasks] = await Promise.all([
      import('./js/core/router.js'),
      import('./js/core/state.js'),
      import('./js/core/tasks.js'),
    ]);
    window.T = { ...router, ...state, ...tasks };
  });
  /* In der räumlichen Truhe zählt die Mitte des gezeichneten Platzes */
  const tapChest = async sel => {
    const [x, y] = await page.evaluate(q => {
      const r = document.querySelector(q).getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, `${sel} rect`);
    await page.mouse.click(x, y);
  };
  const tap = sel =>
    sel.startsWith('#chest ') ? tapChest(sel) : page.locator(sel).first().click({ timeout: 4000 });
  const close = async () => {
    assert.deepEqual(errors, []);
    await context.close();
  };
  return { page, tap, close };
}

const saved = (lang = 'de', extra = {}, done) => ({
  v: 1,
  lang,
  theme: 'auto',
  sound: false,
  haptic: false,
  players: [player(done)],
  active: 'p1',
  ...extra,
});

/** Baut Schatz i auf und klappt die Truhe zu. */
async function solve({ page, tap }, i) {
  await page.evaluate(n => T.go('task', { i: n }), i);
  if (await page.locator('[data-act=cleared]').count()) await tap('[data-act=cleared]');
  const steps = await page.evaluate(n => T.TASKS[n].clues.length, i);
  for (let s = 0; s < steps; s++) await tap('[data-act=placed]');
  await closeSheet(page);
  await tap('.dock [data-act=check]');
  await tap('[data-act=shutYes]');
  await page.waitForSelector('.win', { timeout: 4000 });
}

const closeSheet = async page => {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
};

/** Springt in Schatz i direkt zum Knobeln. */
const ready = (page, i) =>
  page.evaluate(n => {
    const x = T.TASKS[n];
    Object.assign(T.taskState(x), { setup: x.clues.length, clear: 1 });
    T.player().fits = 1;
    T.go('task', { i: n });
  }, i);

/** Zeigt der App, wie die offenen Riegel liegen. */
async function lay({ page, tap }, list) {
  for (const s of list) {
    await tap(`#chest [data-act=slot][data-k="${s.k}"]`);
    await tap(`#sheet [data-act=layPick][data-n="${s.rod}"]`);
    await tap(`#sheet [data-act=layPut][data-side="${s.side}"][data-flip="${+s.flip}"]`);
    await page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
  }
}

describe('Durchspielen', { concurrency: 4 }, () => {
  test('Einrichten: erst das Kind, dann ein Erwachsener, dann wieder das Kind', async () => {
    const a = await open();
    await a.tap('.wcard [data-act=wStep]');
    await a.page.fill('#nm', 'Mia');
    await a.tap('.wcard .pri');
    /* Übergabe: Bis hier steht nirgends etwas vom Geheimfach */
    assert.doesNotMatch(await a.page.innerText('#app'), /Geheimfach/);
    await a.tap('.wcard .pri');
    await a.tap('.lids [data-l=flat]');
    assert.equal(await a.page.locator('.wcard .pri').count(), 0, 'erst das Geheimfach wählen');
    await a.tap('[data-act=drawerPick][data-v="0"]');
    await a.tap('.wcard .pri');
    await a.tap('.wcard .pri');
    await a.tap('[data-act=printKind][data-v="a4"]');
    await a.tap('#sheet [data-act=print]');
    await a.page.waitForSelector('#pov');
    await a.tap('[data-act=printClose]');
    await a.tap('[data-act=setupDone]');
    assert.doesNotMatch(await a.page.innerText('#app'), /Geheimfach/);
    await a.tap('[data-act=start]');
    assert.match(await a.page.innerText('.bubble'), /Mia/);
    assert.equal(await a.page.locator('.gcard').count(), 0);
    assert.deepEqual(await a.page.evaluate(() => [T.app.data.lid, T.app.data.drawer]), ['flat', false]);
    await a.close();
  });

  test('Sprache: Deutsch, Französisch und Spanisch nach dem Gerät, sonst Englisch, die eigene Wahl bleibt', async () => {
    for (const [locale, lang, name] of [
      ['de-AT', 'de', 'Knopf & Kringel'],
      ['es-MX', 'es', 'Botón y Anilla'],
      ['fr-CA', 'fr', 'Bouton & Annelle'],
      ['en-US', 'en', 'Button & Ringlet'],
      ['it-IT', 'en', 'Button & Ringlet'],
      ['pl', 'en', 'Button & Ringlet'],
    ]) {
      const context = await browser.newContext({ locale, serviceWorkers: 'block' });
      const page = await context.newPage();
      await page.goto(url);
      await page.waitForSelector('.welcome');
      const seen = () =>
        page.evaluate(() =>
          [
            document.documentElement.lang,
            document.title,
            fetch(document.querySelector('link[rel=manifest]').href).then(r => r.json()),
          ].reduce(async (all, x) => [...(await all), await x], Promise.resolve([])),
        );
      const [is, title, manifest] = await seen();
      assert.deepEqual([is, title, manifest.name, manifest.lang], [lang, name, name, lang], locale);
      await page.click('.langs [data-l=fr]');
      await page.reload();
      await page.waitForSelector('.welcome');
      assert.equal((await seen())[0], 'fr', locale);
      await context.close();
    }
  });

  test('Kein Erwachsener da: Die Schatzkarte erinnert ans Einrichten und ans Drucken', async () => {
    const a = await open();
    await a.tap('.wcard [data-act=wStep]');
    await a.tap('.wcard .pri');
    await a.tap('.wcard .txt');
    await a.tap('[data-act=start]');
    /* Solange die App die Truhe nicht kennt, verspricht sie kein Geheimfach */
    await solve(a, 0);
    assert.equal(await a.page.locator('[data-act=secret]').count(), 0);
    await a.page.evaluate(() => T.go('home'));
    await a.tap('.gcard [data-act=setup]');
    await a.tap('.lids [data-l=arch]');
    await a.tap('[data-act=drawerPick][data-v="1"]');
    await a.tap('.wcard .pri');
    await a.tap('.wcard .pri');
    await a.tap('[data-act=setupDone]');
    await a.page.waitForSelector('.view.home');
    await a.tap('.gcard [data-act=printSheet]');
    await a.tap('#sheet [data-act=print]');
    await a.page.waitForSelector('#pov');
    await a.tap('[data-act=printClose]');
    assert.equal(await a.page.locator('.gcard').count(), 0);
    await solve(a, 1);
    await a.tap('[data-act=secret]');
    await a.page.waitForSelector('.secret');
    await a.close();
  });

  test('Andere Riegelfarben: Die Einführung geht danach weiter', async () => {
    const a = await open();
    await a.tap('.wcard [data-act=wStep]');
    await a.tap('.wcard .pri');
    await a.tap('.wcard .pri');
    await a.tap('.lids [data-l=arch]');
    await a.tap('[data-act=drawerPick][data-v="1"]');
    await a.tap('.wcard .pri');
    await a.tap('[data-act=paint]');
    await a.tap('.paint [data-n="3"]');
    await a.tap('#sheet [data-act=setColor][data-c="#c2185b"]');
    await a.page.waitForFunction(() => T.app.data.colors[2] === '#c2185b');
    await a.page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
    assert.equal(await a.page.locator('.welcome .paint button').count(), 10);
    await a.tap('.wcard .pri');
    await a.tap('[data-act=setupDone]');
    await a.tap('[data-act=start]');
    await a.page.waitForSelector('.view.home');
    await a.close();
  });

  test('Bildschirmtastatur verdeckt weder Namen noch Tiere, Farbcode oder neuen Spieler', async () => {
    const context = await browser.newContext({
      viewport: { width: 411, height: 860 },
      locale: 'de-DE',
      hasTouch: true,
      isMobile: true,
      serviceWorkers: 'block',
    });
    /* Im Test gibt es keine Tastatur. Der sichtbare Bereich wird so klein gemeldet, wie sie ihn macht. */
    await context.addInitScript(() => {
      let h = 0;
      Object.defineProperty(visualViewport, 'height', { get: () => h || innerHeight });
      window.keys = v => {
        h = v;
        visualViewport.dispatchEvent(new Event('resize'));
      };
    });
    const page = await context.newPage();
    const free = 500;
    const seen = async sel => {
      await page.waitForTimeout(500);
      const b = await page.locator(sel).boundingBox();
      assert.ok(b && b.y >= 0 && b.y + b.height <= free, `${sel}: ${JSON.stringify(b)}`);
    };
    const type = async sel => {
      await page.tap(sel);
      await page.evaluate(v => window.keys(v), free);
    };
    await page.goto(`${url}?3d=0`);
    await page.evaluate(async () => (window.S = await import('./js/core/state.js')));
    await page.tap('.wcard [data-act=wStep]');
    await type('#nm');
    await page.keyboard.type('Mia');
    await seen('#nm');
    await seen('#avpick');
    await page.tap('#avpick [data-i="3"]');
    assert.equal(await page.evaluate(() => window.S.app.form.av), 3);
    await page.evaluate(() => window.keys(0));
    await page.waitForFunction(() => !document.documentElement.classList.contains('typing'));
    assert.equal(await page.inputValue('#nm'), 'Mia');
    await page.tap('.wcard .pri');
    await page.tap('.wcard .txt');
    await page.tap('[data-act=start]');
    await page.waitForSelector('.view.home');
    const act = (name, d) =>
      page.evaluate(
        async ([n, v]) => (await import('./js/actions/registry.js')).ACTIONS[n](v),
        [name, d || {}],
      );
    await act('addForm');
    await type('#nm2');
    await seen('#nm2');
    await page.evaluate(() => window.keys(0));
    await act('mix', { n: 4 });
    await type('#mixcode');
    await seen('#mixcode');
    await seen('#mixpv');
    await context.close();
  });

  test('Eigene Riegelfarbe mischen und Farbcode eingeben', async () => {
    const a = await open({ data: saved() });
    const mixer = async n => {
      await a.page.evaluate(() => T.go('bars'));
      await a.tap(`[data-act=color][data-n="${n}"]`);
      await a.tap('#sheet [data-act=mix]');
    };
    const color = n => a.page.evaluate(i => T.app.data.colors[i - 1], n);
    /* Weiß: Der Farbton allein würde nichts ändern, die App stellt dann Kraft und Helligkeit mit */
    await mixer(9);
    await a.page.fill('#mixh', '120');
    await a.tap('[data-act=mixTake]');
    await a.page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
    assert.match(await color(9), /^#([0-9a-f]{2})([0-9a-f]{2})\1$/);
    await mixer(4);
    await a.page.fill('#mixcode', 'FF8800');
    await a.tap('[data-act=mixTake]');
    await a.page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
    assert.equal(await color(4), '#ff8800');
    /* Schließen ohne Übernehmen ändert nichts */
    await mixer(4);
    await a.page.fill('#mixl', '5');
    await closeSheet(a.page);
    assert.equal(await color(4), '#ff8800');
    await a.close();
  });

  test('Karten drucken: echte Größe, Mitte, Verschiebung und Rückseiten', async () => {
    const a = await open({ data: saved() });
    const sheets = (what, fix) =>
      a.page.evaluate(
        async ([w, f]) => {
          Object.assign(T.app.data.cardPrint, f);
          const { preparePrint } = await import('/js/print/output.js');
          preparePrint(w, true);
          return [...document.querySelectorAll('#print .page')].length;
        },
        [what, fix],
      );
    const boxes = async () => {
      await a.page.emulateMedia({ media: 'print' });
      const r = await a.page.evaluate(() => {
        const mm = 96 / 25.4;
        return [...document.querySelectorAll('#print .page')].map(page => {
          const p = page.getBoundingClientRect(),
            c = [...page.querySelectorAll('.card')].map(e => e.getBoundingClientRect()),
            left = Math.min(...c.map(b => b.left)) - p.left,
            top = Math.min(...c.map(b => b.top)) - p.top;
          return [left / mm, top / mm, c[0].width / mm, c[0].height / mm].map(v => Math.round(v * 10) / 10);
        });
      });
      await a.page.emulateMedia({ media: null });
      return r;
    };
    const none = { front_x_mm: 0, front_y_mm: 0, back_x_mm: 0, back_y_mm: 0, flip_edge: 'long' };
    assert.equal(await sheets('cards', none), 18);
    for (const b of await boxes()) assert.deepEqual(b, [10, 14.5, 95, 67]);
    assert.equal(await sheets('single', { front_x_mm: -6, back_x_mm: -2, back_y_mm: 3 }), 36);
    (await boxes()).forEach((b, i) => assert.deepEqual(b.slice(0, 2), i % 2 ? [8, 17.5] : [4, 14.5]));
    assert.equal(await a.page.locator('#print .rear .cback').count(), 144);
    await sheets('cards', { flip_edge: 'short' });
    assert.deepEqual((await boxes())[1].slice(0, 2), [12, 11.5]);
    /* Einstellen in der App */
    await a.page.evaluate(() => (T.app.data.cardPrint.front_x_mm = 0));
    await a.page.evaluate(() => {
      document.getElementById('print').remove();
      document.body.classList.remove('printing');
      T.go('settings');
    });
    await a.close();
  });

  test('Testblatt: Lineale bleiben in der Blattmitte, die Vierecke gehen mit dem Ausgleich', async () => {
    const a = await open({ data: saved() });
    const middle = fix =>
      a.page.evaluate(async f => {
        Object.assign(T.app.data.cardPrint, f);
        const { preparePrint } = await import('/js/print/output.js');
        preparePrint('test', true);
        return [...document.querySelectorAll('#print .plan')].map(svg => {
          const frame = k => +svg.querySelector('.frame').getAttribute(k),
            rulers = [...svg.querySelectorAll('.ruler')].map(r => r.transform.baseVal.getItem(0).matrix);
          return [
            frame('x') + frame('width') / 2,
            frame('y') + frame('height') / 2,
            rulers[0].e,
            rulers[1].f,
          ];
        });
      }, fix);
    assert.deepEqual(await middle({}), [
      [105, 148.5, 105, 148.5],
      [105, 148.5, 105, 148.5],
    ]);
    assert.deepEqual(await middle({ front_x_mm: -6, back_x_mm: -2, back_y_mm: 3 }), [
      [99, 148.5, 105, 148.5],
      [103, 151.5, 105, 148.5],
    ]);
    const pdf = await a.page.pdf({ preferCSSPageSize: true, printBackground: true });
    assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g).length, 2, 'genau ein Blatt');
    await a.close();
  });

  test('Installieren: Die App fragt beim ersten Start einmal und nutzt das Angebot vom Browser', async () => {
    const agents = {
      android: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36',
      iphone:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Safari/604.1',
      pc: undefined,
    };
    for (const [kind, userAgent] of Object.entries(agents)) {
      const context = await browser.newContext({ userAgent, locale: 'de-DE', serviceWorkers: 'block' });
      const page = await context.newPage();
      const offer = () =>
        page.evaluate(() => {
          const e = new Event('beforeinstallprompt', { cancelable: true });
          e.prompt = async () => (window.prompted = true);
          dispatchEvent(e);
        });
      const ask = page.locator('#sheet.open [data-act=install]');
      await page.goto(`${url}?3d=0`);
      await page.waitForSelector('.welcome');
      if (kind === 'pc') {
        /* Am PC gibt es ohne Angebot vom Browser nichts zu fragen */
        await page.waitForTimeout(1800);
        assert.equal(await ask.count(), 0);
        await offer();
        await ask.click();
        assert.equal(await page.evaluate(() => window.prompted), true);
      } else {
        await ask.click();
        await page.waitForSelector('.inststeps');
        assert.match(
          await page.innerText('.inststeps'),
          kind === 'iphone' ? /Home-Bildschirm/ : /App installieren/,
        );
        if (kind === 'android') {
          await offer();
          await page.click('#instnow [data-act=install]');
          assert.equal(await page.evaluate(() => window.prompted), true);
        }
      }
      /* Beim nächsten Öffnen kommt die Frage nicht wieder */
      await page.reload();
      await page.waitForSelector('.welcome');
      await page.waitForTimeout(1800);
      assert.equal(await page.locator('#sheet.open').count(), 0, kind);
      await context.close();
    }
  });

  for (let part = 0; part < 4; part++)
    test(`alle Schätze lassen sich sichern, Teil ${part + 1} von 4`, async () => {
      const a = await open({ data: saved() });
      const total = await a.page.evaluate(() => T.TASKS.length);
      for (let i = part; i < total; i += 4) {
        await solve(a, i);
        assert.equal(
          await a.page.evaluate(n => T.player().done[T.TASKS[n].id].coin, i),
          3,
          `Schatz ${i + 1}`,
        );
      }
      await a.close();
    });

  test('Deckel klemmt: Die App zeigt, wo, und welcher Riegel falsch liegt', async () => {
    const a = await open({ data: saved() });
    await ready(a.page, 0);
    await a.tap('.dock [data-act=check]');
    await a.tap('[data-act=jam]');
    await a.tap('[data-act=entry]');
    await a.page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
    const [wrong, right] = await a.page.evaluate(async () => {
      const { fitsLike } = await import('./js/core/progress.js');
      const [s, ...rest] = T.TASKS[0].open;
      for (const side of [0, 1])
        for (const flip of [0, 1])
          if (!fitsLike(s, { rod: s.rod, side, flip }))
            return [[{ ...s, side, flip }, ...rest], T.TASKS[0].open];
    });
    await lay(a, wrong);
    await a.tap('[data-act=entryCheck]');
    assert.ok((await a.page.locator('.clash').count()) > 0);
    assert.equal(
      await a.page.evaluate(() => T.taskState(T.TASKS[0]).wrong | 0),
      0,
      'Nachsehen kostet nichts',
    );
    await a.tap('[data-act=showBad]');
    assert.equal(await a.page.locator('.laid.bad').count(), 1);
    await a.tap('[data-act=entryDone]');
    /* jetzt richtig eintragen: Die App findet nichts mehr */
    await a.tap('.dock [data-act=check]');
    await a.tap('[data-act=jam]');
    await a.tap('[data-act=entry]');
    await a.page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
    await lay(a, right.slice(0, 1));
    await a.tap('[data-act=entryCheck]');
    await a.tap('[data-act=entryOkGo]');
    await a.page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
    await a.tap('.dock [data-act=check]');
    await a.tap('[data-act=shutYes]');
    await a.page.waitForSelector('.win');
    assert.equal(await a.page.evaluate(() => T.player().done[T.TASKS[0].id].coin), 2);
    await a.close();
  });

  test('Tipps kosten Gold, zurück und neu aufbauen', async () => {
    const a = await open({ data: saved() });
    await a.page.evaluate(() => T.go('task', { i: 0 }));
    await a.tap('[data-act=cleared]');
    await a.tap('[data-act=placed]');
    await a.tap('[data-act=placed]');
    await a.tap('[data-act=stepBack]');
    assert.equal(await a.page.evaluate(() => T.taskState(T.TASKS[0]).setup), 1);
    await a.tap('[data-act=showAll]');
    await closeSheet(a.page);
    await a.tap('.dock [data-act=tip]');
    await a.tap('[data-act=reveal]');
    const coin = () =>
      a.page.evaluate(async () => (await import('./js/core/progress.js')).coinFor(T.TASKS[0]));
    assert.equal(await coin(), 2);
    await a.tap('[data-act=reveal]');
    await a.page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
    assert.equal(await coin(), 2, 'die Lage desselben Riegels ist frei');
    await a.tap('[data-act=more]');
    await a.tap('#sheet [data-act=rebuild]');
    await a.page.waitForSelector('[data-act=cleared]');
    assert.equal(await coin(), 2, 'Tipps bleiben gemerkt');
    await a.close();
  });

  test('Alle Riegel einzeln zeigen lassen gibt eine Muschel wie die ganze Lösung', async () => {
    const a = await open({ data: saved() });
    await a.page.evaluate(() => T.go('task', { i: 0 }));
    await a.tap('[data-act=cleared]');
    await a.tap('[data-act=showAll]');
    await closeSheet(a.page);
    const coin = () =>
      a.page.evaluate(async () => (await import('./js/core/progress.js')).coinFor(T.TASKS[0]));
    const count = await a.page.evaluate(() => T.TASKS[0].open.length);
    for (let i = 0; i < count; i++) {
      assert.ok((await coin()) > 0, 'solange ein Riegel fehlt, gibt es eine Münze');
      await a.tap('.dock [data-act=tip]');
      await a.tap('[data-act=reveal]');
      const warned = await a.page.locator('#sheet .costn [data-say]').count();
      assert.equal(warned, i === count - 1 ? 1 : 0, 'Warnung nur vor dem letzten Riegel');
      await a.tap('[data-act=reveal]');
      await a.page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
    }
    assert.equal(await coin(), 0);
    await a.tap('.dock [data-act=check]');
    await a.tap('[data-act=shutYes]');
    await a.page.waitForSelector('.win');
    assert.equal(await a.page.evaluate(() => T.player().done[T.TASKS[0].id].coin), 0);
    await a.close();
  });

  test('Möwen kommen, stören aber nicht beim Tippen', async () => {
    const a = await open({ data: { ...saved(), motion: true }, motion: 'no-preference' });
    await a.page.evaluate(() => T.go('task', { i: 0 }));
    await a.page.waitForTimeout(500);
    const raid = name => a.page.evaluate(async n => (await import('./js/views/raid.js')).raid(n), name);
    for (const name of ['swoop', 'steal', 'sneak']) {
      assert.equal(await raid(name), true, name);
      assert.equal(await a.page.locator('#raid .fly').count(), 1, 'nie zwei Szenen auf einmal');
    }
    await a.page.waitForSelector('#guide.scold .shoo');
    const wrong = await a.page.evaluate(async () => {
      const { figure } = await import('./js/ui/crew.js'),
        moods = ['hello', 'happy', 'point', 'look', 'think', 'worry', 'shoo'];
      return [0, 1, 2, 3, 4].flatMap(lv =>
        [0, 1].flatMap(who =>
          moods.filter(m => {
            const box = document.createElement('div');
            box.innerHTML = figure(who, m, 'f', lv);
            return !box.querySelector(`svg.o${lv}`) || /undefined|NaN/.test(box.innerHTML);
          }),
        ),
      );
    });
    assert.deepEqual(wrong, [], 'jede Figur hat auf jeder Insel jede Stimmung');
    await a.tap('[data-act=cleared]');
    await a.tap('[data-act=placed]');
    const under = await a.page.evaluate(() => {
      const r = document.getElementById('raid').getBoundingClientRect();
      for (let y = r.top + 5; y < r.bottom; y += 20)
        for (let x = r.left + 5; x < r.right; x += 20) {
          const hit = document.elementFromPoint(x, y);
          if (hit && hit.closest('#raid')) return false;
        }
      return true;
    });
    assert.ok(under, 'die Möwe fängt kein Antippen ab');
    await a.page.waitForFunction(
      () => !document.querySelector('#raid *') && !document.querySelector('#guide.scold, #guide .shoo'),
    );
    await a.page.evaluate(() => {
      T.app.data.motion = false;
    });
    assert.equal(await raid('swoop'), false, 'ohne bewegte Bilder keine Möwe');
    await a.close();
  });

  test('erster Schatz verrät das Geheimfach, danach nicht mehr', async () => {
    const a = await open({ data: { ...saved(), drawer: true } });
    await a.page.evaluate(() => T.go('rules'));
    assert.equal(await a.page.locator('img[src*=drawer]').count(), 0);
    await solve(a, 0);
    await a.tap('[data-act=secret]');
    await a.tap('[data-act=secretDone]');
    await a.page.waitForSelector('.view.task');
    await solve(a, 1);
    assert.equal(await a.page.locator('[data-act=secret]').count(), 0);
    await a.close();
  });

  test('Truhe ohne Geheimfach: Die App erzählt nichts mehr davon', async () => {
    const a = await open({ data: { ...saved(), lid: 'flat', drawer: false } });
    await solve(a, 0);
    assert.ok(await a.page.locator('.chest.flat.low').count(), 'flacher Deckel');
    /* Erst messen, wenn der Deckel fertig zugeklappt ist */
    await a.page.waitForFunction(() =>
      document
        .querySelector('.chest')
        .getAnimations({ subtree: true })
        .every(x => x.playState === 'finished' || x.effect.getTiming().iterations === Infinity),
    );
    const [studs, lid] = await a.page.evaluate(() => {
      const mm = document.querySelector('.fold').clientWidth / 182;
      const z = q => new DOMMatrix(getComputedStyle(document.querySelector(q)).transform);
      const top = [...document.querySelectorAll('.half.box .lay')].map(
        e => new DOMMatrix(getComputedStyle(e).transform).m43,
      );
      return [(Math.max(...top) * z('.half.box .reliefs').m33) / mm, -z('.roof').m43 / mm];
    });
    assert.ok(studs < lid - 1, `Knöpfe (${studs}) bleiben unter dem flachen Deckel (${lid})`);
    assert.equal(await a.page.locator('[data-act=secret]').count(), 0);
    await solve(a, 1);
    assert.equal(await a.page.locator('[data-act=secret]').count(), 0);
    await a.page.evaluate(() => T.go('rules'));
    assert.equal(await a.page.locator('.rule').count(), 7);
    assert.equal(await a.page.locator('img[src*=chest-], img[src*=drawer]').count(), 0);
    await a.close();
  });

  test('Alter Spielstand: Wer das Geheimfach kennt, wird nicht noch einmal gefragt', async () => {
    const data = saved();
    data.players[0].secret = true;
    const a = await open({ data });
    assert.deepEqual(await a.page.evaluate(() => [T.app.data.lid, T.app.data.drawer]), ['arch', true]);
    await a.page.evaluate(() => T.go('rules'));
    assert.ok(await a.page.locator('img[src*=drawer]').count());
    await a.close();
  });

  for (const model of [false, true])
    test(`Funkspiel zeigt immer nur eine Hälfte, ${model ? '3D' : 'gezeichnet'}`, async () => {
      const a = await open({ data: saved(), model });
      if (model) await a.page.waitForSelector('html.gl-on');
      await a.tap('[data-act=duoNext]');
      await a.tap('[data-act=duoNextStep]');
      assert.equal(await a.page.locator('.half.lid .laid').count(), 0);
      assert.ok(await a.page.locator('.half.box .laid').count());
      await a.tap('[data-act=duoNextStep]');
      assert.equal(await a.page.locator('.half').count(), 0);
      await a.tap('[data-act=duoNextStep]');
      assert.ok(await a.page.locator('.half.lid .laid').count());
      assert.equal(await a.page.locator('.half.box .laid').count(), 0);
      assert.equal(
        await a.page.locator('.fold > :is(.gl, .table3d)').count(),
        2,
        'nichts Altes bleibt stehen',
      );
      assert.equal(await a.page.locator('.fold .gl svg').count(), 0);
      await a.tap('[data-act=duoNextStep]');
      /* Zum Schluss vergleichen beide: Jetzt ist die ganze Truhe zu sehen */
      for (const half of ['box', 'lid']) await a.page.waitForSelector(`.half.${half}`, { state: 'visible' });
      await a.tap('[data-act=duoEnd]');
      await closeSheet(a.page);
      await a.page.waitForSelector('.dock [data-act=check]');
      await a.close();
    });

  test('Animationen laufen auch am PC ohne Windows-Effekte ruhig, mit und ohne Maus', async () => {
    const a = await open({ motion: 'no-preference', width: 1440, height: 900 });
    await a.page.emulateMedia({ reducedMotion: 'reduce' });
    const endless = () =>
      a.page.evaluate(() =>
        document
          .getAnimations()
          .map(x => x.effect.getTiming())
          .filter(x => x.iterations === Infinity)
          .map(x => x.duration),
      );
    const running = await endless();
    assert.ok(running.length > 0 && running.every(ms => ms >= 500), String(running));
    await a.page.evaluate(() => {
      window.T.app.data.motion = false;
      document.documentElement.classList.add('calm');
    });
    assert.deepEqual(await endless(), []);
    await a.close();
  });

  for (const lid of ['arch', 'flat'])
    for (const drawer of [true, false])
      test(`3D-Truhe: drehen und danach genau treffen, ${lid}, ${drawer ? 'mit' : 'ohne'} Geheimfach`, async () => {
        const a = await open({ data: { ...saved(), lid, drawer }, model: true }),
          { page } = a;
        await page.waitForSelector('html.gl-on');
        await page.evaluate(() => {
          Object.assign(T.taskState(T.TASKS[0]), { setup: 99, clear: 1 });
          T.go('task', { i: 0 });
        });
        await page.waitForSelector('.fold .gl canvas');
        /* Farbe des Modells an einer Stelle der Seite */
        const colorAt = sel =>
          page.evaluate(q => {
            const c = document.querySelector('.fold .gl canvas'),
              r = c.getBoundingClientRect(),
              s = document.querySelector(q).getBoundingClientRect(),
              px = ((s.x + s.width * 0.5 - r.x) / r.width) * c.width,
              py = ((s.y + s.height * 0.5 - r.y) / r.height) * c.height;
            return [...c.getContext('2d').getImageData(px, py, 1, 1).data];
          }, sel);
        const blue = async () => {
          const [r, , b, alpha] = await colorAt('.half.lid .laid[data-k=V3]');
          return alpha === 255 && b > r * 1.6;
        };
        assert.ok(await blue(), 'Riegel 3 ist im Modell da, wo man tippt');
        const f = await page.locator('#chest .fold').boundingBox(),
          [x, y] = [f.x + f.width / 2, f.y + f.height * 0.8];
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x - 50, y - 10, { steps: 5 });
        await page.mouse.up();
        await page.waitForTimeout(400);
        assert.notEqual(
          await page.evaluate(() => document.querySelector('.fold').style.getPropertyValue('--yaw')),
          '0.00deg',
        );
        assert.equal(await page.locator('#sheet.on').count(), 0, 'Drehen ist kein Antippen');
        assert.ok(await blue(), 'auch gedreht');
        await page.click('[data-act=spin]');
        await page.waitForFunction(
          () => document.querySelector('.fold').style.getPropertyValue('--yaw') === '0.00deg',
        );
        await a.tap('.dock [data-act=check]');
        await a.tap('[data-act=shutYes]');
        await page.waitForFunction(
          () => document.querySelector('.fold').style.getPropertyValue('--lid') === '-180.00deg',
        );
        await a.close();
      });

  test('3D-Truhe: Riegel sitzen auch nach schnellem Tippen richtig', async () => {
    const a = await open({
      data: { ...saved(), lid: 'flat', drawer: false, motion: true },
      motion: 'no-preference',
      model: true,
    });
    const { page } = a;
    await page.waitForSelector('html.gl-on');
    /* Welche Riegel sind mehr als einen Hauch von ihrem Platz entfernt? */
    const lost = () =>
      page.evaluate(async () => {
        const [{ viewOf }, { placeBar }, { Group }] = await Promise.all([
          import('./js/chest3d/stage.js'),
          import('./js/chest3d/model.js'),
          import('./js/vendor/three.module.min.js'),
        ]);
        return [...viewOf(document.querySelector('#chest .fold')).bars.values()]
          .filter(({ b, object }) => {
            const home = placeBar(new Group(), { ax: b.k[0], pos: +b.k[1], side: b.s, flip: b.f });
            return !object.visible || object.position.distanceTo(home.position) > 0.01;
          })
          .map(({ b }) => b.k);
      });
    const act = async q => {
      await page.waitForSelector(q, { state: 'attached', timeout: 4000 });
      await page.evaluate(s => document.querySelector(s).click(), q);
    };
    for (const i of [0, 5]) {
      await page.evaluate(n => T.go('task', { i: n }), i);
      await act('[data-act=cleared]');
      const steps = await page.evaluate(n => T.TASKS[n].clues.length, i);
      for (let s = 0; s < steps; s++) {
        await page.waitForTimeout(260);
        await act('[data-act=placed]');
      }
      await page.waitForTimeout(1500);
      assert.deepEqual(await lost(), [], 'nach dem Aufbauen');
      await closeSheet(page);
      /* noch einmal von vorn, alle auf einmal zeigen und sofort zuklappen */
      await page.evaluate(n => {
        T.taskState(T.TASKS[n]).setup = 0;
        T.go('task', { i: n });
      }, i);
      await page.waitForTimeout(300);
      await act('[data-act=showAll]');
      await page.waitForTimeout(500);
      await closeSheet(page);
      await act('.dock [data-act=check]');
      await page.waitForTimeout(100);
      await act('[data-act=shutYes]');
      await page.waitForTimeout(250);
      assert.deepEqual(await lost(), [], 'beim Zuklappen sitzen alle sofort');
      await page.waitForTimeout(2000);
      assert.deepEqual(await lost(), [], 'Truhe zu');
    }
    await a.close();
  });

  test('geteilter Link öffnet die Aufgabe', async () => {
    const a = await open({ data: saved(), hash: '#a57' });
    assert.match(await a.page.innerText('.tbar h1'), /57/);
    await a.close();
  });
});

const SIZES = [
  [320, 568],
  [375, 553],
  [390, 844],
  [844, 390],
  [820, 1180],
  [1180, 820],
  [1440, 900],
];

describe('Darstellung', { concurrency: 4 }, () => {
  const cases = ['de', 'en', 'fr', 'es'].flatMap(lang => [0, 2].map(fs => [lang, fs]));
  for (const [lang, fs] of cases)
    test(`nichts läuft über den Rand, ${lang}, Schriftgröße ${fs + 1}`, async () => {
      const problems = [];
      {
        const a = await open({ data: saved(lang, { fs }) });
        for (const [width, height] of SIZES) {
          await a.page.setViewportSize({ width, height });
          await a.page.waitForTimeout(200);
          const press = sel =>
            a.page.evaluate(q => {
              const el = document.querySelector(q);
              if (!el) throw new Error(`nicht gefunden: ${q}`);
              el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            }, sel);
          const look = async name => {
            const found = await a.page.evaluate(() => {
              const out = [];
              const w = innerWidth;
              if (/undefined|\{\w+\}|\bNaN\b|\[object/.test(document.body.innerText))
                out.push('fehlender Text');
              const scope = document.querySelector('#sheet.open .sc') || document.getElementById('app');
              for (const el of scope.querySelectorAll('button,h1,h2,p,.facts div,.steps span,small')) {
                const r = el.getBoundingClientRect();
                if (!r.width || el.closest('#chest, #demo, .fpic')) continue;
                if (r.left < -1 || r.right > w + 1) out.push(`Rand: ${el.innerText.slice(0, 30)}`);
                if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline')
                  out.push(`zu breit: ${el.innerText.slice(0, 30)}`);
              }
              return out;
            });
            for (const f of new Set(found))
              problems.push(`${lang} ${width}x${height} Schrift ${fs} ${name}: ${f}`);
          };
          const go = (view, par) => a.page.evaluate(([v, p]) => T.go(v, p), [view, par]);
          for (const view of ['home', 'bars', 'rules']) {
            await go(view);
            await look(view);
            if (view === 'home') {
              const gap = await a.page.evaluate(() => {
                const top = q => document.querySelector(q).getBoundingClientRect();
                return top('.big1').top - top('.bubble').bottom;
              });
              if (gap < -1) problems.push(`${lang} ${width}x${height} home: Knopf liegt auf der Sprechblase`);
            }
          }
          await go('island', { lv: 1 });
          await look('island');
          await go('secret', { i: 0, lv: 0 });
          await look('secret ask');
          await a.page.evaluate(() => (T.app.data.drawer = true));
          await go('secret', { i: 0, lv: 0 });
          await look('secret');
          await go('islanddone', { lv: 0 });
          await look('islanddone');
          await a.page.evaluate(() => Object.assign(T.player(), { task: {}, fits: 1 }));
          await go('task', { i: 4 });
          await look('leeren');
          await press('[data-act=cleared]');
          await look('aufbauen');
          await press('[data-act=showAll]');
          await look('knobeln');
          for (const act of ['tip', 'more', 'check']) {
            await press(`.task [data-act=${act}]`);
            await a.page.waitForSelector('#sheet.open');
            await look(act);
            if (act === 'check') {
              await press('#sheet [data-act=jam]');
              await look('klemmt');
            }
            await a.page.keyboard.press('Escape');
            await a.page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
          }
          await a.page.evaluate(() => (T.app.ui.entry = true) && T.render(false));
          await look('eintragen');
          await press('#chest .slot');
          await a.page.waitForSelector('#sheet.open');
          await look('welcher Riegel');
          await press('#sheet [data-act=layPick]');
          await look('Bilder');
          await a.page.keyboard.press('Escape');
          await a.page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
          await a.page.evaluate(async () => (await import('./js/actions/registry.js')).ACTIONS.duoStart());
          await a.page.waitForSelector('[data-act=duoNextStep]');
          for (let k = 0; k < 4; k++) {
            await look(`Funkspiel ${k + 1}`);
            await press('[data-act=duoNextStep]');
          }
          await look('Funkspiel 5');
          await press('[data-act=duoEnd]');
          await go('home');
          for (const act of ['settings', 'profile']) {
            await press(`[data-act=${act}]`);
            await a.page.waitForSelector('#sheet.open');
            if (act === 'settings') await press('.adults summary');
            await look(act);
            await a.page.keyboard.press('Escape');
            await a.page.waitForFunction(() => !document.getElementById('sheet').innerHTML);
          }
        }
        await a.close();
      }
      assert.deepEqual(problems, []);
    });
});
