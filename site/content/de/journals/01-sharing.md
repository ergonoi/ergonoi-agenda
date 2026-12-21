# Ein Journal teilen

*Wer welchen Code bekommt, und was er erlaubt.*

## Drei Stufen

Ein Journal hat drei Codes. Jeder gibt weniger als der vorige, und keiner lässt sich aus einem schwächeren ableiten.

| Code | Form | Erlaubt |
|---|---|---|
| **Wörter** | acht Wörter | alles: lesen, schreiben, löschen und die privaten Zeilen des Owners. Behalte sie für dich. |
| **Ally-Code** | sechzehn Wörter | die Einträge lesen und schreiben. Für die, die mit dir planen. |
| **Guest-Code** | ein Text, der mit `g3.` beginnt (`g1.` bei einem Journal der Version 2) | nur lesen. Für die, die die Termine sehen sollen. |

Die Codes stehen im Dialog des Journals unter *Sharing*: *Show phrase*, *Ally code*, *Guest code*, und *Show QR code*, um einen Code vom Bildschirm in eine Kamera zu geben. Ein Code wandert nie über den Server oder einen Link; du gibst ihn selbst weiter, persönlich, per Nachricht oder auf Papier.

## Was die anderen sehen

Allies und Guests sehen die Einträge, die Facetten und den Namen des Journals. Deine privaten Zeilen sehen sie nicht: die Wörter anderer Journale, die du hältst, deine Aliase, die Facetten, die du nur für dich ergänzt hast. Diese Zeilen liegen in derselben Datei, aber verschlüsselt mit einem Schlüssel, den nur der Owner hat.

## Wer es verwendet

*Used by* im Dialog des Journals sagt, wie viele Personen das Journal zuletzt verwendet haben: du, und wie viele andere. Der Server zählt anhand einer Kennung, die für jedes Journal eine andere ist und nicht verrät, wer jemand ist. Das ist ein Anhaltspunkt, kein Beweis.

## Codes weitergeben

Wer einen Code hat, kann ihn weitergeben: Ein Ally kann den Ally-Code oder den Guest-Code an jemand anderen geben. Keine Technik kann das verhindern. Ist ein Code zu weit gewandert, gibt *Stop sharing* dem Journal neue Wörter und Codes (siehe *Übergeben und beenden*).

## Ein Mitglied entfernen

Entfernst du ein Mitglied, bekommt das Journal einen neuen Schlüssel. Das entfernte Mitglied
behält, was auf seinen Geräten schon liegt, liest aber nichts, was danach geschrieben wird.

Auf dem ergonoi-Dienst zieht das Journal außerdem an einen neuen Ort, den nur die
verbliebenen Mitglieder finden. Ihre Apps folgen ihm von selbst. Der alte Ort bleibt
10 Tage bestehen; ein Gerät, das in diesen Tagen nicht online ist, findet dort nichts mehr,
und sein Mitglied bittet dich mit einem Code erneut um Zugang.

Codes, die du vor dem Entfernen verteilt hast, gelten nicht mehr. Verteile neue.

Liegt das Journal in einem geteilten Ordner, kann die entfernte Person die Datei löschen
oder ersetzen, solange sie den Ordner erreicht. Deine Apps stellen sie aus ihren Kopien
wieder her, und die App erinnert dich beim Entfernen daran: Entzieh der Person den Zugriff
beim Anbieter.

### Nur Lesezugriff auf einen Ordner

Hast du auf den geteilten Ordner nur Lesezugriff, kannst du das Journal dort lesen, aber
weder schreiben noch aufräumen, auch wenn der Owner dir *edit* gegeben hat. Die App sagt
dir das.

## Owner, Stellvertretung und Nachfolge

Der Owner eines Journals nimmt Mitglieder auf und entfernt sie, entscheidet Vorschläge und
hält das Journal in Ordnung. Zwei Regelungen sorgen dafür, dass ein Journal nicht stillsteht,
wenn sein Owner fehlt: eine Stellvertretung und die Nachfolge.

**Stellvertretung.** Du kannst eine Ally mit *edit* als Stellvertretung benennen, jederzeit
und nicht nur für eine Abwesenheit. Die Stellvertretung schreibt wie jede Ally mit *edit*.
Zusätzlich kann sie das Journal jederzeit übernehmen, auch während du da bist. Du kannst es
360 Tage lang zurückholen. Bis dahin handelt die Stellvertretung als Owner: Sie entfernt
Mitglieder, entscheidet Vorschläge, räumt das Journal auf. Benenne nur jemanden, dem du
vollständig vertraust.

**Nachfolge.** Gibst du an 60 Tagen, an denen das Journal erreichbar war, kein Lebenszeichen,
darf jede Ally mit *edit* es übernehmen. Tage, an denen keine Kopie des Journals erreichbar
war, zählen nicht. Du kannst es 360 Tage lang zurückholen; danach bleibt es bei der
Nachfolge. Gib *edit* nur Menschen, die du als Nachfolge akzeptieren würdest.

**Was wir empfehlen.** Benenne bewusst eine Stellvertretung und bewahre einen Klartext-Export
des Journals an einem sicheren Ort auf (*Export journal file*, *Export unencrypted as plain
text*).

**Risiken, die du kennen solltest.**

- Verlierst du deine Wörter, hast keine Stellvertretung und kein Gerät, auf dem das Journal
  noch liegt, ist das Journal für dich verloren. Mit einem Klartext-Export fängst du neu an
  (siehe *Fehlersuche*).
- Wer deine Wörter hat, ist Owner, mit allen deinen Rechten, auch dem Rückholrecht. Davor
  schützt keine Einstellung.
- Fallen alle Kopien des Journals aus, während du nicht handeln kannst, und gibt es keine
  Stellvertretung, kann niemand einen neuen Ort dafür einrichten. Jedes Gerät arbeitet mit
  seiner eigenen Kopie weiter, bis du oder eine Stellvertretung handeln.
- Lange Abwesenheit ohne Stellvertretung: Nach 60 Tagen darf jede Ally mit *edit*
  übernehmen, und nach 360 Tagen ohne Rückholung gehört dir das Journal nicht mehr.

## Teilen ohne gemeinsame Plattform

Die anderen brauchen kein Konto, kein bestimmtes Telefon und keinen bestimmten Kalender. Sie öffnen die Adresse des Servers in irgendeinem Browser, legen ihr eigenes Journal an und fügen deines mit dem Code hinzu. Familien mit verschiedenen Systemen, Vereine, Nachbarn: Alle verwenden dasselbe Journal auf dieselbe Weise.
