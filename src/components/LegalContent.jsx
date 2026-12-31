import { LEGAL_PAGES, LEGAL_PATHS } from '../utils/legalRoutes';

// Shared legal texts: the in-app overlay (DatenschutzModal) and the public web
// pages /datenschutz, /konto-loeschen and /nutzungsregeln (LegalPageView)
// render the same content.

// Single place for the legally responsible party. Change it here only.
const CONTACT = {
  name: 'Leon Hartling',
  street: 'Hahnweg 62',
  city: '96450 Coburg',
  email: 'leonhartling96@googlemail.com',
};

const linkClassName = 'text-brand-strong font-medium underline underline-offset-2';

export const Section = ({ title, children }) => (
  <section>
    <h2 className="text-base font-bold text-slate-900 mb-3">{title}</h2>
    <div className="rounded-squircle bg-white border border-slate-100 shadow-sm px-4 py-4 text-sm text-slate-600 leading-relaxed space-y-3">
      {children}
    </div>
  </section>
);

const ContactBlock = () => (
  <div className="space-y-0.5">
    <p className="font-semibold text-slate-800">{CONTACT.name}</p>
    <p>{CONTACT.street}</p>
    <p>{CONTACT.city}</p>
    <p className="pt-2">
      E-Mail:{' '}
      <a
        href={`mailto:${CONTACT.email}`}
        className={linkClassName}
      >
        {CONTACT.email}
      </a>
    </p>
  </div>
);

// Without `onOpen` this is a plain link to the public page (web). Inside the
// app the overlay passes `onOpen`, so the page opens without a reload; the
// native app has no server route behind the path.
const LegalLink = ({ page, onOpen, children }) => (
  <a
    href={LEGAL_PATHS[page]}
    onClick={onOpen ? (event) => {
      event.preventDefault();
      onOpen();
    } : undefined}
    className={linkClassName}
  >
    {children}
  </a>
);

