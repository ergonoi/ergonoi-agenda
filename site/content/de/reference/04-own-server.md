# Eigener Server

*Was ein eigener Server braucht und wo die vollständige Anleitung steht.*

## Was darauf läuft

Ein Programm, `agenda-service`: eine einzelne Go-Datei, in die die Web-App eingebaut ist. Es hält je Konto eine Datei mit verschlüsselten Zeilen und gibt sie zurück. Es hat keinen Schlüssel und kann kein Journal lesen; eine Datenbank braucht es nicht. Ein Webserver wie nginx davor sorgt für HTTPS.

## Was du brauchst

- einen Linux-Server (die Referenz ist Debian 12 oder Ubuntu 24.04) mit einer Domain, die auf ihn zeigt;
- nginx und ein Zertifikat, etwa von Let's Encrypt;
- Go 1.22 oder neuer auf dem Rechner, auf dem du das Programm baust, nicht auf dem Server.

## Die Anleitung

Die Anleitung Schritt für Schritt, von DNS bis zu Updates und Sicherungen, liegt im Repository (auf Englisch): [deploy/DEPLOY.md](https://github.com/ergonoi/ergonoi-agenda/blob/main/deploy/DEPLOY.md). Läuft der Dienst, fragt die Web-App unter deiner Domain nach der Serveradresse und bietet *New account* an. Journale auf deinem Server lassen sich wie alle anderen mit Menschen auf anderen Servern teilen.
