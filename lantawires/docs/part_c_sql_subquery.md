# Part C: Implementation 2 — SQL SUBQUERY

> **Activity:** Guided Implementation Activity — SQL JOINs and SUBQUERIES (Python Django + Supabase PostgreSQL)  
> **Project:** LantaWires (Cebu City Overhead Wire Hazard Reporting & Utility Dispatch System)  
> **Status:** Implemented in `apps/home/views.py`, displayed in `templates/home/dispatches.html`, unit-tested in `apps/home/tests.py`, and verified live against Supabase PostgreSQL.

---

## Step 10. Purpose of the SQL SUBQUERY

A **SUBQUERY** is a SQL query nested inside another SQL query where the result of the **inner query** acts as a filtering condition for the **outer query**.

In LantaWires, `cebu_barangays` holds all **23 Cebu City barangays** along with their district, ZIP code, GPS centroid, and **Barangay Hall Emergency Hotline**, while `home_hazardreport` tracks live wire hazard tickets and their triage `status` (`dispatched`, `investigating`, or `resolved`).

To help TIC / VECO resolvers quickly coordinate with Barangay Halls that currently need attention, we use a **SUBQUERY** to retrieve only the `cebu_barangays` records that have **at least one unresolved wire hazard report**:

### Equivalent SQL Query (Supabase SQL Editor)

```sql
SELECT
    id,
    name,
    district,
    zip_code,
    hotline_number,
    center_lat,
    center_lng
FROM cebu_barangays
WHERE id IN (
    SELECT barangay_id
    FROM home_hazardreport
    WHERE NOT (status = 'resolved')
)
ORDER BY name ASC;
```

### Understanding the Inner and Outer Queries

- **Inner Query:**
  ```sql
  SELECT barangay_id
  FROM home_hazardreport
  WHERE NOT (status = 'resolved');
  ```
  Retrieves the `barangay_id` values from `home_hazardreport` for all open wire hazards (`dispatched` or `investigating`). Against live Supabase data, this returns IDs `1` (Tisa — 2 open reports), `2` (Buhisan — 1 open report), and `3` (Lahug — 1 open report), while excluding `4` (Guadalupe — its only report is `resolved`).

- **Outer Query:**
  ```sql
  SELECT id, name, district, zip_code, hotline_number, center_lat, center_lng
  FROM cebu_barangays
  WHERE id IN (...);
  ```
  Retrieves full barangay emergency coordination details from `cebu_barangays` only for barangays whose `id` matches the inner query result.

---

## Step 11. Identified SUBQUERY Functionality in LantaWires

- **Feature Name:** Active Hotspot Barangays — Emergency Coordination
- **URL Route:** `/home/dispatches/` (`config/urls.py` → `apps/home/urls.py` → `home:dispatches`)
- **Access:** Resolver account (e.g., `gianne@cebucity.ph` / `cebuwirehazard2026`)
- **Why SUBQUERY is needed:** Filters the 23 master Cebu City barangays down to only those with active unresolved wire hazards so resolvers immediately see the relevant Barangay Hall emergency hotlines, districts, and coordinates without manually scanning resolved or hazard-free barangays.

---

## Step 12 & Step 13. Django ORM Subquery & View

Located in [`apps/home/views.py`](../apps/home/views.py) (`dispatches_view`, lines 295–305):

```python
from django.db.models import Subquery
...

def dispatches_view(request):
    ...
    # SQL SUBQUERY (Part C): Cebu barangays with at least one unresolved wire hazard report
    active_hazard_barangay_ids = (
        HazardReport.objects.exclude(status="resolved").values("barangay_id")
    )
    active_hotspot_barangays = list(
        CebuBarangay.objects.filter(
            id__in=Subquery(active_hazard_barangay_ids)
        ).order_by("name")
    )
    total_barangays_count = CebuBarangay.objects.count()
```

