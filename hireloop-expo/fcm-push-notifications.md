# Push Notifications: How It Works and How to Set Up

This document covers the push notification system end to end: the backend (Laravel), the web frontend (React/Vite), and the native mobile app (Expo). It describes what the code does today.

---

## 1. The big picture

There are **two separate push channels**, because web browsers and native apps use different delivery systems:

| Channel | Used by | Token looks like | Sent via | Backend class |
|---|---|---|---|---|
| **FCM (Firebase Cloud Messaging)** | Web browsers (Chrome, Edge, Firefox) | long random string | `https://fcm.googleapis.com/v1/projects/{id}/messages:send` | `FirebaseNotificationService` |
| **Expo Push** | Native app built with Expo | `ExponentPushToken[xxxx]` | `https://exp.host/--/api/v2/push/send` | `ExpoInterviewPushService` |

Both kinds of tokens are stored in the **same table**, `fcm_tokens` (`user_id`, `token`). The backend tells them apart with `FcmToken::isExpoToken($token)`:
- Expo tokens are skipped by the FCM sender.
- Expo tokens are used only by the Expo sender.

Every notification is also saved in the `notification_histories` table. That table feeds the in-app bell and the `/api/notifications` endpoints. **The database record is always created, even when the push fails.**

---

## 2. Sending flow (what happens when something calls `sendToUser`)

```
Controller (e.g. interview scheduled)
        │
        ▼
NotificationService::sendToUser($userId, $title, $body, $data)
        │
        ├─ 1. INSERT into notification_histories        (always, synchronous)
        │
        ├─ 2. FCM push to web tokens                    (after the HTTP response is sent)
        │       FirebaseNotificationService::sendToUser()
        │         → loads all non-Expo tokens of the user
        │         → FirebaseAccessTokenService::generate()   (OAuth token, cached 50 min)
        │         → POST to FCM v1 for each token
        │         → deletes tokens FCM says are dead
        │
        └─ 3. Expo push to native tokens                (only for interview events)
                ExpoInterviewPushService::send()
                  → only if titleFor($data) returns a title
                  → POST to exp.host in batches of 100
                  → stores tickets in expo_interview_push_receipts
```

Key facts:
- **FCM pushes run after the HTTP response** (`dispatch(...)->afterResponse()`), so a slow Firebase call never blocks the API. No queue worker is needed.
- To skip the push and only write the database record, call `sendToUser(..., push: false)`. The broadcast test uses this so it can report push results itself.
- **Expo push is only sent for interview events.** `ExpoInterviewPushService::titleFor()` returns a title only for:
  - `interview_scheduled` (new invitation, or "Jadwal interview diperbarui" if `schedule_rescheduled` is set)
  - `interview_cancelled`
  - `type = interview` with `status` of `scheduled`, `rescheduled` or `cancelled`
  
  Every other notification type goes only to the database and web FCM. To push other events to the mobile app, extend `titleFor()` (or generalize the service).
- The Expo push body is a fixed text: `"Buka HireLoop untuk melihat detail interview Anda."` The real details stay in the database and in the `data` fields.

### Where notifications get triggered
They all go through `NotificationService`. The main entry points are `sendToUser`, `sendToAll`, `sendToRole`, `sendToSuperAdmins`, `sendToProjectAdmins`, and the event helpers (`sendInterview`, `sendApplicationStatusUpdate`, `sendCandidateTransferEvent`, `sendCandidateRecruitmentEvent`, `sendCandidateBlacklistEvent`, `sendWelcomeToUser`, and others). Find callers with: `grep -rn "NotificationService::" app/`.

### FCM message format
The backend sends **data-only** messages (no `notification` block):
```json
{
  "message": {
    "token": "<web fcm token>",
    "data": { "title": "...", "body": "...", "type": "...", "action_url": "/Notifikasi", "...": "..." },
    "webpush": { "headers": { "Urgency": "high", "TTL": "86400" } }
  }
}
```
- All `data` values must be strings. Arrays and objects are JSON-encoded automatically.
- Data-only is deliberate. If a `notification` block is present, Firebase shows its own notification automatically and the service worker would show a second one (duplicates). With data-only, the frontend code is the only one that draws the notification.
- Consequence: **the frontend must draw the notification itself** (see section 5).

