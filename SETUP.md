# PerformTrack - Setup Guide (15 minutes)

## What You're Building
A web app where your 16 employees upload TallyApp screenshots, AI reads the numbers automatically, and you get daily charts + weekly performance reports.

---

## Step 1: Create a Supabase Database (5 min)

1. Go to **https://supabase.com** and sign up (free)
2. Click **"New Project"**
3. Name it `performtrack`, set a password, pick a region close to you
4. Wait ~1 minute for it to set up
5. Click **"SQL Editor"** in the left sidebar
6. Copy the ENTIRE contents of `supabase-setup.sql` (from this folder) and paste it in
7. Click **"Run"** — you should see "Success"
8. Go to **Settings → API** and copy:
   - **Project URL** (looks like `https://xxxx.supabase.co`)
   - **anon public key** (the long string under "Project API keys")

---

## Step 2: Get Your Claude API Key (2 min)

1. Go to **https://console.anthropic.com**
2. Sign up or log in
3. Go to **API Keys** and create a new key
4. Copy the key (starts with `sk-ant-...`)
5. You get $5 free credits — enough for months of screenshot reading

---

## Step 3: Push to GitHub (3 min)

1. Go to **https://github.com** and create a **new repository** called `performtrack`
2. Make it **Private**
3. Upload all the files from this `performtrack` folder to the repository
   - You can drag and drop the folder contents on GitHub's upload page
   - Or use GitHub Desktop if you have it
   - **Do NOT upload the `node_modules` folder or `.next` folder**

---

## Step 4: Deploy to Vercel (5 min)

1. Go to **https://vercel.com** and log in
2. Click **"Add New" → "Project"**
3. Import your `performtrack` GitHub repo
4. Before clicking Deploy, expand **"Environment Variables"** and add these 3:

| Name | Value |
|------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon key |
| `ANTHROPIC_API_KEY` | Your Claude API key (`sk-ant-...`) |

5. Click **"Deploy"**
6. Wait 1-2 minutes — your app is live!

---

## How It Works

### For Employees
- Go to the app URL Vercel gives you
- Select their name, enter PIN (default: `1234`)
- Upload their TallyApp screenshot — AI reads the numbers
- Can also enter numbers manually
- View their charts and weekly report

### For You (Admin)
- Log in as **Pablo** with PIN **0000**
- See all employees' data in one dashboard
- Charts comparing everyone
- Generate AI reports for any employee

---

## Changing PINs
To change an employee's PIN:
1. Go to Supabase Dashboard → Table Editor → employees
2. Click on the employee row
3. Change the `pin` field
4. Save

---

## That's it! Your app is live.
