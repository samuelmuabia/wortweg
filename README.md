# Wortweg — Bengali to German A1, A2 & B1 Exam App

**Wortweg** (`বর্থওয়েগ`) is an offline-first, interactive, game-like Android learning app built specifically for Bengali-speaking adults living in Germany. It takes learners from complete zero to passing official **Goethe-Zertifikat A1 (Start Deutsch 1), A2, B1** and **Deutsch-Test für Zuwanderer (DTZ)** exams.

---

## Key Features

- **Simple Bengali + Instant English Toggle**: Explanations, grammar rules, and interface copy are in everyday Bengali with a single-tap switch to English.
- **Plain-Word Grammar Glossary**: Every grammar term (*Artikel, Konjugation, Dativ, Perfekt, Konjunktiv II, Passiv, Relativsatz*, etc.) is clearly defined in everyday language on first appearance.
- **Color-Coded Articles**: Every German noun is consistently color-coded (`der` Blue, `die` Red, `das` Green) with plurals and **2 real example sentences + Bengali/English translations**.
- **Full Editable Syllabus (No Placeholder Data)**:
  - **A1**: 25 units, **650 words**, present tense, *sein/haben*, W-questions, nominative/accusative, modals, separable verbs, negation.
  - **A2**: 25 units, **+650 new words (1,300 cumulative)**, *Perfekt, Dativ, Wechselpräpositionen, weil/dass, Komparativ*, reflexive verbs.
  - **B1**: 25 units, **+1,101 new words (2,401 cumulative)**, *Präteritum, Konjunktiv II, Passiv, Relativsätze, n-Deklination, Genitiv, damit/um...zu, je...desto*, and DTZ/Goethe prep.
  - **Real-Life Germany Topics**: *Anmeldung, Ausländerbehörde, Arzt, Wohnung, Jobsuche, Bank, Post, Bahn, Uni, Supermarkt, Bürgeramt, Steuererklärung, Widerrufsrecht*.
- **All Four Official Exam Skills**:
  - **Hören**: Normal (`1.0x`) & slow (`0.7x`) German TTS audio, exam tasks, post-answer transcripts.
  - **Lesen**: Emails, housing/course ads, house rules (*richtig/falsch*, multiple choice, matching).
  - **Sprechen**: On-device speech recognition, shadowing, umlaut-aware pronunciation match score, and timed roleplay/presentation cards.
  - **Schreiben**: Formal (`Sie`) & informal (`du`) email/letter drafts checking all *Leitpunkte* offline, plus optional **Gemini API** grammar & style feedback (key stored locally only).
- **Learning Engine & Progress Dashboard**:
  - First-launch placement test (A1 / A2 / B1), SM-2 spaced repetition, Mistakes deck, 15–20 min daily plan, XP, streaks, stars per unit, weekly goal, and local Android daily reminder notifications.
- **Exam Mode & Exam Tips**:
  - Full timed mock exams for **A1, A2, and B1** with pass/fail prediction, official Goethe grade bands, per-module scores, and clickable weak-topic remediation.
- **Google Sign-In Cloud Sync & Portable JSON Backup**:
  - Works 100% offline with SQLite + IndexedDB storage. Optional Google Sign-In (Firebase Auth + Firestore, native Android Credential Manager + Web popup) merges and syncs XP, streaks, SRS cards, unit stars, and mock exams across devices—plus 1-click JSON export/restore.

---

## Tech Stack & Content Architecture

- **Frontend / App Shell**: Capacitor 9 + React 19 + TypeScript + Vite 8 + `@fontsource/noto-sans-bengali` & `@fontsource/inter` (fonts bundled offline).
- **Storage & Offline Engine**: `@capacitor-community/sqlite` (Android native) with IndexedDB/localStorage fallback, `@capacitor-community/text-to-speech` (`de-DE`), `@capacitor-community/speech-recognition` (`de-DE`), `@capacitor/local-notifications`.
- **Editable JSON Content** (add or edit lessons without touching application code):
  - `public/content/glossary/grammar_terms.json`
  - `public/content/placement_test.json`
  - `public/content/{a1,a2,b1}/vocab_{a1,a2,b1}.json` & `units_{a1,a2,b1}.json`
  - `public/content/skills/skills_{a1,a2,b1}.json`
  - `public/content/exams/mock_exams.json`

---

## How to Download & Install the Signed-Debug APK on Your Android Phone

You do **not** need Android Studio or a PC with Java to get the APK—GitHub Actions automatically compiles and signs a ready-to-install APK on every push.

