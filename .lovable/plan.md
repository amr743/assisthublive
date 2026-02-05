

# Transfer AssistHub to Netlify Deployment

## Overview
This plan covers exporting your Lovable project to GitHub and deploying it on Netlify with your custom domain (assistlive). Since Lovable is a React/Vite application, it deploys seamlessly to Netlify.

---

## Architecture After Transfer

```text
┌─────────────────────────────────────────────────────────────────┐
│                        Your Setup                                │
│                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐   │
│  │   Lovable    │───▶│   GitHub     │───▶│     Netlify      │   │
│  │   Editor     │    │   Repo       │    │   (Frontend)     │   │
│  └──────────────┘    └──────────────┘    └──────────────────┘   │
│                                                   │              │
│                                                   ▼              │
│                                          assistlive domain       │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │              Lovable Cloud (Backend)                      │   │
│  │  • Edge Functions (still hosted on Lovable Cloud)        │   │
│  │  • Database (Supabase)                                    │   │
│  │  • Authentication                                         │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

**Important**: Only the frontend (React app) moves to Netlify. The backend (database, edge functions, authentication) remains on Lovable Cloud/Supabase.

---

## Step-by-Step Transfer Process

### Step 1: Connect GitHub Repository

1. In Lovable, click **Settings** (gear icon)
2. Navigate to **Connectors** → **GitHub**
3. Click **Connect GitHub Account**
4. Authorize Lovable to access your GitHub
5. Choose **Create new repository** or select existing
6. Click **Transfer** - all code will be pushed to GitHub

### Step 2: Create Netlify Site

1. Go to [netlify.com](https://netlify.com) and sign in
2. Click **Add new site** → **Import an existing project**
3. Select **GitHub** and authorize access
4. Choose your repository (the one from Step 1)
5. Configure build settings:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
   - **Node version**: `18` or higher

### Step 3: Configure Environment Variables in Netlify

Go to **Site settings** → **Environment variables** and add:

| Variable | Value |
|----------|-------|
| `VITE_SUPABASE_URL` | `https://pqbnkujddktdwjcszpep.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBxYm5rdWpkZGt0ZHdqY3N6cGVwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk5ODY4MTEsImV4cCI6MjA4NTU2MjgxMX0.OlDVG0B4a9LnUwDuDk-xhV2Tr0aUlG02i3pJL4py7tc` |
| `VITE_SUPABASE_PROJECT_ID` | `pqbnkujddktdwjcszpep` |

### Step 4: Connect Custom Domain

1. In Netlify dashboard, go to **Site settings** → **Domain management**
2. Click **Add custom domain**
3. Enter your domain (e.g., `assistlive.com` or `app.assistlive.com`)
4. Follow DNS configuration instructions:
   - **For root domain**: Add A record pointing to Netlify's load balancer IP
   - **For subdomain**: Add CNAME record pointing to your Netlify site
5. Enable **HTTPS** (automatic with Let's Encrypt)

### Step 5: Update OAuth Redirect URIs

Since the domain is changing, update allowed redirect URIs:

**Google OAuth Console** (for Google Sign-In):
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Navigate to **APIs & Services** → **Credentials**
3. Edit your OAuth 2.0 Client ID
4. Add your new domain to **Authorized redirect URIs**:
   - `https://assistlive.com` (or your domain)
   - `https://www.assistlive.com`

**Lovable Cloud Auth Settings**:
- Update `redirect_uri` in your OAuth flow to point to the new domain

---

## Security Hardening for Production

### Netlify Security Headers

Create `netlify.toml` in your project root:

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-Content-Type-Options = "nosniff"
    X-XSS-Protection = "1; mode=block"
    Referrer-Policy = "strict-origin-when-cross-origin"
    Content-Security-Policy = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https://*.supabase.co https://*.lovable.app wss://*.supabase.co;"
    Permissions-Policy = "camera=(), microphone=(self), geolocation=()"
```

### Redirect Rules

Add to `netlify.toml` to handle SPA routing:

```toml
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

---

## Workflow After Transfer

| Action | Where |
|--------|-------|
| Edit code via AI | Lovable Editor |
| Edit code manually | GitHub / VS Code |
| Deploy frontend | Automatic via GitHub → Netlify |
| Manage database | Lovable Cloud UI |
| View logs | Lovable Cloud (edge functions) |
| Manage domain/SSL | Netlify Dashboard |

---

## Files to Create

| File | Purpose |
|------|---------|
| `netlify.toml` | Build config, security headers, redirects |

---

## Checklist Before Go-Live

- [ ] GitHub repository connected and code synced
- [ ] Netlify site created with correct build settings
- [ ] Environment variables configured in Netlify
- [ ] Custom domain connected with SSL enabled
- [ ] Google OAuth redirect URIs updated
- [ ] Test login flow on new domain
- [ ] Test Create Credentials flow
- [ ] Verify edge functions still work (they call Lovable Cloud)

---

## Important Notes

1. **Backend stays on Lovable Cloud**: Edge functions, database, and auth remain hosted on Lovable Cloud. Only the frontend React app moves to Netlify.

2. **Continuous deployment**: After setup, every push to GitHub automatically deploys to Netlify.

3. **Can still use Lovable Editor**: You can continue using Lovable's AI editor - it will push changes to GitHub, which triggers Netlify deployment.

4. **Cost**: Netlify has a free tier that includes custom domains and SSL. Your Lovable Cloud backend costs remain separate.