### Dead token cleanup
`FirebaseNotificationService` deletes a token from `fcm_tokens` when FCM answers with one of these errors:

| FCM error | Meaning |
|---|---|
| HTTP 404 / `UNREGISTERED` | token no longer valid (browser data cleared, app uninstalled) |
| `SENDER_ID_MISMATCH` | token was created under a different Firebase project |
| `THIRD_PARTY_PERMISSION_DENIED` | browser push service rejected the subscription (stale or wrong-key subscription) |
| `INVALID_ARGUMENT` with "registration token" in the message | malformed token |

Expo tokens are removed on `DeviceNotRegistered`, both from the immediate ticket and from the receipt check.

---

## 3. Backend setup

### 3.1 Firebase project
Use **one Firebase project** for everything on the web side (currently `hireloop-dummy`). The backend credentials, the web app config and the VAPID key **must all come from the same project**. If they don't, FCM returns `SENDER_ID_MISMATCH`.

### 3.2 Service-account key
1. Firebase Console → ⚙️ Project settings → **Service accounts** → **Generate new private key**.
2. Save the JSON file in `storage/app/firebase/`. The folder is git-ignored by `storage/app/.gitignore`. **Never commit this file.**
3. In `.env`:
   ```env
   FIREBASE_PROJECT_ID=hireloop-dummy
   FIREBASE_CREDENTIALS=storage/app/firebase/<your-file>.json
   ```
   `FIREBASE_CREDENTIALS` can be absolute or relative to the Laravel root.
4. Clear the config cache: `php artisan config:clear` (or delete `bootstrap/cache/config.php`).

`config/services.php` reads both:
```php
'firebase' => ['project_id' => env('FIREBASE_PROJECT_ID'), 'credentials' => env('FIREBASE_CREDENTIALS')],
'expo_push' => ['access_token' => env('EXPO_PUSH_ACCESS_TOKEN')],
```

### 3.3 How the backend authenticates to Google
`FirebaseAccessTokenService` builds a JWT signed (RS256) with the service-account private key, exchanges it at `https://oauth2.googleapis.com/token` for an access token with scope `firebase.messaging`, and caches it for 50 minutes in the Laravel cache (key `firebase_fcm_access_token`).
- The JWT must be **base64url** encoded. This is already handled.
- If you switch to a different Firebase project or key file, **clear the cache** (`php artisan cache:clear`) or wait 50 minutes. Otherwise the old project's access token is reused.

### 3.4 Expo (optional but recommended)
```env
EXPO_PUSH_ACCESS_TOKEN=        # only needed if "Enhanced Security for Push Notifications" is enabled in your Expo account
```
Expo delivery is tracked with receipts. `ExpoInterviewPushService::checkReceipts()` fetches them. **I found no scheduler entry that calls it**, so receipts are never checked until you schedule it. To schedule it, add to `routes/console.php`:
```php
use Illuminate\Support\Facades\Schedule;
Schedule::call(fn () => \App\Services\ExpoInterviewPushService::checkReceipts())->everyFiveMinutes();
```
and make sure `php artisan schedule:run` runs every minute (cron or Windows Task Scheduler).

### 3.5 Database
Migrations that must be applied: `fcm_tokens`, `notification_histories`, `expo_interview_push_receipts`. Run `php artisan migrate`.

### 3.6 API endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/fcm/token` | Sanctum | Register a token (web or Expo). Body: `{ "token": "...", "previous_token": "..." }` (`previous_token` is optional and only used for Expo token rotation) |
| `DELETE` | `/api/fcm/token` | Sanctum | Remove a token. Body: `{ "token": "..." }` |
| `GET` | `/api/notifications` | Sanctum | Notification list (paginated, 20 per page) |
| `POST` | `/api/notifications/{id}/read` | Sanctum | Mark one as read |
| `POST` | `/api/notifications/read-all` | Sanctum | Mark all as read |
| `GET` | `/api/notifications/unread-count` | Sanctum | Unread count |
| `POST` | `/api/super-admin/notifications/broadcast-test` | Super Admin | Send a test notification to **all users** (including yourself) and return push stats |

