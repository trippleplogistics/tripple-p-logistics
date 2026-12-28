# Tripple P Logistics — Stage 2: Vehicle Crew Assignments

This update builds on the Vehicle Service and Mileage Tracking project.

## Included

- Permanent driver and conductor assignments for each active vehicle.
- Temporary replacement assignments with required start and end dates.
- Temporary assignments take priority over permanent assignments on matching dates.
- Revenue form automatically selects the effective driver and conductor for the selected vehicle and revenue date.
- Revenue entry still allows the operator to select the actual crew member used; the selected driver/conductor IDs are saved on the revenue record as the historical snapshot.
- Assignment history is retained. Managers and Owners can close an ongoing permanent assignment by recording its end date.
- Database validation checks staff role and active employment, date ranges, and overlapping assignments of the same type for a vehicle and crew role.

## Database migration

Run `supabase/migrations/202612280001_vehicle_crew_assignments.sql` in Supabase SQL Editor after the previous vehicle service and mileage migration has succeeded.

The migration is additive. It creates a new table, indexes, a validation trigger and row-level security policies. It does not delete existing staff, vehicle, revenue or payroll records.

## Deploying

Use the complete project contents in this folder in the existing GitHub repository, preserving the repository's root layout. Keep the Cloudflare settings already configured for this project:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`
- Root directory: `/`

Do not deploy until the SQL migration has run successfully and the local or Cloudflare build has succeeded.

## Notes

- Assignment dates are inclusive: both start date and end date apply.
- A temporary assignment overrides a permanent assignment only for its effective dates. Outside those dates, the permanent assignment is selected automatically.
- The application stores the actual driver and conductor IDs on each daily revenue entry, so later assignment changes do not rewrite historical revenue crew details.
- If a vehicle has no effective assignment for a selected date, the revenue form allows the operator to choose the actual driver and conductor manually.
