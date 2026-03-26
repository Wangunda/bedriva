# Bedriva

**Bedriva** is a Kenyan ride-hailing mobile application built with React Native (Expo). It connects customers who need a driver to hired drivers, supporting real-time trip booking, live driver tracking, mobile payments, and trip-sharing for safety. The project ships as an **Android APK** for stakeholder testing (fully offline, local-storage mode) and as an **Android App Bundle** for production (connected to a live Express/PostgreSQL backend).

---

## Features

| Category | Feature |
|---|---|
| **Authentication** | Phone + 4-digit PIN login for customers and drivers |
| **Ride Booking** | Search pickup / destination, preview distance & fare, request a driver |
| **Live Tracking** | Real-time driver location on map during active trip |
| **Payments** | M-Pesa & cash payment flows with receipt tracking |
| **Trip History** | Full list of past trips with status, amount, and driver details |
| **Reviews** | Post-trip star rating and written review |
| **Trip Sharing** | Share live trip status with an emergency contact |
| **Driver App** | Accept/reject requests, navigate to pickup, complete trip |
| **Support Reports** | In-app issue reporting for both customers and drivers |
| **Admin Dashboard** | Separate web app (Vercel) — driver approvals, metrics, payouts |
| **Offline / APK Mode** | Fully offline local-storage mode for stakeholder APK testing |

---

## Architecture

```
┌──────────────────────────────────────┐     ┌──────────────────────────────┐
│         React Native (Expo)          │     │   Admin Dashboard (Vercel)   │
│  ┌─────────────┐  ┌───────────────┐  │     │  Node.js + Express proxy     │
│  │  Customer   │  │  Driver App   │  │     │  login.html + dashboard.html │
│  │   Screens   │  │   Screens     │  │     └──────────┬───────────────────┘
│  └─────────────┘  └───────────────┘  │                │ HTTP (REST)
│          │  AppContext / api.ts       │                │
│          │  LOCAL_MODE flag           │                ▼
│  ┌───────▼──────────────────────┐    │     ┌──────────────────────────────┐
│  │  LOCAL_MODE = true  (APK)    │    │     │   Bedriva Backend            │
│  │  localApi.ts + localStore    │    │     │   Node.js + Express          │
│  │  AsyncStorage (device only)  │    │     │   PostgreSQL / Prisma        │
│  └──────────────────────────────┘    │     │   Deployed on Railway/Render │
│  ┌───────▼──────────────────────┐    │─────▶   REST API + JWT auth       │
│  │  LOCAL_MODE = false (Prod)   │    │     └──────────────────────────────┘
│  │  api.ts → backend REST API   │    │
│  └──────────────────────────────┘    │
└──────────────────────────────────────┘
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Mobile framework | React Native 0.76 + Expo SDK 52 |
| Language | TypeScript |
| Navigation | React Navigation 7 (Native Stack) |
| Maps | react-native-maps |
| Local storage | @react-native-async-storage/async-storage |
| PIN hashing | bcryptjs (pure JS, cost = 6) |
| Build system | EAS Build (Expo Application Services) |
| Admin dashboard | Node.js 18 + Express 5, served via Vercel |
| Backend (prod) | Node.js + Express + PostgreSQL + Prisma |

---

## Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9 or **yarn**
- **Expo CLI**: `npm install -g expo`
- **EAS CLI**: `npm install -g eas-cli` (for APK/AAB builds)
- **Android Studio** (for emulator) or a physical Android device

---

## Installation

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_ORG/bedriva.git
cd bedriva

# 2. Install dependencies
npm install

# 3. Copy environment template
cp .env.example .env
# Edit .env and set EXPO_PUBLIC_API_URL to your backend URL
```

---

## Running Locally (Expo Go / Dev Client)

```bash
# Start Metro bundler
npx expo start

# Press 'a' for Android emulator
# Press 'i' for iOS simulator (macOS only)
# Scan QR code with Expo Go app on a physical device
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | Production only | Base URL of the Bedriva backend (e.g. `https://api.bedriva.co.ke`) |
| `EXPO_PUBLIC_LOCAL_MODE` | APK builds | Set to `"true"` to enable fully offline local-storage mode |

> **Note:** These variables are embedded at **build time** by EAS. They are not read from a `.env` file at runtime on device. See `eas.json` for how they are injected per build profile.

---

## Building the Android APK (Stakeholder Testing)

