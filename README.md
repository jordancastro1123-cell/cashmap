# Cash Map

B2C Performance Dashboard — hosted on Railway.

## Deploy to Railway (Step by Step)

### 1. Create GitHub repo
- Go to github.com → New repository → name it `cashmap` → Create
- Upload all these files (drag and drop or use GitHub Desktop)

### 2. Set up Railway
- Go to railway.app → New Project → Deploy from GitHub repo
- Select your `cashmap` repo

### 3. Add PostgreSQL
- In your Railway project → New → Database → PostgreSQL
- Railway will auto-set DATABASE_URL in your environment

### 4. Set environment variables in Railway
Go to your service → Variables → Add these:
```
SESSION_SECRET=make-this-a-long-random-string-like-50-chars
DEFAULT_PASSWORD=CASHMAP123
ADMIN_EMAIL=jordan@conversionempire.com
CALEB_EMAIL=caleb@conversionempire.com
NODE_ENV=production
```

### 5. Deploy
Railway auto-deploys when you push to GitHub. 
Your URL will be something like: `cashmap.up.railway.app`

## Default Accounts Created on First Run
- jordan@conversionempire.com / CASHMAP123 (admin)
- caleb@conversionempire.com / CASHMAP123 (admin)

## Adding New Users (Agency Owners You Sell To)
Go to yourapp.up.railway.app/admin → Add User → enter their email → they get password CASHMAP123

## Revoking Access
Go to /admin → find the user → click Revoke. Instant.

## Changing Someone's Password
Currently everyone shares CASHMAP123. To change:
1. Update DEFAULT_PASSWORD in Railway environment variables
2. Go to /admin → Reset PW on any user to set them to the new password

## Local Development
```bash
npm install
cp .env.example .env
# Fill in your local PostgreSQL DATABASE_URL in .env
node server.js
```
