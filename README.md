# INTECH PROMOTERS

A React/Vite public website and full-stack construction operations workspace for INTECH PROMOTERS. The app uses an Express REST API, MongoDB through Mongoose, JWT sessions in HTTP-only cookies, Cloudinary uploads, optional SMTP notifications and PDFKit enquiry summaries.

```text
intech-promoters/
├── frontend/          # React + Vite
│   ├── src/
│   ├── public/
│   └── package.json
├── backend/           # Node.js + Express
│   ├── config/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── utils/
│   └── server.js
├── README.md
└── .gitignore
```

The public site deliberately avoids invented company history, project claims, client testimonials, ratings, certifications and performance numbers. The portfolio only displays projects explicitly marked public and completed by an administrator. The initial portfolio and testimonial sections explain when verified company information has not been supplied.

## Application

- Public pages: Home, About, Services, Projects, Process, Testimonials, Standards, FAQ, Contact and Request a Quote.
- Admin/staff workspace: project register, inventory, enquiry and contact inbox, Cloudinary image uploads and private project documents; admin-only finance, company facts and account management.
- Client workspace: projects explicitly assigned to that client account.
- API: access-controlled REST endpoints with input validation, role checks, rate limits, CORS allow-listing and secure session cookies.
- Project enquiries and contact messages are persisted in MongoDB. Configure SMTP to send notifications; when SMTP is not configured, the response clearly states that the item was saved without an email notification. Uploaded project documents use authenticated Cloudinary delivery and require a signed, short-lived URL from an authorized project endpoint.

## Run locally

Requires Node.js 20.19+ or 22.12+ and a MongoDB Atlas database.

1. Install frontend and API packages:

   ```powershell
   npm.cmd --prefix frontend install
   npm.cmd --prefix backend install
   ```

2. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, and a private `SETUP_KEY` of at least 24 characters. Keep `.env` out of Git.
3. Configure `FRONTEND_ORIGIN=http://localhost:5173`. For development on another device on the same LAN, the frontend automatically targets the API using the hostname in the browser URL; local/private-network Vite origins on port 5173 are allowed by the API in development only. Cloudinary and SMTP variables are optional during local setup; uploads return an explicit configuration error if Cloudinary is not configured.
4. In one terminal run the API and in another run Vite:

   ```powershell
   npm.cmd --prefix backend run dev
   npm.cmd --prefix frontend run dev
   ```

5. Open `http://localhost:5173/setup` and create the first administrator with the private `SETUP_KEY`. The setup endpoint works only while the user collection is empty. The page sends the key to the API over the configured origin; use HTTPS in production.
6. Add staff and client accounts in **Team & clients**. Assign client accounts to projects to grant portal access.

The API will not start without a working MongoDB connection. No mock records, example client credentials or fallback database are included.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string |
| `JWT_SECRET` | Yes | JWT signing secret (minimum 32 characters) |
| `SETUP_KEY` | For first admin | Private, one-time bootstrap secret (minimum 24 characters) |
| `FRONTEND_ORIGIN` | Yes | Exact frontend origin allowed by CORS |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | For uploads | Cloudinary image and project-document storage |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, `COMPANY_EMAIL` | For email | Nodemailer notification delivery |
| `SMTP_PORT` | For email | SMTP port; defaults to 587 |
| `COOKIE_DOMAIN` | Optional | Shared domain if the frontend and API require a configured cookie domain |
| `PORT` | Optional | API listening port; defaults to 4000 |

Use the MongoDB Atlas database user with only the permissions the app needs. Restrict Atlas network access to trusted deployment egress ranges and never commit credentials or open database access broadly for convenience.

## Deploy

### MongoDB Atlas

Create a database and restricted database user, obtain the application connection URI, and add the API host's supported outbound addresses to the Atlas network access list. Store the URI only as a server environment variable.

### Render API

Create a Render Blueprint from the repository root using the included `render.yaml`; it configures a Node web service rooted at `backend`. If creating the service manually, choose the **Node** runtime, set the root directory to `backend`, build command to `npm install --omit=dev`, start command to `npm start`, and health check to `/health`. A Python build command such as `pip install -r requirements.txt` is incorrect for this project. Set `MONGODB_URI` and the exact deployed Vercel origin when prompted. Render generates `JWT_SECRET` and `SETUP_KEY`; save the bootstrap key privately before opening `/setup`. Configure Cloudinary and SMTP secrets to enable their integrations.

### Vercel frontend

Create a Vercel project with the **Root Directory** set to `frontend`. The included `frontend/vercel.json` builds the Vite app and rewrites client-side routes. The frontend defaults to the Render service named `intech-promoters-api`; if your Render service has a different hostname, add this Vercel environment variable with its actual API URL:

```text
VITE_API_URL=https://<your-render-service>.onrender.com/api
```

Deploy, then set the exact Vercel HTTPS origin in Render's `FRONTEND_ORIGIN` and redeploy the API. The frontend and API must both use HTTPS in production for secure cross-site cookies.

### GitHub

Keep `frontend/` and `backend/` in the same repository. Use repository secrets and deployment environment settings for all credentials; never commit `.env` files.

## API outline

- `POST /api/auth/setup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET/POST/PATCH/DELETE /api/projects`
- `GET /api/projects/public` (only public, completed project profiles)
- `GET/POST/PATCH/DELETE /api/inventory`
- `GET/POST/PATCH/DELETE /api/finance` (admin only)
- `POST /api/quotes`, `GET /api/quotes`, `PATCH /api/quotes/:id`, `PUT /api/quotes/:id/quotation`, `GET /api/quotes/:id/pdf`
- `POST /api/contact`, `GET /api/contact`, `PATCH /api/contact/:id`
- `POST /api/uploads` (images), `POST /api/uploads/document` (project documents)

The first admin account is bootstrapped once; subsequent accounts can only be created by an administrator. Passwords are hashed with bcrypt. Authentication uses a JWT in an HTTP-only cookie and server-side role checks. Client project queries are always scoped to the authenticated client ID.

## Verification

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
npm.cmd --prefix backend test
```

The production MongoDB, Cloudinary and SMTP integrations need valid private environment variables to verify against live services. No live Atlas account or deployment credentials were provided with this workspace.
