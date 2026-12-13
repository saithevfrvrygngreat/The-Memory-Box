# The Memory Box 📸 — Memories

A private MERN stack single-page photo gallery website built with love, secured by password + email OTP verification, and styled with a soft pink 3D aesthetic.

---

## Features
- **Zero-Exposure Security**: Photos never live in `public/` and are never served statically. Every folder, thumbnail, and photo request is verified against a server-side MongoDB session (`httpOnly`, `SameSite=Strict` cookie, 30-minute fixed expiry).
- **Two-Step Verification**: Email + bcrypt password check, followed by a 6-digit single-use OTP emailed via Brevo SMTP (5-minute expiry, 5 max attempts, 60-second resend cooldown).
- **Automatic Folder Albums**: Reads all photo folders directly from `PHOTOS_DIR` (defaults to the parent workspace folder) in read-only mode, including subfolders and `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, and `.heic` files, respecting EXIF rotation.
- **Fast Lazy Loading**: Generates cached WebP thumbnails and resized views using `sharp` and `heic-convert`, loading 40 thumbnails at a time with infinite scroll.
- **Pink 3D Experience**: Layered 3D parallax hearts wallpaper, gentle upward-floating hearts, glassy cards, sticky scrollable folder navbar (with mobile menu), full-screen lightbox viewer (keyboard + swipe), and live session countdown timer.

---

## Step-by-Step Setup Guide (Beginner Friendly)

### 1. Install Node.js
1. Download and install the **LTS version of Node.js** (v20 or newer) from [https://nodejs.org/](https://nodejs.org/).
2. Verify installation in a terminal:
   ```bash
   node -v
   npm -v
   ```

### 2. Install MongoDB (or use MongoDB Atlas)
**Option A — Local MongoDB (Recommended for local use):**
1. Download **MongoDB Community Server** from [https://www.mongodb.com/try/download/community](https://www.mongodb.com/try/download/community) and install it as a Windows Service.
2. Leave `MONGODB_URI=mongodb://127.0.0.1:27017/for_my_sister` in `BroSis/server/.env`.

**Option B — Free MongoDB Atlas (Cloud):**
1. Create a free cluster at [https://www.mongodb.com/atlas](https://www.mongodb.com/atlas).
2. Create a database user, allow network access, and copy your connection string into `MONGODB_URI` in `BroSis/server/.env`.

### 3. Set Up Brevo SMTP (Free Plan)
1. Sign up for a free account at [https://www.brevo.com/](https://www.brevo.com/).
2. Go to **Senders, Domains & Dedicated IPs** -> **Senders** and verify the sender email address you want to send OTPs from (for example, your own Gmail address). Put that exact address in `MAIL_FROM`.
3. Go to **SMTP & API** (top-right profile menu -> **SMTP & API** -> **SMTP** tab):
   - Copy your **SMTP Login** (usually your Brevo account email or relay login) into `SMTP_USER`.
   - Click **Generate a new SMTP key** and copy that key into `SMTP_PASS`.
   - Keep `SMTP_HOST=smtp-relay.brevo.com` and `SMTP_PORT=587`.

### 4. Check & Fill `BroSis/server/.env`
Open `BroSis/server/.env` (copied from `.env.example` if needed) and make sure these values are filled:
- `SMTP_USER`: Your Brevo SMTP login
- `SMTP_PASS`: Your Brevo SMTP key
- `MAIL_FROM`: Your verified sender email in Brevo
- `ADMIN_EMAIL`: `saikumardasetti@gmail.com`
- `ADMIN_PASSWORD_HASH`: Already generated (or run `npm run generate-secrets` inside `BroSis/` to create a new bcrypt hash + `SESSION_SECRET`)
- `SESSION_SECRET`: Already generated
- `MONGODB_URI`: Your local or Atlas MongoDB connection string
- `PHOTOS_DIR`: Optional. Leave blank to automatically use the workspace root folder containing your photo folders.

> **Tip:** To generate a new password hash and session secret anytime, run:
> ```bash
> cd BroSis
> npm run generate-secrets
> ```

### 5. Personalize the Welcome Message
Open `BroSis/client/src/config/welcome.js` and edit:
- `SISTER_NAME`
- `WELCOME_MESSAGE`
- `WELCOME_SIGN_OFF`

### 6. Install Dependencies & Run the Site
From the `BroSis/` folder:
```bash
npm install
npm --prefix server install
npm --prefix client install
npm run dev
```
This single command starts both the backend server (`http://localhost:5000`) and the React frontend (`http://localhost:5173`).

Open [http://localhost:5173](http://localhost:5173) in your browser!
