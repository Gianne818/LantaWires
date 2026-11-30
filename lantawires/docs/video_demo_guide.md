# Video Demo Guide — SQL JOIN & SUBQUERY (LantaWires)

A short, step-by-step cheat sheet to keep open while recording your demonstration video (~4–5 minutes total).

---

## Before You Hit Record (Setup)

1. **Start Django:** `python manage.py runserver` → open `http://127.0.0.1:8000/login/`
2. **Sign in as Resolver:** `gianne@cebucity.ph` / `cebuwirehazard2026`
3. **Have 3 windows ready:**
   - **Browser:** `/home/dispatches/` (click **Dispatches** in the top nav) + **Supabase Dashboard** in another tab
   - **Code Editor:** `apps/home/views.py` scrolled to lines **290–306** (`dispatches_view`)
   - **Terminal:** open in the `lantawires` folder (with `.venv` active)

---

## Part 1 — SQL JOIN (~1.5 min)

### 1. Show it in the App
- Open **Dispatches** (`/home/dispatches/`) and scroll to **Live utility dispatch queue**.
- Point out that each card shows live data from **4 related tables** at once:
  - Ticket number & title → `home_hazardreport`
  - Barangay name → `cebu_barangays`
  - Agency name → `utility_agencies`
  - Delivery status & turnaround → `hazard_dispatches`

### 2. Show the Django ORM Code (`apps/home/views.py`, L291–294)
```python
dispatches = list(
    HazardDispatch.objects.select_related("report", "report__barangay", "agency")
    .order_by("-dispatched_at")[:30]
)
```
> **What to say:** "`select_related` tells Django ORM to fetch `HazardDispatch` together with its related `HazardReport`, `CebuBarangay`, and `UtilityAgency` records using SQL `INNER JOIN`s in a single query."

### 3. Show the Generated SQL (run in Terminal)
```bash
python manage.py shell -c "
from apps.home.models import HazardDispatch
qs = HazardDispatch.objects.select_related('report', 'report__barangay', 'agency').order_by('-dispatched_at')[:30]
print(qs.query)
"
```
> **Point to:** `FROM "hazard_dispatches" INNER JOIN "home_hazardreport" ... INNER JOIN "cebu_barangays" ... INNER JOIN "utility_agencies"`

---

## Part 2 — SQL SUBQUERY (~1.5 min)

### 1. Show it in the App
- On the same `/home/dispatches/` page, scroll to **Active Hotspot Barangays — Emergency Coordination**.
- Point out the badge: **3 of 23 barangays active** (**Buhisan**, **Lahug**, **Tisa**) with their district, ZIP code, and Barangay Hall emergency hotlines.

### 2. Show the Django ORM Code (`apps/home/views.py`, L296–304)
```python
active_hazard_barangay_ids = (
    HazardReport.objects.exclude(status="resolved").values("barangay_id")
)
active_hotspot_barangays = list(
    CebuBarangay.objects.filter(
        id__in=Subquery(active_hazard_barangay_ids)
    ).order_by("name")
)
```
> **What to say:**
> - **Inner query:** Looks at `home_hazardreport` and gets the `barangay_id` of every report whose status is **not** `"resolved"`.
> - **Outer query:** Looks at `cebu_barangays` and returns only barangays whose `id` is inside that inner query result (`id__in=Subquery(...)`).
> - That's why only **Buhisan, Lahug, and Tisa** appear — **Guadalupe** is excluded because its report is already resolved, and the other 19 barangays have no reports.

### 3. Show the Generated SQL (run in Terminal)
```bash
python manage.py shell -c "
from django.db.models import Subquery
from apps.home.models import HazardReport
from apps.profile.models import CebuBarangay
inner = HazardReport.objects.exclude(status='resolved').values('barangay_id')
outer = CebuBarangay.objects.filter(id__in=Subquery(inner)).order_by('name')
print(outer.query)
"
```
> **Point to:** `FROM "cebu_barangays" WHERE "cebu_barangays"."id" IN (SELECT U0."barangay_id" ... FROM "home_hazardreport" U0 WHERE NOT (U0."status" = resolved) ...)`

---

## Part 3 — Supabase Database Verification (~1 min)