export const LegalContent = ({ onOpenAccountDeletion, onOpenCommunityRules }) => (
  <>
      <Section title="Impressum">
        <p>Angaben gemäß § 5 DDG, zugleich Verantwortlicher im Sinne der DSGVO:</p>
        <ContactBlock />
      </Section>

      <Section title="1. Überblick">
        <p>
          RealGood ist eine Community-App: Du scannst Supermarkt-Produkte, bewertest sie und
          schlägst günstige Alternativen („Dupes“) vor. Diese Erklärung beschreibt, welche Daten
          dabei verarbeitet werden, wofür und an wen sie gehen.
        </p>
      </Section>

      <Section title="2. Bereitstellung der App">
        <p>
          Die Web-Version wird bei Vercel Inc. (340 S Lemon Ave #4133, Walnut, CA 91789, USA)
          gehostet. Beim Aufruf verarbeitet Vercel technisch notwendige Verbindungsdaten wie
          deine IP-Adresse sowie Datum und Uhrzeit der Anfrage, um die App auszuliefern.
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einer
          sicheren und schnellen Bereitstellung). Vercel ist unter dem EU-US Data Privacy
          Framework zertifiziert.
        </p>
        <p>
          Die Android-App bringt ihre Dateien selbst mit; beim Start werden keine App-Dateien von
          Vercel geladen.
        </p>
      </Section>

      <Section title="3. Nutzung ohne Konto">
        <p>
          Ohne Konto kannst du Produkte, Bewertungen und Alternativen ansehen. Dafür legen wir
          keine Kennung für dich an. Frühere Versionen der App haben beim ersten Start über
          „Firebase Authentication“ der Google Ireland Limited (Gordon House, Barrow Street,
          Dublin 4, Irland) eine anonyme Sitzung angelegt: eine zufällige Kennung ohne Namen oder
          E-Mail-Adresse im lokalen Speicher deines Geräts. Diese Version legt keine anonyme
          Sitzung mehr an. Ist auf deinem Gerät noch eine gespeichert, entfernt die App sie beim
          nächsten Start.
        </p>
      </Section>

      <Section title="4. Konto und Anmeldung">
        <p>
          Um Bewertungen zu schreiben, Dupes vorzuschlagen, abzustimmen oder Inhalte zu melden,
          brauchst du ein Konto. Auch dafür nutzen wir Firebase Authentication. Bei der
          Registrierung mit E-Mail verarbeiten wir deine E-Mail-Adresse, dein Passwort (nur als
          Prüfwert gespeichert) und den von dir gewählten Namen. Bei der Anmeldung mit Google
          erhalten wir deine E-Mail-Adresse, deinen Google-Profilnamen und dein Profilbild.
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Nutzung der App-Funktionen).
        </p>
        <p>
          Firebase speichert einen technisch notwendigen Anmelde-Token im lokalen Speicher deines
          Geräts, damit du angemeldet bleibst. Eine Einwilligung ist dafür nicht erforderlich
          (§ 25 Abs. 2 TDDDG). Tracking- oder Werbe-Cookies setzen wir nicht ein.
        </p>
      </Section>

      <Section title="5. Deine Beiträge und was öffentlich sichtbar ist">
        <p>
          Bewertungen, Dupe-Vorschläge, Abstimmungen und Preisangaben speichern wir in der
          Datenbank „Cloud Firestore“ von Google. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.
        </p>
        <p>
          <span className="font-semibold text-slate-700">Öffentlich abrufbar</span> sind: deine
          Bewertungen mit Text, Sternen, Preis und Markt, dein Anzeigename, dein Profilbild
          (falls vorhanden) sowie eine interne Nutzerkennung. Bei Dupes sind außerdem die
          Kennung der Person, die ihn eingetragen hat, und die abgegebenen Stimmen je
          Nutzerkennung abrufbar. Wähle deinen Anzeigenamen deshalb so, wie du öffentlich
          auftreten möchtest.
        </p>
        <p>
          Was du veröffentlichen darfst, regeln unsere{' '}
          <LegalLink page={LEGAL_PAGES.communityRules} onOpen={onOpenCommunityRules}>
            Nutzungsregeln
          </LegalLink>
          .
        </p>
        <p>
          Gescannte Produkte werden ohne Bezug zu deinem Konto in der gemeinsamen
          Produktdatenbank gespeichert.
        </p>
        <p>
          Einzelne Bewertungen lassen sich in der App derzeit nicht nachträglich ändern. Du
          kannst dein Konto samt deiner Bewertungen jederzeit im Profil löschen (siehe
          Abschnitt 11) oder uns per E-Mail um die Löschung einzelner Beiträge bitten.
        </p>
      </Section>

      <Section title="6. Meldungen und ausgeblendete Nutzer">
        <p>
          Wenn du eine Bewertung, einen Nutzer oder einen Dupe meldest, speichern wir die Kennung
          des gemeldeten Inhalts oder Nutzers, den gewählten Grund, deinen optionalen
          Freitext, den Zeitpunkt und deine Nutzerkennung. Meldungen sind nicht öffentlich; wir
          nutzen sie ausschließlich zur Prüfung und Moderation.
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO.
        </p>
        <p>
          Wenn du einen Nutzer ausblendest, speichert die App seine Nutzerkennung und seinen
          Anzeigenamen nur im lokalen Speicher deines Geräts. Diese Liste wird nicht an uns
          übertragen. Du kannst Einträge im Profil unter „Ausgeblendete Nutzer“ jederzeit
          entfernen.
        </p>
      </Section>

      <Section title="7. Produktdaten von Open Food Facts">
        <p>
          Beim Scannen oder Eingeben eines Barcodes fragt die App die Produktdaten direkt bei
          Open Food Facts (Association Open Food Facts, 21 rue des Iles, 94100 Saint-Maur-des-
          Fossés, Frankreich) ab. Dabei werden deine IP-Adresse und der Barcode übertragen.
          Produktbilder werden ebenfalls von den Servern von Open Food Facts geladen.
          Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.
        </p>
        <p>
          Die Datenbank von Open Food Facts steht unter der Open Database License, einzelne
          Inhalte der Datenbank unter der Database Contents License und die Produktbilder unter
          der Lizenz Creative Commons Attribution ShareAlike. Mehr dazu unter{' '}
          <a
            href="https://world.openfoodfacts.org"
            target="_blank"
            rel="noopener noreferrer"
            className={linkClassName}
          >
            world.openfoodfacts.org
          </a>
          .
        </p>
      </Section>

      <Section title="8. Profilbilder">
        <p>
          Hat jemand sich mit Google angemeldet, wird das Profilbild von Servern von Google
          geladen; dabei wird deine IP-Adresse an Google übertragen. Ohne Profilbild zeigt die
          App die Anfangsbuchstaben des Namens, ohne dafür einen externen Dienst zu nutzen.
        </p>
      </Section>

      <Section title="9. Kamera (Barcode-Scanner)">
        <p>
          Zum Scannen braucht die App Zugriff auf die Kamera. Der Zugriff erfolgt erst, nachdem
          du ihn erlaubt hast. Der Barcode wird direkt auf deinem Gerät erkannt. Es werden keine
          Bilder oder Videos gespeichert oder übertragen, verarbeitet wird nur die erkannte
          Ziffernfolge.
        </p>
      </Section>

      <Section title="10. Empfänger und Übermittlung in Drittländer">
        <p>
          Empfänger deiner Daten sind die genannten Dienstleister: Google (Firebase), Vercel und
          Open Food Facts. Mit Google besteht ein Vertrag zur Auftragsverarbeitung. Unsere
          Firestore-Datenbank ist für einen Standort in der EU eingerichtet. Google und Vercel
          können Daten auch in den USA verarbeiten; beide stützen sich dafür auf das EU-US Data
          Privacy Framework und auf Standardvertragsklauseln.
        </p>
      </Section>

      <Section title="11. Speicherdauer und Löschung">
        <p>
          Wir speichern deine Kontodaten und Beiträge, solange dein Konto besteht. Über
          „Konto löschen“ im Profil entfernst du dein Konto und deine Bewertungen sofort. Von
          dir eingetragene Dupes und abgegebene Stimmen bleiben ohne Namen erhalten und sind nur
          noch mit einer Kennung verknüpft, die keinem Konto mehr zugeordnet ist; auf Wunsch
          löschen wir auch diese. Meldungen löschen wir, sobald sie bearbeitet sind und nicht
          mehr gebraucht werden.
        </p>
        <p>
          Wie du dein Konto löschst, auch ohne installierte App, steht unter{' '}
          <LegalLink page={LEGAL_PAGES.accountDeletion} onOpen={onOpenAccountDeletion}>
            Konto löschen
          </LegalLink>
          .
        </p>
      </Section>

      <Section title="12. Deine Rechte">
        <p>
          Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung
          (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20)
          und Widerspruch gegen Verarbeitungen, die auf berechtigtem Interesse beruhen
          (Art. 21). Schreib uns dazu an die oben genannte E-Mail-Adresse.
        </p>
        <p>
          Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren (Art. 77
          DSGVO), zum Beispiel beim Bayerischen Landesamt für Datenschutzaufsicht.
        </p>
      </Section>

      <Section title="13. Hinweis zu Produktangaben">
        <p>
          Produktdaten, Preise und Bewertungen stammen aus der Community und von Open Food
          Facts. RealGood übernimmt keine Gewähr für Zutaten, Allergiehinweise oder Preise.
          Maßgeblich sind immer die Angaben auf der Verpackung.
        </p>
      </Section>
  </>
);

