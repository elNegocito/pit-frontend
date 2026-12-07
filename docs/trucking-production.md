# Trucking production

Admin-only from Dashboard → Trucking production. Apply the Trucking Production, customer rates, and catalog/detail migrations before deploying. The page and every server action require the admin role; the database tables and security-invoker reporting views also enforce it.

## How the web version maps to the workbook

- Create a day when it was actually worked. Reports show recorded days, loads, gross, goal, variance, attainment and cumulative results for a calendar month or a Monday–Sunday week. Saturday gross contributes to the accumulated production and the Saturday revenue goal is zero.
- **Materials & rates** and **Dispatches & goals** hold catalog defaults. New workdays copy the active catalog values. Editing a workday changes only that day's prices and goals. Adding a catalog item does not modify existing workdays; when an admin edits an older workday, the page lists missing catalog items and offers to add them at their defaults.
- In a truck entry, use **+ Add material**, **+ Add dispatch**, and **+ Add customer** to record multiple lines on one truck/driver entry. Material tonnage is multiplied by that workday's saved material rate. Dispatch loads feed driver productivity; their sum cannot exceed total loads. Customer tons are multiplied by the saved customer rate for that entry. The live gross preview updates as these lines and adjustments change. A gross override replaces the calculated gross.
- In **Customers & rates**, add or edit a customer and price per ton. Amrize US Lime starts at $11 per ton. Each customer line captures its rate when saved; later catalog changes apply to new lines.
- Truck, equipment, driver, and excavation values are remembered as unique suggestions when an entry is saved. They appear in the fields' autocomplete lists.
## Driver productivity

Open **Driver productivity** from Trucking Production. The monthly view includes a team breakdown by week. Each driver's route goals are evaluated separately for each day: the report combines duplicate entries on the same route, compares that route's loads with its goal, and counts how many route goals were met. Driver ranking sorts by the share of dispatch goals met and can be reversed from lowest to highest. Load totals and total goals remain visible as additional context. Select a driver to inspect the loads, combined goal, and dispatch goals met for each day.

- Add one or more dispatch lines to each truck entry, with the number of total loads belonging to each dispatch. Record zero for an assigned dispatch with no completed loads. Add a zero-goal dispatch for unrelated work.
- Default goals start at 5 loads for GP Ashgrove, ASG R.M. and Amrize US Lime, and 8 for Amrize Alumina / Silica. Workdays keep their own goals. When a driver runs multiple eligible routes in one day, loads are combined by route, each route is compared with its own goal, and productivity counts how many route goals were met.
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

Run the calculation, catalog, permission, and migration checks against a local migrated database:

```sh
psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/trucking_production.sql
psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/trucking_driver_productivity.sql
psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/trucking_production_catalogs.sql
```

## Local demo data

After applying the migrations to **local Supabase**, load the fictional entries:

```sh
docker exec -i supabase_db_pit-frontend psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/dev/trucking-production-demo.sql
```

Open **Trucking production** as admin and select the week containing December 1, 2026, or compare November and December. The demo includes customer pricing, a driver with multiple dispatch routes in one day, a zero-load dispatch, a historical row needing review, and a Saturday with revenue but no productivity score. The script skips any dates already recorded.
