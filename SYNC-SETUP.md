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
1. On her laptop: **Setup › Sync my devices › Turn on sync**. A code like `7K2M-QX9P-4HDT-W3NB` appears.
2. On her phone and tablet: open the Study Buddy, **Setup › Sync my devices › I have a code**, type the code, tap **Link this device**.
   (Or press **Copy a link for my other device** on the laptop, text it to herself, and open it on the phone.)
3. That's all. Each device syncs when it opens, every few minutes while in use, and when she leaves the app.

## How it works (for the capstone)
- **Pairing like ELM Computer View:** one device makes the code, the others type it once, then appear under *Linked devices*.
- **Private by design:** the code never leaves her devices. From it, each device computes (a) the storage slot name, a SHA-256 hash, and (b) an AES-256-GCM encryption key (PBKDF2, 150,000 rounds). Firebase only stores scrambled text and can't read it.
- **No lost work:** before saving, a device reads the cloud copy and merges it with its own, keeping the newest of each item (the same rules as Backup › Restore › Combine). A write only succeeds if nobody else wrote in between; otherwise it re-reads and merges again.
- **Offline first:** the app still works fully offline. Sync catches up when she's back online.
- **If the code gets out:** *More options › Make a new code* moves her data to a new slot and marks the old one as replaced.
- **Cost:** free. The Spark plan allows 50,000 reads and 20,000 writes a day; she will use a few hundred.
