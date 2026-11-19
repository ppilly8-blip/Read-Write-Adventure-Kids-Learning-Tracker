# 📚 Read & Write Adventure ⭐

A kid-friendly tracker where children earn stars and badges for reading and writing. It works offline and can be installed on phones and tablets.

## Features

- Multiple child profiles, each with their own stars, missions, badges, and practice words.
- Daily reading and writing missions; completed missions reset each day.
- A seven-day star chart and badges at 10, 25, 50, 100, and 250 stars.
- A read-aloud word list and mission audio using the device's built-in speech.
- Synthesized sound effects with a mute toggle.
- Installable PWA with offline app-shell caching.
- Progress is stored in the browser; there are no accounts or server.

## Run locally

Service workers require HTTPS or localhost. Run:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`. Opening `index.html` directly also loads the app, but offline caching and installation will not be available.

## Deploy with GitHub Pages

1. Push this repository to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select the `main` branch and `/ (root)`, then save.
5. Open the published URL. GitHub Pages serves the app over HTTPS, enabling installation and offline caching.

## Install on a device

- **Android / Chrome:** use **📲 Install app** when shown, or choose *Install app* in the browser menu.
- **iPhone / iPad:** in Safari, tap **Share → Add to Home Screen**.
- **Desktop Chrome/Edge:** use the install icon in the address bar when available.

## Data and privacy

Profiles and progress are stored in local storage on the current browser and device and are never sent to a server. Data does not sync across devices; clearing browser data removes it. Existing progress saved by version 1 (`read-write-adventure-v1`) migrates into the first profile automatically.
