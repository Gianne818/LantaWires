# Part A: Preparation — Database Tables & Relationships

> **Activity:** Guided Implementation Activity — SQL JOINs and SUBQUERIES (Python Django + Supabase PostgreSQL)  
> **Project:** LantaWires (Cebu City Overhead Wire Hazard Reporting & Utility Dispatch System)  
> **Stack:** Python Django + Supabase PostgreSQL (`dj-database-url`, `psycopg2`)  
> **Reference ERD:** `CRUZ_ERD.pdf` (implemented across `apps/profile/models.py`, `apps/home/models.py`, and `apps/user_settings/models.py`)

---

## Step 1. Existing Project & Database Verification

| Check | Status | Verification Details |
|---|---|---|
| Django application health | Passed | `python manage.py check` reported `0` issues (`config/settings.py`) |
| Supabase PostgreSQL connection | Connected | Connected via `DATABASE_URL` (`django.db.backends.postgresql`, Supabase Pooler `aws-0-ap-southeast-2.pooler.supabase.com:6543`, SSL required) |
| Database migrations | Applied | All migrations for `auth`, `sessions`, `profile` (`0001`–`0003`), `home` (`0001`–`0002`), and `user_settings` (`0001`–`0003`) are marked `[X]` |
| Tables & live records | Verified | All 9 relational tables exist in Supabase `public` schema with seeded data |
| Live retrieval & UI rendering | Working | Views in `apps/home/views.py`, `apps/profile/views.py`, and `apps/user_settings/views.py` query Supabase via Django ORM |

> **Note for Demo Walkthrough:** Django loads its active models from `apps/profile/models.py`, `apps/home/models.py`, and `apps/user_settings/models.py`.

---

## Step 2. Identify Database Tables in Supabase