1. Open **Supabase → Database → Schema Visualizer** (briefly show the foreign key lines linking `hazard_dispatches`, `home_hazardreport`, `cebu_barangays`, and `utility_agencies`).
2. Open **Supabase → Table Editor** and click through:
   - `cebu_barangays` (23 rows — point out IDs `1` Tisa, `2` Buhisan, `3` Lahug, `4` Guadalupe and their hotlines)
   - `home_hazardreport` (5 rows — show that IDs `1, 2, 3` have `dispatched`/`investigating`, while `4` Guadalupe is `resolved`)
   - `utility_agencies` (5 rows — IDs `1` TIC and `2` VECO)
   - `hazard_dispatches` (10 rows — show `report_id` and `agency_id` matching the 10 cards in your app)
3. **Wrap up:** "Every row displayed in our Django JOIN queue and Subquery hotspot table comes directly from these live Supabase PostgreSQL tables."

---

## Submission Reminder

- Upload the video to **Google Drive** or **YouTube** (Unlisted).
- Set sharing permissions to **Anyone with the link can view**.
- Submit the **link only** (not the raw video file).

---

## Equivalent SQL Statements (Supabase SQL Editor Reference)

All **3 JOINs** and **1 SUBQUERY** found in the codebase (`apps/home/views.py`), ready to paste and run directly in the **Supabase SQL Editor**:

### JOIN 1 — Live Utility Dispatch Queue (`dispatches_view`, `apps/home/views.py` L291–294)

**Django ORM:**
```python
dispatches = list(
    HazardDispatch.objects.select_related("report", "report__barangay", "agency")
    .order_by("-dispatched_at")[:30]
)
```

**Equivalent SQL:**
```sql
SELECT
    hd.id AS dispatch_id,
    hr.ticket_number,
    hr.title,
    cb.name AS barangay_name,
    ua.agency_name,
    hd.delivery_status,
    hd.turnaround_seconds,
    hd.dispatched_at
FROM hazard_dispatches AS hd
INNER JOIN home_hazardreport AS hr
    ON hd.report_id = hr.id
INNER JOIN cebu_barangays AS cb
    ON hr.barangay_id = cb.id
INNER JOIN utility_agencies AS ua
    ON hd.agency_id = ua.id
ORDER BY hd.dispatched_at DESC
LIMIT 30;
```

### JOIN 2 — Dashboard & My Reports Feed (`get_session_reports`, `apps/home/views.py` L44)

**Django ORM:**
```python
HazardReport.objects.select_related(
    "barangay", "reporter", "category"
).prefetch_related("dispatches__agency").all()
```

**Equivalent SQL:**
```sql
SELECT
    hr.id AS report_id,
    hr.ticket_number,
    hr.title,
    cb.name AS barangay_name,
    hc.category_name,
    u.username AS reporter_username,
    hr.severity,
    hr.status,
    hr.created_at
FROM home_hazardreport AS hr
LEFT OUTER JOIN auth_user AS u
    ON hr.reporter_id = u.id
INNER JOIN cebu_barangays AS cb
    ON hr.barangay_id = cb.id
INNER JOIN hazard_categories AS hc
    ON hr.category_id = hc.id
ORDER BY hr.created_at DESC;
```
*(Follow-up query triggered by `.prefetch_related("dispatches__agency")` on the same line:)*
```sql
SELECT
    hd.id AS dispatch_id,
    hd.report_id,
    ua.agency_name,
    ua.department,
    ua.contact_email,
    hd.delivery_status,
    hd.dispatched_at
FROM hazard_dispatches AS hd
INNER JOIN utility_agencies AS ua
    ON hd.agency_id = ua.id
WHERE hd.report_id IN (SELECT id FROM home_hazardreport)
ORDER BY hd.dispatched_at DESC;
```

### JOIN 3 — Dispatch Status Update Lookup (`update_dispatch_api`, `apps/home/views.py` L629)

**Django ORM:**
```python
dispatch_obj = HazardDispatch.objects.select_related("report").filter(id=dispatch_id).first()
```

**Equivalent SQL:**
```sql
SELECT
    hd.id AS dispatch_id,
    hd.delivery_status,
    hd.resolution_notes,
    hr.id AS report_id,
    hr.ticket_number,
    hr.status AS report_status
FROM hazard_dispatches AS hd
INNER JOIN home_hazardreport AS hr
    ON hd.report_id = hr.id
WHERE hd.id = 1
LIMIT 1;
```

### SUBQUERY 1 — Active Hotspot Barangays (`dispatches_view`, `apps/home/views.py` L297–304)

**Django ORM:**
```python
active_hazard_barangay_ids = (
    HazardReport.objects.exclude(status="resolved").values("barangay_id")
)
active_hotspot_barangays = list(
    CebuBarangay.objects.filter(
        id__in=Subquery(active_hazard_barangay_ids)
    ).order_by("name")
)
```

**Equivalent SQL:**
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
