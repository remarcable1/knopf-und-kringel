<img src="./icon-512.png" width="160" alt="Logo: Käpt’n Knopf und Krake Kringel in der Schatztruhe" />

# Knopf & Kringel

**Truhe zu, bevor die Möwen kommen!** App öffnen: https://remarcable1.github.io/knopf-und-kringel/

Die Begleit-App zur Schatztruhe aus dem 3D-Drucker. Gespielt wird mit den echten Riegeln auf dem Tisch. Die App erzählt die Geschichte, zeigt den Aufbau Schritt für Schritt, gibt Tipps und sammelt Münzen.

Die App ist eine Web-App ohne Framework und ohne Build-Schritt. Was hier liegt, läuft genau so im Browser. Nach dem ersten Öffnen funktioniert sie ohne Internet.

## Veröffentlichen

1. Diese App hat ihr eigenes Repository.
2. Das Repository öffentlich stellen (_Settings, General, Danger Zone, Change visibility_). Mit einem kostenlosen GitHub-Konto geht GitHub Pages nur so.
3. Unter _Settings, Pages_ bei _Branch_ `main` und `/ (root)` wählen und speichern. Nach ein bis zwei Minuten ist die App online.
4. Heft und Karten erst aus der veröffentlichten App drucken. Dann steht automatisch der richtige QR-Code darauf.

## Aufbau

| Ordner             | Inhalt                                                           |
| ------------------ | ---------------------------------------------------------------- |
| `index.html`       | Startseite, lädt Stile und `js/main.js`                          |
| `js/config.js`     | Name, Version, Muster der Riegel, Farben                         |
| `js/core/`         | Spielstand, Schätze, Fortschritt, Seitenwechsel, Offline-Betrieb |
| `js/views/`        | was auf den Seiten und in den Fenstern steht                     |
| `js/actions/`      | was die Knöpfe tun                                               |
| `js/chest/`        | Zeichnung der Riegel und der Truhe                               |
| `js/chest3d/`      | Truhe und Riegel als drehbares 3D-Modell                         |
| `js/vendor/`       | fremde Bausteine (three.js)                                      |
| `js/art/`          | Logo, Figuren, Inseln, Münzen                                    |
| `js/features/`     | Teilen, Farben, Sichern                                          |
| `js/print/`        | Heft und Karten zum Ausdrucken, wird erst bei Bedarf geladen     |
| `js/i18n/`         | Texte in Deutsch, Englisch, Französisch und Spanisch             |
| `css/`             | Stile, nach Bereichen getrennt                                   |
| `assets/`          | Schriften und Bilder der Truhe                                   |
| `sw.js`            | speichert die App auf dem Gerät                                  |
| `tools/`, `tests/` | Werkzeuge und Tests, werden von der App nicht geladen            |

## Etwas ändern

1. Datei ändern. Neue Texte immer in allen vier Sprachen ergänzen.
2. In `js/config.js` die `APP_VERSION` erhöhen. Ohne neue Version bekommen installierte Apps die Änderung nicht.
3. `npm run release` trägt Version, Dateiliste und Namen in `sw.js`, `index.html` und den vier Dateien `manifest*.webmanifest` ein (je Sprache eine).
4. `npm test` prüft Schätze, Texte und Dateiliste. `npm run test:e2e` spielt alle Schätze im Browser durch.

`npm start` startet die App zum Ausprobieren auf dem eigenen Computer. Ein Doppelklick auf `index.html` reicht nicht, weil Browser Module nur über eine Adresse laden.

## Gut zu wissen

