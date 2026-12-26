/* Kleine Helfer, damit beim Neuzeichnen nichts flackert. */

function sameAttributes(from, to) {
  /* data-live: Stil und Klassen dieses Elements setzt die 3D-Ansicht */
  const live = from.hasAttribute('data-live');
  for (const { name } of [...from.attributes])
    if (!to.hasAttribute(name) && !(live && name === 'style')) from.removeAttribute(name);
  for (const { name, value } of [...to.attributes])
    if (!(live && name === 'class') && from.getAttribute(name) !== value) from.setAttribute(name, value);
}

/* Elemente der 3D-Ansicht nie aus einem anderen Element umbauen, sonst bliebe dessen Inhalt darin stehen */
const kin = (a, b) => ['data-keep', 'data-live'].every(n => a.hasAttribute(n) === b.hasAttribute(n));

function sync(from, to) {
  const old = [...from.childNodes],
    next = [...to.childNodes];
  next.forEach((n, i) => {
    const o = old[i];
    if (!o) from.appendChild(n);
    else if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) o.replaceWith(n);
    else if (o.nodeType !== 1) {
      if (o.data !== n.data) o.data = n.data;
    } else if (!kin(o, n)) o.replaceWith(n);
    else {
      sameAttributes(o, n);
      /* data-keep: Der Inhalt gehört der 3D-Ansicht */
      if (!n.hasAttribute('data-keep')) sync(o, n);
    }
  });
  old.slice(next.length).forEach(n => n.remove());
}

/** Wie innerHTML, aber nur das, was sich wirklich geändert hat, wird ausgetauscht.
    Bilder und laufende Bewegungen bleiben dadurch stehen, statt neu zu starten. */
export function patch(el, html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  sync(el, t.content);
}

/** Endlose Bewegungen (Wellen, Möwen, Schaukeln) laufen über alle Seiten im selben Takt weiter,
    statt nach jedem Tippen wieder von vorn anzufangen. */
export function keepRhythm() {
  if (!document.getAnimations) return;
  for (const a of document.getAnimations()) {
    if (a.effect && a.effect.getTiming().iterations === Infinity)
      try {
        a.startTime = 0;
      } catch (e) {}
  }
}