The **preview** EAS profile produces an `.apk` with `EXPO_PUBLIC_LOCAL_MODE=true`. No backend is required — all data is stored on the device using AsyncStorage.

```bash
# Log in to EAS
eas login

# Build APK (preview profile)
eas build --platform android --profile preview
```

The build link will appear in the terminal. Download the `.apk` and install it directly on any Android device (enable **Install from unknown sources** in device settings).

### Demo Accounts (pre-seeded on first launch)

| Role | Name | Phone | PIN |
|---|---|---|---|
| Driver | Martin Njoroge | +254712345111 | 1111 |
| Driver | Alice Kamau | +254712345222 | 2222 |
| Driver | Peter Odhiambo | +254712345333 | 3333 |
| Customer | Demo Customer | +254700000001 | 1234 |

> You can also register new accounts directly in the app — they are persisted to the device's local storage automatically.

---

## Building the Production App Bundle

```bash
eas build --platform android --profile production
```

The production profile uses `EXPO_PUBLIC_LOCAL_MODE=false` and targets the live backend. It produces an `.aab` for Google Play submission.

---

## Admin Dashboard — Vercel Deployment

The admin dashboard is a separate Express application in the `admin-dashboard/` folder. It acts as a thin proxy between the browser and the Bedriva backend REST API.

### Local Development

```bash
cd admin-dashboard
npm install

# Create .env from template
cp .env.example .env
# Set BEDRIVA_API_URL=https://api.bedriva.co.ke

node server.js
# Open http://localhost:3000
```

### Deploy to Vercel

1. Push the repo to GitHub.
2. In the Vercel dashboard, create a new project and set the **Root Directory** to `admin-dashboard`.
3. Add environment variable: `BEDRIVA_API_URL` → your backend URL.
4. Deploy. Vercel will detect `vercel.json` and route all requests through `server.js`.

### Admin Dashboard Features

- **Overview** — 8 real-time metric cards + recent activity feed (auto-refreshes every 30 s)
- **Drivers** — Verification management (approve / request docs / flag)
- **Trips** — Full trip list with status filters
- **Users** — Customer and driver profile browser
- **Support** — Issue reports sorted by severity, with resolution actions
- **Payments** — Payment records + payout controls
- **Alerts** — Notification delivery status per channel + retry

---

## Project Structure

```
bedriva/
├── admin-dashboard/         # Vercel-hosted admin web app
│   ├── server.js            # Express proxy server
│   ├── package.json
│   ├── vercel.json          # Vercel routing config
│   ├── .env.example
│   └── public/
│       ├── login.html       # Admin login page
│       └── dashboard.html   # Admin SPA dashboard
├── src/
│   ├── components/          # Shared UI components (Button, Input, etc.)
│   ├── constants/           # Theme, colors, fonts, service locations
│   ├── context/             # AppContext (auth + ride state), ReliabilityContext
│   ├── navigation/          # React Navigation stack definition
│   ├── screens/             # All app screens
│   ├── services/
│   │   ├── api.ts           # Production API client (delegates to localApi in LOCAL_MODE)
│   │   ├── apiConfig.ts     # Backend capability checks
│   │   ├── apiErrors.ts     # Error message helpers
│   │   ├── localApi.ts      # Fully offline API implementation
│   │   └── localStore.ts    # AsyncStorage CRUD layer
│   └── utils/               # Validation, screen-state helpers
├── app.json                 # Expo config (app name, icons, plugins)
├── eas.json                 # EAS build profiles
├── package.json
└── tsconfig.json
```

---

## Available Scripts

| Script | Description |
|---|---|
| `npx expo start` | Start Metro bundler (Expo Go / dev client) |
| `npx expo start --android` | Start and open Android emulator directly |
| `eas build -p android --profile preview` | Build stakeholder APK (local mode) |
| `eas build -p android --profile production` | Build production AAB |
| `eas build -p android --profile development` | Build dev client APK |
| `eas submit -p android` | Submit AAB to Google Play (internal track) |

---

## Push Notifications

Push notifications are **disabled** in the current build. The `notifications.pushToken.write` capability is intentionally excluded from `apiConfig.ts` until Firebase Cloud Messaging (FCM) is configured in `app.json`. To re-enable, add your `google-services.json` Firebase config and restore the capability check.

---

## License

Proprietary — All rights reserved. © 2024 Bedriva.
