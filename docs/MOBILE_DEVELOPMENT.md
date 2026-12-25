# SpendWise Mobile App (React Native + Expo)

The native SpendWise mobile application (`mobile/`) runs on **Android** and **iOS**, sharing the same Express/MongoDB backend (`server/`), authentication, user records, and financial calculation core (`packages/finance-core`) as the SpendWise website (`client/`).

> **Local Development Only**: Do not publish to Google Play Store / Apple App Store or configure cloud hosting until you are ready.

---

## Tech Stack

- **Framework**: React Native + Expo SDK 52 + TypeScript + Expo Router
- **Offline Storage**: `expo-sqlite` (`accounts`, `categories`, `transactions`, `budgets`, `notifications`, `sync_queue`, `sync_meta`)
- **Secure Credentials**: `expo-secure-store` (stores JWT session token & cached user profile securely)
- **Server State**: TanStack React Query (`@tanstack/react-query`)
- **Network Detection**: `@react-native-community/netinfo`
- **Charts & Branding**: `react-native-svg` (native SpendWise SVG logo + Bar & Donut charts)

---

## Mobile API Configuration (`mobile/src/config/env.ts`)

`resolveApiBaseUrl()` resolves the backend URL cleanly without hardcoding `localhost` for production builds:
1. If `EXPO_PUBLIC_API_URL` is set in `mobile/.env`, that URL is used.
2. In development (`__DEV__`), if `EXPO_PUBLIC_API_URL` is blank:
   - **Physical Android / iOS device (Expo Go)**: Reads the Metro bundler LAN host IP via `expo-constants` and targets `http://<PC_LAN_IP>:5000/api`.
   - **Android Emulator**: Uses `http://10.0.2.2:5000/api`.
   - **iOS Simulator**: Uses `http://localhost:5000/api`.
3. In non-development builds (`!__DEV__`), `EXPO_PUBLIC_API_URL` is mandatory.

Copy `mobile/.env.example` to `mobile/.env` if you want to override the API URL manually.

---

## Running Locally

### 1. Start MongoDB & Backend API
Ensure local MongoDB is running (`mongodb://127.0.0.1:27017`), then from the project root:
```powershell
npm run dev:server
```

### 2. Start Existing Website (Optional alongside Mobile)
```powershell
npm run dev:client
```

### 3. Install & Start Expo Mobile App
```powershell
# Install mobile dependencies (first time)
npm --prefix mobile install

# Start Expo dev server (Expo Go QR code + dev menu)
npm --prefix mobile start
```

### Running on Android Emulator
1. Open Android Studio → **Device Manager** → start an Android Virtual Device (AVD).
2. Run:
   ```powershell
   npm --prefix mobile run android
   ```
   The app automatically connects to `http://10.0.2.2:5000/api`.

### Testing on a Physical Android Device (Expo Go)
1. Install **Expo Go** from Google Play Store on your Android phone.
2. Connect your phone and development PC to the **same Wi-Fi network**.
3. Ensure Windows Firewall allows inbound TCP on port `5000` (backend) and `8081` (Metro).
4. Run `npm --prefix mobile start` and scan the QR code in Expo Go.
5. `resolveApiBaseUrl()` automatically detects your PC's LAN IP (or set `EXPO_PUBLIC_API_URL=http://<YOUR_PC_LAN_IP>:5000/api` in `mobile/.env`).

### Running on iOS (macOS + Xcode Requirement)
- **Important macOS / Xcode limitation:** Building an iOS Simulator binary or native iOS archive requires **macOS with Xcode** installed (`xcode-select` + iOS Simulator runtime). Windows cannot run the iOS Simulator locally.
- **Testing iOS on Windows using Expo Go:** You can still test the iOS app live on a physical iPhone from Windows using **Expo Go for iOS** on the same Wi-Fi LAN (`npm --prefix mobile start` and scan the QR code with the iPhone Camera app).
- **On macOS with Xcode:** Run:
  ```bash
  npm --prefix mobile run ios
  ```
  (connects to `http://localhost:5000/api` in the iOS Simulator).

---

## Expo Go vs. Development Builds

- All dependencies in `mobile/` (`expo-router`, `expo-sqlite`, `expo-secure-store`, `react-native-svg`, `@react-native-community/netinfo`, `@expo/vector-icons`) are **Expo SDK 52 native modules included in Expo Go**, so local development works immediately in Expo Go.
- If you later add custom native SDKs outside Expo Go, generate a local development build with `npx expo prebuild` / `npx expo run:android` (Android SDK + JDK) or `npx expo run:ios` (macOS + Xcode).