- Der Name des Spiels steht nur in `js/config.js` unter `NAME`, für jede Sprache einzeln.
- Knopf = 1, Ring = 0. Die Muster in `RODS` passen zu den 3D-Druckdateien und zu allen 105 Schätzen. Nicht ändern.
- `KEY` in `js/config.js` und `PREFIX` in `sw.js` nie ändern, sonst gehen Spielstände verloren.
- Die Zeichnung der offenen Truhe rechnet in Millimetern (`js/chest/chest.js`, `css/chest.css`). `inside.webp`, `roof.webp` und `front.webp` sind genau darauf zugeschnitten, ebenso die Bilder mit `-flat` für den flachen Deckel.
- Es gibt Truhen mit rundem oder flachem Deckel, mit oder ohne Geheimfach. `app.data.lid` und `app.data.drawer` merken sich, welche das Kind hat, `js/chest/pictures.js` liefert das passende Bild. Beides stellt beim Einrichten ein Erwachsener ein (`js/views/welcome.js`). Das Kind erfährt vom Geheimfach erst nach dem ersten Schatz. Hat die Truhe keins oder ist es noch nicht eingestellt (`null`), verspricht die App dem Kind auch keins.
- Schatzkarten: `CARD_PRINT` in `js/config.js` verschiebt den Druck in Millimetern (`front_x_mm`, `front_y_mm`, `back_x_mm`, `back_y_mm`) und legt die Wendekante fest (`flip_edge`). Dort steht auch, in welcher Ansicht die Werte gelten. In der App stellt man das unter „Druck verrutscht?“ ein.
- Auf den Karten keine CSS-Verläufe verwenden, sondern Verläufe im SVG. Sonst entsteht ein weißer Strich, wenn jemand das PDF verschiebt.
- Die Geschichte: Schätze vor den Möwen schützen. Von einer Flut ist nirgends die Rede.
- Die Landschaften der Inseln (`js/art/scenes.js`) stehen auf den Karten und in der App, die Farben dazu in `css/land.css`.
- Truhe und Riegel sind 3D-Modelle, die man mit dem Finger drehen kann (`js/chest3d/`, gezeichnet mit three.js aus `js/vendor/`). `model.js` baut sie aus denselben Maßen wie die Druckdateien. `comic.js` malt sie wie gezeichnet: wenige glatte Farbstufen ohne echtes Licht, danach Umrisslinien rund um jede Kante. Darüber liegt unsichtbar die gezeichnete Truhe mit den Plätzen zum Antippen, beide rechnen mit derselben Kamera (`EYE`, `LEAN`, `OPEN`, `LIFT` in `stage.js` und die Werte in `css/chest.css`). Wer das eine ändert, ändert auch das andere.
- Beim Aufbauen und Knobeln kommt ab und zu eine Möwe, und Käpt'n Knopf oder Krake Kringel verscheucht sie (`js/views/raid.js`, `css/raid.css`). Die Szenen liegen hinter der Truhe und der Karte, lassen sich nicht antippen, machen kein Geräusch und fehlen, wenn „Bewegte Bilder“ aus ist.
- Käpt'n Knopf und Krake Kringel passen sich der Insel an (`js/art/outfits.js`, Bewegungen in `css/land.css`): Sonnenbrille, Blüten, Fernrohr und Laterne, Schweiß, Zittern. Auf der Geisterinsel verscheucht ein kleiner Geist die Möwen mit.
- Kann ein Gerät kein 3D, bleibt die gezeichnete Truhe sichtbar. Ausprobieren lässt sich das mit `?3d=0` hinter der Adresse. Heft und Karten nehmen immer die Zeichnung und die Fotos aus `assets/img/`.
- Ob Safari alles richtig zeigt, sieht man nur im Browser selbst, die Tests laufen in Chromium.
- Papier geben wir in g/m² an: 72 Karten passen bis 200 g/m² in die Truhe, 144 Karten bis 100 g/m².
- Ist der goldene Verschluss zu, ist auch das Geheimfach gesperrt. Texte zum Geheimfach sagen deshalb immer, dass er offen sein muss.
- Das Logo steht in `js/art/logo.js`. Die `icon-*.png` sind daraus erzeugt.
- `MW_URL` in `js/config.js` ist der Link zu MakerWorld. Solange er leer ist, zeigt die App ihn nirgends.

three.js steht unter der MIT-Lizenz, der Hinweis steht oben in `js/vendor/three.module.min.js`.

Schriften: Fredoka und Lexend, beide unter der SIL Open Font License. Die Lizenztexte liegen in `assets/fonts/`.
