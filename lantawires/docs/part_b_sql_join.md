# Part B: Implementation 1 — SQL JOIN

> **Activity:** Guided Implementation Activity — SQL JOINs and SUBQUERIES (Python Django + Supabase PostgreSQL)  
> **Project:** LantaWires (Cebu City Overhead Wire Hazard Reporting & Utility Dispatch System)  
> **Status:** Already implemented in the backend and rendered in the UI — verified live against Supabase PostgreSQL.

---

## Where the SQL JOINs Are Located in the Codebase

All three Django ORM `select_related()` JOINs currently live in [`apps/home/views.py`](../apps/home/views.py):

| # | View / Helper | File & Lines | ORM Query | Tables Joined | Rendered In |
|---|---|---|---|---|---|
| **1 (Primary — Best for Demo)** | `dispatches_view` | `apps/home/views.py` (L290–293) | `HazardDispatch.objects.select_related("report", "report__barangay", "agency").order_by("-dispatched_at")[:30]` | `hazard_dispatches` `INNER JOIN` `home_hazardreport` `INNER JOIN` `cebu_barangays` `INNER JOIN` `utility_agencies` | `templates/home/dispatches.html` (L184–211) at `/home/dispatches/` |
| **2 (Secondary)** | `get_session_reports` | `apps/home/views.py` (L43) | `HazardReport.objects.select_related("barangay", "reporter", "category").prefetch_related("dispatches__agency").all()` | `home_hazardreport` `LEFT OUTER JOIN` `auth_user` `INNER JOIN` `cebu_barangays` `INNER JOIN` `hazard_categories` | `templates/home/home.html` (`/`, `/home/`), `templates/home/my_reports.html` (`/home/my-reports/`) |
| **3 (API Helper)** | `update_dispatch_api` | `apps/home/views.py` (L615) | `HazardDispatch.objects.select_related("report").filter(id=dispatch_id).first()` | `hazard_dispatches` `INNER JOIN` `home_hazardreport` | JSON API `POST /home/api/dispatch/` |

