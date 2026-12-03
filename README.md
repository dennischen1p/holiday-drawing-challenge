# Holiday Drawing Challenge

A one-day drawing game for 1Password employees.

1. In the morning you share the link.
2. All day, people draw the prompt (on paper, a tablet, any app) and upload a photo of it. Nobody can see other drawings yet.
3. At the end of the day you close submissions. Everyone sees an anonymous gallery and votes for one favorite.
4. You close voting. The drawing with the most votes wins **15 Bonusly**.

You do not need to know how to code. Follow the steps below in order. It takes about 15 minutes.

---

## What you need

- A **GitHub** account (github.com).
- A **Vercel** account (vercel.com). Signing in with GitHub is easiest.
- This project folder, unzipped on your computer.

---

## Step 1: Put the code on GitHub (use a NEW repository)

Uploading files on GitHub never deletes old files. If you reuse an old repository, leftovers from a previous game can break this one. **Always use a brand new repository.**

1. Unzip the ZIP file. You get a folder called `holiday-drawing-challenge`.
2. Go to github.com, click the **+** in the top right, then **New repository**.
3. Name it, for example `holiday-drawing-challenge-2026`. Choose **Private**. Leave every other option off (no README, no .gitignore, no license). Click **Create repository**.
4. On the new, empty repository page, click the link **uploading an existing file**.
5. Open the unzipped `holiday-drawing-challenge` folder on your computer. Select **everything inside it** (not the folder itself) and drag it into the GitHub upload area.
   - On a Mac, press Cmd + A inside the folder to select everything. On Windows, press Ctrl + A.
   - Some files start with a dot (`.gitignore`, `.env.example`) and may be hidden. On a Mac, press Cmd + Shift + . (period) in Finder to show them. They are nice to have, but the game still works without them.
   - After uploading, the top level of your repository must show `app`, `components`, `lib`, `public`, `package.json` and the other files directly. If you only see one folder called `holiday-drawing-challenge`, you dragged the folder instead of its contents: delete the repository and try again.
6. Scroll down and click **Commit changes**.

---

## Step 2: Import the project into Vercel and add the organizer key

