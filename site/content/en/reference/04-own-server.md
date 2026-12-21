# Running your own server

*What a server of your own needs, and where the full guide is.*

## What runs on it

One program, `agenda-service`: a single Go binary with the web application built in. It keeps one file of encrypted lines per account and hands it back. It holds no key and cannot read any journal; it needs no database. A web server such as nginx in front of it provides HTTPS.

## What you need

- a Linux server (the reference setup is Debian 12 or Ubuntu 24.04) with a domain pointing to it;
- nginx and a certificate, for example from Let's Encrypt;
- Go 1.22 or newer on the computer where you build the binary, not on the server.

## The guide

The step-by-step guide, from DNS to updates and backups, is in the repository: [deploy/DEPLOY.md](https://github.com/ergonoi/ergonoi-agenda/blob/main/deploy/DEPLOY.md). Once the service runs, the web application at your domain asks for the server address and offers *New account*. Journals on your server can be shared with people on other servers like any other.