**How it works:**
1. `HazardReport.objects.exclude(status="resolved").values("barangay_id")` builds the inner query selecting `barangay_id` from `home_hazardreport` where `status` is not `"resolved"`.
2. `Subquery(active_hazard_barangay_ids)` wraps that queryset as a SQL subquery expression.
3. `CebuBarangay.objects.filter(id__in=Subquery(...)).order_by("name")` builds the outer query on `cebu_barangays` using `WHERE "cebu_barangays"."id" IN (SELECT ...)`.
4. The resulting `active_hotspot_barangays` list and `total_barangays_count` are passed to `templates/home/dispatches.html`.

---

## Step 14. HTML Template Display

Located in [`templates/home/dispatches.html`](../templates/home/dispatches.html) (lines 268–310):

- Displays the **Active Hotspot Barangays — Emergency Coordination** panel with a live count badge (`{{ active_hotspot_barangays|length }} of {{ total_barangays_count }} barangays active`).
- Renders a semantic, responsive HTML `<table>` listing each matching `CebuBarangay` record (`Brgy. {{ brgy.name }}`, `#{{ brgy.id }}`, `{{ brgy.district }}`, `{{ brgy.zip_code }}`, `{{ brgy.hotline_number }}`, and GPS centroid).

### Live Results Returned from Supabase (`3 of 23` barangays)

| `id` | Barangay | District | ZIP Code | Emergency Hotline | GPS Centroid | Why Included / Excluded |
|---:|---|---|---|---|---|---|
| 2 | **Buhisan** | South District | 6000 | `(032) 261-8891` | `10.2891, 123.8633` | Included — report `LW-CEB-2026-0839` (`dispatched`) |
| 3 | **Lahug** | North District | 6000 | `(032) 231-1205` | `10.3298, 123.9056` | Included — report `LW-CEB-2026-0835` (`dispatched`) |
| 1 | **Tisa** | South District | 6000 | `(032) 261-0412` | `10.2982, 123.8741` | Included — reports `LW-CEB-2026-0841` (`dispatched`) & `LW-CEB-2026-0818` (`investigating`) |

*(Excluded: **Guadalupe** (`id=4`) because its only report `LW-CEB-2026-0820` has `status='resolved'`, plus the 19 barangays with zero reports.)*

---

## Step 15 & Step 17. Verification & Generated SQL

### Command to Inspect Generated SQL (for Video Demo)

```bash
python manage.py shell -c "
from django.db.models import Subquery
from apps.home.models import HazardReport
from apps.profile.models import CebuBarangay

active_hazard_barangay_ids = HazardReport.objects.exclude(status='resolved').values('barangay_id')
active_hotspot_barangays = CebuBarangay.objects.filter(id__in=Subquery(active_hazard_barangay_ids)).order_by('name')
print(active_hotspot_barangays.query)
"
```

### Actual SQL Generated by Django ORM

```sql
SELECT
    "cebu_barangays"."id",
    "cebu_barangays"."name",
    "cebu_barangays"."district",
    "cebu_barangays"."zip_code",
    "cebu_barangays"."center_lat",
    "cebu_barangays"."center_lng",
    "cebu_barangays"."hotline_number"
FROM "cebu_barangays"
WHERE "cebu_barangays"."id" IN (
    SELECT U0."barangay_id" AS "barangay_id"
    FROM "home_hazardreport" U0
    WHERE NOT (U0."status" = 'resolved')
    ORDER BY U0."created_at" DESC
)
ORDER BY "cebu_barangays"."name" ASC
```

### Part C Testing Checklist

- [x] The SUBQUERY functionality is accessible through the application (`/home/dispatches/`).
- [x] The inner query retrieves unresolved `barangay_id` values from `home_hazardreport`.
- [x] The outer query filters `cebu_barangays` using `id__in=Subquery(...)`.
- [x] Results come directly from the live Supabase PostgreSQL database (`3 of 23` barangays).
- [x] Displayed records accurately exclude resolved-only (`Guadalupe`) and zero-report barangays.
- [x] Automated Django test (`test_dispatches_active_hotspot_barangays_subquery` in `apps/home/tests.py`) passes alongside all 29 project tests.
- [x] Feature is integrated into the LantaWires resolver console UI.