Token rules:
- `token` is unique in the table. Registering a token that exists re-assigns it to the current user (a shared device follows whoever logged in last).
- The client **must** call `DELETE /api/fcm/token` on logout. The web app does this automatically.

### 3.7 The broadcast test
`BroadcastTestNotificationController` saves a `notification_histories` row for every user, then pushes via **web FCM only**. Response:
```json
{ "caller_has_token": true,
  "stats": { "users_total": 21, "users_with_token": 4, "push_sent": 1, "push_failed": 0, "errors": [] } }
```
- `users_with_token` counts users who have at least one FCM (web) token. Users with only an Expo token are **not** counted, and the test does **not** reach the mobile app, because Expo only gets interview events.
- Only users who have logged in on a browser and **allowed notifications** have a token.

---

## 4. How the web (browser) side works

Pieces involved:

| File | Role |
|---|---|
| `public/firebase-messaging-sw.js` | Service worker. Receives pushes when the page is **not focused** and shows them. Handles clicks. |
| `src/lib/firebase.ts` | Initializes the Firebase app and messaging from `VITE_FIREBASE_*` env vars |
| `src/lib/registerFcmToken.ts` | Asks permission, gets the token, sends it to the backend. Also `unregisterFcmToken()` for logout |
| `src/app/providers/AppProviders.tsx` | The **only** `onMessage` listener. Handles pushes when the page is **focused** |
| `src/features/auth/hooks/useLogout.ts` | Calls `unregisterFcmToken()` before logout |
| `src/components/layout/navbar.tsx` | "Test Notif" button (Super Admin only) |

### Two delivery paths: this is the part that confuses people
| Page state | Who receives the push | What shows the notification |
|---|---|---|
| Tab **focused** | the page, via `onMessage` | `AppProviders` shows a toast and calls `registration.showNotification(...)` |
| Tab **in background / closed** | the service worker, via `onBackgroundMessage` | the service worker calls `showNotification(...)` |

Because the backend sends data-only messages, **nothing appears automatically**. The code in both places must call `showNotification`. If either is missing, you will see the message in the console but get no Windows pop-up.

### The "only one onMessage" rule
Firebase allows **a single `onMessage` listener per page**. A second call silently replaces the first. That is why only `AppProviders` calls `onMessage`, and it re-broadcasts each push as a window event, `hireloop:new-notification`. Any other component (the sidebar, for example) must listen to that event instead:
```ts
window.addEventListener('hireloop:new-notification', handler);
```
Never call `onMessage` anywhere else.

### Token registration flow (`registerFcmToken`)
1. Check `Notification` and `serviceWorker` support.
2. Register `/firebase-messaging-sw.js`.
3. `Notification.requestPermission()`. It must end as `granted`.
4. If the VAPID key differs from the last one used (stored in `localStorage` as `hireloop_fcm_vapid`), delete the old token and unsubscribe the old push subscription. This avoids `THIRD_PARTY_PERMISSION_DENIED`.
5. `getToken(messaging, { vapidKey, serviceWorkerRegistration })`.
6. `POST /api/fcm/token { token }`, then store it in `localStorage` as `hireloop_fcm_token` (used on logout).

It runs on login, Google callback, and when the app starts authenticated (`AuthBarrier`), and also when the Super Admin clicks **Test Notif**. Console logs `[FCM][1]` to `[FCM][7]` show how far it got.

### Web setup checklist