### Option A: Download from GitHub Actions (Automatic Build)
1. Push this repository to GitHub (or open the repository on GitHub).
2. Click the **Actions** tab at the top of the GitHub repository.
3. Click the latest workflow run named **Build Wortweg Signed-Debug APK** (if it hasn't run yet, click **Run workflow**).
4. Wait until all steps turn green (usually ~3–4 minutes).
5. Scroll down to **Artifacts** and download **`Wortweg-signed-debug-apk`** (extract the `.zip` if downloaded on desktop/phone to get `Wortweg-signed-debug.apk`).
   - *Tip:* If you create a Git tag like `git tag v1.0.0 && git push origin v1.0.0`, the workflow also attaches `Wortweg-signed-debug.apk` directly under the repository's **Releases** page for direct one-tap phone downloads without a `.zip` wrapper!

### Option B: Install on Your Android Phone
1. Transfer `Wortweg-signed-debug.apk` to your Android phone (or open the GitHub Releases link directly in your phone browser).
2. Tap the `.apk` file in your phone's **Files / Downloads** app.
3. If Android asks, tap **Settings** → allow **"Install unknown apps"** for Chrome / Files.
4. Tap **Install**, then **Open** Wortweg.
5. **Recommended for 100% Offline German Audio**: On your Android phone, open **Settings → System (or General Management) → Languages & input → Text-to-speech output → Preferred engine settings → Install voice data → German (Deutschland)** so `de-DE` audio works even in the subway (*U-Bahn*) without mobile data.

---

## Optional Setup: Google Sign-In Sync & Gemini Feedback

Nothing is hardcoded; the app runs cleanly offline without any keys.

### 1. Google Sign-In (Save Progress Across Devices)
1. Create a free project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication → Sign-in method → Google** and copy your **Web Client ID** (`xxxx.apps.googleusercontent.com`).
3. Create a **Cloud Firestore** database (test or authenticated rule allowing signed-in users read/write to `users/{userId}/wortweg/progress`).
4. Register a Web app in Firebase Project Settings and copy the JSON config (`apiKey`, `authDomain`, `projectId`, `appId`).
5. Either:
   - **Inside the App**: Open **Settings → Google Sign-In & Cloud Progress Save → Setup**, paste the Firebase JSON config and Web Client ID, then tap **Sign in with Google**, OR
   - **Pre-wire at Build Time**: Add GitHub Repository Secrets (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_GOOGLE_WEB_CLIENT_ID`) before running **Build Wortweg Signed-Debug APK**.

### 2. Optional AI Mode & Gemini Key (Free Google AI Studio Setup)
All built-in A1–B1 units, audio, skills practice, and mock exams work completely offline without any key. Adding your own free Gemini API key unlocks **Stage (e) AI Mode**: AI Tutor Chat + "Fix my sentence", Spoken Role-Play Partner, Personalised Drills ("Make me practice"), Dynamic *Hören* & *Lesen*, Writing Rubric Feedback with highlighted changes, Smart Daily Greeting, and AI Mock Exam Generator/Grader.

1. Visit [Google AI Studio](https://aistudio.google.com/apikey) and sign in with your Google account.
2. Click **Create API key** (free tier works well for personal daily study) and copy the key (`AIza...`).
3. Open **Wortweg → Settings → Gemini API Key**, paste your key, and tap **Test key** (you can also customize the model name, e.g. `gemini-2.5-flash`, or tap **Remove key** anytime).
4. **Privacy & Security**: Your key is saved strictly in your phone's local storage (`wortweg_secret_gemini_key`), sent only in the `x-goog-api-key` header directly to Gemini over HTTPS, and is **never** written to JSON backups or Google cloud sync.

---

## Local Development & Verification

```bash
npm install
npm run validate-content   # Checks all 2,401 words, 75 units, skills & mock exams
npm run lint               # Zero-warning oxlint check
npm test                   # Vitest engine & React UI tests
npm run build              # TypeScript check + Vite production bundle
```

If you have Android Studio / JDK 21 installed locally and want to compile locally:
```bash
npx cap sync android
cd android && ./gradlew assembleDebug
```
The output APK will be at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Google sign-in without manual setup

Firebase web config is public by design (`src/config/cloud.public.json` uses `firebaseConfig` and `googleWebClientId`):

1. In [Firebase Console](https://console.firebase.google.com/) (project `wortweg-85449`), ensure **Authentication → Sign-in method → Google** is enabled.
2. In **Project Settings → Your apps**, click **Add app → Android**:
   - **Android package name**: `com.wortweg.app`
   - **Debug signing certificate SHA-1**: `13:1B:18:55:5F:4B:67:21:EE:62:60:7E:2D:88:50:F9:10:34:2B:62`
   (This repo commits `android/debug.keystore` so every local build and GitHub Actions APK shares the same fixed SHA-1, and Settings → **Android SHA-1 & Firebase Setup Help** also displays it live on your phone. Override anytime with the `ANDROID_DEBUG_KEYSTORE_BASE64` GitHub secret.)
3. In **Firestore Database → Rules**, publish user-scoped rules so signed-in learners can save/sync their own progress:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{userId}/wortweg/{document=**} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
     }
   }
   ```
4. Wait a few minutes after adding the Android SHA-1 (Google OAuth propagation), then tap **Sign in with Google to Save Progress** inside the app.