> **Why `dispatches_view` (JOIN #1) is the strongest showcase for Part B:**  
> Unlike `get_session_reports` (which merges DB rows with session/fallback `INITIAL_REPORTS`), `dispatches_view` passes the live Supabase `HazardDispatch` queryset directly to `templates/home/dispatches.html` and displays columns from **4 joined tables** in one clean UI panel.

---

## Step 4. Purpose of the SQL JOIN

In LantaWires, each dispatch receipt stored in `hazard_dispatches` only holds foreign key IDs (`report_id`, `agency_id`). To display the **Live Utility Dispatch Queue** to a TIC/VECO resolver, the system must combine data from four related tables in a single query:

- **`hazard_dispatches`** — `id`, `delivery_status`, `turnaround_seconds`, `dispatched_at`, `resolution_notes`
- **`home_hazardreport`** — `ticket_number`, `title`
- **`cebu_barangays`** — `name` (barangay where the hazard occurred)
- **`utility_agencies`** — `agency_name` (which agency received the dispatch)

### Equivalent SQL Query (Supabase SQL Editor)

```sql
SELECT
    hd.id AS dispatch_id,
    hr.ticket_number,
    hr.title,
    cb.name AS barangay_name,
    ua.agency_name,
    hd.delivery_status,
    hd.turnaround_seconds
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

### Live Results Returned from Supabase (10 rows)

| `dispatch_id` | `ticket_number` | `title` | `barangay_name` | `agency_name` | `delivery_status` | `turnaround_seconds` |
|---:|---|---|---|---|---|---:|
| 10 | `LW-CEB-2026-0818` | Transformer Sparking and Burned Spaghetti Insulation | Tisa | Visayan Electric (VECO) | En Route | 30s |
| 9 | `LW-CEB-2026-0818` | Transformer Sparking and Burned Spaghetti Insulation | Tisa | Cebu City Technical Infrastructure Committee (TIC) | En Route | 32s |
| 8 | `LW-CEB-2026-0820` | Low-Hanging Fiber Cable Crossing Pedestrian Overpass | Guadalupe | Visayan Electric (VECO) | Resolved | 30s |
| 7 | `LW-CEB-2026-0820` | Low-Hanging Fiber Cable Crossing Pedestrian Overpass | Guadalupe | Cebu City Technical Infrastructure Committee (TIC) | Resolved | 32s |
| 6 | `LW-CEB-2026-0835` | Cracked Wooden Pole with Overburdened Telecom Spool | Lahug | Visayan Electric (VECO) | Delivered | 30s |
| 5 | `LW-CEB-2026-0835` | Cracked Wooden Pole with Overburdened Telecom Spool | Lahug | Cebu City Technical Infrastructure Committee (TIC) | Delivered | 32s |
| 4 | `LW-CEB-2026-0839` | Dangling Spaghetti Bundle near Creek Residential Walkway | Buhisan | Visayan Electric (VECO) | Delivered | 30s |
| 3 | `LW-CEB-2026-0839` | Dangling Spaghetti Bundle near Creek Residential Walkway | Buhisan | Cebu City Technical Infrastructure Committee (TIC) | Delivered | 32s |
| 2 | `LW-CEB-2026-0841` | Severe Tangled Cable Sagging into Jeepney Transit Lane | Tisa | Visayan Electric (VECO) | Delivered | 30s |
| 1 | `LW-CEB-2026-0841` | Severe Tangled Cable Sagging into Jeepney Transit Lane | Tisa | Cebu City Technical Infrastructure Committee (TIC) | Delivered | 32s |

---

## Step 5. Identified JOIN Functionality in LantaWires

- **Feature Name:** Live Utility Dispatch Queue (Resolver Dispatches Console)
- **URL Route:** `/home/dispatches/` (`config/urls.py` → `apps/home/urls.py` → `home:dispatches`)
- **Access:** Resolver role (e.g., demo resolver login `gianne@cebucity.ph` / `cebuwirehazard2026`)
- **Why JOIN is needed:** A single dispatch card shows the ticket number & incident headline (`home_hazardreport`), incident barangay (`cebu_barangays`), assigned agency name (`utility_agencies`), and live delivery status & turnaround time (`hazard_dispatches`) without running extra queries per row (eliminating N+1 queries).

---

## Step 6. Django ORM Models & JOIN Implementation

### Model Definitions

- `apps/home/models.py`:
  - `HazardDispatch.report = models.ForeignKey(HazardReport, on_delete=models.CASCADE, related_name="dispatches")`
  - `HazardDispatch.agency = models.ForeignKey(UtilityAgency, on_delete=models.CASCADE, related_name="dispatches")`
  - `HazardReport.barangay = models.ForeignKey("profile.CebuBarangay", on_delete=models.PROTECT, related_name="hazard_reports")`
- `apps/profile/models.py`:
  - `CebuBarangay` (`db_table = "cebu_barangays"`)

### Django ORM JOIN Query

```python
dispatches = list(
    HazardDispatch.objects.select_related("report", "report__barangay", "agency")
    .order_by("-dispatched_at")[:30]
)
```

**How it works:**
- `HazardDispatch.objects` queries the `hazard_dispatches` table.
- `.select_related("report", "report__barangay", "agency")` instructs Django ORM to perform SQL `INNER JOIN`s along the foreign keys (`report_id`, `home_hazardreport.barangay_id`, and `agency_id`) in a single database query.
- `.order_by("-dispatched_at")[:30]` orders by most recent dispatch first and limits to 30 rows.
- Each object `d` in the template can then traverse `d.report.ticket_number`, `d.report.title`, `d.report.barangay.name`, and `d.agency.agency_name` directly from the joined result.

---

## Step 7. Django View

Located in [`apps/home/views.py`](../apps/home/views.py) (`dispatches_view`, lines 258–338):

```python
def dispatches_view(request):
    ...
    dispatches = list(
        HazardDispatch.objects.select_related("report", "report__barangay", "agency")
        .order_by("-dispatched_at")[:30]
    )
    ...
    return render(
        request,
        "home/dispatches.html",
        {
            "current_user": user_obj,
            "is_resolver": True,
            "agencies": agencies,
            "dispatches": dispatches,
            "fallback_reports": reports[:10],
            "barangay_breakdown": barangay_breakdown,
            "dispatch_stats": dispatch_stats,
        },
    )
```

---

## Step 8. HTML Template Display

Located in [`templates/home/dispatches.html`](../templates/home/dispatches.html) (lines 184–211):

```html
{% if dispatches %}
  <div style="display: flex; flex-direction: column; gap: .8rem;">
    {% for d in dispatches %}
      <div class="clay-tile dispatch-row" data-dispatch-id="{{ d.id }}">
        <div class="dispatch-row-head">
          <div style="min-width: 0; flex: 1;">
            <div style="display: flex; align-items: center; flex-wrap: wrap; gap: .45rem;">
              <span class="ticket-chip">{{ d.report.ticket_number }}</span>
              <strong style="font-size: .9rem;">{{ d.report.title }}</strong>
            </div>
            <p class="section-sub tabular-val">
              Brgy. {{ d.report.barangay.name }} → <strong>{{ d.agency.agency_name }}</strong>
              · {{ d.turnaround_seconds }}s turnaround
            </p>
          </div>
          <span class="badge-pill dispatch-status-badge ...">{{ d.delivery_status }}</span>
        </div>
        ...
      </div>
    {% endfor %}
  </div>
{% endif %}
```

**Table-to-UI mapping on each card:**
- `{{ d.report.ticket_number }}` & `{{ d.report.title }}` → from **`home_hazardreport`**
- `{{ d.report.barangay.name }}` → from **`cebu_barangays`**
- `{{ d.agency.agency_name }}` → from **`utility_agencies`**
- `{{ d.turnaround_seconds }}` & `{{ d.delivery_status }}` → from **`hazard_dispatches`**

---

## Step 9 & Step 17. Verification & Generated SQL

### Command to Inspect Generated SQL (for Video Demo)

```bash
.venv/bin/python manage.py shell -c "
from apps.home.models import HazardDispatch
qs = HazardDispatch.objects.select_related('report', 'report__barangay', 'agency').order_by('-dispatched_at')[:30]
print(qs.query)
"
```

### Actual SQL Generated by Django ORM

```sql
SELECT
    "hazard_dispatches"."id",
    "hazard_dispatches"."report_id",
    "hazard_dispatches"."agency_id",
    "hazard_dispatches"."dispatched_at",
    "hazard_dispatches"."turnaround_seconds",
    "hazard_dispatches"."acknowledged_at",
    "hazard_dispatches"."resolution_notes",
    "hazard_dispatches"."delivery_status",
    "home_hazardreport"."id",
    "home_hazardreport"."ticket_number",
    "home_hazardreport"."title",
    "home_hazardreport"."reporter_id",
    "home_hazardreport"."barangay_id",
    "home_hazardreport"."category_id",
    "home_hazardreport"."latitude",
    "home_hazardreport"."longitude",
    "home_hazardreport"."clearance_meters",
    "home_hazardreport"."confidence_score",
    "home_hazardreport"."severity",
    "home_hazardreport"."status",
    "home_hazardreport"."hazard_type",
    "home_hazardreport"."address",
    "home_hazardreport"."image_url",
    "home_hazardreport"."created_at",
    "home_hazardreport"."updated_at",
    "cebu_barangays"."id",
    "cebu_barangays"."name",
    "cebu_barangays"."district",
    "cebu_barangays"."zip_code",
    "cebu_barangays"."center_lat",
    "cebu_barangays"."center_lng",
    "cebu_barangays"."hotline_number",
    "utility_agencies"."id",
    "utility_agencies"."agency_name",
    "utility_agencies"."department",
    "utility_agencies"."contact_email",
    "utility_agencies"."hotline_number",
    "utility_agencies"."agency_type"
FROM "hazard_dispatches"
INNER JOIN "home_hazardreport"
    ON ("hazard_dispatches"."report_id" = "home_hazardreport"."id")
INNER JOIN "cebu_barangays"
    ON ("home_hazardreport"."barangay_id" = "cebu_barangays"."id")
INNER JOIN "utility_agencies"
    ON ("hazard_dispatches"."agency_id" = "utility_agencies"."id")
ORDER BY "hazard_dispatches"."dispatched_at" DESC
LIMIT 30
```

### Part B Testing Checklist

- [x] The JOIN functionality is accessible through the application (`/home/dispatches/`).
- [x] Records are retrieved from the live Supabase PostgreSQL database (10 rows verified).
- [x] Information from related tables (`hazard_dispatches`, `home_hazardreport`, `cebu_barangays`, `utility_agencies`) is displayed together in one view.
- [x] Foreign key relationships match the documented ERD (`report_id`, `barangay_id`, `agency_id`).
- [x] Generated SQL explicitly contains `INNER JOIN` clauses verified via `print(qs.query)`.
- [x] Feature is integrated into the final project (`home:dispatches` in navigation bar for resolver accounts).
