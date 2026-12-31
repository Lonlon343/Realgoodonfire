# Play Store: Formulare in der Play Console (Entwurf)

Antwortvorschläge, abgeleitet aus dem Code und der Datenschutzerklärung der App
(Stand `main`, 2026-12-23). Vor dem Absenden gegen die aktuelle
Fassung der Formulare prüfen; die Formulare ändern sich.

## Datensicherheit

Grundfragen:

| Frage | Antwort | Beleg |
| --- | --- | --- |
| Erhebt oder teilt die App Nutzerdaten? | Ja | Firebase Authentication, Cloud Firestore |
| Werden alle Daten bei der Übertragung verschlüsselt? | Ja | Firebase und Open Food Facts nur über HTTPS |
| Können Nutzer die Löschung ihrer Daten verlangen? | Ja | „Konto löschen“ im Profil, dazu `/konto-loeschen` |

Datenarten:

| Datenart | Erhoben | Zweck | Pflicht | Anmerkung |
| --- | --- | --- | --- | --- |
| E-Mail-Adresse | Ja | Kontoverwaltung | optional (nur mit Konto) | Firebase Authentication |
| Name | Ja | App-Funktionen, Kontoverwaltung | optional | Anzeigename, öffentlich an Bewertungen |
| Nutzer-IDs | Ja | App-Funktionen, Betrugsschutz | optional (nur mit Konto) | Firebase-Nutzerkennung des Kontos; ohne Konto legt die App keine Kennung an (seit dem Wegfall der anonymen Sitzung) |
| Sonstige nutzergenerierte Inhalte | Ja | App-Funktionen | optional | Bewertungen, Dupes, Stimmen, Meldungen |
| Fotos und Videos | Nein | – | – | Kamera nur zur Barcode-Erkennung auf dem Gerät, nichts wird gespeichert oder übertragen |
| Standort | Nein | – | – | keine Standortberechtigung |
| App-Aktivität, Diagnosedaten | Nein | – | – | weder Analytics noch Crash-Reporting eingebunden |

„Geteilt“ im Sinne des Formulars: Der Abruf bei Open Food Facts überträgt
Barcode und IP-Adresse an einen Dritten. Ob das als „Teilen“ einzutragen ist,
ist vor dem Absenden zu klären (offener Punkt).

## Altersfreigabe (IARC-Fragebogen)

| Thema | Antwort |
| --- | --- |
| Kategorie | Dienstprogramm / Sonstiges |
| Gewalt, Sexualität, Glücksspiel, Drogen | Nein |
| Nutzer können miteinander interagieren oder Inhalte austauschen | Ja (öffentliche Bewertungen und Dupes) |
| Standort wird geteilt | Nein |
| Digitale Käufe | Nein |

## Zielgruppe und Inhalte

| Frage | Antwort |
| --- | --- |
| Zielaltersgruppe | 16–17 und 18+. Das Mindestalter der App ist 16 (Entscheid Leon Hartling 2026-12-23; Häkchen bei der Registrierung und Nutzungsregeln). Beide Angaben müssen übereinstimmen: wird das Mindestalter geändert, hier mitziehen und umgekehrt. |
| Spricht die App Kinder an? | Nein |

## Weitere Erklärungen

| Erklärung | Antwort |
| --- | --- |
| Anzeigen | Nein |
| App-Zugriff für Prüfer | Testkonto mit E-Mail und Passwort hinterlegen, da Scannen und Bewertungen ein Konto brauchen |
| Nutzergenerierte Inhalte | Ja; Melden von Bewertungen, Dupes und Nutzern, Ausblenden von Nutzern und Nutzungsregeln in der App |
| Nachrichten-App, Gesundheits-App, Finanzfunktionen, Behörden-App | Nein |
