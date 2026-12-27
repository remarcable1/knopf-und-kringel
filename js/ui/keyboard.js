/* Bildschirmtastatur: Sie legt sich über die Seite, ohne dass die Seite kleiner wird. Solange jemand tippt,
   richtet sich deshalb alles nach dem Platz, der darüber frei bleibt.
   Klasse typing: Ein Textfeld ist aktiv, Bilder machen Platz (css/components.css). --kb: Höhe der Tastatur. */
import { room, setUiz } from './theme.js';

const root = document.documentElement,
  view = window.visualViewport,
  touch = () => matchMedia('(any-pointer: coarse)').matches;

const field = () => {
  const el = document.activeElement;
  return el && el.matches('textarea, input:not([type=range])') ? el : null;
};

let timer = 0,
  measured = false;

const covered = () => (view ? Math.max(0, window.innerHeight - view.height - view.offsetTop) : 0);

/** Das Feld in die Mitte des freien Platzes holen. */
const show = () => field()?.scrollIntoView({ block: 'center' });

function update() {
  if (!field()) measured = false;
  else if (covered() > 80) measured = true;
  /* Tastatur eingeklappt, das Feld ist aber noch aktiv: wieder die ganze Seite zeigen */
  const on = !!field() && touch() && !(measured && covered() <= 80),
    was = root.classList.contains('typing');
  /* Beim Tippen darf nur die Tastatur zählen, nicht die Höhe des ganzen Fensters */
  room.seen = on && view ? view.height : 0;
  room.covered = on ? covered() : 0;
  root.classList.toggle('typing', on);
  if (!on && !was) return;
  setUiz();
  if (on) requestAnimationFrame(show);
  else window.scrollTo(0, 0);
}

document.addEventListener('focusin', () => {
  clearTimeout(timer);
  if (field()) update();
  else later();
});

/* Kurz warten: Wer vom Feld auf einen Knopf tippt, soll ihn treffen, bevor er sich verschiebt */
function later() {
  clearTimeout(timer);
  timer = setTimeout(update, 300);
}
document.addEventListener('focusout', later);

if (view)
  view.addEventListener('resize', () => {
    if (field()) update();
    else if (root.classList.contains('typing')) later();
  });
