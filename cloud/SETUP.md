# Setting up Roster Radar for Sleeper, Yahoo and ESPN

You need about 45 minutes and a **computer** (Chrome works best for the ESPN step).
You'll paste one file, `worker.js`, into Cloudflare and add a few settings.
Cloudflare changes its menus now and then, so if a button name differs slightly, look for the closest match.

---

## Step 1: Create the app on Cloudflare (10 min)

1. Sign up for a free account at **dash.cloudflare.com/sign-up**.
2. In the left menu, open **Workers & Pages** (it may be under **Compute**).
3. Click **Create**, then **Create Worker** (pick the "Hello World" starter if asked).
4. Name it **roster-radar** and click **Deploy**.
5. Cloudflare shows your app's address. It looks like
   `https://roster-radar.YOURNAME.workers.dev`
   **Write this address down.** You need it in Step 4.
6. Click **Edit code**. Delete everything in the editor, then paste the whole contents of `worker.js`.
   (Open `worker.js` in a text editor such as Notepad or TextEdit, press Ctrl+A / Cmd+A to select all, then copy.)
7. Click **Deploy**.

## Step 2: Choose your passcode (2 min)

The passcode keeps other people from seeing your rosters if they find the link.

1. Go back to your Worker's page and open **Settings**, then **Variables and Secrets**.
2. Click **Add**. Set Type to **Secret**, Variable name to `PASSCODE`, and Value to a passcode you'll remember.
   Use something hard to guess, like three or four random words.
3. Click **Deploy** (or **Save**).
4. Open your app's address. Enter the passcode, then your Sleeper username. Your Sleeper teams should load.
   ✅ If you see them, the hard part is done.

## Step 3: Add storage for your Yahoo sign-in (3 min)

1. In the left menu, open **Storage & Databases**, then **KV** (it may be called **Workers KV**).
2. Click **Create** and name it `roster-radar-tokens`.
3. Go back to your Worker, then **Settings**, then **Bindings**. Click **Add**, then **KV namespace**.
4. Set Variable name to `TOKENS` and choose `roster-radar-tokens`. Save or Deploy.

## Step 4: Register a Yahoo app (10 min)

1. Go to **developer.yahoo.com/apps/create** and sign in with the Yahoo account that has your fantasy teams.
2. Fill in:
   - **Application Name:** Roster Radar
   - **Description:** anything, e.g. "Personal fantasy roster lookup"
   - **Homepage URL:** your app address from Step 1
   - **Redirect URI(s):** your app address followed by `/yahoo/callback`, e.g.
     `https://roster-radar.YOURNAME.workers.dev/yahoo/callback`
     (It must match exactly. Use https, and don't add a slash at the end.)
   - **OAuth Client Type:** Confidential Client
   - **API Permissions:** tick **Fantasy Sports**, then **Read**
3. Click **Create App**. Yahoo shows a **Client ID** and a **Client Secret**.
4. In Cloudflare, under your Worker's **Settings**, then **Variables and Secrets**, add two more **Secrets**:
   - `YAHOO_CLIENT_ID`, with the Client ID as the value
   - `YAHOO_CLIENT_SECRET`, with the Client Secret as the value
5. Deploy, then open your app and tap **Connect Yahoo**. Sign in to Yahoo and click **Agree**.
   You'll come back to Roster Radar and your Yahoo teams will appear. You only do this once.

## Step 5: Add your ESPN leagues (10 min)

**League IDs**
1. On espn.com, open each of your fantasy leagues. The address bar contains `leagueId=` followed by a number. That number is the league ID.
2. In Cloudflare, add a **Text** variable (not a secret) named `ESPN_LEAGUES`. For the value, list your league IDs separated by commas, e.g. `12345678,87654321`.

**Login codes** (needed for private leagues, which is most leagues)
1. In **Chrome**, go to **espn.com** and make sure you're signed in.
2. Press **F12** (on a Mac, **Cmd+Option+I**) to open Developer Tools.
3. Click the **Application** tab. If you don't see it, click **»**.
4. In the left column, expand **Cookies** and click **https://www.espn.com**.
5. Type `espn_s2` in the filter box. Double-click its **Value** and copy it. It's long.
   In Cloudflare, add a **Secret** named `ESPN_S2` with that value.
6. Filter for `SWID` and copy its value, **including the { } braces**.
   Add a **Secret** named `ESPN_SWID` with that value.
7. Deploy, then reload Roster Radar. Your ESPN teams should appear.

These codes last for months. If Roster Radar later says the ESPN login codes are "missing or expired," repeat steps 1–6.

## Step 6: Put it on your phone

Open your app address on your phone, enter the passcode once (it stays signed in for a year), then:
- **iPhone (Safari):** tap the **Share** button, then **Add to Home Screen**
- **Android (Chrome):** tap **⋮**, then **Add to Home screen**

Delete the old GitHub Pages shortcut. This one replaces it.

---

### If something goes wrong
The chips under the username box show the state of each app (for example "Yahoo · 6 teams," or an error in red).
Send Claude exactly what they say, along with anything else on screen that looks wrong.

### Updating later
If Claude sends you a new `worker.js`, open your Worker in Cloudflare, click **Edit code**, replace everything, and click **Deploy**.
Your settings, passcode and Yahoo sign-in are kept.
