# STAYHUB HOTEL PMS — COMPLETE DATABASE ARCHITECTURE REFERENCE

**Document Version:** 1.0.0 (Senior Database Architect Technical Extraction)  
**Database Engine:** PostgreSQL 15.8 (Hosted via Supabase Managed Cloud on AWS `ap-south-1`)  
**Extraction Date:** November 18, 2026  
**Schema Scope:** Complete `public` schema (81 Tables, 1,076 Columns, 200 Foreign Keys, 94 Unique Constraints, 343 Indexes, 274 RLS Policies, 68 Triggers)  
**Multi-Property Scoping:** Strict Multi-Tenant isolation via `property_id UUID` with Universal Role-Based Access Control (RBAC)  

---

## Table of Contents
1. [Complete Database Inventory (81 Tables)](#1-complete-database-inventory)
2. [Entity Relationships & Complete Mermaid ER Diagram](#2-entity-relationships)
3. [Multi-Property Architecture & Tenancy Audit](#3-multi-property-architecture)
4. [Channel Manager Database (Aiosell Integration)](#4-channel-manager-database)
5. [Database Integrity, Constraints & Concurrency Audit](#5-database-integrity)

---

## 1. Complete Database Inventory

This section documents every one of the **81 tables** currently active in the StayHub PostgreSQL database, organized across 14 functional hospitality domains.

### Identity, Tenancy & Organization

#### `organizations`

- **Purpose:** Top-level corporate entity owning one or more hotel properties under a unified brand.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000001_create_identity_and_tenancy.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `name` | `varchar` | **NOT NULL** | - | - |
| `slug` | `varchar` | **NOT NULL** | - | **UQ** (`organizations_slug_key`) |
| `legal_name` | `varchar` | NULL | - | - |
| `email` | `varchar` | NULL | - | - |
| `phone` | `varchar` | NULL | - | - |
| `status` | `varchar` | **NOT NULL** | `'active'` | - |
| `created_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Unique Constraints:*
- `organizations_slug_key` ON (`slug`)

*Indexes (3):*
- `idx_organizations_slug`
- `organizations_pkey`
- `organizations_slug_key`

---

#### `properties`

- **Purpose:** Hotel property profiles representing physical hotels across different cities under the organization brand.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000001_create_identity_and_tenancy.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `organization_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_organization_property_slug`)<br>**FK** &rarr; `organizations(id)` (DEL: CASCADE) |
| `name` | `varchar` | **NOT NULL** | - | - |
| `slug` | `varchar` | **NOT NULL** | - | **UQ** (`uq_organization_property_slug`) |
| `property_code` | `varchar` | NULL | - | - |
| `description` | `text` | NULL | - | - |
| `address_line_1` | `varchar` | **NOT NULL** | - | - |
| `address_line_2` | `varchar` | NULL | - | - |
| `city` | `varchar` | **NOT NULL** | - | - |
| `state` | `varchar` | **NOT NULL** | - | - |
| `postal_code` | `varchar` | **NOT NULL** | - | - |
| `country` | `varchar` | **NOT NULL** | `'India'` | - |
| `phone` | `varchar` | NULL | - | - |
| `email` | `varchar` | NULL | - | - |
| `timezone` | `varchar` | **NOT NULL** | `'Asia/Kolkata'` | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `check_in_time` | `varchar` | **NOT NULL** | `'14:00'` | - |
| `check_out_time` | `varchar` | **NOT NULL** | `'11:00'` | - |
| `status` | `varchar` | **NOT NULL** | `'active'` | - |
| `created_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `public_name` | `varchar` | NULL | - | - |
| `public_description` | `text` | NULL | - | - |
| `public_phone` | `varchar` | NULL | - | - |
| `public_email` | `varchar` | NULL | - | - |
| `logo_url` | `text` | NULL | - | - |
| `cover_image_url` | `text` | NULL | - | - |
| `amenities` | `jsonb` | NULL | `'[]'` | - |
| `wifi_ssid` | `varchar` | NULL | - | - |
| `wifi_password` | `varchar` | NULL | - | - |
| `front_desk_phone` | `varchar` | NULL | - | - |

*Foreign Key References:*
- `organization_id` &rarr; `organizations(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_organization_property_slug` ON (`organization_id, slug`)

*Indexes (4):*
- `idx_properties_organization_id`
- `idx_properties_status`
- `properties_pkey`
- `uq_organization_property_slug`

---

#### `profiles`

- **Purpose:** Extended user profile details linked 1:1 with Supabase Auth identities (`auth.users`).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000001_create_identity_and_tenancy.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `auth_user_id` | `uuid` | **NOT NULL** | - | **UQ** (`profiles_auth_user_id_key`) |
| `full_name` | `varchar` | **NOT NULL** | - | - |
| `email` | `varchar` | **NOT NULL** | - | - |
| `phone` | `varchar` | NULL | - | - |
| `avatar_url` | `text` | NULL | - | - |
| `status` | `varchar` | **NOT NULL** | `'active'` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Unique Constraints:*
- `profiles_auth_user_id_key` ON (`auth_user_id`)

*Indexes (5):*
- `idx_profiles_auth_user`
- `idx_profiles_auth_user_id`
- `idx_profiles_email`
- `profiles_auth_user_id_key`
- `profiles_pkey`

---

#### `roles`

- **Purpose:** Pre-defined platform and hotel roles (SUPER_ADMIN, HOTEL_OWNER, FRONT_DESK, HOUSEKEEPING, etc.).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000001_create_identity_and_tenancy.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `code` | `varchar` | **NOT NULL** | - | **UQ** (`roles_code_key`) |
| `name` | `varchar` | **NOT NULL** | - | - |
| `description` | `text` | NULL | - | - |
| `is_system` | `bool` | **NOT NULL** | `true` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Unique Constraints:*
- `roles_code_key` ON (`code`)

*Indexes (2):*
- `roles_code_key`
- `roles_pkey`

---

#### `permissions`

- **Purpose:** Granular capability definitions for role-based authorization (e.g., reservations.view, billing.refund).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260929000001_create_granular_permission_schema.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `key` | `varchar` | **NOT NULL** | - | **UQ** (`permissions_key_key`) |
| `module` | `varchar` | **NOT NULL** | - | - |
| `name` | `varchar` | **NOT NULL** | - | - |
| `description` | `text` | NULL | - | - |
| `permission_type` | `varchar` | **NOT NULL** | `'ACTION'` | - |
| `display_order` | `int4` | **NOT NULL** | `0` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Unique Constraints:*
- `permissions_key_key` ON (`key`)

*Indexes (5):*
- `idx_permissions_key`
- `idx_permissions_module`
- `idx_permissions_type`
- `permissions_key_key`
- `permissions_pkey`

---

#### `property_memberships`

- **Purpose:** Multi-tenant junction mapping user profiles to specific hotel properties with assigned roles.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000001_create_identity_and_tenancy.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_property_user_role`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `user_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_property_user_role`) |
| `role_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_property_user_role`)<br>**FK** &rarr; `roles(id)` (DEL: RESTRICT) |
| `status` | `varchar` | **NOT NULL** | `'active'` | - |
| `created_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `role_id` &rarr; `roles(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]

*Unique Constraints:*
- `uq_property_user_role` ON (`property_id, user_id, role_id`)

*Indexes (8):*
- `idx_memberships_prop`
- `idx_memberships_user_status`
- `idx_property_memberships_composite`
- `idx_property_memberships_property_id`
- `idx_property_memberships_role_id`
- `idx_property_memberships_user_id`
- `property_memberships_pkey`
- `uq_property_user_role`

---

#### `property_role_permissions`

- **Purpose:** Property-specific overrides granting or revoking permissions for specific roles.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260929000001_create_granular_permission_schema.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_property_role_permission`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `role_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_property_role_permission`)<br>**FK** &rarr; `roles(id)` (DEL: CASCADE) |
| `permission_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_property_role_permission`)<br>**FK** &rarr; `permissions(id)` (DEL: CASCADE) |
| `granted` | `bool` | **NOT NULL** | `true` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `permission_id` &rarr; `permissions(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `role_id` &rarr; `roles(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_property_role_permission` ON (`property_id, role_id, permission_id`)

*Indexes (4):*
- `idx_property_role_permissions_granted`
- `idx_property_role_permissions_lookup`
- `property_role_permissions_pkey`
- `uq_property_role_permission`

---

#### `role_default_permissions`

- **Purpose:** System-wide default permission sets granted to standard hotel roles.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260929000001_create_granular_permission_schema.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `role_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_role_default_permission`)<br>**FK** &rarr; `roles(id)` (DEL: CASCADE) |
| `permission_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_role_default_permission`)<br>**FK** &rarr; `permissions(id)` (DEL: CASCADE) |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `permission_id` &rarr; `permissions(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `role_id` &rarr; `roles(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_role_default_permission` ON (`role_id, permission_id`)

*Indexes (4):*
- `idx_role_default_permissions_permission`
- `idx_role_default_permissions_role`
- `role_default_permissions_pkey`
- `uq_role_default_permission`

---

### Room & Physical Property Inventory

#### `floors`

- **Purpose:** Physical building floors within a hotel property to structure room layout.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000005_create_room_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_property_floor_name`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `name` | `varchar` | **NOT NULL** | - | **UQ** (`uq_property_floor_name`) |
| `floor_number` | `int4` | NULL | - | - |
| `description` | `text` | NULL | - | - |
| `status` | `varchar` | **NOT NULL** | `'active'` | - |
| `sort_order` | `int4` | **NOT NULL** | `0` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_property_floor_name` ON (`property_id, name`)

*Indexes (5):*
- `floors_pkey`
- `idx_floors_property_floor_number`
- `idx_floors_property_id`
- `idx_floors_sort_order`
- `uq_property_floor_name`

---

#### `room_types`

- **Purpose:** Room categories defined by capacity, base tariff, bed configuration, and amenities.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000005_create_room_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_property_room_type_code`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `name` | `varchar` | **NOT NULL** | - | - |
| `code` | `varchar` | **NOT NULL** | - | **UQ** (`uq_property_room_type_code`) |
| `description` | `text` | NULL | - | - |
| `max_occupancy` | `int4` | **NOT NULL** | `2` | - |
| `base_rate` | `numeric` | **NOT NULL** | `0.00` | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `bed_configuration` | `varchar` | NULL | - | - |
| `amenities` | `jsonb` | **NOT NULL** | `'[]'` | - |
| `size_sqft` | `numeric` | NULL | - | - |
| `size_sqm` | `numeric` | NULL | - | - |
| `status` | `varchar` | **NOT NULL** | `'active'` | - |
| `is_active` | `bool` | **NOT NULL** | `true` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_property_room_type_code` ON (`property_id, code`)

*Indexes (5):*
- `idx_room_types_is_active`
- `idx_room_types_property_id`
- `idx_room_types_status`
- `room_types_pkey`
- `uq_property_room_type_code`

---

#### `rooms`

- **Purpose:** Physical hotel rooms with floor assignment, real-time occupancy status, and housekeeping state.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000005_create_room_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_property_room_number`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `floor_id` | `uuid` | NULL | - | **FK** &rarr; `floors(id)` (DEL: SET NULL) |
| `room_type_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `room_types(id)` (DEL: RESTRICT) |
| `room_number` | `varchar` | **NOT NULL** | - | **UQ** (`uq_property_room_number`) |
| `room_name` | `varchar` | NULL | - | - |
| `status` | `varchar` | **NOT NULL** | `'AVAILABLE'` | - |
| `housekeeping_status` | `varchar` | **NOT NULL** | `'CLEAN'` | - |
| `availability_status` | `varchar` | **NOT NULL** | `'AVAILABLE'` | - |
| `max_occupancy` | `int4` | NULL | - | - |
| `floor_label` | `varchar` | NULL | - | - |
| `view_type` | `varchar` | NULL | - | - |
| `notes` | `text` | NULL | - | - |
| `is_active` | `bool` | **NOT NULL** | `true` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `floor_id` &rarr; `floors(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_type_id` &rarr; `room_types(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]

*Unique Constraints:*
- `uq_property_room_number` ON (`property_id, room_number`)

*Indexes (10):*
- `idx_rooms_prop_status`
- `idx_rooms_property_floor_id`
- `idx_rooms_property_housekeeping`
- `idx_rooms_property_id`
- `idx_rooms_property_is_active`
- `idx_rooms_property_room_type_id`
- `idx_rooms_property_status`
- `idx_rooms_property_status_room_type`
- `rooms_pkey`
- `uq_property_room_number`

---

### Guest CRM & Contactless Experience

#### `guests`

- **Purpose:** Central guest CRM database storing profiles, identification proofs, contact details, and lifetime stay history.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000007_create_reservations_schema.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `first_name` | `varchar` | **NOT NULL** | - | - |
| `last_name` | `varchar` | **NOT NULL** | - | - |
| `email` | `varchar` | NULL | - | - |
| `phone` | `varchar` | NULL | - | - |
| `country_code` | `varchar` | NULL | - | - |
| `nationality` | `varchar` | NULL | - | - |
| `date_of_birth` | `date` | NULL | - | - |
| `notes` | `text` | NULL | - | - |
| `status` | `varchar` | **NOT NULL** | `'ACTIVE'` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |
| `title` | `varchar` | NULL | - | - |
| `middle_name` | `varchar` | NULL | - | - |
| `preferred_name` | `varchar` | NULL | - | - |
| `gender` | `varchar` | NULL | - | - |
| `preferred_language` | `varchar` | NULL | `'en'` | - |
| `alternate_phone` | `varchar` | NULL | - | - |
| `address_line_1` | `varchar` | NULL | - | - |
| `address_line_2` | `varchar` | NULL | - | - |
| `city` | `varchar` | NULL | - | - |
| `state` | `varchar` | NULL | - | - |
| `postal_code` | `varchar` | NULL | - | - |
| `country` | `varchar` | NULL | - | - |
| `id_document_type` | `varchar` | NULL | - | - |
| `id_document_number` | `varchar` | NULL | - | - |
| `id_document_country` | `varchar` | NULL | - | - |
| `company_name` | `varchar` | NULL | - | - |
| `job_title` | `varchar` | NULL | - | - |
| `marketing_consent` | `bool` | **NOT NULL** | `false` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (9):*
- `guests_pkey`
- `idx_guests_created_at`
- `idx_guests_property_company`
- `idx_guests_property_email`
- `idx_guests_property_email_lower`
- `idx_guests_property_id`
- `idx_guests_property_name`
- `idx_guests_property_phone`
- `idx_guests_property_status`

---

#### `guest_notes`

- **Purpose:** Internal staff notes, VIP preferences, and operational alerts regarding a specific guest.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000011_extend_guests_crm.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `guest_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guests(id)` (DEL: CASCADE) |
| `note` | `text` | **NOT NULL** | - | - |
| `is_pinned` | `bool` | **NOT NULL** | `false` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `guest_id` &rarr; `guests(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (3):*
- `guest_notes_pkey`
- `idx_guest_notes_guest_id`
- `idx_guest_notes_property_id`

---

#### `guest_preferences`

- **Purpose:** Stored guest personalization parameters (Room view, bed type, dietary restrictions).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000011_extend_guests_crm.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `guest_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guests(id)` (DEL: CASCADE) |
| `preference_type` | `varchar` | **NOT NULL** | - | - |
| `preference_value` | `varchar` | **NOT NULL** | - | - |
| `notes` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `guest_id` &rarr; `guests(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (3):*
- `guest_preferences_pkey`
- `idx_guest_preferences_guest_id`
- `idx_guest_preferences_property_id`

---

#### `guest_qr_codes`

- **Purpose:** Secure QR code records deployed inside hotel rooms and restaurant tables for guest contactless services.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000016_create_guest_qr_portal.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `qr_type` | `varchar` | **NOT NULL** | - | - |
| `room_id` | `uuid` | NULL | - | **FK** &rarr; `rooms(id)` (DEL: CASCADE) |
| `restaurant_table_id` | `uuid` | NULL | - | **FK** &rarr; `restaurant_tables(id)` (DEL: CASCADE) |
| `name` | `varchar` | **NOT NULL** | - | - |
| `token_hash` | `varchar` | **NOT NULL** | - | **UQ** (`guest_qr_codes_token_hash_key`) |
| `is_active` | `bool` | **NOT NULL** | `true` | - |
| `expires_at` | `timestamptz` | NULL | - | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `raw_token` | `text` | NULL | - | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `restaurant_table_id` &rarr; `restaurant_tables(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_id` &rarr; `rooms(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `guest_qr_codes_token_hash_key` ON (`token_hash`)

*Indexes (7):*
- `guest_qr_codes_pkey`
- `guest_qr_codes_token_hash_key`
- `idx_guest_qr_codes_is_active`
- `idx_guest_qr_codes_property_id`
- `idx_guest_qr_codes_room_id`
- `idx_guest_qr_codes_table_id`
- `idx_guest_qr_codes_token_hash`

---

#### `guest_sessions`

- **Purpose:** Active web sessions for in-house guests accessing the QR service portal.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000016_create_guest_qr_portal.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `qr_code_id` | `uuid` | NULL | - | **FK** &rarr; `guest_qr_codes(id)` (DEL: SET NULL) |
| `room_id` | `uuid` | NULL | - | **FK** &rarr; `rooms(id)` (DEL: SET NULL) |
| `guest_id` | `uuid` | NULL | - | **FK** &rarr; `guests(id)` (DEL: CASCADE) |
| `stay_id` | `uuid` | NULL | - | **FK** &rarr; `stays(id)` (DEL: CASCADE) |
| `session_type` | `varchar` | **NOT NULL** | `'VERIFIED_STAY'` | - |
| `session_token_hash` | `varchar` | **NOT NULL** | - | **UQ** (`guest_sessions_session_token_hash_key`) |
| `verification_method` | `varchar` | **NOT NULL** | `'CONFIRMATION_CODE'` | - |
| `expires_at` | `timestamptz` | **NOT NULL** | - | - |
| `last_seen_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `revoked_at` | `timestamptz` | NULL | - | - |
| `created_ip_hash` | `varchar` | NULL | - | - |
| `user_agent_summary` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `guest_id` &rarr; `guests(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `qr_code_id` &rarr; `guest_qr_codes(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `room_id` &rarr; `rooms(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `stay_id` &rarr; `stays(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `guest_sessions_session_token_hash_key` ON (`session_token_hash`)

*Indexes (8):*
- `guest_sessions_pkey`
- `guest_sessions_session_token_hash_key`
- `idx_guest_sessions_active`
- `idx_guest_sessions_guest_id`
- `idx_guest_sessions_property_id`
- `idx_guest_sessions_room_id`
- `idx_guest_sessions_stay_id`
- `idx_guest_sessions_token_hash`

---

#### `guest_service_requests`

- **Purpose:** Direct guest requests submitted via in-room QR portal (Towels, Toiletries, Maintenance, Housekeeping).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000017_create_guest_ordering_and_services.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `guest_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guests(id)` (DEL: CASCADE) |
| `stay_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `stays(id)` (DEL: CASCADE) |
| `room_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `rooms(id)` (DEL: CASCADE) |
| `category` | `varchar` | **NOT NULL** | - | - |
| `request_type` | `varchar` | **NOT NULL** | - | - |
| `title` | `varchar` | **NOT NULL** | - | - |
| `description` | `text` | NULL | - | - |
| `priority` | `varchar` | **NOT NULL** | `'MEDIUM'` | - |
| `status` | `varchar` | **NOT NULL** | `'SUBMITTED'` | - |
| `requested_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `assigned_to` | `uuid` | NULL | - | - |
| `assigned_department` | `varchar` | NULL | - | - |
| `started_at` | `timestamptz` | NULL | - | - |
| `completed_at` | `timestamptz` | NULL | - | - |
| `cancelled_at` | `timestamptz` | NULL | - | - |
| `guest_visible_notes` | `text` | NULL | - | - |
| `staff_notes` | `text` | NULL | - | - |
| `created_by_guest` | `bool` | **NOT NULL** | `true` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `acknowledged_at` | `timestamptz` | NULL | - | - |
| `acknowledged_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `guest_id` &rarr; `guests(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_id` &rarr; `rooms(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `stay_id` &rarr; `stays(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (12):*
- `guest_service_requests_pkey`
- `idx_guest_requests_guest`
- `idx_guest_requests_prop_status`
- `idx_guest_requests_req_at`
- `idx_guest_requests_room`
- `idx_guest_service_requests_assigned_to`
- `idx_guest_service_requests_category`
- `idx_guest_service_requests_guest_id`
- `idx_guest_service_requests_property_id`
- `idx_guest_service_requests_room_id`
- `idx_guest_service_requests_status`
- `idx_guest_service_requests_stay_id`

---

#### `guest_service_request_events`

- **Purpose:** Audit trail of state transitions for guest service requests (Created, Acknowledged, Dispatched, Resolved).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000017_create_guest_ordering_and_services.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `request_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guest_service_requests(id)` (DEL: CASCADE) |
| `event_type` | `varchar` | **NOT NULL** | - | - |
| `from_status` | `varchar` | NULL | - | - |
| `to_status` | `varchar` | **NOT NULL** | - | - |
| `actor_type` | `varchar` | **NOT NULL** | - | - |
| `actor_profile_id` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: SET NULL) |
| `actor_name` | `varchar` | NULL | - | - |
| `event_note` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `actor_profile_id` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `request_id` &rarr; `guest_service_requests(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (3):*
- `guest_service_request_events_pkey`
- `idx_guest_srv_req_events_property_id`
- `idx_guest_srv_req_events_request_id`

---

### Reservations, Allocation & Stays

#### `reservations`

- **Purpose:** Core reservation records storing booking source, dates, guest allocation, and financial commitments.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000007_create_reservations_schema.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_reservations_property_confirmation`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `confirmation_number` | `varchar` | **NOT NULL** | - | **UQ** (`uq_reservations_property_confirmation`) |
| `status` | `varchar` | **NOT NULL** | `'CONFIRMED'` | - |
| `booking_source` | `varchar` | **NOT NULL** | `'DIRECT'` | - |
| `booked_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `check_in_date` | `date` | **NOT NULL** | - | - |
| `check_out_date` | `date` | **NOT NULL** | - | - |
| `adults` | `int4` | **NOT NULL** | `1` | - |
| `children` | `int4` | **NOT NULL** | `0` | - |
| `special_requests` | `text` | NULL | - | - |
| `internal_notes` | `text` | NULL | - | - |
| `primary_guest_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guests(id)` (DEL: RESTRICT) |
| `total_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `cancellation_reason` | `text` | NULL | - | - |
| `cancelled_at` | `timestamptz` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `primary_guest_id` &rarr; `guests(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_reservations_property_confirmation` ON (`property_id, confirmation_number`)

*Indexes (9):*
- `idx_reservations_confirmation`
- `idx_reservations_dates`
- `idx_reservations_guest`
- `idx_reservations_property_dates_status`
- `idx_reservations_property_id`
- `idx_reservations_source`
- `idx_reservations_status`
- `reservations_pkey`
- `uq_reservations_property_confirmation`

---

#### `reservation_rooms`

- **Purpose:** Specific room category and physical room assignments linked to a multi-room reservation.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000007_create_reservations_schema.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `reservation_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `reservations(id)` (DEL: CASCADE) |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `room_type_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `room_types(id)` (DEL: RESTRICT) |
| `room_id` | `uuid` | NULL | - | **FK** &rarr; `rooms(id)` (DEL: SET NULL) |
| `check_in_date` | `date` | **NOT NULL** | - | - |
| `check_out_date` | `date` | **NOT NULL** | - | - |
| `is_cancelled` | `bool` | **NOT NULL** | `false` | - |
| `adults` | `int4` | **NOT NULL** | `1` | - |
| `children` | `int4` | **NOT NULL** | `0` | - |
| `nightly_rate` | `numeric` | **NOT NULL** | `0.00` | - |
| `total_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `reservation_id` &rarr; `reservations(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_id` &rarr; `rooms(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `room_type_id` &rarr; `room_types(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]

*Indexes (7):*
- `idx_res_rooms_dates`
- `idx_res_rooms_property_id`
- `idx_res_rooms_reservation_id`
- `idx_res_rooms_room_id`
- `idx_res_rooms_room_type_id`
- `reservation_rooms_pkey`
- `uq_no_overlapping_room_bookings`

---

#### `stays`

- **Purpose:** Active guest check-in sessions linking a reservation room to physical room occupancy and folio.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000009_create_stays_schema.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `reservation_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `reservations(id)` (DEL: CASCADE) |
| `reservation_room_id` | `uuid` | NULL | - | **FK** &rarr; `reservation_rooms(id)` (DEL: CASCADE) |
| `guest_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guests(id)` (DEL: RESTRICT) |
| `room_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `rooms(id)` (DEL: RESTRICT) |
| `status` | `varchar` | **NOT NULL** | `'EXPECTED'` | - |
| `actual_check_in_at` | `timestamptz` | NULL | - | - |
| `actual_check_out_at` | `timestamptz` | NULL | - | - |
| `expected_check_out_date` | `date` | **NOT NULL** | - | - |
| `adults` | `int4` | **NOT NULL** | `1` | - |
| `children` | `int4` | **NOT NULL** | `0` | - |
| `notes` | `text` | NULL | - | - |
| `check_in_by` | `uuid` | NULL | - | - |
| `check_out_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `guest_id` &rarr; `guests(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `reservation_id` &rarr; `reservations(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `reservation_room_id` &rarr; `reservation_rooms(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_id` &rarr; `rooms(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]

*Indexes (15):*
- `idx_stays_actual_dates`
- `idx_stays_expected_checkout`
- `idx_stays_guest`
- `idx_stays_guest_id`
- `idx_stays_prop_status`
- `idx_stays_property_dates_status`
- `idx_stays_property_id`
- `idx_stays_property_status`
- `idx_stays_reservation_id`
- `idx_stays_reservation_room_id`
- `idx_stays_room`
- `idx_stays_room_id`
- `idx_stays_unique_active_reservation_room`
- `idx_stays_unique_active_room`
- `stays_pkey`

---

### Billing, Folios & Invoicing

#### `guest_folios`

- **Purpose:** Primary financial ledger associated with a reservation or in-house stay holding running balances.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000018_create_billing_and_folios.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_guest_folios_property_number`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `stay_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `stays(id)` (DEL: CASCADE) |
| `guest_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guests(id)` (DEL: RESTRICT) |
| `reservation_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `reservations(id)` (DEL: CASCADE) |
| `folio_number` | `varchar` | **NOT NULL** | - | **UQ** (`uq_guest_folios_property_number`) |
| `status` | `varchar` | **NOT NULL** | `'OPEN'` | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `opened_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `closed_at` | `timestamptz` | NULL | - | - |
| `created_by` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: NO ACTION) |
| `updated_by` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: NO ACTION) |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `created_by` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE NO ACTION]
- `guest_id` &rarr; `guests(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `reservation_id` &rarr; `reservations(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `stay_id` &rarr; `stays(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `updated_by` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE NO ACTION]

*Unique Constraints:*
- `uq_guest_folios_property_number` ON (`property_id, folio_number`)

*Indexes (11):*
- `guest_folios_pkey`
- `idx_guest_folios_guest`
- `idx_guest_folios_guest_id`
- `idx_guest_folios_prop_status`
- `idx_guest_folios_property_status`
- `idx_guest_folios_property_stay_status`
- `idx_guest_folios_reservation_id`
- `idx_guest_folios_single_active_stay`
- `idx_guest_folios_stay`
- `idx_guest_folios_stay_id`
- `uq_guest_folios_property_number`

---

#### `folio_charges`

- **Purpose:** Individual ledger charge items posted to a guest folio (Room night, Dining, Minibar, Laundry, Taxes).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000018_create_billing_and_folios.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `folio_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guest_folios(id)` (DEL: CASCADE) |
| `stay_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `stays(id)` (DEL: CASCADE) |
| `guest_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guests(id)` (DEL: RESTRICT) |
| `charge_type` | `varchar` | **NOT NULL** | - | - |
| `source_type` | `varchar` | **NOT NULL** | - | - |
| `source_id` | `uuid` | NULL | - | - |
| `description` | `varchar` | **NOT NULL** | - | - |
| `quantity` | `numeric` | **NOT NULL** | `1.00` | - |
| `unit_price` | `numeric` | **NOT NULL** | `0.00` | - |
| `subtotal` | `numeric` | **NOT NULL** | `0.00` | - |
| `discount_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `tax_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `total_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `charge_date` | `date` | **NOT NULL** | `CURRENT_DATE` | - |
| `posted_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `voided_at` | `timestamptz` | NULL | - | - |
| `void_reason` | `text` | NULL | - | - |
| `created_by` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: NO ACTION) |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `created_by` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE NO ACTION]
- `folio_id` &rarr; `guest_folios(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `guest_id` &rarr; `guests(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `stay_id` &rarr; `stays(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (8):*
- `folio_charges_pkey`
- `idx_folio_charges_charge_type`
- `idx_folio_charges_folio`
- `idx_folio_charges_folio_id`
- `idx_folio_charges_folio_property`
- `idx_folio_charges_prop_posted`
- `idx_folio_charges_property_date`
- `idx_folio_charges_source_unique`

---

#### `folio_payments`

- **Purpose:** Payment transactions credited against a guest folio (Cash, Card, UPI, Bank Transfer).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000018_create_billing_and_folios.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_folio_payments_property_ref`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `folio_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guest_folios(id)` (DEL: CASCADE) |
| `stay_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `stays(id)` (DEL: CASCADE) |
| `guest_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guests(id)` (DEL: RESTRICT) |
| `payment_reference` | `varchar` | **NOT NULL** | - | **UQ** (`uq_folio_payments_property_ref`) |
| `payment_method` | `varchar` | **NOT NULL** | - | - |
| `amount` | `numeric` | **NOT NULL** | - | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `status` | `varchar` | **NOT NULL** | `'COMPLETED'` | - |
| `paid_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `received_by` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: NO ACTION) |
| `notes` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `folio_id` &rarr; `guest_folios(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `guest_id` &rarr; `guests(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `received_by` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE NO ACTION]
- `stay_id` &rarr; `stays(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_folio_payments_property_ref` ON (`property_id, payment_reference`)

*Indexes (8):*
- `folio_payments_pkey`
- `idx_folio_payments_folio`
- `idx_folio_payments_folio_id`
- `idx_folio_payments_folio_property`
- `idx_folio_payments_prop_paid`
- `idx_folio_payments_property_paid_at`
- `idx_folio_payments_status`
- `uq_folio_payments_property_ref`

---

#### `folio_refunds`

- **Purpose:** Processed refunds credited back to a guest from a settled folio.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000018_create_billing_and_folios.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `folio_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guest_folios(id)` (DEL: CASCADE) |
| `payment_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `folio_payments(id)` (DEL: RESTRICT) |
| `amount` | `numeric` | **NOT NULL** | - | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `reason` | `text` | **NOT NULL** | - | - |
| `status` | `varchar` | **NOT NULL** | `'COMPLETED'` | - |
| `refunded_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `processed_by` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: NO ACTION) |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `folio_id` &rarr; `guest_folios(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `payment_id` &rarr; `folio_payments(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `processed_by` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE NO ACTION]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (3):*
- `folio_refunds_pkey`
- `idx_folio_refunds_folio_id`
- `idx_folio_refunds_payment_id`

---

#### `folio_events`

- **Purpose:** Audit history of status changes, transfers, and voids on a guest folio.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000018_create_billing_and_folios.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `folio_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guest_folios(id)` (DEL: CASCADE) |
| `event_type` | `varchar` | **NOT NULL** | - | - |
| `actor_type` | `varchar` | **NOT NULL** | - | - |
| `actor_profile_id` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: SET NULL) |
| `event_data` | `jsonb` | **NOT NULL** | `'{}'` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `actor_profile_id` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `folio_id` &rarr; `guest_folios(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (3):*
- `folio_events_pkey`
- `idx_folio_events_folio_id`
- `idx_folio_events_property_id`

---

#### `invoices`

- **Purpose:** Official tax-compliant GST/VAT invoices generated upon folio settlement.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000018_create_billing_and_folios.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_invoices_property_number`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `folio_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guest_folios(id)` (DEL: CASCADE) |
| `stay_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `stays(id)` (DEL: CASCADE) |
| `guest_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `guests(id)` (DEL: RESTRICT) |
| `invoice_number` | `varchar` | **NOT NULL** | - | **UQ** (`uq_invoices_property_number`) |
| `invoice_status` | `varchar` | **NOT NULL** | `'ISSUED'` | - |
| `invoice_date` | `date` | **NOT NULL** | `CURRENT_DATE` | - |
| `due_date` | `date` | **NOT NULL** | `CURRENT_DATE` | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `subtotal` | `numeric` | **NOT NULL** | `0.00` | - |
| `discount_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `tax_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `total_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `paid_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `balance_due` | `numeric` | **NOT NULL** | `0.00` | - |
| `billing_name` | `varchar` | **NOT NULL** | - | - |
| `billing_email` | `varchar` | NULL | - | - |
| `billing_address` | `text` | NULL | - | - |
| `issued_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `voided_at` | `timestamptz` | NULL | - | - |
| `void_reason` | `text` | NULL | - | - |
| `created_by` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: NO ACTION) |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `created_by` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE NO ACTION]
- `folio_id` &rarr; `guest_folios(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `guest_id` &rarr; `guests(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `stay_id` &rarr; `stays(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_invoices_property_number` ON (`property_id, invoice_number`)

*Indexes (5):*
- `idx_invoices_date`
- `idx_invoices_property_folio`
- `idx_invoices_status`
- `invoices_pkey`
- `uq_invoices_property_number`

---

#### `invoice_items`

- **Purpose:** Itemized tax invoice lines rendered for final tax-compliant billing.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000018_create_billing_and_folios.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `invoice_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `invoices(id)` (DEL: CASCADE) |
| `folio_charge_id` | `uuid` | NULL | - | **FK** &rarr; `folio_charges(id)` (DEL: SET NULL) |
| `description` | `varchar` | **NOT NULL** | - | - |
| `quantity` | `numeric` | **NOT NULL** | `1.00` | - |
| `unit_price` | `numeric` | **NOT NULL** | `0.00` | - |
| `subtotal` | `numeric` | **NOT NULL** | `0.00` | - |
| `discount_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `tax_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `total_amount` | `numeric` | **NOT NULL** | `0.00` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `folio_charge_id` &rarr; `folio_charges(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `invoice_id` &rarr; `invoices(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (2):*
- `idx_invoice_items_invoice_id`
- `invoice_items_pkey`

---

### Housekeeping Operations

#### `housekeeping_tasks`

- **Purpose:** Daily cleaning, turndown, and deep-cleaning assignments dispatched to housekeeping staff.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000012_create_housekeeping_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `room_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `rooms(id)` (DEL: CASCADE) |
| `task_type` | `varchar` | **NOT NULL** | `'CLEANING'` | - |
| `status` | `varchar` | **NOT NULL** | `'PENDING'` | - |
| `priority` | `varchar` | **NOT NULL** | `'NORMAL'` | - |
| `assigned_to` | `uuid` | NULL | - | - |
| `scheduled_for` | `date` | **NOT NULL** | `CURRENT_DATE` | - |
| `started_at` | `timestamptz` | NULL | - | - |
| `completed_at` | `timestamptz` | NULL | - | - |
| `cancelled_at` | `timestamptz` | NULL | - | - |
| `notes` | `text` | NULL | - | - |
| `created_by` | `uuid` | NULL | - | - |
| `completed_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_id` &rarr; `rooms(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (9):*
- `housekeeping_tasks_pkey`
- `idx_housekeeping_property_status_assigned`
- `idx_housekeeping_tasks_assigned_to`
- `idx_housekeeping_tasks_created_at`
- `idx_housekeeping_tasks_priority`
- `idx_housekeeping_tasks_property_scheduled`
- `idx_housekeeping_tasks_property_status`
- `idx_housekeeping_tasks_room`
- `idx_unique_active_housekeeping_task`

---

#### `housekeeping_inspections`

- **Purpose:** Supervisor inspection audit records validating room cleanliness before release to Front Desk.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000012_create_housekeeping_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `housekeeping_task_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `housekeeping_tasks(id)` (DEL: CASCADE) |
| `room_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `rooms(id)` (DEL: CASCADE) |
| `inspector_id` | `uuid` | **NOT NULL** | - | - |
| `result` | `varchar` | **NOT NULL** | - | - |
| `notes` | `text` | NULL | - | - |
| `inspected_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `housekeeping_task_id` &rarr; `housekeeping_tasks(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_id` &rarr; `rooms(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (4):*
- `housekeeping_inspections_pkey`
- `idx_housekeeping_inspections_property`
- `idx_housekeeping_inspections_room`
- `idx_housekeeping_inspections_task`

---

### Maintenance & Facility Management

#### `maintenance_assets`

- **Purpose:** Physical plant assets, machinery, and equipment requiring scheduled upkeep (HVAC, Elevators, Boilers).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000013_create_maintenance_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `name` | `varchar` | **NOT NULL** | - | - |
| `asset_type` | `varchar` | **NOT NULL** | `'OTHER'` | - |
| `room_id` | `uuid` | NULL | - | **FK** &rarr; `rooms(id)` (DEL: SET NULL) |
| `serial_number` | `varchar` | NULL | - | - |
| `status` | `varchar` | **NOT NULL** | `'OPERATIONAL'` | - |
| `notes` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_id` &rarr; `rooms(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]

*Indexes (4):*
- `idx_maintenance_assets_property`
- `idx_maintenance_assets_room`
- `idx_maintenance_assets_status`
- `maintenance_assets_pkey`

---

#### `maintenance_schedules`

- **Purpose:** Preventative maintenance schedules and recurring inspection intervals for hotel assets.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000013_create_maintenance_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `asset_id` | `uuid` | NULL | - | **FK** &rarr; `maintenance_assets(id)` (DEL: SET NULL) |
| `room_id` | `uuid` | NULL | - | **FK** &rarr; `rooms(id)` (DEL: SET NULL) |
| `title` | `varchar` | **NOT NULL** | - | - |
| `description` | `text` | NULL | - | - |
| `frequency` | `varchar` | **NOT NULL** | - | - |
| `next_due_at` | `timestamptz` | **NOT NULL** | - | - |
| `active` | `bool` | **NOT NULL** | `true` | - |
| `last_generated_at` | `timestamptz` | NULL | - | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `asset_id` &rarr; `maintenance_assets(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_id` &rarr; `rooms(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]

*Indexes (3):*
- `idx_maintenance_schedules_due`
- `idx_maintenance_schedules_property`
- `maintenance_schedules_pkey`

---

#### `maintenance_work_orders`

- **Purpose:** Corrective maintenance tickets raised for room or facility defects.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000013_create_maintenance_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `room_id` | `uuid` | NULL | - | **FK** &rarr; `rooms(id)` (DEL: SET NULL) |
| `asset_id` | `uuid` | NULL | - | **FK** &rarr; `maintenance_assets(id)` (DEL: SET NULL) |
| `title` | `varchar` | **NOT NULL** | - | - |
| `description` | `text` | NULL | - | - |
| `category` | `varchar` | **NOT NULL** | - | - |
| `priority` | `varchar` | **NOT NULL** | `'NORMAL'` | - |
| `status` | `varchar` | **NOT NULL** | `'OPEN'` | - |
| `reported_by` | `uuid` | NULL | - | - |
| `assigned_to` | `uuid` | NULL | - | - |
| `reported_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `scheduled_for` | `timestamptz` | NULL | - | - |
| `started_at` | `timestamptz` | NULL | - | - |
| `resolved_at` | `timestamptz` | NULL | - | - |
| `closed_at` | `timestamptz` | NULL | - | - |
| `cancelled_at` | `timestamptz` | NULL | - | - |
| `resolution_notes` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `asset_id` &rarr; `maintenance_assets(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_id` &rarr; `rooms(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]

*Indexes (9):*
- `idx_maintenance_property_status_priority`
- `idx_maintenance_work_orders_asset`
- `idx_maintenance_work_orders_assigned_to`
- `idx_maintenance_work_orders_created_at`
- `idx_maintenance_work_orders_property_priority`
- `idx_maintenance_work_orders_property_status`
- `idx_maintenance_work_orders_room`
- `idx_maintenance_work_orders_scheduled_for`
- `maintenance_work_orders_pkey`

---

#### `maintenance_work_order_events`

- **Purpose:** Lifecycle history and status transitions of maintenance repair tickets.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000013_create_maintenance_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `work_order_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `maintenance_work_orders(id)` (DEL: CASCADE) |
| `event_type` | `varchar` | **NOT NULL** | - | - |
| `from_status` | `varchar` | NULL | - | - |
| `to_status` | `varchar` | NULL | - | - |
| `performed_by` | `uuid` | NULL | - | - |
| `notes` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `work_order_id` &rarr; `maintenance_work_orders(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (3):*
- `idx_maintenance_events_property`
- `idx_maintenance_events_work_order`
- `maintenance_work_order_events_pkey`

---

### Restaurant, POS & In-Room Dining

#### `restaurants`

- **Purpose:** F&B outlets, dining rooms, and room service kitchens operating within a hotel property.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000014_create_restaurant_pos_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_restaurant_property_code`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `name` | `varchar` | **NOT NULL** | - | - |
| `code` | `varchar` | **NOT NULL** | - | **UQ** (`uq_restaurant_property_code`) |
| `description` | `text` | NULL | - | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `timezone` | `varchar` | **NOT NULL** | `'Asia/Kolkata'` | - |
| `is_active` | `bool` | **NOT NULL** | `true` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `cuisine_type` | `varchar` | NULL | `'Multi-Cuisine / Continental'` | - |
| `opening_time` | `varchar` | NULL | `'07:00 AM'` | - |
| `closing_time` | `varchar` | NULL | `'11:00 PM'` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_restaurant_property_code` ON (`property_id, code`)

*Indexes (3):*
- `idx_restaurants_property`
- `restaurants_pkey`
- `uq_restaurant_property_code`

---

#### `restaurant_areas`

- **Purpose:** Dining zones within hotel restaurants (Indoor Dining, Poolside, Terrace, Banquet).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000014_create_restaurant_pos_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `restaurant_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_restaurant_area_name`)<br>**FK** &rarr; `restaurants(id)` (DEL: CASCADE) |
| `name` | `varchar` | **NOT NULL** | - | **UQ** (`uq_restaurant_area_name`) |
| `description` | `text` | NULL | - | - |
| `display_order` | `int4` | **NOT NULL** | `0` | - |
| `is_active` | `bool` | **NOT NULL** | `true` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `restaurant_id` &rarr; `restaurants(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_restaurant_area_name` ON (`restaurant_id, name`)

*Indexes (3):*
- `idx_restaurant_areas_restaurant`
- `restaurant_areas_pkey`
- `uq_restaurant_area_name`

---

#### `restaurant_tables`

- **Purpose:** Physical dining tables and seating capacity within hotel restaurant areas.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000014_create_restaurant_pos_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `restaurant_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_restaurant_table_number`)<br>**FK** &rarr; `restaurants(id)` (DEL: CASCADE) |
| `area_id` | `uuid` | NULL | - | **FK** &rarr; `restaurant_areas(id)` (DEL: SET NULL) |
| `table_number` | `varchar` | **NOT NULL** | - | **UQ** (`uq_restaurant_table_number`) |
| `display_name` | `varchar` | NULL | - | - |
| `capacity` | `int4` | **NOT NULL** | `4` | - |
| `status` | `varchar` | **NOT NULL** | `'AVAILABLE'` | - |
| `is_active` | `bool` | **NOT NULL** | `true` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `area_id` &rarr; `restaurant_areas(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `restaurant_id` &rarr; `restaurants(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_restaurant_table_number` ON (`restaurant_id, table_number`)

*Indexes (5):*
- `idx_restaurant_tables_area`
- `idx_restaurant_tables_restaurant`
- `idx_restaurant_tables_status`
- `restaurant_tables_pkey`
- `uq_restaurant_table_number`

---

#### `menu_categories`

- **Purpose:** Classification of restaurant dishes and beverages (Appetizers, Mains, Cocktails, Desserts).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000014_create_restaurant_pos_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `restaurant_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_menu_category_restaurant_name`)<br>**FK** &rarr; `restaurants(id)` (DEL: CASCADE) |
| `name` | `varchar` | **NOT NULL** | - | **UQ** (`uq_menu_category_restaurant_name`) |
| `description` | `text` | NULL | - | - |
| `display_order` | `int4` | **NOT NULL** | `0` | - |
| `is_active` | `bool` | **NOT NULL** | `true` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `restaurant_id` &rarr; `restaurants(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_menu_category_restaurant_name` ON (`restaurant_id, name`)

*Indexes (3):*
- `idx_menu_categories_restaurant`
- `menu_categories_pkey`
- `uq_menu_category_restaurant_name`

---

#### `menu_items`

- **Purpose:** Individual restaurant and room service food and beverage items with pricing and tax rates.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000014_create_restaurant_pos_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `restaurant_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `restaurants(id)` (DEL: CASCADE) |
| `category_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `menu_categories(id)` (DEL: CASCADE) |
| `name` | `varchar` | **NOT NULL** | - | - |
| `description` | `text` | NULL | - | - |
| `short_name` | `varchar` | NULL | - | - |
| `sku` | `varchar` | NULL | - | - |
| `price` | `numeric` | **NOT NULL** | - | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `is_available` | `bool` | **NOT NULL** | `true` | - |
| `is_active` | `bool` | **NOT NULL** | `true` | - |
| `display_order` | `int4` | **NOT NULL** | `0` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `category_id` &rarr; `menu_categories(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `restaurant_id` &rarr; `restaurants(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (4):*
- `idx_menu_items_available`
- `idx_menu_items_category`
- `idx_menu_items_restaurant`
- `menu_items_pkey`

---

#### `restaurant_orders`

- **Purpose:** F&B dining orders originating from restaurant tables or in-room dining guest calls.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000014_create_restaurant_pos_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `restaurant_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `restaurants(id)` (DEL: CASCADE) |
| `table_id` | `uuid` | NULL | - | **FK** &rarr; `restaurant_tables(id)` (DEL: SET NULL) |
| `order_number` | `varchar` | **NOT NULL** | - | **UQ** (`restaurant_orders_order_number_key`) |
| `order_type` | `varchar` | **NOT NULL** | `'DINE_IN'` | - |
| `status` | `varchar` | **NOT NULL** | `'OPEN'` | - |
| `guest_id` | `uuid` | NULL | - | **FK** &rarr; `guests(id)` (DEL: SET NULL) |
| `stay_id` | `uuid` | NULL | - | **FK** &rarr; `stays(id)` (DEL: SET NULL) |
| `created_by` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: SET NULL) |
| `assigned_to` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: SET NULL) |
| `notes` | `text` | NULL | - | - |
| `subtotal` | `numeric` | **NOT NULL** | `0` | - |
| `discount_amount` | `numeric` | **NOT NULL** | `0` | - |
| `tax_amount` | `numeric` | **NOT NULL** | `0` | - |
| `service_charge_amount` | `numeric` | **NOT NULL** | `0` | - |
| `total_amount` | `numeric` | **NOT NULL** | `0` | - |
| `currency` | `varchar` | **NOT NULL** | `'INR'` | - |
| `cancelled_by` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: SET NULL) |
| `cancellation_reason` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `completed_at` | `timestamptz` | NULL | - | - |
| `cancelled_at` | `timestamptz` | NULL | - | - |
| `room_id` | `uuid` | NULL | - | **FK** &rarr; `rooms(id)` (DEL: SET NULL) |
| `idempotency_key` | `varchar` | NULL | - | - |

*Foreign Key References:*
- `assigned_to` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `cancelled_by` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `created_by` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `guest_id` &rarr; `guests(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `restaurant_id` &rarr; `restaurants(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_id` &rarr; `rooms(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `stay_id` &rarr; `stays(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `table_id` &rarr; `restaurant_tables(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]

*Unique Constraints:*
- `restaurant_orders_order_number_key` ON (`order_number`)

*Indexes (14):*
- `idx_rest_orders_guest`
- `idx_rest_orders_prop_created`
- `idx_rest_orders_prop_status`
- `idx_rest_orders_stay`
- `idx_restaurant_orders_created`
- `idx_restaurant_orders_idempotency`
- `idx_restaurant_orders_property`
- `idx_restaurant_orders_property_status`
- `idx_restaurant_orders_restaurant`
- `idx_restaurant_orders_room_id`
- `idx_restaurant_orders_status`
- `idx_restaurant_orders_table`
- `restaurant_orders_order_number_key`
- `restaurant_orders_pkey`

---

#### `restaurant_order_items`

- **Purpose:** Itemized food and beverage line items ordered at restaurant tables or for in-room delivery.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000014_create_restaurant_pos_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `order_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `restaurant_orders(id)` (DEL: CASCADE) |
| `menu_item_id` | `uuid` | NULL | - | **FK** &rarr; `menu_items(id)` (DEL: SET NULL) |
| `item_name` | `varchar` | **NOT NULL** | - | - |
| `unit_price` | `numeric` | **NOT NULL** | - | - |
| `quantity` | `int4` | **NOT NULL** | - | - |
| `discount_amount` | `numeric` | **NOT NULL** | `0` | - |
| `tax_amount` | `numeric` | **NOT NULL** | `0` | - |
| `line_total` | `numeric` | **NOT NULL** | - | - |
| `notes` | `text` | NULL | - | - |
| `status` | `varchar` | **NOT NULL** | `'CONFIRMED'` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `menu_item_id` &rarr; `menu_items(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `order_id` &rarr; `restaurant_orders(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (3):*
- `idx_rest_order_items_order`
- `idx_restaurant_order_items_order`
- `restaurant_order_items_pkey`

---

#### `restaurant_order_events`

- **Purpose:** Audit log of dining order lifecycle (Placed, Sent to Kitchen, Served, Paid, Voided).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000014_create_restaurant_pos_management.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `order_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `restaurant_orders(id)` (DEL: CASCADE) |
| `event_type` | `varchar` | **NOT NULL** | - | - |
| `from_status` | `varchar` | NULL | - | - |
| `to_status` | `varchar` | NULL | - | - |
| `performed_by` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: SET NULL) |
| `notes` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `order_id` &rarr; `restaurant_orders(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `performed_by` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (2):*
- `idx_restaurant_order_events_order`
- `restaurant_order_events_pkey`

---

### Kitchen Display System (KDS)

#### `kitchen_stations`

- **Purpose:** Designated preparation stations within a hotel kitchen (Grill, Saute, Cold Larder, Bakery).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000015_create_kitchen_display_system.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `restaurant_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_kitchen_station_restaurant_code`)<br>**FK** &rarr; `restaurants(id)` (DEL: CASCADE) |
| `name` | `varchar` | **NOT NULL** | - | - |
| `code` | `varchar` | **NOT NULL** | - | **UQ** (`uq_kitchen_station_restaurant_code`) |
| `description` | `text` | NULL | - | - |
| `display_order` | `int4` | **NOT NULL** | `0` | - |
| `is_active` | `bool` | **NOT NULL** | `true` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `restaurant_id` &rarr; `restaurants(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_kitchen_station_restaurant_code` ON (`restaurant_id, code`)

*Indexes (3):*
- `idx_kitchen_stations_restaurant_id`
- `kitchen_stations_pkey`
- `uq_kitchen_station_restaurant_code`

---

#### `kitchen_tickets`

- **Purpose:** Live digital kitchen orders displayed on chef stations (Kitchen Display System - KDS).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000015_create_kitchen_display_system.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `restaurant_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `restaurants(id)` (DEL: CASCADE) |
| `restaurant_order_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `restaurant_orders(id)` (DEL: CASCADE) |
| `ticket_number` | `varchar` | **NOT NULL** | - | **UQ** (`kitchen_tickets_ticket_number_key`) |
| `status` | `varchar` | **NOT NULL** | `'QUEUED'` | - |
| `priority` | `varchar` | **NOT NULL** | `'NORMAL'` | - |
| `fired_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `started_at` | `timestamptz` | NULL | - | - |
| `ready_at` | `timestamptz` | NULL | - | - |
| `completed_at` | `timestamptz` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `restaurant_id` &rarr; `restaurants(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `restaurant_order_id` &rarr; `restaurant_orders(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `kitchen_tickets_ticket_number_key` ON (`ticket_number`)

*Indexes (10):*
- `idx_kitchen_tickets_active`
- `idx_kitchen_tickets_created`
- `idx_kitchen_tickets_order`
- `idx_kitchen_tickets_prop_status`
- `idx_kitchen_tickets_property`
- `idx_kitchen_tickets_property_status`
- `idx_kitchen_tickets_restaurant`
- `idx_kitchen_tickets_status`
- `kitchen_tickets_pkey`
- `kitchen_tickets_ticket_number_key`

---

#### `kitchen_ticket_items`

- **Purpose:** Individual food and beverage line items assigned to specific kitchen stations.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000015_create_kitchen_display_system.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `kitchen_ticket_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `kitchen_tickets(id)` (DEL: CASCADE) |
| `restaurant_order_item_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `restaurant_order_items(id)` (DEL: CASCADE) |
| `station_id` | `uuid` | NULL | - | **FK** &rarr; `kitchen_stations(id)` (DEL: SET NULL) |
| `item_name` | `varchar` | **NOT NULL** | - | - |
| `quantity` | `int4` | **NOT NULL** | `1` | - |
| `notes` | `text` | NULL | - | - |
| `status` | `varchar` | **NOT NULL** | `'QUEUED'` | - |
| `remake_count` | `int4` | **NOT NULL** | `0` | - |
| `remake_reason` | `text` | NULL | - | - |
| `started_at` | `timestamptz` | NULL | - | - |
| `ready_at` | `timestamptz` | NULL | - | - |
| `completed_at` | `timestamptz` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `kitchen_ticket_id` &rarr; `kitchen_tickets(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `restaurant_order_item_id` &rarr; `restaurant_order_items(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `station_id` &rarr; `kitchen_stations(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]

*Indexes (4):*
- `idx_kitchen_ticket_items_station`
- `idx_kitchen_ticket_items_status`
- `idx_kitchen_ticket_items_ticket`
- `kitchen_ticket_items_pkey`

---

#### `kitchen_ticket_events`

- **Purpose:** Audit log of state changes for kitchen tickets (Fired, Cooking, Ready, Bumped).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000015_create_kitchen_display_system.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `ticket_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `kitchen_tickets(id)` (DEL: CASCADE) |
| `ticket_item_id` | `uuid` | NULL | - | **FK** &rarr; `kitchen_ticket_items(id)` (DEL: SET NULL) |
| `event_type` | `varchar` | **NOT NULL** | - | - |
| `from_status` | `varchar` | NULL | - | - |
| `to_status` | `varchar` | NULL | - | - |
| `performed_by` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: SET NULL) |
| `notes` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `performed_by` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `ticket_id` &rarr; `kitchen_tickets(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `ticket_item_id` &rarr; `kitchen_ticket_items(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]

*Indexes (3):*
- `idx_kitchen_ticket_events_property`
- `idx_kitchen_ticket_events_ticket`
- `kitchen_ticket_events_pkey`

---

#### `menu_item_kitchen_stations`

- **Purpose:** Routing configuration mapping menu items to kitchen preparation stations.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000015_create_kitchen_display_system.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `menu_item_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_menu_item_station`)<br>**FK** &rarr; `menu_items(id)` (DEL: CASCADE) |
| `kitchen_station_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_menu_item_station`)<br>**FK** &rarr; `kitchen_stations(id)` (DEL: CASCADE) |
| `is_primary` | `bool` | **NOT NULL** | `true` | - |
| `display_order` | `int4` | **NOT NULL** | `0` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `kitchen_station_id` &rarr; `kitchen_stations(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `menu_item_id` &rarr; `menu_items(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_menu_item_station` ON (`menu_item_id, kitchen_station_id`)

*Indexes (4):*
- `idx_menu_item_kitchen_stations_item`
- `idx_menu_item_kitchen_stations_station`
- `menu_item_kitchen_stations_pkey`
- `uq_menu_item_station`

---

### Inventory & Material Control

#### `inventory_categories`

- **Purpose:** Categorization of hotel warehouse stock (Linens, Toiletries, F&B Raw Materials, Cleaning Chemicals).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`inventory_categories_property_id_name_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `name` | `text` | **NOT NULL** | - | **UQ** (`inventory_categories_property_id_name_key`) |
| `description` | `text` | NULL | - | - |
| `is_active` | `bool` | NULL | `true` | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `inventory_categories_property_id_name_key` ON (`property_id, name`)

*Indexes (2):*
- `inventory_categories_pkey`
- `inventory_categories_property_id_name_key`

---

#### `inventory_locations`

- **Purpose:** Physical storerooms, pantries, and bars within a hotel property.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`inventory_locations_property_id_name_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `name` | `text` | **NOT NULL** | - | **UQ** (`inventory_locations_property_id_name_key`) |
| `location_type` | `text` | **NOT NULL** | - | - |
| `description` | `text` | NULL | - | - |
| `is_active` | `bool` | NULL | `true` | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `inventory_locations_property_id_name_key` ON (`property_id, name`)

*Indexes (2):*
- `inventory_locations_pkey`
- `inventory_locations_property_id_name_key`

---

#### `inventory_items`

- **Purpose:** Master catalog of physical stock items tracked across property storerooms.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`inventory_items_property_id_sku_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `category_id` | `uuid` | NULL | - | **FK** &rarr; `inventory_categories(id)` (DEL: SET NULL) |
| `sku` | `text` | NULL | - | **UQ** (`inventory_items_property_id_sku_key`) |
| `name` | `text` | **NOT NULL** | - | - |
| `description` | `text` | NULL | - | - |
| `item_type` | `text` | **NOT NULL** | - | - |
| `unit_of_measure` | `text` | **NOT NULL** | - | - |
| `base_unit` | `text` | NULL | - | - |
| `reorder_level` | `numeric` | NULL | `0` | - |
| `reorder_quantity` | `numeric` | NULL | `0` | - |
| `par_level` | `numeric` | NULL | `0` | - |
| `is_perishable` | `bool` | NULL | `false` | - |
| `is_active` | `bool` | NULL | `true` | - |
| `track_batch` | `bool` | NULL | `false` | - |
| `track_expiry` | `bool` | NULL | `false` | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `category_id` &rarr; `inventory_categories(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `inventory_items_property_id_sku_key` ON (`property_id, sku`)

*Indexes (2):*
- `inventory_items_pkey`
- `inventory_items_property_id_sku_key`

---

#### `inventory_batches`

- **Purpose:** Lot and batch numbers for consumable inventory tracking expiration dates and unit costs.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`inventory_batches_property_id_inventory_item_id_batch_numbe_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `inventory_item_id` | `uuid` | **NOT NULL** | - | **UQ** (`inventory_batches_property_id_inventory_item_id_batch_numbe_key`)<br>**FK** &rarr; `inventory_items(id)` (DEL: CASCADE) |
| `batch_number` | `text` | **NOT NULL** | - | **UQ** (`inventory_batches_property_id_inventory_item_id_batch_numbe_key`) |
| `manufactured_at` | `timestamptz` | NULL | - | - |
| `expires_at` | `timestamptz` | NULL | - | - |
| `quantity` | `numeric` | NULL | `0` | - |
| `unit_cost` | `numeric` | NULL | `0` | - |
| `supplier_id` | `uuid` | NULL | - | **FK** &rarr; `suppliers(id)` (DEL: SET NULL) |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `inventory_item_id` &rarr; `inventory_items(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `supplier_id` &rarr; `suppliers(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]

*Unique Constraints:*
- `inventory_batches_property_id_inventory_item_id_batch_numbe_key` ON (`property_id, inventory_item_id, batch_number`)

*Indexes (2):*
- `inventory_batches_pkey`
- `inventory_batches_property_id_inventory_item_id_batch_numbe_key`

---

#### `inventory_stock`

- **Purpose:** Current on-hand stock quantities per item and storage location.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`inventory_stock_property_id_inventory_item_id_location_id_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `inventory_item_id` | `uuid` | **NOT NULL** | - | **UQ** (`inventory_stock_property_id_inventory_item_id_location_id_key`)<br>**FK** &rarr; `inventory_items(id)` (DEL: CASCADE) |
| `location_id` | `uuid` | **NOT NULL** | - | **UQ** (`inventory_stock_property_id_inventory_item_id_location_id_key`)<br>**FK** &rarr; `inventory_locations(id)` (DEL: CASCADE) |
| `quantity` | `numeric` | NULL | `0` | - |
| `reserved_quantity` | `numeric` | NULL | `0` | - |
| `available_quantity` | `numeric` | NULL | `0` | - |
| `average_unit_cost` | `numeric` | NULL | `0` | - |
| `last_received_at` | `timestamptz` | NULL | - | - |
| `last_movement_at` | `timestamptz` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `inventory_item_id` &rarr; `inventory_items(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `location_id` &rarr; `inventory_locations(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `inventory_stock_property_id_inventory_item_id_location_id_key` ON (`property_id, inventory_item_id, location_id`)

*Indexes (2):*
- `inventory_stock_pkey`
- `inventory_stock_property_id_inventory_item_id_location_id_key`

---

#### `inventory_stock_movements`

- **Purpose:** Immutable ledger tracking all inventory increases, consumption, waste, and adjustments.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `inventory_item_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `inventory_items(id)` (DEL: CASCADE) |
| `location_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `inventory_locations(id)` (DEL: CASCADE) |
| `movement_type` | `text` | **NOT NULL** | - | - |
| `quantity` | `numeric` | **NOT NULL** | - | - |
| `unit_cost` | `numeric` | NULL | - | - |
| `reference_type` | `text` | NULL | - | - |
| `reference_id` | `uuid` | NULL | - | - |
| `reason` | `text` | NULL | - | - |
| `performed_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `inventory_item_id` &rarr; `inventory_items(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `location_id` &rarr; `inventory_locations(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (1):*
- `inventory_stock_movements_pkey`

---

#### `inventory_transfers`

- **Purpose:** Internal transfers of stock between hotel storerooms, departments, or bars.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`inventory_transfers_property_id_transfer_number_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `transfer_number` | `text` | **NOT NULL** | - | **UQ** (`inventory_transfers_property_id_transfer_number_key`) |
| `source_location_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `inventory_locations(id)` (DEL: RESTRICT) |
| `destination_location_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `inventory_locations(id)` (DEL: RESTRICT) |
| `status` | `text` | **NOT NULL** | `'DRAFT'` | - |
| `notes` | `text` | NULL | - | - |
| `created_by` | `uuid` | NULL | - | - |
| `approved_by` | `uuid` | NULL | - | - |
| `completed_at` | `timestamptz` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `destination_location_id` &rarr; `inventory_locations(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `source_location_id` &rarr; `inventory_locations(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]

*Unique Constraints:*
- `inventory_transfers_property_id_transfer_number_key` ON (`property_id, transfer_number`)

*Indexes (2):*
- `inventory_transfers_pkey`
- `inventory_transfers_property_id_transfer_number_key`

---

#### `inventory_transfer_items`

- **Purpose:** Individual stock items and quantities included in an inter-location transfer.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `inventory_transfer_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `inventory_transfers(id)` (DEL: CASCADE) |
| `inventory_item_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `inventory_items(id)` (DEL: RESTRICT) |
| `quantity` | `numeric` | **NOT NULL** | - | - |
| `batch_id` | `uuid` | NULL | - | **FK** &rarr; `inventory_batches(id)` (DEL: SET NULL) |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `batch_id` &rarr; `inventory_batches(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `inventory_item_id` &rarr; `inventory_items(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `inventory_transfer_id` &rarr; `inventory_transfers(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (1):*
- `inventory_transfer_items_pkey`

---

#### `menu_item_inventory_items`

- **Purpose:** Recipe bill-of-materials linking menu items to raw inventory consumption.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`menu_item_inventory_items_property_id_menu_item_id_inventor_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `menu_item_id` | `uuid` | **NOT NULL** | - | **UQ** (`menu_item_inventory_items_property_id_menu_item_id_inventor_key`)<br>**FK** &rarr; `menu_items(id)` (DEL: CASCADE) |
| `inventory_item_id` | `uuid` | **NOT NULL** | - | **UQ** (`menu_item_inventory_items_property_id_menu_item_id_inventor_key`)<br>**FK** &rarr; `inventory_items(id)` (DEL: CASCADE) |
| `quantity_per_unit` | `numeric` | **NOT NULL** | - | - |
| `unit_of_measure` | `text` | **NOT NULL** | - | - |
| `is_active` | `bool` | NULL | `true` | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `inventory_item_id` &rarr; `inventory_items(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `menu_item_id` &rarr; `menu_items(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `menu_item_inventory_items_property_id_menu_item_id_inventor_key` ON (`property_id, menu_item_id, inventory_item_id`)

*Indexes (2):*
- `menu_item_inventory_items_pkey`
- `menu_item_inventory_items_property_id_menu_item_id_inventor_key`

---

### Procurement & Vendor Supply

#### `suppliers`

- **Purpose:** Vendor master database storing authorized external suppliers, payment terms, and tax IDs.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`suppliers_property_id_supplier_code_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `supplier_code` | `text` | NULL | - | **UQ** (`suppliers_property_id_supplier_code_key`) |
| `name` | `text` | **NOT NULL** | - | - |
| `contact_person` | `text` | NULL | - | - |
| `email` | `text` | NULL | - | - |
| `phone` | `text` | NULL | - | - |
| `alternate_phone` | `text` | NULL | - | - |
| `address` | `text` | NULL | - | - |
| `city` | `text` | NULL | - | - |
| `state` | `text` | NULL | - | - |
| `postal_code` | `text` | NULL | - | - |
| `gst_number` | `text` | NULL | - | - |
| `payment_terms` | `text` | NULL | - | - |
| `notes` | `text` | NULL | - | - |
| `is_active` | `bool` | NULL | `true` | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `suppliers_property_id_supplier_code_key` ON (`property_id, supplier_code`)

*Indexes (2):*
- `suppliers_pkey`
- `suppliers_property_id_supplier_code_key`

---

#### `supplier_contacts`

- **Purpose:** Representative contact persons and communications details for vendor suppliers.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `supplier_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `suppliers(id)` (DEL: CASCADE) |
| `name` | `text` | **NOT NULL** | - | - |
| `designation` | `text` | NULL | - | - |
| `email` | `text` | NULL | - | - |
| `phone` | `text` | NULL | - | - |
| `is_primary` | `bool` | NULL | `false` | - |
| `is_active` | `bool` | NULL | `true` | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `supplier_id` &rarr; `suppliers(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (1):*
- `supplier_contacts_pkey`

---

#### `purchase_orders`

- **Purpose:** Formal procurement orders issued to external suppliers for goods and hotel supplies.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`purchase_orders_property_id_po_number_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `supplier_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `suppliers(id)` (DEL: RESTRICT) |
| `po_number` | `text` | **NOT NULL** | - | **UQ** (`purchase_orders_property_id_po_number_key`) |
| `status` | `text` | **NOT NULL** | `'DRAFT'` | - |
| `order_date` | `date` | NULL | `CURRENT_DATE` | - |
| `expected_date` | `date` | NULL | - | - |
| `currency` | `text` | NULL | `'INR'` | - |
| `subtotal` | `numeric` | NULL | `0` | - |
| `tax_amount` | `numeric` | NULL | `0` | - |
| `discount_amount` | `numeric` | NULL | `0` | - |
| `total_amount` | `numeric` | NULL | `0` | - |
| `notes` | `text` | NULL | - | - |
| `created_by` | `uuid` | NULL | - | - |
| `approved_by` | `uuid` | NULL | - | - |
| `approved_at` | `timestamptz` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `supplier_id` &rarr; `suppliers(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]

*Unique Constraints:*
- `purchase_orders_property_id_po_number_key` ON (`property_id, po_number`)

*Indexes (2):*
- `purchase_orders_pkey`
- `purchase_orders_property_id_po_number_key`

---

#### `purchase_order_items`

- **Purpose:** Itemized goods and contracted pricing on vendor purchase orders.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `purchase_order_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `purchase_orders(id)` (DEL: CASCADE) |
| `inventory_item_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `inventory_items(id)` (DEL: RESTRICT) |
| `description` | `text` | NULL | - | - |
| `ordered_quantity` | `numeric` | **NOT NULL** | - | - |
| `received_quantity` | `numeric` | NULL | `0` | - |
| `unit_cost` | `numeric` | **NOT NULL** | - | - |
| `tax_amount` | `numeric` | NULL | `0` | - |
| `discount_amount` | `numeric` | NULL | `0` | - |
| `line_total` | `numeric` | **NOT NULL** | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `inventory_item_id` &rarr; `inventory_items(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `purchase_order_id` &rarr; `purchase_orders(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (1):*
- `purchase_order_items_pkey`

---

#### `goods_receipts`

- **Purpose:** Log of received shipments delivered by suppliers to hotel inventory locations.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`goods_receipts_property_id_receipt_number_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `purchase_order_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `purchase_orders(id)` (DEL: CASCADE) |
| `receipt_number` | `text` | **NOT NULL** | - | **UQ** (`goods_receipts_property_id_receipt_number_key`) |
| `received_at` | `timestamptz` | NULL | `now()` | - |
| `received_by` | `uuid` | NULL | - | - |
| `notes` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `purchase_order_id` &rarr; `purchase_orders(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `goods_receipts_property_id_receipt_number_key` ON (`property_id, receipt_number`)

*Indexes (2):*
- `goods_receipts_pkey`
- `goods_receipts_property_id_receipt_number_key`

---

#### `goods_receipt_items`

- **Purpose:** Line items of physical inventory received against a purchase order delivery.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000019_create_inventory_and_suppliers.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `goods_receipt_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `goods_receipts(id)` (DEL: CASCADE) |
| `purchase_order_item_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `purchase_order_items(id)` (DEL: CASCADE) |
| `inventory_item_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `inventory_items(id)` (DEL: RESTRICT) |
| `location_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `inventory_locations(id)` (DEL: RESTRICT) |
| `received_quantity` | `numeric` | **NOT NULL** | - | - |
| `accepted_quantity` | `numeric` | **NOT NULL** | - | - |
| `rejected_quantity` | `numeric` | NULL | `0` | - |
| `unit_cost` | `numeric` | **NOT NULL** | - | - |
| `batch_id` | `uuid` | NULL | - | **FK** &rarr; `inventory_batches(id)` (DEL: SET NULL) |
| `created_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `batch_id` &rarr; `inventory_batches(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `goods_receipt_id` &rarr; `goods_receipts(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `inventory_item_id` &rarr; `inventory_items(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `location_id` &rarr; `inventory_locations(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `purchase_order_item_id` &rarr; `purchase_order_items(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (1):*
- `goods_receipt_items_pkey`

---

### Staff Operations, Shifts & Attendance

#### `staff_departments`

- **Purpose:** Operational departments within a hotel (Front Office, Housekeeping, F&B, Engineering).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000020_create_staff_and_expenses.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`staff_departments_property_id_name_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `name` | `text` | **NOT NULL** | - | **UQ** (`staff_departments_property_id_name_key`) |
| `description` | `text` | NULL | - | - |
| `department_code` | `text` | NULL | - | - |
| `is_active` | `bool` | NULL | `true` | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `staff_departments_property_id_name_key` ON (`property_id, name`)

*Indexes (2):*
- `staff_departments_pkey`
- `staff_departments_property_id_name_key`

---

#### `staff_members`

- **Purpose:** Employee HR records linking user profiles to departments, job titles, and reporting managers.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000020_create_staff_and_expenses.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`staff_members_property_id_employee_code_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `profile_id` | `uuid` | NULL | - | **FK** &rarr; `profiles(id)` (DEL: SET NULL) |
| `employee_code` | `text` | **NOT NULL** | - | **UQ** (`staff_members_property_id_employee_code_key`) |
| `first_name` | `text` | **NOT NULL** | - | - |
| `middle_name` | `text` | NULL | - | - |
| `last_name` | `text` | **NOT NULL** | - | - |
| `display_name` | `text` | NULL | - | - |
| `date_of_birth` | `date` | NULL | - | - |
| `gender` | `text` | NULL | - | - |
| `phone` | `text` | NULL | - | - |
| `email` | `text` | NULL | - | - |
| `address` | `text` | NULL | - | - |
| `emergency_contact_name` | `text` | NULL | - | - |
| `emergency_contact_phone` | `text` | NULL | - | - |
| `department_id` | `uuid` | NULL | - | **FK** &rarr; `staff_departments(id)` (DEL: SET NULL) |
| `designation` | `text` | NULL | - | - |
| `employment_type` | `text` | NULL | - | - |
| `employment_status` | `text` | NULL | `'ACTIVE'` | - |
| `joining_date` | `date` | NULL | - | - |
| `leaving_date` | `date` | NULL | - | - |
| `manager_staff_id` | `uuid` | NULL | - | **FK** &rarr; `staff_members(id)` (DEL: SET NULL) |
| `notes` | `text` | NULL | - | - |
| `is_active` | `bool` | NULL | `true` | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |

*Foreign Key References:*
- `department_id` &rarr; `staff_departments(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `manager_staff_id` &rarr; `staff_members(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `profile_id` &rarr; `profiles(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `staff_members_property_id_employee_code_key` ON (`property_id, employee_code`)

*Indexes (2):*
- `staff_members_pkey`
- `staff_members_property_id_employee_code_key`

---

#### `staff_shifts`

- **Purpose:** Master shift templates defining operational work shifts (Morning, Afternoon, Night Audit).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000020_create_staff_and_expenses.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `department_id` | `uuid` | NULL | - | **FK** &rarr; `staff_departments(id)` (DEL: CASCADE) |
| `name` | `text` | **NOT NULL** | - | - |
| `start_time` | `time` | **NOT NULL** | - | - |
| `end_time` | `time` | **NOT NULL** | - | - |
| `break_minutes` | `int4` | NULL | `0` | - |
| `is_overnight` | `bool` | NULL | `false` | - |
| `is_active` | `bool` | NULL | `true` | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `department_id` &rarr; `staff_departments(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (1):*
- `staff_shifts_pkey`

---

#### `staff_shift_assignments`

- **Purpose:** Rostered shift allocations assigning staff members to specific operational work schedules.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000020_create_staff_and_expenses.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`staff_shift_assignments_property_id_staff_id_shift_date_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `staff_id` | `uuid` | **NOT NULL** | - | **UQ** (`staff_shift_assignments_property_id_staff_id_shift_date_key`)<br>**FK** &rarr; `staff_members(id)` (DEL: CASCADE) |
| `shift_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `staff_shifts(id)` (DEL: CASCADE) |
| `shift_date` | `date` | **NOT NULL** | - | **UQ** (`staff_shift_assignments_property_id_staff_id_shift_date_key`) |
| `status` | `text` | NULL | `'ASSIGNED'` | - |
| `notes` | `text` | NULL | - | - |
| `created_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `shift_id` &rarr; `staff_shifts(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `staff_id` &rarr; `staff_members(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `staff_shift_assignments_property_id_staff_id_shift_date_key` ON (`property_id, staff_id, shift_date`)

*Indexes (2):*
- `staff_shift_assignments_pkey`
- `staff_shift_assignments_property_id_staff_id_shift_date_key`

---

#### `staff_attendance`

- **Purpose:** Daily clock-in and clock-out logs recording hotel staff shifts and working hours.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000020_create_staff_and_expenses.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`staff_attendance_property_id_staff_id_attendance_date_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `staff_id` | `uuid` | **NOT NULL** | - | **UQ** (`staff_attendance_property_id_staff_id_attendance_date_key`)<br>**FK** &rarr; `staff_members(id)` (DEL: CASCADE) |
| `attendance_date` | `date` | **NOT NULL** | - | **UQ** (`staff_attendance_property_id_staff_id_attendance_date_key`) |
| `check_in_at` | `timestamptz` | NULL | - | - |
| `check_out_at` | `timestamptz` | NULL | - | - |
| `status` | `text` | NULL | `'PRESENT'` | - |
| `source` | `text` | NULL | `'MANUAL'` | - |
| `notes` | `text` | NULL | - | - |
| `approved_by` | `uuid` | NULL | - | - |
| `approved_at` | `timestamptz` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `staff_id` &rarr; `staff_members(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `staff_attendance_property_id_staff_id_attendance_date_key` ON (`property_id, staff_id, attendance_date`)

*Indexes (3):*
- `idx_staff_attendance_property_date`
- `staff_attendance_pkey`
- `staff_attendance_property_id_staff_id_attendance_date_key`

---

#### `staff_leave_requests`

- **Purpose:** Employee leave applications, approvals, and balance deductions.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000020_create_staff_and_expenses.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `staff_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `staff_members(id)` (DEL: CASCADE) |
| `leave_type` | `text` | **NOT NULL** | - | - |
| `start_date` | `date` | **NOT NULL** | - | - |
| `end_date` | `date` | **NOT NULL** | - | - |
| `days` | `numeric` | **NOT NULL** | - | - |
| `reason` | `text` | NULL | - | - |
| `status` | `text` | NULL | `'PENDING'` | - |
| `approved_by` | `uuid` | NULL | - | - |
| `approved_at` | `timestamptz` | NULL | - | - |
| `rejection_reason` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `staff_id` &rarr; `staff_members(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (1):*
- `staff_leave_requests_pkey`

---

#### `staff_expenses`

- **Purpose:** Out-of-pocket operational expense reimbursement claims submitted by hotel employees.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000020_create_staff_and_expenses.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`staff_expenses_property_id_expense_number_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `staff_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `staff_members(id)` (DEL: CASCADE) |
| `expense_number` | `text` | **NOT NULL** | - | **UQ** (`staff_expenses_property_id_expense_number_key`) |
| `category_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `expense_categories(id)` (DEL: RESTRICT) |
| `expense_date` | `date` | **NOT NULL** | - | - |
| `amount` | `numeric` | **NOT NULL** | - | - |
| `currency` | `text` | NULL | `'INR'` | - |
| `merchant` | `text` | NULL | - | - |
| `description` | `text` | NULL | - | - |
| `status` | `text` | NULL | `'DRAFT'` | - |
| `submitted_at` | `timestamptz` | NULL | - | - |
| `approved_by` | `uuid` | NULL | - | - |
| `approved_at` | `timestamptz` | NULL | - | - |
| `rejected_at` | `timestamptz` | NULL | - | - |
| `rejection_reason` | `text` | NULL | - | - |
| `paid_at` | `timestamptz` | NULL | - | - |
| `notes` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `category_id` &rarr; `expense_categories(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `staff_id` &rarr; `staff_members(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `staff_expenses_property_id_expense_number_key` ON (`property_id, expense_number`)

*Indexes (2):*
- `staff_expenses_pkey`
- `staff_expenses_property_id_expense_number_key`

---

#### `staff_expense_receipts`

- **Purpose:** Uploaded receipt images and verification attachments for staff expense claims.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000020_create_staff_and_expenses.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `expense_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `staff_expenses(id)` (DEL: CASCADE) |
| `file_name` | `text` | **NOT NULL** | - | - |
| `storage_path` | `text` | **NOT NULL** | - | - |
| `mime_type` | `text` | NULL | - | - |
| `file_size` | `int8` | NULL | - | - |
| `uploaded_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `expense_id` &rarr; `staff_expenses(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (1):*
- `staff_expense_receipts_pkey`

---

### Operational Expenditures & Audit

#### `expense_categories`

- **Purpose:** Categorization of hotel operational overheads (Utilities, Repairs, Supplies, Payroll).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260925000020_create_staff_and_expenses.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`expense_categories_property_id_name_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `name` | `text` | **NOT NULL** | - | **UQ** (`expense_categories_property_id_name_key`) |
| `description` | `text` | NULL | - | - |
| `is_active` | `bool` | NULL | `true` | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `expense_categories_property_id_name_key` ON (`property_id, name`)

*Indexes (2):*
- `expense_categories_pkey`
- `expense_categories_property_id_name_key`

---

#### `expenses`

- **Purpose:** Recorded hotel operating expenditures, payment references, and vendor allocations.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260928000005_create_hotel_expenses_and_business_bi.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`expenses_property_id_expense_number_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `expense_number` | `text` | **NOT NULL** | - | **UQ** (`expenses_property_id_expense_number_key`) |
| `title` | `text` | **NOT NULL** | - | - |
| `category_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `expense_categories(id)` (DEL: RESTRICT) |
| `subcategory` | `text` | NULL | - | - |
| `amount` | `numeric` | **NOT NULL** | - | - |
| `currency` | `text` | NULL | `'INR'` | - |
| `expense_date` | `date` | **NOT NULL** | - | - |
| `payment_method` | `text` | **NOT NULL** | `'CASH'` | - |
| `vendor_id` | `uuid` | NULL | - | **FK** &rarr; `suppliers(id)` (DEL: SET NULL) |
| `vendor_name` | `text` | NULL | - | - |
| `department_id` | `uuid` | NULL | - | **FK** &rarr; `staff_departments(id)` (DEL: SET NULL) |
| `staff_id` | `uuid` | NULL | - | **FK** &rarr; `staff_members(id)` (DEL: SET NULL) |
| `invoice_number` | `text` | NULL | - | - |
| `reference_number` | `text` | NULL | - | - |
| `description` | `text` | NULL | - | - |
| `notes` | `text` | NULL | - | - |
| `status` | `text` | **NOT NULL** | `'RECORDED'` | - |
| `receipt_url` | `text` | NULL | - | - |
| `receipt_file_name` | `text` | NULL | - | - |
| `created_by` | `uuid` | NULL | - | - |
| `updated_by` | `uuid` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |
| `updated_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `category_id` &rarr; `expense_categories(id)` [ON UPDATE NO ACTION, ON DELETE RESTRICT]
- `department_id` &rarr; `staff_departments(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `staff_id` &rarr; `staff_members(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `vendor_id` &rarr; `suppliers(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]

*Unique Constraints:*
- `expenses_property_id_expense_number_key` ON (`property_id, expense_number`)

*Indexes (7):*
- `expenses_pkey`
- `expenses_property_id_expense_number_key`
- `idx_expenses_prop_cat`
- `idx_expenses_prop_date`
- `idx_expenses_prop_dept`
- `idx_expenses_prop_status`
- `idx_expenses_prop_vendor`

---

#### `expense_audit_logs`

- **Purpose:** Immutable audit trail of hotel operating expenditure changes and approvals.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260928000005_create_hotel_expenses_and_business_bi.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `expense_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `expenses(id)` (DEL: CASCADE) |
| `action` | `text` | **NOT NULL** | - | - |
| `performed_by` | `uuid` | NULL | - | - |
| `performed_by_name` | `text` | NULL | - | - |
| `details` | `jsonb` | NULL | `'{}'` | - |
| `notes` | `text` | NULL | - | - |
| `created_at` | `timestamptz` | NULL | `now()` | - |

*Foreign Key References:*
- `expense_id` &rarr; `expenses(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (2):*
- `expense_audit_logs_pkey`
- `idx_expense_audit_logs_exp`

---

### System Notifications & Channel Integrations

#### `notifications`

- **Purpose:** Internal operational and system alerts dispatched to hotel staff members.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260926000001_phase21_notifications_integrations_booking.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `organization_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `organizations(id)` (DEL: CASCADE) |
| `user_id` | `uuid` | **NOT NULL** | - | - |
| `category` | `varchar` | **NOT NULL** | - | - |
| `event_type` | `varchar` | **NOT NULL** | - | - |
| `channel` | `varchar` | **NOT NULL** | `'IN_APP'` | - |
| `title` | `varchar` | **NOT NULL** | - | - |
| `message` | `text` | **NOT NULL** | - | - |
| `metadata` | `jsonb` | NULL | `'{}'` | - |
| `is_read` | `bool` | **NOT NULL** | `false` | - |
| `read_at` | `timestamptz` | NULL | - | - |
| `status` | `varchar` | **NOT NULL** | `'SENT'` | - |
| `retry_count` | `int4` | **NOT NULL** | `0` | - |
| `error_message` | `text` | NULL | - | - |
| `idempotency_key` | `varchar` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `organization_id` &rarr; `organizations(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Indexes (6):*
- `idx_notifications_idempotency`
- `idx_notifications_property_category`
- `idx_notifications_status_retries`
- `idx_notifications_user_property_read`
- `idx_notifications_user_unread`
- `notifications_pkey`

---

#### `notification_preferences`

- **Purpose:** Staff notification delivery preferences (Sound buzzer, email alerts, in-app badges).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260926000001_phase21_notifications_integrations_booking.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `user_id` | `uuid` | **NOT NULL** | - | **UQ** (`notification_preferences_user_id_property_id_key`) |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`notification_preferences_user_id_property_id_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `email_enabled` | `bool` | **NOT NULL** | `true` | - |
| `sms_enabled` | `bool` | **NOT NULL** | `false` | - |
| `whatsapp_enabled` | `bool` | **NOT NULL** | `false` | - |
| `in_app_enabled` | `bool` | **NOT NULL** | `true` | - |
| `category_preferences` | `jsonb` | **NOT NULL** | `'{"STAFF": true, "SYSTEM": true, "BOOKINGS": true, "PAYMENTS": true, "INVENTORY": true, "RESTAURANT": true, "MAINTENANCE": true, "HOUSEKEEPING": true, "GUEST_SERVICES": true}'` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `notification_preferences_user_id_property_id_key` ON (`user_id, property_id`)

*Indexes (2):*
- `notification_preferences_pkey`
- `notification_preferences_user_id_property_id_key`

---

#### `property_integrations`

- **Purpose:** Third-party vendor integration configurations (Payment gateways, SMS, PBX).
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260926000001_phase21_notifications_integrations_booking.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`property_integrations_property_id_provider_id_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `provider_id` | `varchar` | **NOT NULL** | - | **UQ** (`property_integrations_property_id_provider_id_key`) |
| `provider_type` | `varchar` | **NOT NULL** | - | - |
| `name` | `varchar` | **NOT NULL** | - | - |
| `is_enabled` | `bool` | **NOT NULL** | `false` | - |
| `is_configured` | `bool` | **NOT NULL** | `false` | - |
| `config` | `jsonb` | **NOT NULL** | `'{}'` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `property_integrations_property_id_provider_id_key` ON (`property_id, provider_id`)

*Indexes (2):*
- `property_integrations_pkey`
- `property_integrations_property_id_provider_id_key`

---

#### `property_online_booking_settings`

- **Purpose:** Settings for direct online reservations and deposit requirements.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20260926000001_phase21_notifications_integrations_booking.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`property_online_booking_settings_property_id_key`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `is_enabled` | `bool` | **NOT NULL** | `true` | - |
| `booking_slug` | `varchar` | **NOT NULL** | - | **UQ** (`property_online_booking_settings_booking_slug_key`) |
| `public_hotel_name` | `varchar` | **NOT NULL** | - | - |
| `public_description` | `text` | NULL | - | - |
| `public_phone` | `varchar` | NULL | - | - |
| `public_email` | `varchar` | NULL | - | - |
| `public_address` | `text` | NULL | - | - |
| `amenities` | `_text` | NULL | `ARRAY[][]` | - |
| `booking_terms` | `text` | NULL | - | - |
| `cancellation_policy` | `text` | NULL | - | - |
| `max_booking_window_days` | `int4` | **NOT NULL** | `365` | - |
| `min_lead_time_hours` | `int4` | **NOT NULL** | `0` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `property_online_booking_settings_booking_slug_key` ON (`booking_slug`)
- `property_online_booking_settings_property_id_key` ON (`property_id`)

*Indexes (4):*
- `idx_online_booking_slug`
- `property_online_booking_settings_booking_slug_key`
- `property_online_booking_settings_pkey`
- `property_online_booking_settings_property_id_key`

---

#### `aiosell_property_configs`

- **Purpose:** Stores hotel-level Aiosell Channel Manager API credentials, credentials status, and sync timestamps.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20261001000001_create_aiosell_channel_manager.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_aiosell_property_id`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `hotel_code` | `varchar` | **NOT NULL** | - | **UQ** (`uq_aiosell_hotel_code`) |
| `partner_id` | `varchar` | **NOT NULL** | `'sample-pms'` | - |
| `api_username` | `varchar` | **NOT NULL** | `'aiosell'` | - |
| `api_password` | `varchar` | **NOT NULL** | `'[REDACTED_PASSWORD]'` | - |
| `webhook_secret` | `varchar` | NULL | - | - |
| `is_active` | `bool` | **NOT NULL** | `true` | - |
| `auto_assign_room` | `bool` | **NOT NULL** | `true` | - |
| `last_inventory_push_at` | `timestamptz` | NULL | - | - |
| `last_rates_push_at` | `timestamptz` | NULL | - | - |
| `last_sync_at` | `timestamptz` | NULL | - | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_aiosell_hotel_code` ON (`hotel_code`)
- `uq_aiosell_property_id` ON (`property_id`)

*Indexes (5):*
- `aiosell_property_configs_pkey`
- `idx_aiosell_property_configs_hotel_code`
- `idx_aiosell_property_configs_property_id`
- `uq_aiosell_hotel_code`
- `uq_aiosell_property_id`

---

#### `aiosell_room_mappings`

- **Purpose:** Maps Aiosell OTA room codes and rate plan codes to PMS room type UUIDs.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20261001000001_create_aiosell_channel_manager.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `property_id` | `uuid` | **NOT NULL** | - | **UQ** (`uq_aiosell_room_mapping`)<br>**FK** &rarr; `properties(id)` (DEL: CASCADE) |
| `aiosell_room_code` | `varchar` | **NOT NULL** | - | **UQ** (`uq_aiosell_room_mapping`) |
| `aiosell_room_name` | `varchar` | NULL | - | - |
| `room_type_id` | `uuid` | **NOT NULL** | - | **FK** &rarr; `room_types(id)` (DEL: CASCADE) |
| `aiosell_rateplan_code` | `varchar` | **NOT NULL** | `'default'` | **UQ** (`uq_aiosell_room_mapping`) |
| `aiosell_rateplan_name` | `varchar` | NULL | - | - |
| `is_active` | `bool` | **NOT NULL** | `true` | - |
| `created_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `updated_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]
- `room_type_id` &rarr; `room_types(id)` [ON UPDATE NO ACTION, ON DELETE CASCADE]

*Unique Constraints:*
- `uq_aiosell_room_mapping` ON (`property_id, aiosell_room_code, aiosell_rateplan_code`)

*Indexes (4):*
- `aiosell_room_mappings_pkey`
- `idx_aiosell_room_mappings_codes`
- `idx_aiosell_room_mappings_property`
- `uq_aiosell_room_mapping`

---

#### `aiosell_webhook_events`

- **Purpose:** Audit log storing raw JSON payloads of incoming Aiosell OTA webhook reservations, modifications, and cancellations with idempotency.
- **Primary Key:** `id`
- **Multi-Tenant Property Scoped:** **YES** (`property_id`)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `20261001000001_create_aiosell_channel_manager.sql`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `uuid` | **NOT NULL** | `gen_random_uuid()` | **PK** |
| `hotel_code` | `varchar` | **NOT NULL** | - | - |
| `property_id` | `uuid` | NULL | - | **FK** &rarr; `properties(id)` (DEL: SET NULL) |
| `action` | `varchar` | **NOT NULL** | - | - |
| `channel` | `varchar` | NULL | - | - |
| `booking_id` | `varchar` | NULL | - | - |
| `cm_booking_id` | `varchar` | NULL | - | - |
| `payload` | `jsonb` | **NOT NULL** | - | - |
| `processing_status` | `varchar` | **NOT NULL** | `'PENDING'` | - |
| `reservation_id` | `uuid` | NULL | - | **FK** &rarr; `reservations(id)` (DEL: SET NULL) |
| `error_message` | `text` | NULL | - | - |
| `received_at` | `timestamptz` | **NOT NULL** | `now()` | - |
| `processed_at` | `timestamptz` | NULL | - | - |

*Foreign Key References:*
- `property_id` &rarr; `properties(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]
- `reservation_id` &rarr; `reservations(id)` [ON UPDATE NO ACTION, ON DELETE SET NULL]

*Indexes (5):*
- `aiosell_webhook_events_pkey`
- `idx_aiosell_events_booking_id`
- `idx_aiosell_events_hotel_code`
- `idx_aiosell_events_received_at`
- `idx_aiosell_events_status`

---

#### `_schema_migrations`

- **Purpose:** Tracks applied database schema migrations and execution timestamps.
- **Primary Key:** `version`
- **Multi-Tenant Property Scoped:** **NO** (Global / Indirect)
- **Row Level Security (RLS):** ENABLED
- **Source Migration:** `Supabase System / Pre-existing`

| Column | Data Type | Nullable | Default | Constraints / References |
| :--- | :--- | :---: | :--- | :--- |
| `version` | `varchar` | **NOT NULL** | - | **PK** |
| `applied_at` | `timestamptz` | **NOT NULL** | `now()` | - |

*Indexes (1):*
- `_schema_migrations_pkey`

---

## 2. Entity Relationships

This section breaks down the 12 core relational junctions governing the StayHub data model, followed by a complete Mermaid Entity-Relationship diagram.

### 2.1 Detailed Relationship Analysis

#### 1. Properties and Users
- **Junction Entity:** `property_memberships`
- **Relational Path:** `properties.id <- (1:N) - property_memberships.property_id` and `property_memberships.user_id - (N:1) -> profiles.auth_user_id / auth.users.id`.
- **Role Scoping:** Each membership joins to `roles.id` via `role_id`.
- **Cardinality:** Many-to-Many (`N:M`).
- **Access Rule:** An owner profile (`HOTEL_OWNER`) holds multiple active `property_memberships` across all city properties. Individual staff members (Front Desk, Housekeeping, Chef) strictly hold exactly **one** membership record, establishing an impenetrable operational barrier between properties.

#### 2. Properties and Rooms
- **Relational Path:** `properties.id <- (1:N) - rooms.property_id`.
- **Cardinality:** One-to-Many (`1:N`).
- **Integrity Rule:** Rooms belong permanently to a single physical hotel. The composite unique constraint `uq_property_room_number (property_id, room_number)` enforces room number uniqueness per property (e.g., Room 101 can exist in both Goa and Mumbai simultaneously without conflict).

#### 3. Room Types and Rooms
- **Relational Path:** `room_types.id <- (1:N) - rooms.room_type_id`.
- **Cardinality:** One-to-Many (`1:N`).
- **Operational Logic:** `room_types` defines category-level properties (base tariff, max adults/children, bed configuration, base amenities). Individual physical `rooms` reference their category while tracking dynamic physical state (`floor_id`, `housekeeping_status`, `availability_status`).

#### 4. Reservations and Guests
- **Relational Path:** `guests.id <- (1:N) - reservations.primary_guest_id`.
- **Cardinality:** One-to-Many (`1:N`).
- **CRM Persistence:** Guest profiles are retained across stays. When an OTA webhook arrives, the guest profile is matched by email/phone or created anew, preserving guest history and lifetime spend across the entire brand.

#### 5. Reservations and Rooms
- **Relational Path (Decoupled Allocation Engine):**
  `reservations.id <- (1:N) - reservation_rooms.reservation_id`
  `reservation_rooms.room_id - (N:1) -> rooms.id`
  `reservation_rooms.id <- (1:1) - stays.reservation_room_id`
- **Cardinality:** `reservations` 1:N `reservation_rooms` N:1 `rooms`.
- **Operational Logic:** Allows group bookings (multiple rooms under one confirmation number). At booking time, `reservation_rooms.room_type_id` holds the inventory block; upon physical arrival at Front Desk, a specific physical `room_id` is assigned and a `stays` record is activated.

#### 6. Reservations and Folios
- **Relational Path:** `reservations.id <- (1:1) - guest_folios.reservation_id`.
- **Cardinality:** One-to-One (`1:1`).
- **Financial Architecture:** Every booking automatically initializes a master billing ledger (`guest_folios`). All room charges, service taxes, dining tabs, and incidentals post to this folio.

#### 7. Folios and Payments
- **Relational Path:**
  `guest_folios.id <- (1:N) - folio_payments.folio_id`
  `guest_folios.id <- (1:N) - folio_refunds.folio_id`
  `guest_folios.id <- (1:N) - folio_charges.folio_id`
- **Cardinality:** One-to-Many (`1:N`).
- **Settlement Logic:** `guest_folios.balance_amount` is calculated as `total_charges - total_payments + total_refunds`. A zero balance is required before checkout and final tax invoice generation (`invoices`).

#### 8. Housekeeping and Rooms
- **Relational Path:** `rooms.id <- (1:N) - housekeeping_tasks.room_id <- (1:N) - housekeeping_inspections.housekeeping_task_id`.
- **Cardinality:** One-to-Many (`1:N`).
- **State Machine:** Triggers update `rooms.housekeeping_status` across: `DIRTY` &rarr; `IN_PROGRESS` &rarr; `CLEAN` &rarr; `INSPECTED`. Tasks are dispatched directly to staff (`assigned_to -> profiles.id`).

#### 9. Restaurant Orders and Room Reservations
- **Relational Path:**
  `restaurant_orders.stay_id - (N:1) -> stays.id`
  `restaurant_orders.room_id - (N:1) -> rooms.id`
  `restaurant_orders.id - (1:1 Polymorphic) -> folio_charges.source_id`
- **Cardinality:** One-to-Many (`1:N`).
- **In-Room Dining Logic:** When a guest charges food to their room ("Post to Room"), the order creates a corresponding `folio_charges` entry with `charge_type = 'RESTAURANT'` and `source_id = restaurant_orders.id`, immediately reflecting on the Front Desk checkout folio.

#### 10. Aiosell Configurations and Properties
- **Relational Path:** `properties.id <- (1:1) - aiosell_property_configs.property_id`.
- **Cardinality:** One-to-One (`1:1`).
- **Integrity Rule:** Enforced by unique constraints `uq_aiosell_property_id` and `uq_aiosell_hotel_code`. Stores Aiosell credentials, hotel code (`sandbox-pms`), partner ID (`sample-pms`), and sync timestamps.

#### 11. Aiosell Mappings and Room Types
- **Relational Path:** `room_types.id <- (1:N) - aiosell_room_mappings.room_type_id`.
- **Cardinality:** One-to-Many (`1:N`).
- **Translation Matrix:** Maps Aiosell OTA room codes (`executive`, `suite`) and rate plan codes (`ep`, `cp`) to internal PMS room type UUIDs for automated reservation intake.

#### 12. Aiosell Webhook Events and Reservations
- **Relational Path:** `aiosell_webhook_events.reservation_id - (N:1) -> reservations.id`.
- **Cardinality:** Many-to-One (`N:1`).
- **Audit & Idempotency:** Every raw OTA webhook payload is logged. Upon successful processing of a `book`, `modify`, or `cancel` payload, the generated or updated `reservation_id` is stamped onto the event record with `processing_status = 'PROCESSED'`.


### 2.2 Complete Mermaid ER Diagram

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ PROPERTIES : owns
    PROPERTIES ||--o{ PROPERTY_MEMBERSHIPS : assigns
    PROFILES ||--o{ PROPERTY_MEMBERSHIPS : holds
    ROLES ||--o{ PROPERTY_MEMBERSHIPS : defines

    PROPERTIES ||--o{ FLOORS : contains
    PROPERTIES ||--o{ ROOM_TYPES : defines
    PROPERTIES ||--o{ ROOMS : operates
    ROOM_TYPES ||--o{ ROOMS : classifies
    FLOORS ||--o{ ROOMS : locates

    PROPERTIES ||--o{ GUESTS : registers
    GUESTS ||--o{ RESERVATIONS : books
    PROPERTIES ||--o{ RESERVATIONS : manages
    RESERVATIONS ||--o{ RESERVATION_ROOMS : allocates
    ROOM_TYPES ||--o{ RESERVATION_ROOMS : reserves
    ROOMS ||--o{ RESERVATION_ROOMS : assigns

    RESERVATIONS ||--|| GUEST_FOLIOS : initializes
    RESERVATION_ROOMS ||--|| STAYS : checks_in
    STAYS ||--|| GUEST_FOLIOS : links
    GUEST_FOLIOS ||--o{ FOLIO_CHARGES : incurs
    GUEST_FOLIOS ||--o{ FOLIO_PAYMENTS : settles
    GUEST_FOLIOS ||--o{ FOLIO_REFUNDS : credits
    GUEST_FOLIOS ||--o{ INVOICES : generates

    ROOMS ||--o{ HOUSEKEEPING_TASKS : schedules
    HOUSEKEEPING_TASKS ||--o{ HOUSEKEEPING_INSPECTIONS : validates
    ROOMS ||--o{ MAINTENANCE_WORK_ORDERS : logs_fault

    PROPERTIES ||--o{ RESTAURANTS : operates
    RESTAURANTS ||--o{ RESTAURANT_AREAS : zones
    RESTAURANT_AREAS ||--o{ RESTAURANT_TABLES : places
    RESTAURANTS ||--o{ MENU_CATEGORIES : classifies
    MENU_CATEGORIES ||--o{ MENU_ITEMS : contains
    RESTAURANTS ||--o{ RESTAURANT_ORDERS : takes
    RESTAURANT_TABLES ||--o{ RESTAURANT_ORDERS : seats
    STAYS ||--o{ RESTAURANT_ORDERS : room_service
    RESTAURANT_ORDERS ||--o{ RESTAURANT_ORDER_ITEMS : contains
    MENU_ITEMS ||--o{ RESTAURANT_ORDER_ITEMS : orders
    RESTAURANT_ORDERS ||--o{ KITCHEN_TICKETS : fires
    KITCHEN_TICKETS ||--o{ KITCHEN_TICKET_ITEMS : cooks

    PROPERTIES ||--|| AIOSELL_PROPERTY_CONFIGS : configures
    PROPERTIES ||--o{ AIOSELL_ROOM_MAPPINGS : maps
    ROOM_TYPES ||--o{ AIOSELL_ROOM_MAPPINGS : associates
    PROPERTIES ||--o{ AIOSELL_WEBHOOK_EVENTS : receives
    RESERVATIONS ||--o{ AIOSELL_WEBHOOK_EVENTS : audits
```

## 3. Multi-Property Architecture & Tenancy Audit

### 3.1 Distribution of `property_id` Across Schema

- **Total Public Tables:** 81
- **Tables with Direct `property_id`:** 66 tables (**81.5%** of entire schema)
- **Tables without Direct `property_id`:** 15 tables (**18.5%** of entire schema)

### 3.2 Audit of Tables Without Direct `property_id`

Every table omitting `property_id` falls into one of two strictly governed architectural tiers:

| Table Name | Architecture Tier | Parent Entity & Indirect Property Link | Security & Data Isolation Enforcement |
| :--- | :--- | :--- | :--- |
| `organizations` | Platform Root | Root corporate tenancy level | Scoped to organization owner; owns `properties` |
| `properties` | Tenancy Boundary | Self (Represents the physical hotel) | Houses `organization_id`; primary tenant boundary |
| `profiles` | Global Identity | Bound 1:1 with `auth.users` | Global user identity; linked to hotels via `property_memberships` |
| `roles` | Global RBAC | System-wide reference table | Global role definitions (`HOTEL_OWNER`, `FRONT_DESK`, etc.) |
| `permissions` | Global RBAC | System-wide capability catalogue | Global permission keys (`reservations.create`, `billing.view`) |
| `role_default_permissions` | Global RBAC | Default role capability mappings | Global baseline authorization matrix |
| `_schema_migrations` | System Metadata | PostgreSQL migration tracking table | Admin-only migration ledger |
| `restaurant_areas` | Sub-Property F&B | `restaurant_id` &rarr; `restaurants.property_id` | Protected via parent `restaurants` RLS |
| `restaurant_tables` | Sub-Property F&B | `restaurant_area_id` &rarr; `restaurant_areas` &rarr; `restaurants.property_id` | Protected via parent `restaurants` RLS |
| `menu_categories` | Sub-Property F&B | `restaurant_id` &rarr; `restaurants.property_id` | Protected via parent `restaurants` RLS |
| `menu_items` | Sub-Property F&B | `restaurant_id` &rarr; `restaurants.property_id` | Protected via parent `restaurants` RLS |
| `kitchen_stations` | Sub-Property F&B | `restaurant_id` &rarr; `restaurants.property_id` | Protected via parent `restaurants` RLS |
| `menu_item_kitchen_stations` | Sub-Property F&B | `menu_item_id` &rarr; `menu_items` &rarr; `restaurants.property_id` | Junction table; inherited tenant boundary |
| `restaurant_order_items` | Transaction Line | `order_id` &rarr; `restaurant_orders.property_id` | Protected via parent `restaurant_orders` RLS |
| `kitchen_ticket_items` | Transaction Line | `kitchen_ticket_id` &rarr; `kitchen_tickets.property_id` | Protected via parent `kitchen_tickets` RLS |

### 3.3 Row Level Security (RLS) Implementation & Security Functions

All **81 public tables** have Row Level Security enabled (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`). Security is driven by PostgreSQL helper functions created in `20260925000002_create_rls_helpers.sql` and `20260929000001_create_granular_permission_schema.sql`:

1. **`user_belongs_to_property(user_uuid, prop_uuid)`:**
```sql
SELECT EXISTS (
  SELECT 1 FROM property_memberships
  WHERE user_id = user_uuid
    AND property_id = prop_uuid
    AND status = 'active'
);
```
Ensures staff can only query or mutate rows where `property_id` matches their active membership.

2. **`user_has_property_role(user_uuid, prop_uuid, allowed_roles[])`:**
```sql
SELECT EXISTS (
  SELECT 1 FROM property_memberships pm
  JOIN roles r ON pm.role_id = r.id
  WHERE pm.user_id = user_uuid
    AND pm.property_id = prop_uuid
    AND pm.status = 'active'
    AND r.code = ANY(allowed_roles)
);
```
Enforces granular role gating per property.

3. **`is_super_admin(user_uuid)`:**
Universal platform override for maintenance and platform-level support.

### 3.4 Cross-Property Access Controls (Owner vs. Staff Boundary)
- **Hotel Owner Rule:** The owner account (`koushikghosh6099@gmail.com`) holds active memberships with role `HOTEL_OWNER` across all 3 hotels. In the front-end, `useAuth()` maintains `currentProperty`. The owner can switch views at will, but every database query executed is explicitly scoped to the chosen `property_id`.
- **Local Staff Isolation Rule:** Staff members (e.g., Goa Front Desk, Mumbai Housekeeping) have **only one** record in `property_memberships`. Even if a staff member attempts to tamper with client-side state or inject a foreign `property_id`, PostgreSQL RLS policies reject the query with an empty result set or error.

## 4. Channel Manager Database (Aiosell Integration)

The Aiosell Channel Manager engine is backed by 3 dedicated tables established in migration `20261001000001_create_aiosell_channel_manager.sql`:

### 4.1 SQL Schema Definitions

#### `aiosell_property_configs`
```sql
CREATE TABLE aiosell_property_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    hotel_code VARCHAR(100) NOT NULL,
    partner_id VARCHAR(100) NOT NULL DEFAULT 'sample-pms',
    api_username VARCHAR(100) NOT NULL DEFAULT 'aiosell',
    api_password VARCHAR(255) NOT NULL DEFAULT '[REDACTED_PASSWORD]',
    webhook_secret VARCHAR(255),
    is_active BOOLEAN NOT NULL DEFAULT true,
    auto_assign_room BOOLEAN NOT NULL DEFAULT true,
    last_inventory_push_at TIMESTAMPTZ,
    last_rates_push_at TIMESTAMPTZ,
    last_sync_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_aiosell_property_id UNIQUE (property_id),
    CONSTRAINT uq_aiosell_hotel_code UNIQUE (hotel_code)
);
```

#### `aiosell_room_mappings`
```sql
CREATE TABLE aiosell_room_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    aiosell_room_code VARCHAR(100) NOT NULL,
    aiosell_room_name VARCHAR(150),
    room_type_id UUID NOT NULL REFERENCES room_types(id) ON DELETE CASCADE,
    aiosell_rateplan_code VARCHAR(100) NOT NULL DEFAULT 'default',
    aiosell_rateplan_name VARCHAR(150),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_aiosell_room_mapping UNIQUE (property_id, aiosell_room_code, aiosell_rateplan_code)
);
```

#### `aiosell_webhook_events`
```sql
CREATE TABLE aiosell_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hotel_code VARCHAR(100) NOT NULL,
    property_id UUID REFERENCES properties(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL,
    channel VARCHAR(100),
    booking_id VARCHAR(150),
    cm_booking_id VARCHAR(150),
    payload JSONB NOT NULL,
    processing_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    reservation_id UUID REFERENCES reservations(id) ON DELETE SET NULL,
    error_message TEXT,
    received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    processed_at TIMESTAMPTZ
);
```

### 4.2 Maintenance of Credentials, Mappings & History
1. **Credentials Management:** Stored per-property in `aiosell_property_configs`. Unique constraints prevent two hotels from claiming the same Aiosell hotel code.
2. **Room & Rate Plan Translation:** Handled by `aiosell_room_mappings`. Maps incoming OTA string codes (e.g., `executive`, `suite`) to internal PMS UUIDs.
3. **Webhook History & Idempotency:** `aiosell_webhook_events` stores all raw incoming payloads. Before inserting a reservation, `webhook-handler.ts` checks for existing `booking_id` events to prevent duplicate bookings if an OTA re-transmits a webhook.

## 5. Database Integrity, Constraints & Concurrency Audit

### 5.1 Missing Foreign Keys (Unconstrained Identifier Columns)
The extraction identified 11 columns named `*_id` that lack formal foreign key constraints:

| Table | Column | Data Type | Technical Analysis & Recommendation |
| :--- | :--- | :--- | :--- |
| `profiles` | `auth_user_id` | `uuid` | Points to `auth.users(id)`. Cross-schema FK omitted due to Supabase Auth decoupling. Recommended: Retain unconstrained or manage via auth webhook. |
| `property_memberships` | `user_id` | `uuid` | Points to `auth.users(id)`. Cross-schema reference. |
| `folio_charges` | `source_id` | `uuid` | **Polymorphic Reference** pointing to `restaurant_orders.id`, `laundry_orders.id`, etc. SQL cannot enforce FK on polymorphic IDs. |
| `inventory_stock_movements` | `reference_id` | `uuid` | **Polymorphic Reference** pointing to purchase orders, guest consumption, or transfers. |
| `housekeeping_inspections` | `inspector_id` | `uuid` | **Missing FK!** Should formally reference `profiles(id)` or `staff_members(id)`. |
| `notification_preferences` | `user_id` | `uuid` | References `auth.users(id)` across schemas. |
| `notifications` | `user_id` | `uuid` | References `auth.users(id)` across schemas. |
| `property_integrations` | `provider_id` | `varchar` | String identifier of provider (e.g. `aiosell`, `stripe`). Valid non-relational string. |
| `aiosell_property_configs` | `partner_id` | `varchar` | String partner slug assigned by Aiosell (`sample-pms`). Valid non-relational string. |
| `aiosell_webhook_events` | `booking_id` | `varchar` | External OTA booking reference code (e.g., `MMT-10293`). Valid non-relational string. |
| `aiosell_webhook_events` | `cm_booking_id` | `varchar` | External Channel Manager booking reference. Valid non-relational string. |

### 5.2 Cascade Deletion Risks (Financial & Audit Vulnerabilities)
The database contains **137 Foreign Keys** configured with `ON DELETE CASCADE`. While standard for transient child tables, several represent severe business risks:

1. **`properties.id` &rarr; Master Tables (`reservations`, `guest_folios`, `invoices`, `expenses`):**
   - **Risk:** Deleting or deactivating a property cascades and permanently erases all historical reservations, guest folios, payments, and statutory tax invoices!
   - **Architectural Recommendation:** Change to `ON DELETE RESTRICT` on `reservations`, `guest_folios`, `invoices`, and `expenses`. Hotel properties should be soft-deleted using `status = 'archived'`.

2. **`reservations.id` &rarr; `guest_folios.reservation_id`:**
   - **Risk:** Deleting a cancelled reservation cascades and deletes the guest folio, destroying the audit trail of any non-refundable deposits or cancellation fees collected!
   - **Architectural Recommendation:** Change to `ON DELETE RESTRICT` once charges are present.

3. **`room_types.id` &rarr; `aiosell_room_mappings.room_type_id`:**
   - Configured with `ON DELETE CASCADE`. If a room type is deleted, its OTA mapping disappears silently, causing incoming OTA bookings for that category to fail.

### 5.3 Missing Covering Indexes on Foreign Keys
In PostgreSQL, foreign keys do NOT automatically create indexes on the referencing table. **39 foreign keys** lack covering indexes, creating potential full-table scan bottlenecks during joins and cascading operations:

| Referencing Table | Foreign Key Column | Target Table | Performance Impact |
| :--- | :--- | :--- | :--- |
| `aiosell_webhook_events` | `reservation_id` | `reservations` | Slows webhook audit lookups by reservation |
| `invoice_items` | `folio_charge_id` | `folio_charges` | Slows invoice generation and reconciliation |
| `goods_receipts` | `purchase_order_id` | `purchase_orders` | Slows procurement goods tracking |
| `maintenance_schedules` | `asset_id` | `maintenance_assets` | Slows preventative maintenance lookups |
| `staff_members` | `profile_id` | `profiles` | Slows staff profile resolution during login |
| `folio_charges` | `guest_id` | `guests` | Slows guest CRM lifetime spend aggregations |
| `folio_payments` | `guest_id` | `guests` | Slows guest payment history lookups |

### 5.4 Concurrency & Race Condition Risks

1. **Double Booking Race Conditions:**
   - **Current State:** `reservation_rooms` allocates rooms using standard SQL `INSERT` / `UPDATE`.
   - **Vulnerability:** Under high concurrency (simultaneous OTA webhook booking + front desk walk-in check-in), two concurrent transactions can select the same available room before either commits.
   - **Architectural Fix:** Enforce PostgreSQL exclusion constraints using `EXCLUDE USING gist (room_id WITH =, date_range WITH &&)` or use explicit row-level locking (`SELECT ... FOR UPDATE`) in booking stored procedures.

2. **Folio Balance Concurrency:**
   - **Current State:** `guest_folios.balance_amount` is an accumulated scalar column updated by application code and triggers.
   - **Vulnerability:** Simultaneous charges (e.g., automated room night audit charge running at midnight while a minibar charge is posted) can cause lost-update anomalies if not locked.
   - **Architectural Fix:** Always calculate balances via atomic triggers or row locks (`SELECT balance_amount FROM guest_folios WHERE id = $1 FOR UPDATE`).

