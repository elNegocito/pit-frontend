# Trucking production

Admin-only from Dashboard → Trucking production. Apply the Trucking Production and customer rates migrations before deploying. The page and every server action require the admin role; the database tables and security-invoker reporting views also enforce it.

## How the web version maps to the workbook

- Create a day when it was actually worked. Reports show recorded days, loads, gross, goal, variance, attainment and cumulative results for a calendar month or a Monday–Sunday week. Saturday gross contributes to the accumulated production and the Saturday revenue goal is zero.
- Enter truck, equipment, driver, loads and material/customer quantities. The daily rates start at $10.50 Ashgrove, $12.00 GP/ASG R.M., and $5.95 Alumina/Silica per ton. Other charges or credits are entered as an adjustment; a gross override replaces the formula. Driver pay is optional and is not calculated by or synced to Payroll.
- In **Manage customers and rates**, add or edit a customer and price per ton. In a truck entry, select the customer and enter **Customer tons**. Amrize US Lime starts at $11 per ton. The first time an entry is assigned that customer it captures the current rate. Later catalog changes apply to new entries.
## Driver productivity

Open **Driver productivity** from Trucking Production. The monthly view includes a team breakdown by week. The weekly and monthly views both rank drivers by eligible loads divided by their total goal and allow sorting from lowest to highest. Select a driver to inspect the load count, goal and result for each evaluated day.

- For each new truck entry, record the dispatch route and how many of the total loads belong to that dispatch. Record zero for an assigned dispatch with no completed loads. Select **Other / no dispatch goal** for unrelated work.
- GP Ashgrove, ASG R.M. and Amrize US Lime each have a daily goal of 5 loads. Amrize Alumina / Silica has a daily goal of 8. If a driver uses multiple trucks or runs multiple eligible routes in one day, their eligible loads are combined and the highest applicable daily goal is used.
- Historical records with a single recognized material use the recorded total loads. When a historical entry mixes eligible routes or other work without a separate dispatch count, that driver-day needs review before it contributes to the ranking.
- Saturday loads and gross contribute to Trucking Production. Saturday is excluded from driver productivity.

## Load the existing October history

The source file is not included or exposed by the app. Run locally with Python and `openpyxl`:

```sh
python scripts/import-trucking-production.py "/path/to/OCTOBER TRUCKING PRODUCTION 3.xlsx"
python scripts/import-trucking-production.py "/path/to/OCTOBER TRUCKING PRODUCTION 3.xlsx" --sql /path/outside/repo/october-production.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f /path/outside/repo/october-production.sql
```

Review the target database before executing. The import is atomic and refuses to overwrite a day that already exists. Treat the generated SQL as private operational data. It includes only the 23 worked days in `Revenue Report` (not the four blank early-October tabs). It cross-checks the report gross for each day, imports cached gross overrides where the new calculation differs, and keeps values like `8HR` in work notes, not in the numeric load count. Expected workbook totals for October 2026: **$358,822.66 gross**, **$431,338.00 goal**, **−$72,515.34 variance**.

Run the calculation and permission checks against a local migrated database:

```sh
psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/trucking_production.sql
psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/trucking_driver_productivity.sql
```

## Local demo data

After applying the migrations to **local Supabase**, load the fictional entries:

```sh
docker exec -i supabase_db_pit-frontend psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/dev/trucking-production-demo.sql
```

Open **Trucking production** as admin and select the week containing December 1, 2026, or compare November and December. The demo includes customer pricing, a driver with multiple dispatch routes in one day, a zero-load dispatch, a historical row needing review, and a Saturday with revenue but no productivity score. The script skips any dates already recorded.
