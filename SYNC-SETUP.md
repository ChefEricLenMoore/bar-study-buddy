# Turning on "Sync my devices" (one-time setup for Eric, about 10 minutes)

Sync stores Paulina's progress, **encrypted on her device**, in a free Google Firebase database.
Paulina needs no account. Eric creates the database once with his Google account.

## 1. Create the Firebase project
1. Go to https://console.firebase.google.com and sign in with your Google account.
2. Click **Create a project** (or **Add project**). Name it `study-buddy-sync`. You can turn Google Analytics **off**. Click **Create project**.
3. Stay on the free **Spark** plan. No credit card is needed.

## 2. Create the database
1. In the left menu: **Build › Firestore Database › Create database**.
2. Location: **us-west2 (Los Angeles)** or any US location. Click **Next**.
3. Choose **Start in production mode**. Click **Create**.
4. Open the **Rules** tab, delete what's there, paste the contents of `firestore.rules` from this repo, and click **Publish**.

## 3. Get the two values the app needs
1. Click the gear icon › **Project settings** › **General**.
2. Under **Your apps**, click the **</>** (Web) icon. Nickname: `Study Buddy`. Leave Hosting unticked. Click **Register app**.
3. You'll see a `firebaseConfig` block. Copy the **apiKey** and **projectId** values and send them to Claude in the project thread.
   (A Firebase web apiKey is not a secret: it only identifies the project. The rules and the encryption protect the data.)

Claude then puts them in `src/firebase.json`, rebuilds, and publishes. The Sync card in Setup turns on by itself on her devices after the next update.

## How Paulina uses it
1. On her laptop: **Setup › Sync my devices › Turn on sync on this device** (only once, on the first device).
2. To add her phone or tablet: on the laptop tap **+ Add a device**. It shows a QR code and a 6-digit code (works for 10 minutes, one time only).
3. On the phone or tablet: scan the QR code with the camera, or open the Study Buddy, go to **Setup › Sync my devices** and type the 6 digits under *Join your devices*.
4. The laptop asks "Phone wants to join your devices." She taps **Allow**. Done.
5. Each device syncs when it opens, every few minutes while in use, and when she leaves the app.

## How it works (for the capstone)
- **Pairing like ELM Computer View's "Add a device" (v1.5.0, 2026-12-14):** a device that already syncs shows a 6-digit code and QR (10 minutes, one use); the new device asks to join and the first device taps Allow or Deny. Devices then appear under *Linked devices*.
- **The secret never travels in the clear:** the devices share a private 16-character sync code. During "Add a device" the new device sends a one-time public key (ECDH P-256); after Allow, the first device sends the sync code locked to that key (AES-256-GCM). The invite slot (named by a hash of the 6 digits) only ever holds these notes and is emptied afterwards.
- **Private by design:** from the sync code each device computes (a) the storage slot name, a SHA-256 hash, and (b) an AES-256-GCM encryption key (PBKDF2, 150,000 rounds). Firebase only stores scrambled text and can't read it.
- **No lost work:** before saving, a device reads the cloud copy and merges it with its own, keeping the newest of each item (the same rules as Backup › Restore › Combine). A write only succeeds if nobody else wrote in between; otherwise it re-reads and merges again.
- **Offline first:** the app still works fully offline. Sync catches up when she's back online.
- **Lost a phone?** *More options › Lock out my other devices* moves her data to a new slot and marks the old one as replaced; she then adds the devices she still uses again.
- **Older devices:** a device on v1.3–1.4 can still link with the long code shown under *More options*.
- **Cost:** free. The Spark plan allows 50,000 reads and 20,000 writes a day; she will use a few hundred.
