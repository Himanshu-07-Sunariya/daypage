# Daypage

Habit tracker with study hours, a NEET chapter sheet, daily page photos and friend competition.
The site runs on GitHub Pages. Sign-in, database and photos run on Supabase. Both have free plans.

In the steps below, replace `USERNAME` with your GitHub username.

## 1. Supabase: database

1. Sign up at https://supabase.com and create a project on the Free plan. Region: Mumbai.
2. Open **SQL Editor**, paste everything from `database.sql`, and press **Run**. If it warns about destructive operations, confirm. It only touches Daypage's own tables and rules.
3. Copy your **Project URL** and **publishable key** (also called anon key) from the project's **Connect** window or **Settings > API Keys**.
4. Paste both into `config.js`. These two are safe to be public. Never use the secret or service_role key here.

## 2. GitHub: put the site online

1. Create a new **public** repository named `daypage`.
2. **Add file > Upload files**, and drag in everything *inside* this folder (not the folder itself). Commit.
3. **Settings > Pages**: Source **Deploy from a branch**, branch **main**, folder **/ (root)**, Save.
4. After a minute or two the site is at `https://USERNAME.github.io/daypage/`

## 3. Google: sign-in

1. In Supabase open **Authentication > Sign In / Providers > Google** and copy the **Callback URL**. It looks like `https://xxxx.supabase.co/auth/v1/callback`
2. Open https://console.cloud.google.com, create a project, and go to **Google Auth Platform**. Fill in the app name and your email, and choose **External**.
3. **Clients > Create client > Web application**:
   - Authorised JavaScript origins: `https://USERNAME.github.io`
   - Authorised redirect URIs: the Callback URL from step 1
4. Copy the **Client ID** and **Client secret** into the Google page in Supabase, turn Google on, and save. The secret goes only there, never on GitHub.
5. In Google, open **Audience** and press **Publish app**, so friends can sign in too.
6. In Supabase open **Authentication > URL Configuration** and set both **Site URL** and **Redirect URLs** to `https://USERNAME.github.io/daypage/`

Open the site and sign in.

## If something goes wrong

| You see | Fix |
| --- | --- |
| Setup is not finished | `config.js` on GitHub still has empty values |
| redirect_uri_mismatch | The Callback URL in Google does not match the one in Supabase exactly |
| Sent to localhost or a wrong page after sign-in | Redo step 3.6 |
| The database is not set up | Run `database.sql` again |
| GitHub shows a 404 | `index.html` must be at the top level of the repository, not inside a folder |

## Good to know

- Supabase pauses free projects after a week with no use. Press Restore in its dashboard to bring it back.
- Friends' scores update every 15 seconds.
- Reminders show only while the site is open. Use the Calendar link next to a reminder to get it on your phone at any time.
- Score rules are in `dp.rules()` in `database.sql`. Change them and run the file again. It does not delete your data.
