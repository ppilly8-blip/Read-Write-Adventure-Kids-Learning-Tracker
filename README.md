# Read-Write-Adventure-Kids-Learning-Tracker
Read &amp; Write Adventure App

## Android app (APK)

Every upload to the `main` branch builds the Android app automatically (Actions tab -> "Build Android APK"). A few minutes later the new APK is on the [Releases page](../../releases).

**Newest APK:** https://github.com/ppilly8-blip/Read-Write-Adventure-Kids-Learning-Tracker/releases/latest/download/ReadWriteAdventure.apk

Open the file on the Android phone or tablet. The first time, Android asks to allow installs from this source - say yes.

How it works

- The app is the single HTML file in this repository, wrapped with [Capacitor](https://capacitorjs.com). Change the HTML, upload it, and a new APK is built.
- It works without internet (the Nunito font is bundled inside the app).
- The stars and the child's name are saved on the device. Every APK is signed with the same key (`keystore/`), so a newer APK installs over the old one and the progress is kept.
- That key is only for installing APKs directly. A Google Play release would need its own private key.
- If a build ever fails, an issue called "APK build failed" is opened with the end of the log.