1. **Web app config.** Firebase Console → Project settings → General → **Your apps → Web app (`</>`)**. If none exists, add one. Copy the config block.
2. **VAPID key.** Project settings → **Cloud Messaging** → **Web configuration** → generate or copy the **public** key (starts with `B`). The private key is never needed in your code.
3. **Frontend env** (`.env.local` for dev, `.env.production` for production), all from the **same project as the backend key**:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=<project>.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=<project>
   VITE_FIREBASE_STORAGE_BUCKET=<project>.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=1:...:web:...
   VITE_FIREBASE_VAPID_KEY=<public vapid key>
   ```
4. **Service worker config.** `public/firebase-messaging-sw.js` has its **own hard-coded copy** of the config (service workers cannot read Vite env vars). Keep `apiKey`, `projectId`, `messagingSenderId`, `appId` identical to the env values. Whenever you change project, update **both**.
5. **Restart Vite** after editing `.env*` (env is read at startup).
6. **HTTPS.** Service workers and push require HTTPS. `localhost` is the only exception. A plain `http://192.168.x.x` will not work.
7. **Browser permission.** Notifications must be **Allow** for the site (🔒 in the address bar).
8. **Windows.** Do Not Disturb off, and Chrome or Edge allowed in Settings → System → Notifications.

### Switching Firebase project: full reset procedure
Old tokens belong to the old project and keep failing. After changing project:
1. Update backend `.env` + key file, frontend `.env*`, and the service worker config.
2. `php artisan config:clear` and `php artisan cache:clear`.
3. `DELETE FROM fcm_tokens;` (the backend also deletes bad ones as it hits them).
4. In each browser: DevTools → Application → **Clear site data**, unregister the service worker, hard-refresh, log in again, allow notifications.

---

## 5. Expo (native mobile app) setup

The Expo app uses **Expo Push**, not the Firebase web SDK. **Do not use `firebase/messaging` in the Expo app.** The backend expects an Expo push token.

### 5.1 Packages
```bash
npx expo install expo-notifications expo-device expo-constants
```
Push tokens only work on **real devices**, not on emulators/simulators (Android emulators with Google Play can sometimes work, but iOS simulators do not).