const DELETION_MAIL_SUBJECT = encodeURIComponent('Konto löschen');

// Account deletion page (Google Play: deletion must be requestable without the
// app). Only states what deleteAccount() in AuthContext actually removes.
export const AccountDeletionContent = () => (
  <>
    <Section title="In der App">
      <ol className="list-decimal pl-5 space-y-1">
        <li>Öffne in der App den Bereich „Profil“.</li>
        <li>Tippe unten auf „Konto löschen“.</li>
        <li>Bestätige mit „Endgültig löschen“.</li>
      </ol>
      <p>
        Aus Sicherheitsgründen musst du dich kurz vorher angemeldet haben. Liegt deine letzte
        Anmeldung länger zurück, bittet dich die App, dich ab- und wieder anzumelden.
      </p>
    </Section>

    <Section title="Ohne App">
      <p>
        Du hast die App nicht mehr oder kommst nicht mehr in dein Konto? Schreib eine E-Mail an{' '}
        <a
          href={`mailto:${CONTACT.email}?subject=${DELETION_MAIL_SUBJECT}`}
          className={linkClassName}
        >
          {CONTACT.email}
        </a>{' '}
        und gib darin die E-Mail-Adresse an, mit der du dich bei RealGood registriert hast. Wir
        löschen dann dein Konto und deine Bewertungen.
      </p>
    </Section>

    <Section title="Was gelöscht wird">
      <ul className="list-disc pl-5 space-y-1">
        <li>dein Konto mit E-Mail-Adresse, Anzeigename und Anmeldedaten</li>
        <li>
          alle deine Bewertungen mit Text, Sternen, Preis, Markt, Anzeigename und Profilbild
        </li>
      </ul>
      <p>Die Löschung lässt sich nicht rückgängig machen.</p>
    </Section>

    <Section title="Was bleibt">
      <ul className="list-disc pl-5 space-y-1">
        <li>
          Von dir eingetragene Dupes und deine Stimmen zu Dupes bleiben ohne Namen erhalten. Sie
          sind nur noch mit einer Kennung verknüpft, die keinem Konto mehr zugeordnet ist; auf
          Wunsch löschen wir auch diese.
        </li>
        <li>
          Meldungen, die du abgeschickt hast, werden nicht automatisch mitgelöscht.
          Wir löschen sie, sobald sie bearbeitet sind und nicht mehr gebraucht werden.
        </li>
        <li>
          Gescannte Produkte und die Zahlen an den Produkten (Anzahl und Durchschnitt der
          Bewertungen, Preis) bleiben unverändert. Sie enthalten weder deinen Namen noch deine
          Nutzerkennung.
        </li>
      </ul>
    </Section>
  </>
);