LantaWires uses **9 relational tables** in the Supabase `public` schema (Django's built-in `auth_user` plus 8 custom domain tables):

| # | Supabase Table (`db_table`) | Django Model | App Module | Primary Key | Current Rows | Purpose |
|---|---|---|---|---|---:|---|
| 1 | `auth_user` | `User` | `django.contrib.auth` | `id` (`integer`) | 4 | Registered citizen & resolver login accounts |
| 2 | `cebu_barangays` | `CebuBarangay` | `apps.profile` | `id` (`integer`) | 23 | Master directory of Cebu City barangays, districts, GPS centroids, and hotlines |
| 3 | `profile_profile` | `Profile` | `apps.profile` | `id` (`bigint`) | 4 | Extended user profile (`full_name`, `phone`, `role`: citizen/resolver, home barangay) |
| 4 | `user_settings_usersettings` | `UserSettings` | `apps.user_settings` | `id` (`bigint`) | 4 | Per-user notification and UI preferences (`dark_mode`, alerts) |
| 5 | `utility_agencies` | `UtilityAgency` | `apps.home` | `id` (`integer`) | 5 | Partner dispatch agencies (TIC, VECO, PLDT-Smart, Globe, CCDRRMO) |
| 6 | `hazard_categories` | `HazardCategory` | `apps.home` | `id` (`integer`) | 5 | Standardized wire hazard types with legal `min_clearance` and default severity |
| 7 | `home_hazardreport` | `HazardReport` | `apps.home` | `id` (`bigint`) | 5 | Core citizen-submitted wire hazard tickets with GPS, clearance height, severity, and status |
| 8 | `ai_hazard_analyses` | `AIHazardAnalysis` | `apps.home` | `id` (`bigint`) | 5 | Automated computer-vision analysis results tied 1:1 to a hazard report |
| 9 | `hazard_dispatches` | `HazardDispatch` | `apps.home` | `id` (`bigint`) | 10 | Dispatch receipts linking hazard reports to utility agencies with delivery state and turnaround metrics |

### Sample Live Records from Supabase

Below are actual records currently stored in Supabase showing how primary keys and foreign keys connect across the core operational tables:

#### `cebu_barangays` (23 rows — showing the 4 currently referenced by reports)

| `id` (PK) | `name` | `district` | `zip_code` | `hotline_number` |
|---:|---|---|---|---|
| 1 | Tisa | South District | 6000 | (032) 261-0412 |
| 2 | Buhisan | South District | 6000 | (032) 261-8891 |
| 3 | Lahug | North District | 6000 | (032) 231-1205 |
| 4 | Guadalupe | South District | 6000 | (032) 254-4411 |

*(19 additional Cebu City barangays—e.g., Apas, Banilad, Mabolo, Talamban—currently have 0 hazard reports.)*

#### `utility_agencies` (5 rows)

| `id` (PK) | `agency_name` | `department` | `agency_type` | `hotline_number` |
|---:|---|---|---|---|
| 1 | Cebu City Technical Infrastructure Committee (TIC) | Spaghetti Wire Eradication Task Force | LGU | (032) 411-0115 |
| 2 | Visayan Electric (VECO) | Distribution Line Safety Dispatch | Power | (032) 230-8326 |
| 3 | PLDT-Smart Network Operations | Overhead Cable Maintenance & Bundling | Telco | 171 |
| 4 | Globe Telecom Quick Response | Wire Elevation and Retrieval Unit | Telco | 211 |
| 5 | Cebu City Disaster Risk Reduction Office (CCDRRMO) | Public Transit Corridor Safety | LGU Emergency | (032) 262-1424 |

#### `hazard_categories` (5 rows)

| `id` (PK) | `code` | `category_name` | `min_clearance` (m) | `default_severity` |
|---:|---|---|---:|---|
| 1 | `SAGGING_CABLE` | Sagging Overhead Cable | 4.5 | critical |
| 2 | `LOW_CLEARANCE` | Dangerous Low Clearance | 4.5 | critical |
| 3 | `TANGLED_SPAGHETTI` | Overcrowded Spaghetti Cluster | 4.0 | high |
| 4 | `FALLEN_POLE_LINE` | Deflected Pole / Downed Line | 5.0 | high |
| 5 | `BURNING_SPARKING` | Transformer Arcing / Fire Hazard | 5.5 | critical |

#### `home_hazardreport` (5 rows)

| `id` (PK) | `ticket_number` | `title` | `reporter_id` (FK) | `barangay_id` (FK) | `category_id` (FK) | `clearance_meters` | `severity` | `status` |
|---:|---|---|---:|---:|---:|---:|---|---|
| 2 | `LW-CEB-2026-0841` | Severe Tangled Cable Sagging into Jeepney Transit Lane | 2 | 1 | 2 | 3.1 | critical | dispatched |
| 3 | `LW-CEB-2026-0839` | Dangling Spaghetti Bundle near Creek Residential Walkway | 2 | 2 | 3 | 2.4 | high | dispatched |
| 4 | `LW-CEB-2026-0835` | Cracked Wooden Pole with Overburdened Telecom Spool | 2 | 3 | 4 | 3.8 | high | dispatched |
| 5 | `LW-CEB-2026-0820` | Low-Hanging Fiber Cable Crossing Pedestrian Overpass | 2 | 4 | 1 | 2.7 | medium | resolved |
| 6 | `LW-CEB-2026-0818` | Transformer Sparking and Burned Spaghetti Insulation | 2 | 1 | 5 | 4.0 | critical | investigating |

#### `hazard_dispatches` (10 rows)

| `id` (PK) | `report_id` (FK) | `agency_id` (FK) | `delivery_status` | `turnaround_seconds` |
|---:|---:|---:|---|---:|
| 1 | 2 | 1 | Delivered | 32 |
| 2 | 2 | 2 | Delivered | 30 |
| 3 | 3 | 1 | Delivered | 32 |
| 4 | 3 | 2 | Delivered | 30 |
| 5 | 4 | 1 | Delivered | 32 |
| 6 | 4 | 2 | Delivered | 30 |
| 7 | 5 | 1 | Resolved | 32 |
| 8 | 5 | 2 | Resolved | 30 |
| 9 | 6 | 1 | En Route | 32 |
| 10 | 6 | 2 | En Route | 30 |

#### `ai_hazard_analyses` (5 rows)

| `id` (PK) | `report_id` (FK, Unique) | `confidence_score` | `severity_rating` | `is_valid_hazard` |
|---:|---:|---:|---|---|
| 1 | 2 | 96.4 | critical | `True` |
| 2 | 3 | 93.8 | high | `True` |
| 3 | 4 | 91.2 | high | `True` |
| 4 | 5 | 94.7 | medium | `True` |
| 5 | 6 | 97.8 | critical | `True` |

---

## Step 3. Document Table Relationships

### Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    auth_user {
        int id PK
        varchar username
        varchar email
        varchar first_name
    }
    cebu_barangays {
        int id PK
        varchar name UK
        varchar district
        varchar zip_code
        float center_lat
        float center_lng
        varchar hotline_number
    }
    profile_profile {
        bigint id PK
        int user_id FK, UK
        int barangay_id FK
        varchar full_name
        varchar phone
        varchar role
    }
    user_settings_usersettings {
        bigint id PK
        int user_id FK, UK
        boolean dark_mode
        boolean email_notifications
        boolean hazard_alerts
    }
    hazard_categories {
        int id PK
        varchar code UK
        varchar category_name
        float min_clearance
        varchar default_severity
    }
    utility_agencies {
        int id PK
        varchar agency_name
        varchar department
        varchar contact_email
        varchar hotline_number
        varchar agency_type
    }
    home_hazardreport {
        bigint id PK
        varchar ticket_number UK
        varchar title
        int reporter_id FK
        int barangay_id FK
        int category_id FK
        float clearance_meters
        varchar severity
        varchar status
    }
    ai_hazard_analyses {
        bigint id PK
        bigint report_id FK, UK
        float confidence_score
        varchar severity_rating
        boolean is_valid_hazard
    }
    hazard_dispatches {
        bigint id PK
        bigint report_id FK
        int agency_id FK
        varchar delivery_status
        int turnaround_seconds
        timestamptz dispatched_at
    }

    auth_user ||--o| profile_profile : "has profile (1:1)"
    auth_user ||--o| user_settings_usersettings : "has settings (1:1)"
    auth_user ||--o{ home_hazardreport : "submits (1:N, optional)"
    cebu_barangays ||--o{ profile_profile : "resides in (1:N)"
    cebu_barangays ||--o{ home_hazardreport : "located in (1:N)"
    hazard_categories ||--o{ home_hazardreport : "classifies (1:N)"
    home_hazardreport ||--o| ai_hazard_analyses : "analyzed by (1:1)"
    home_hazardreport ||--o{ hazard_dispatches : "dispatched via (1:N)"
    utility_agencies ||--o{ hazard_dispatches : "receives (1:N)"
```

### Required Table Relationships Matrix (Activity Step 3 Format)

Every foreign key below was verified directly against Supabase PostgreSQL `information_schema.table_constraints`:

| # | Main Table (Parent) | Related Table (Child) | Primary Key (Main) | Foreign Key (Related) | Relationship | On Delete | Django Field (`related_name`) |
|---|---|---|---|---|---|---|---|
| 1 | `auth_user` | `profile_profile` | `auth_user.id` | `profile_profile.user_id` *(UNIQUE)* | **One-to-One (1:1)** | `CASCADE` | `Profile.user` (`"profile"`) |
| 2 | `auth_user` | `user_settings_usersettings` | `auth_user.id` | `user_settings_usersettings.user_id` *(UNIQUE)* | **One-to-One (1:1)** | `CASCADE` | `UserSettings.user` (`"settings"`) |
| 3 | `cebu_barangays` | `profile_profile` | `cebu_barangays.id` | `profile_profile.barangay_id` | **One-to-Many (1:N)** | `PROTECT` | `Profile.barangay` (`"profiles"`) |
| 4 | `auth_user` | `home_hazardreport` | `auth_user.id` | `home_hazardreport.reporter_id` *(nullable)* | **One-to-Many (1:N)** | `SET NULL` | `HazardReport.reporter` (`"hazard_reports"`) |
| 5 | `cebu_barangays` | `home_hazardreport` | `cebu_barangays.id` | `home_hazardreport.barangay_id` | **One-to-Many (1:N)** | `PROTECT` | `HazardReport.barangay` (`"hazard_reports"`) |
| 6 | `hazard_categories` | `home_hazardreport` | `hazard_categories.id` | `home_hazardreport.category_id` | **One-to-Many (1:N)** | `PROTECT` | `HazardReport.category` (`"hazard_reports"`) |
| 7 | `home_hazardreport` | `ai_hazard_analyses` | `home_hazardreport.id` | `ai_hazard_analyses.report_id` *(UNIQUE)* | **One-to-One (1:1)** | `CASCADE` | `AIHazardAnalysis.report` (`"ai_analysis"`) |
| 8 | `home_hazardreport` | `hazard_dispatches` | `home_hazardreport.id` | `hazard_dispatches.report_id` | **One-to-Many (1:N)** | `CASCADE` | `HazardDispatch.report` (`"dispatches"`) |
| 9 | `utility_agencies` | `hazard_dispatches` | `utility_agencies.id` | `hazard_dispatches.agency_id` | **One-to-Many (1:N)** | `CASCADE` | `HazardDispatch.agency` (`"dispatches"`) |

#### Associative / Many-to-Many Relationship Note
- **`home_hazardreport` ↔ `utility_agencies` (Many-to-Many via `hazard_dispatches`):** One hazard report can be dispatched to multiple utility agencies (e.g., both TIC and VECO), and one utility agency handles many hazard reports over time. The `hazard_dispatches` table serves as the explicit junction table holding both foreign keys (`report_id`, `agency_id`) along with dispatch-specific attributes (`delivery_status`, `turnaround_seconds`, `dispatched_at`, `acknowledged_at`, `resolution_notes`).

#### Verified PostgreSQL Foreign Key Constraint Names (for Supabase Verification)
- `profile_profile_user_id_7b0aedd8_fk_auth_user_id`
- `profile_profile_barangay_id_600ffe6b_fk_cebu_barangays_id`
- `user_settings_usersettings_user_id_7382c148_fk_auth_user_id`
- `home_hazardreport_reporter_id_e52c0d84_fk_auth_user_id`
- `home_hazardreport_barangay_id_844724b5_fk_cebu_barangays_id`
- `home_hazardreport_category_id_3e00f6e1_fk_hazard_categories_id`
- `ai_hazard_analyses_report_id_601fdf08_fk_home_hazardreport_id`
- `hazard_dispatches_report_id_745ba0db_fk_home_hazardreport_id`
- `hazard_dispatches_agency_id_e11c2b9a_fk_utility_agencies_id`

---

## Mapping to Part B (JOIN) & Part C (SUBQUERY)

These documented relationships directly support the next two implementation parts:

| Activity Part | Tables Involved | Relationship Used | Concrete Feature in LantaWires |
|---|---|---|---|
| **Part B — SQL JOIN** *(already in codebase)* | `hazard_dispatches`, `home_hazardreport`, `cebu_barangays`, `utility_agencies` | `hazard_dispatches.report_id -> home_hazardreport.id`, `home_hazardreport.barangay_id -> cebu_barangays.id`, `hazard_dispatches.agency_id -> utility_agencies.id` | **Live Utility Dispatch Queue** (`apps/home/views.py` → `dispatches_view`, rendered in `templates/home/dispatches.html`) using `HazardDispatch.objects.select_related("report", "report__barangay", "agency")` |
| **Part C — SQL SUBQUERY** *(next to implement)* | **Option 1:** `cebu_barangays` + `home_hazardreport` *(or)*<br>**Option 2:** `utility_agencies` + `hazard_dispatches` | `home_hazardreport.barangay_id -> cebu_barangays.id` *(or)* `hazard_dispatches.agency_id -> utility_agencies.id` | **Option 1:** Display **Active Hotspot Barangays** (3 of 23 barangays with unresolved reports) or **Clear Barangays** (19 of 23 with no reports) via `CebuBarangay.objects.filter(id__in=Subquery(...))`.<br>**Option 2:** Display **Utility Agencies with Pending Dispatches** (2 of 5 agencies: TIC & VECO) via `UtilityAgency.objects.filter(id__in=Subquery(...))`. |
