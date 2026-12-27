# Tripple P Logistics Management System

A React + Vite starter application connected to Supabase.

## Local setup
1. Install Node.js (LTS).
2. Copy `.env.example` to `.env`.
3. Add your Supabase Project URL and **publishable** key to `.env`.
4. Run `npm install`.
5. Run `npm run dev`.

## Security
- Never put a Supabase secret/service-role key in this project.
- Never commit `.env` files.
- Database access must be protected by Supabase Row Level Security (RLS).
- The app reads each user's role from `public.profiles`; the database remains the authority.

## Current starter scope
- Email/password sign-in and sign-out.
- Role-aware navigation for owner, manager and accountant.
- Dashboard summary for revenue, expenses and company share.
- Read/write screens for daily revenue and expenses.
- Vehicle and staff register screens for owner/manager.
- Payroll period and payment record screens for financial users.

The app expects the tables created in the Supabase setup script.

## Vehicle service and odometer module

The first vehicle-maintenance update adds:
- A Vehicle Service page for recording completed services and their costs/details.
- A 20-day next-service date calculated from each completed service date.
- Dashboard alerts showing registration numbers for vehicles due today or overdue.
- One current odometer reading (km) on each new daily revenue entry.

### Database migration
Before deploying the updated website, run the SQL file below in the Supabase SQL Editor:
`supabase/migrations/202612270001_vehicle_service_and_mileage.sql`

The migration is additive: it adds a nullable odometer column to `daily_revenue` and creates `vehicle_service_records`. Existing rows are not deleted or rewritten. Existing revenue entries will display a dash for mileage until new readings are entered.

Only authenticated users can view service records. The existing `is_owner_or_manager()` database function is used to restrict service-record changes to Owners and Managers. The website's revenue form requires an odometer reading for new entries.
