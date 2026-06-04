# Aether Admin Console - Deployment Guide

This repository contains the standalone **Admin Console** for Aether. It is isolated from the main hacker portal to prevent public access to admin routes, but shares the same Supabase database, allowing you to manage hackathons, pitches, payments, and submissions in real time.

---

## 🏗️ Architecture Setup
- **Main Hacker Portal**: Hosted at `https://hackateer.pages.dev/` (from the main project repository).
- **Admin Console**: Hosted at a separate private URL (e.g., `https://hackateer-admin.pages.dev/`) using this folder.
- **Shared Database**: Both sites connect to your Supabase project instance (`bcfatzpxpqecvcwjgzhu`), ensuring real-time data sync for registrations, payments, and submissions.

---

## 🔒 Security & Access
- The Admin Console is protected by a login credential screen (Username: `vishnu` / Password: `123`).
- Hosting it on a separate domain ensures no admin routes or configurations are visible or downloadable from the public hacker portal.

---

## 🚀 How to Deploy on Cloudflare Pages (100% Free)

Follow these steps to host this admin console online:

### 1. Push this folder to a new GitHub Repository
1. Open your terminal **inside this directory** (`admin-portal`):
   ```bash
   cd admin-portal
   ```
2. Initialize a local Git repository:
   ```bash
   git init
   ```
3. Stage and commit the files:
   ```bash
   git add .
   git commit -m "feat: initialize separate admin console portal"
   ```
4. Create a new repository on **GitHub** (e.g., named `hackateer-admin`). You can make it **private** for extra security.
5. Link this local project to your new GitHub repository and push:
   ```bash
   git remote add origin https://github.com/<your-username>/hackateer-admin.git
   git branch -M main
   git push -u origin main
   ```

---

### 2. Connect and Host on Cloudflare Pages
1. Go to the **Cloudflare Dashboard** ([dash.cloudflare.com](https://dash.cloudflare.com)).
2. Navigate to **Workers & Pages** -> **Create Application** -> Select the **Pages** tab.
3. Click **Connect to Git**.
4. Choose your new `hackateer-admin` repository.
5. In **Build and deployment configurations**:
   - **Project Name**: Choose your admin subdomain (e.g., `hackateer-admin`).
   - **Production Branch**: `main`
   - **Framework Preset**: Choose **None** (Static HTML).
   - **Build Command**: *Leave blank*
   - **Build Output Directory**: *Leave blank* or set to `./` (current directory).
6. Click **Save and Deploy**.

Your admin console will be live in under a minute! Any new cohorts launched or teams approved on this admin console will immediately update on your live hacker portal!