// Community rules (Google Play: user-generated content). Names only what the
// app really does; button labels match ReviewActions, ReportModal and the
// profile entry "Ausgeblendete Nutzer".
export const CommunityRulesContent = ({ onOpenPrivacy }) => (
  <>
    <Section title="Worum es geht">
      <p>
        Diese Regeln gelten für alles, was du in RealGood veröffentlichst: Bewertungen mit Text,
        Sternen, Preis und Markt sowie Dupe-Vorschläge. Bewertungen sind mit deinem Anzeigenamen
        und, falls vorhanden, deinem Profilbild für alle sichtbar. Dupe-Vorschläge sind ebenfalls
        für alle sichtbar und werden ohne Namen angezeigt.
      </p>
      <p>
        Um ein Konto anzulegen und Beiträge zu veröffentlichen, musst du mindestens 16 Jahre alt
        sein.
      </p>
    </Section>

    <Section title="Was verboten ist">
      <ul className="list-disc pl-5 space-y-1">
        <li>Beleidigungen sowie Hass und Hetze gegen Menschen oder Gruppen</li>
        <li>Drohungen</li>
        <li>sexuelle Inhalte</li>
        <li>Inhalte, die Gewalt verherrlichen</li>
        <li>Spam und Werbung</li>
        <li>Behauptungen über Produkte, von denen du weißt, dass sie falsch sind</li>
        <li>
          personenbezogene Daten anderer Menschen, zum Beispiel Namen, Adressen oder
          Telefonnummern
        </li>
        <li>alles, was gegen geltendes Recht verstößt</li>
      </ul>
      <p>Deine ehrliche Meinung zu einem Produkt ist willkommen, auch wenn sie kritisch ausfällt.</p>
    </Section>

    <Section title="Inhalte und Nutzer melden">
      <p>
        Verstößt eine Bewertung gegen diese Regeln, tippe im Feed oder in den Produktdetails bei der
        Bewertung auf die drei Punkte und dann auf „Bewertung melden“. Wähle einen Grund und tippe
        auf „Melden“.
      </p>
      <p>
        Fällt dir eine Person wiederholt auf, wähle dort „Nutzer melden“. Einen Dupe-Vorschlag
        meldest du auf der Startseite über die drei Punkte an der Karte und „Dupe melden“.
      </p>
      <p>Zum Melden brauchst du ein Konto. Meldungen sind nicht öffentlich.</p>
    </Section>

    <Section title="Nutzer ausblenden">
      <p>
        Du willst die Beiträge einer Person nicht mehr sehen? Tippe bei einer ihrer Bewertungen auf
        die drei Punkte, dann auf „Nutzer ausblenden“, und bestätige mit „Ausblenden“. Ihre
        Bewertungen und Dupe-Vorschläge zeigt dir die App dann nicht mehr an. Das gilt nur auf
        diesem Gerät und funktioniert auch ohne Konto. Die Person erfährt davon nichts.
      </p>
      <p>
        Rückgängig machen kannst du das im Profil unter „Ausgeblendete Nutzer“ mit „Wieder
        anzeigen“.
      </p>
    </Section>

    <Section title="Was wir bei Verstößen tun">
      <p>
        Gemeldete Inhalte können wir entfernen. Bei Verstößen gegen diese Regeln können wir
        außerdem Konten sperren.
      </p>
    </Section>

    <Section title="Kontakt">
      <p>
        Hinweise auf Inhalte, die gegen diese Regeln verstoßen, und Fragen dazu kannst du uns auch
        per E-Mail schicken:{' '}
        <a href={`mailto:${CONTACT.email}`} className={linkClassName}>
          {CONTACT.email}
        </a>
      </p>
      <p>
        Wie wir mit deinen Daten umgehen, steht in der{' '}
        <LegalLink page={LEGAL_PAGES.privacy} onOpen={onOpenPrivacy}>
          Datenschutzerklärung
        </LegalLink>
        .
      </p>
    </Section>
  </>
);
