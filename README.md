# Read-Write-Adventure-Kids-Learning-Tracker
Read &amp; Write Adventure App

## What the app does

Each task in the five levels is now a short "Show me!" game instead of a checkbox. The child plays about two minutes, wins a star and the task ticks itself. The grown-up tip sits above the game as "How to play together".

- Games: Letter Pop, Vowel Hunt, Sound Blender, Flash Cards, Trace &amp; Write, Sentence Builder, Fix the Sentence, Punctuation Pop, Read Along, Story Sequencing, Story Maker and more (25 in all).
- Voice: the app reads tasks, letters, words, praise and stories aloud. The speaker button in the header turns sound off.
- Friendly feedback: a wrong try shakes gently and says "Almost! Try again", never a red cross. Streaks, confetti and the buddy cheer the child on.
- Buddy: an egg hatches at 10 stars and grows into a dragon at 55 stars.
- Choice: the child picks a face and a colour, can play the tasks in any order, and has a Free Play corner (letters, drawing, words and stories). Level 5 has a story maker with a "Read my story" button.
- A grown-up can press and hold a task to tick it by hand.

## Android app (APK)

Every upload to the `main` branch builds the Android app automatically (Actions tab -> "Build Android APK"). A few minutes later the new APK is on the [Releases page](../../releases).

**Newest APK:** https://github.com/ppilly8-blip/Read-Write-Adventure-Kids-Learning-Tracker/releases/latest/download/ReadWriteAdventure.apk

Open the file on the Android phone or tablet. The first time, Android asks to allow installs from this source - say yes.

How it works

- The app is the single HTML file in this repository, wrapped with [Capacitor](https://capacitorjs.com). Change the HTML, upload it, and a new APK is built.
- It works without internet. The Nunito and Andika fonts are bundled inside the app, and the voice comes from the phone's own text-to-speech (the Android app uses a native speech plugin; the web page uses the browser's voice).
- The stars, the child's name, the buddy and the saved stories are kept on the device. Every APK is signed with the same key (`keystore/`), so a newer APK installs over the old one and the progress is kept.
- That key is only for installing APKs directly. A Google Play release would need its own private key.
- The Android Back button first closes a pop-up or a game, and only leaves the app from the home screen. The phone stays upright (portrait) and may vibrate a little on a right answer.
- If a build ever fails, an issue called "APK build failed" is opened with the end of the log.
