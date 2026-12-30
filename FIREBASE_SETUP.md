# DKB MoneyBook — Firebase Setup Guide

Follow these steps to connect **DKB MoneyBook** to your own Firebase project with secure Email & Password Authentication and user-specific Firestore cloud storage.

---

## 1. Create a Firebase Project
1. Go to the [Firebase Console](https://console.firebase.google.com/).
2. Click **Create a project** (or **Add project**).
3. Enter a name such as `dkb-moneybook` and finish the setup wizard.

## 2. Enable Email & Password Authentication
1. In the left menu, open **Build → Authentication**.
2. Click **Get started**.
3. Under **Sign-in method**, select **Email/Password**.
4. Toggle **Enable** on for **Email/Password** and click **Save**.
5. *(Recommended)* Under **Settings → Authorized domains**, ensure `localhost` is listed and add your production domain once deployed (e.g., `your-app.web.app` or `your-username.github.io`).

## 3. Create the Cloud Firestore Database
1. In the left menu, open **Build → Firestore Database**.
2. Click **Create database**.
3. Choose **Start in production mode** (we will deploy strict user-scoped rules next).
4. Pick a location close to your users (e.g., `asia-south1` for India / Mumbai) and click **Enable**.

## 4. Deploy Security Rules
Copy the contents of [`firestore.rules`](./firestore.rules) into **Firestore Database → Rules** in the Firebase Console and click **Publish**, or deploy via the Firebase CLI:

```bash
npm install -g firebase-tools
firebase login
firebase use --add   # select your Firebase project
firebase deploy --only firestore
```

### What These Rules Enforce
- Every document under `users/{uid}` and `users/{uid}/transactions/{txId}` is **strictly private** to the signed-in owner (`request.auth.uid == uid`).
- On account registration, `email` and `currency` are stored under `users/{uid}`.
- Only `currency` and `updatedAt` are updatable on the user profile document.
- Every transaction validates `type` (`income` or `expense`), positive numeric `amount`, `category`, `YYYY-MM-DD` `date`, and `note` length.
- All other paths are denied by default.

## 5. Register a Web App & Configure `.env`
1. Open **Project Settings → General → Your apps** and click the **Web (`</>`)** icon.
2. Register an app named `DKB MoneyBook Web`.
3. Copy `.env.example` to `.env` inside the project directory:
   ```bash
   cp .env.example .env
   ```
4. Paste the values from `firebaseConfig` into `.env`:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project
   VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
5. Restart the dev server (`npm run dev`). The app automatically detects your `.env` keys and switches from **Local Preview** to **Cloud Synced (Firebase)**.

## 6. Build & Deploy to Firebase Hosting (Optional)
```bash
npm run build
firebase deploy --only hosting
```
After deployment, DKB MoneyBook is installable as a Progressive Web App (PWA) on Android, iOS, and desktop browsers.

## Data Schema Reference
```text
users/{uid}
  ├── email: string
  ├── currency: "INR" | "USD" | "EUR" | "GBP"
  ├── createdAt: timestamp
  └── updatedAt: timestamp

users/{uid}/transactions/{txId}
  ├── type: "income" | "expense"
  ├── amount: number (> 0)
  ├── category: string
  ├── date: "YYYY-MM-DD"
  ├── note: string
  ├── createdAt: timestamp
  └── updatedAt: timestamp
```
