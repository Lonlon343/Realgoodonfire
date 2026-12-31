# Play Store: Store-Eintrag (Entwurf)

Entwurf zum Eintragen in der Play Console. Zeichenlimits laut Play Console:
Titel 30, Kurzbeschreibung 80, Beschreibung 4000.

## Titel

RealGood: Scannen & Bewerten

## Kurzbeschreibung

Supermarkt-Produkte scannen, bewerten und günstige Alternativen finden.

## Vollständige Beschreibung

RealGood ist die Community-App für den Supermarkt. Du scannst den Barcode eines
Produkts, siehst die Bewertungen anderer und findest günstige Alternativen, die
die Community vorgeschlagen hat – sogenannte Dupes.

So funktioniert es:
• Barcode scannen oder eingeben
• Bewertungen mit Sternen, Preis und Markt lesen
• Selbst bewerten und sagen, ob sich der Kauf lohnt
• Dupes vorschlagen und über Vorschläge anderer abstimmen
• In der Hype-Liste sehen, was gerade am meisten bewertet wird

Lesen geht ohne Konto. Zum Scannen und für eigene Bewertungen, Dupes und
Abstimmungen meldest du dich mit E-Mail und Passwort an.

Fair und ohne Werbung: RealGood zeigt keine Anzeigen und setzt kein Tracking
ein. Die Kamera wird nur zum Erkennen des Barcodes genutzt, Bilder werden weder
gespeichert noch übertragen.

Produktdaten stammen von Open Food Facts und aus der Community. Angaben zu
Zutaten, Allergenen und Preisen sind ohne Gewähr; maßgeblich ist immer die
Verpackung.

## Angaben im Store-Eintrag

| Feld | Wert |
| --- | --- |
| App-Kategorie | Shopping (Alternative: Essen & Trinken) |
| Kontakt-E-Mail | noch festzulegen (wird öffentlich angezeigt) |
| Datenschutzerklärung | `https://realgoodonfire.vercel.app/datenschutz` |
| Kontolöschung | `https://realgoodonfire.vercel.app/konto-loeschen` |
| Nutzungsregeln | `https://realgoodonfire.vercel.app/nutzungsregeln` |
| Werbung | Nein |
| In-App-Käufe | Nein |

## Grafiken

Alle Dateien liegen in `docs/play-store/grafiken/` und entstehen mit
`npm run store:graphics` aus der echten App mit erfundenen Demo-Daten (keine
echten Produkte, Marken oder Personen). PNG statt WebP, weil die Play Console
nur PNG und JPEG annimmt.

| Grafik | Format | Datei |
| --- | --- | --- |
| App-Symbol | 512 × 512 PNG, Koralle bis zum Rand (Play rundet selbst) | `icon-512.png` |
| Feature-Grafik | 1024 × 500 PNG ohne Transparenz | `feature-1024x500.png` |
| Screenshots Telefon | 1080 × 1920 PNG (9:16), 2 bis 8 Stück | `screenshot-1-start.png` bis `screenshot-5-hype.png` |
