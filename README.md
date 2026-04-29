# AfriCreator IQ MVP V7

Functional SaaS MVP for Africa/East Africa creator intelligence.

## V7 Modules
- Executive Dashboard
- Creator Search Pro
- Single Creator Insight Page
- Influencer Category System
- AI Match Engine
- Campaign CRM
- Trend Intelligence Center
- Creator Lists / Saved Creators
- Contact Unlock Demo
- Sync Center
- Sync Logs
- Supabase database schema
- Backend API with 10-minute cron sync

## Deploy Order
1. Create Supabase project
2. Run `database/schema.sql`
3. Deploy backend to Render/Railway
4. Add backend env variables
5. Deploy frontend to Vercel
6. Add frontend env variable

## Backend Env
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
PORT=5000

## Frontend Env
VITE_API_URL=https://your-backend-url.onrender.com

## Important
TikTok public scraping can be blocked. V7 saves fallback records if scraping fails, and the data can still be updated manually through the database/admin workflow later.
