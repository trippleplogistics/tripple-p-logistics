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
