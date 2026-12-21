# Fehlersuche

*Wenn etwas nicht stimmt, und wo es mehr gibt.*

## Die Synchronisation läuft nicht

Die kreisförmigen Pfeile drehen sich, solange eine Synchronisation läuft, und werden rot, wenn sie fehlgeschlagen ist. Unter der Kopfzeile steht die Uhrzeit der letzten gelungenen Synchronisation. Ist der Server nicht erreichbar, arbeitet die App offline weiter und sendet deine Änderungen später. Bittet der Server die App, langsamer zu werden, wartet sie einige Sekunden und versucht es von selbst erneut.

## Welche Version läuft

*Settings* ganz unten und der Dialog *About* zeigen die Version der App. Nach einer Aktualisierung des Servers kann eine App auf dem Startbildschirm noch die alte Version ausführen: schließen und wieder öffnen, nötigenfalls zweimal.

## PIN vergessen

*Forgot PIN* auf dem PIN-Bildschirm leert diesen Browser. Die Journale auf dem Server bleiben; verloren geht nur, was noch nicht gesendet war. Richte den Browser mit deinen acht Wörtern neu ein und wähle eine neue PIN. Nach fünf falschen Versuchen wartet die App eine Minute, danach jeweils länger.

## Die Verbindung prüfen

*Settings → Account → Test connection* prüft Schritt für Schritt, ob die Adresse gültig ist und https verwendet, ob der Browser verschlüsseln kann, ob der Server antwortet, ob es ein Agenda-Server ist und in welcher Version, und ob dein Journal dort gefunden wird und mit deinen Wörtern lesbar ist. Die Einrichtung bietet denselben Test für die eingegebene Adresse. Jeder Schritt ist mit ✓ oder ✗ und einem kurzen Grund markiert. Der Test ändert nichts. Der Server kann auch mit seiner IP-Adresse angegeben werden, sofern sein Zertifikat auf diese Adresse ausgestellt ist.

## Das Diagnoseprotokoll

*Settings → System*: *Diagnostic log* einschalten, wiederholen, was schiefging, dann *Copy log* oder *Save log*. Das Protokoll enthält Anfragen, Fehler und den Zustand deiner Journale, nie den Text von Einträgen, Wörter oder Schlüssel. Journale erscheinen mit den ersten vier Zeichen ihrer Kennung. Schick es dem, der deinen Server betreibt.

## Verschwundene Zeilen, gelöschte Journale

Verschwinden Zeilen eines Journals vom Server, sagt die App das und bietet an, sie aus ihrer Kopie wiederherzustellen. Wurde ein Journal auf dem Server gelöscht, behält die App seinen letzten Stand und bietet denen, die es schreiben dürfen, die Wiederherstellung an.

## Wörter verloren

Deine Wörter öffnen deine Journale; niemand kann sie wiederherstellen, auch der Betreiber
des Servers nicht. Liegt das Journal noch auf einem Gerät, exportiere es dort. Sonst, mit
einem Klartext-Export: Lege ein neues Konto an und hole die Datei mit *Import entries*
herein. Einträge, Facetten und Farben sind sofort wieder da. Geteilte Journale bekommen
neue Codes; die anderen treten damit wieder bei. Hast du eine Stellvertretung benannt, kann
sie das geteilte Journal übernehmen und weiterführen.

## Technische Dokumentation

Für alle, die wissen wollen, wie es funktioniert, oder selbst einen Server betreiben (auf Englisch):

- [Architecture](https://github.com/ergonoi/ergonoi-agenda/blob/main/docs/architecture.md): Dateiformat, Verschlüsselung, Server, Synchronisation
- [Running a server](https://github.com/ergonoi/ergonoi-agenda/blob/main/deploy/DEPLOY.md)
