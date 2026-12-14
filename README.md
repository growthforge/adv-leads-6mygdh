# Atelier Leads

A private, phone-first client book for reviewing sales leads and recording local follow-ups. It is a static, no-build app for GitHub Pages.

`data.json` is encrypted with AES-256-GCM using a key derived by PBKDF2-SHA256. It is supplied separately at publication time and is not included here. Decrypted lead data is kept in memory only; remembered keys use IndexedDB, and follow-up ticks and notes stay in local browser storage.

No personal data is stored in this repository. There are no frameworks, analytics, remote scripts or runtime package dependencies.

Serve the directory over HTTPS (or localhost for development). The owner must add the encrypted `data.json` for the app to open.