1. Go to vercel.com and sign in.
2. Click **Add New...** then **Project**.
3. Find your new GitHub repository in the list and click **Import**. (If you don't see it, click the option to adjust GitHub app permissions and give Vercel access to the repository.)
4. Leave the framework as **Next.js** and leave the build settings as they are.
5. Open **Environment Variables** and add one:
   - **Key:** `ADMIN_KEY`
   - **Value:** a long password only you know, for example `snowman-pickle-trumpet-42`. This unlocks the organizer controls. Save it in 1Password.
6. Click **Deploy**. Wait for it to finish. The game is not ready yet: it still needs a database and image storage (next two steps). If you open it now, it shows a "Setup needed" message. That is expected.

---

## Step 3: Add the database (Neon)

1. In your Vercel project, click the **Storage** tab.
2. Click **Create Database**, then choose **Neon** (Serverless Postgres) and click **Continue**.
3. Choose:
   - Plan: **Free**
   - Region: **US East** (Washington, D.C.)
   - Leave the custom prefix **empty** (do not type anything there). The game expects the setting to be called exactly `DATABASE_URL`.
4. Accept the terms, give it any name, and click **Create**.
5. When asked, **connect it to your project** (keep all environments checked: Development, Preview, Production). Click **Connect**.

You don't need to create tables. The game creates them by itself the first time someone opens it.

---

## Step 4: Add image storage (Blob)

1. Still on the **Storage** tab, click **Create Database** (or **Create Storage**), then choose **Blob** and click **Continue**.
2. Give it any name. **Private** or **Public** both work (Private is recommended: images can only be opened through the game). Click **Create**.
3. **Connect it to your project** (keep Production and Preview checked). You don't need to tick any extra checkbox. Vercel adds a setting called `BLOB_STORE_ID`, and the game uses it automatically.

---

## Step 5: Redeploy (required after any storage or setting change)

Vercel only picks up new storage and new settings when you deploy again.

1. Click the **Deployments** tab.
2. On the top deployment, click the **three dots (...)** and choose **Redeploy**, then confirm.
3. When it finishes, click **Visit** (or the domain shown on the project page). You should see the dark sign-in screen.

Do this again any time you add or change storage or environment variables, including `ADMIN_KEY`.

---

## Step 6: Test it yourself (2 minutes)

1. Sign in with your name and your @agilebits.com email.
2. Scroll to the very bottom, click **Organizer login**, and enter your `ADMIN_KEY`.
3. Check the status line shows **Submissions open**. If you see a red "Setup needed" or "not connected" message, go back to Steps 3 to 5.
4. Optional: upload a test drawing, then use **Reset game** to wipe it before the real day.

---

## Running the game day

All organizer controls are at the **bottom of the game page**. Click **Organizer login**, enter your `ADMIN_KEY`, and the controls appear. They stay unlocked in that browser tab until you click **Log out** or close the tab.

**Morning**

1. Optional: change the **Drawing prompt** and click **Save**. Everyone sees the new prompt within a few seconds. (The default prompt is set in `lib/config.ts`.)
2. Share the game link in Slack. People sign in, upload one drawing each, and see "Your drawing (final)". They cannot change it or see anyone else's.
3. The status line shows how many players, submissions and votes there are.

**End of the day**

4. Click **Step 1: Close submissions** and confirm. Everyone's page switches to the voting gallery by itself (within 4 seconds). Drawings are anonymous and numbered. Each person has one vote, can move it until voting closes, and can't vote for their own drawing. A live leaderboard (numbers only, no names) shows on the right.
5. Give people some time to vote (for example 15 to 30 minutes), then click **Step 2: Close voting** and confirm. Everyone sees the winner banner and the full results with names. Ties go to whoever submitted first.

**Send the Bonusly**

6. The **Winner** box shows the winner's name, email, title and votes, plus a ready-made Bonusly message like:

   `+15 @jane.doe for winning the Holiday Drawing Challenge with "Santa at the beach" #holidayfun`

   Click **Copy**, paste it into Bonusly, send it, then click **Mark as sent** so you remember it's done.

**Moderation**

- Open **Moderation: all submissions** to see every drawing with the artist's name. **Remove** deletes a drawing, its votes and its image. If you remove the winner after voting closed, the next drawing becomes the winner.

**Next time**

- **Step 3: Reset game** deletes all drawings, votes and images and reopens submissions. The prompt is kept. It asks you to confirm first, and it can't be undone.

---

## Recommended: limit access to employees

The game checks that emails end in @agilebits.com, but anyone who has the link could type a colleague's email. To keep it internal, turn on Vercel's **Deployment Protection**:

1. In your Vercel project, go to **Settings** then **Deployment Protection**.
2. Turn on **Vercel Authentication** (only people signed in to your Vercel team can open the site) or **Password Protection** (one shared password you post in Slack).
3. Make sure the protection covers your **production** link, not just previews.

Which options you see depends on your Vercel plan. If the protection you want isn't available, ask IT, or deploy the project under the company Vercel team.

---

## Troubleshooting

| What you see | What to do |
| --- | --- |
| "The database is not connected" | Do Step 3, then Step 5 (Redeploy). Make sure the custom prefix was left empty. |
| "Image storage is not connected" | Check the Blob store shows your project under **Connected Projects** (Step 4), then do Step 5 (Redeploy). The warning only goes away after a new deployment. |
| "The organizer key is not set" | Add `ADMIN_KEY` under Settings then Environment Variables, then Redeploy. |
| "That organizer key is not correct" | Check for typos or extra spaces. You can view or change the value under Settings then Environment Variables (Redeploy after changing it). |
| The build fails on Vercel | Check that `package.json` is at the top level of the repository, not inside a subfolder. |
| An iPhone photo (HEIC) won't open | Use Safari, or save the photo as JPG first. A screenshot of the photo also works. |
| Someone signed in with a typo | They click **Not you?** at the top and sign in again. |

---

## For developers

- Next.js 14 (App Router), TypeScript, plain CSS. Neon Postgres via `@neondatabase/serverless`, images in Vercel Blob via `@vercel/blob`.
- Blob auth: works with OIDC (`BLOB_STORE_ID`, the Vercel default) or `BLOB_READ_WRITE_TOKEN`, and with private or public stores (`@vercel/blob` 2.3+). Uploads try private first, then public; set `BLOB_ACCESS=private|public` to force one. Images are always served through `/api/image` with a signed link, so raw Blob URLs never reach the browser.
- Environment variables: see `.env.example`. Run locally with `npm install`, then `npm run dev`.
- `schema.sql` documents the tables. They are created automatically on the first request (`lib/db.ts`).
- Player identity is the lowercased email. One submission per email is enforced by `UNIQUE (email)`; one vote per email by the `voter_email` primary key.
- Caching is disabled everywhere: `fetchOptions: { cache: "no-store" }` on the Neon client, `unstable_noStore()` in the query helper, and `dynamic`, `fetchCache` and `revalidate` exports on every API route.