### 5.2 Project prerequisites
1. Have an **EAS project** (`eas init`). Its `projectId` ends up in `app.json` under `expo.extra.eas.projectId`.
2. Use a **development build or production build** (`eas build`). **Expo Go does not support push notifications on Android in recent SDKs**, so you cannot test Android push there.
3. **Android credentials (this is where FCM comes in for Expo).** Expo sends to Android through FCM V1 under the hood, so Expo needs your Firebase project's credentials:
   - Firebase Console → Project settings → General → Your apps → **Add app → Android**. Use the exact `expo.android.package` from `app.json`. Download **`google-services.json`**.
   - Put it in the Expo project root and reference it in `app.json`:
     ```json
     { "expo": { "android": { "package": "com.yourcompany.hireloop", "googleServicesFile": "./google-services.json" } } }
     ```
   - Generate a **service-account private key** (Firebase → Service accounts) and upload it to Expo: `eas credentials` → Android → *Google Service Account Key for FCM V1*. (This is a separate upload from the backend's key. You can reuse the same key file.)
   - The `google-services.json` and the FCM V1 key must belong to the **same Firebase project**.
4. **iOS:** an Apple Developer account. Let EAS manage the **APNs key** (`eas credentials`). No Firebase needed for iOS with Expo Push.
5. In `app.json`, add the plugin:
   ```json
   { "expo": { "plugins": ["expo-notifications"] } }
   ```
6. Rebuild the app after changing plugins or credentials.

### 5.3 Client code (what the backend expects)
```ts
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Show notifications while the app is open
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true,
    shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export async function registerForPush(api: { post: Function }, previousToken?: string | null) {
  if (!Device.isDevice) return null;                       // real device only

  // Android: the channel id MUST match the backend ("recruitment-interview")
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('recruitment-interview', {
      name: 'Interview',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  const { status } = existing === 'granted' ? { status: existing } : await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  // token looks like: ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]

  await api.post('/fcm/token', { token, previous_token: previousToken ?? undefined });
  return token;
}
```

Rules that matter:
- Send the token to **`POST /api/fcm/token`** with the user's Sanctum token. Same endpoint the web uses.
- Call it **after every login**, and again if the Expo token changes. Pass `previous_token` when you have it, so the old row is removed.
- Call **`DELETE /api/fcm/token { token }`** on logout.
- The Android channel id **must be exactly `recruitment-interview`**. The backend sets `channelId` to it. If the channel doesn't exist on the device, Android 8+ will not show the notification properly.

### 5.4 Handling taps and data
The backend sends these `data` fields for interview pushes: `type`, `status`, `action_url`, `pipeline_id`, `application_id`, `stage_name`, `job_reference_type`, `job_reference_id`, `job_posting_id`, `lowongan_id`, `notification_id`, `recipient_id`, `native_category`.

```ts
Notifications.addNotificationResponseReceivedListener((response) => {
  const data = response.notification.request.content.data;   // use data.action_url / application_id to navigate
});
```

### 5.5 Testing the Expo path
1. Log in on a real device with a development/production build, and confirm the row exists in `fcm_tokens` with a token like `ExponentPushToken[...]`.
2. Trigger an interview schedule for that user (the only event that pushes to Expo today).
3. Or test the token directly at https://expo.dev/notifications (paste the token and send).
4. Check `storage/logs/laravel.log` for `Expo interview push tickets recorded` or `... ticket failed`.

---

## 6. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Log: `FIREBASE_PROJECT_ID is not configured` | `.env` missing, or config cached | Set the vars, `php artisan config:clear` |
| Log: `Credentials file not found` | wrong path in `FIREBASE_CREDENTIALS` | Fix the path (relative to the Laravel root, or absolute) |
| `403 SENDER_ID_MISMATCH` | token created under a different Firebase project than the backend key | Use the same project everywhere; clear tokens (section 4, "full reset") |
| `403 THIRD_PARTY_PERMISSION_DENIED` | browser's push service rejected a stale or wrong-key subscription | Re-register (the app auto-resets it when the VAPID key changes); Brave needs "Use Google services for push"; check VPN or firewall |
| `404 UNREGISTERED` | token dead (cleared browser data, old unsubscribed token) | Ignore. The backend removes it automatically |
| `push_sent ≥ 1` but no Windows pop-up, message visible in console | the code shows nothing, or Windows/Chrome blocks it | Check both display paths (section 4), `Notification.permission`, Do Not Disturb. Test with `new Notification("t")` in the console |
| Console shows only `[Sidebar] Received...` and no `[FCM] Foreground...` | a second `onMessage` replaced the app's one | Keep `onMessage` only in `AppProviders` |
| `users_with_token` is small | users never logged in on a browser or never allowed notifications | Normal. They need a token to receive pushes |
| Mobile gets nothing | not an interview event, Expo Go on Android, missing FCM V1 key in EAS, missing `recruitment-interview` channel, or an emulator | See section 5 |
| Push works only once after switching project | cached OAuth token from the old project | `php artisan cache:clear` |

### Quick debug commands (inside `php artisan tinker`)
```php
\App\Services\Firebase\FirebaseNotificationService::sendToUser(<userId>, 'Test', 'Hello');   // returns status/body per token
\App\Models\FcmToken::where('user_id', <userId>)->pluck('token');                             // what tokens exist
\App\Services\Firebase\FirebaseAccessTokenService::generate();                                // null means credentials problem, see the log
```
Logs: `storage/logs/laravel.log`, search for `FirebaseNotificationService`, `FirebaseAccessTokenService`, `BroadcastTestNotification`, `Expo interview push`.

---

## 7. Known limits and TODO
- Expo push covers **interview events only** (`titleFor`). Everything else reaches the mobile app only through the in-app notification list.
- `ExpoInterviewPushService::checkReceipts()` is not scheduled yet (see 3.4).
- `fcm_tokens` stores no platform/device info and no last-used time. You cannot tell web from Expo except by token format, and you cannot prune stale tokens by age.
- Web FCM sends one HTTP request per token, not multicast. That's fine for small user counts. For thousands of recipients, move sending into a queued job.
- The service worker has the Firebase config hard-coded. It must be edited by hand when the project changes.
- The notification icon is `public/notification-icon.png` (192×192 placeholder). Replace it with your real logo.

