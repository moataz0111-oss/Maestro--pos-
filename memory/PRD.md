# Maestro EGP — PRD (Feb 9, 2026)

## Critical Fix Added — Project Logo Auto-Fallback
**File**: `backend/routes/projects_routes.py:141-205` (`list_projects` endpoint)

Every call to `GET /projects` now:
1. Detects projects with missing `logo_url`
2. Reads tenant logo from 3 fallback sources (settings.restaurant → settings.system_info → tenants.logo_url)
3. Injects logo into response AND persists it to DB (idempotent)

Resolves user complaints:
- "لوجو المطعم لا يظهر على بطاقة المشروع" ✅ immediate on page load
- No need for user to re-save institution settings
- Works for all existing projects without manual intervention

## Also Added (prior commits in session)
- `super_admin_routes.py:987-1013`: Logo backfill on tier upgrade
- `server.py:9272-9324`: Logo backfill when saving institution settings
- `projects_routes.py:217-233`: Logo inheritance for new projects
- SuperAdmin.js dialog: Opens on actual tier (not always Customer)

## Deployment
Needs Save to Github → ~7 min deploy → logo appears automatically on next page refresh.

## Data Safety
Only fills NULL/empty logo_url. Existing logos preserved. Zero destructive ops.

## Credentials
See `/app/memory/test_credentials.md`

## 2026-06 — Projects: hard delete, full edit, per-project logo & branding
- DELETE /api/projects/{id}: permanent hard delete + cascade (all docs with project_id or its branch_ids, non-owner users; owners unlinked). Refuses last project. Audit log `project_hard_delete`.
- GET /api/projects hides legacy soft-deleted (deleted_at) projects. Removed org-logo auto-backfill into projects (list, create, restaurant settings save).
- POST /api/projects/{id}/logo: any image format (HEIC→JPG via pillow_heif, SVG sanitized).
- GET /api/projects/branding/current?branch_id|project_id (+X-Project-Id): project name/logo for enterprise tenants only.
- Receipts (POS invoices + Dashboard closing receipt) use project name/logo instead of org (Maestro system logo unchanged).
- WhatsApp: Maestro image kept; header line uses project resolved via project_id → branch → header → single project; no "مؤسسة" label.
- UI: ProjectsSettings full edit dialog + ProjectLogoUpload component + typed-name delete confirmation dialog.
- Tested: iteration_314 (backend 100%, frontend 100%).

## 2026-06 — Reports strict project isolation
- reports_routes router dependency `_set_project_scope` (query project_id / X-Project-Id / restricted user's project) + `_scope()` applied to all report queries (auto via `_apply_business_date_filter`), also smart_reports & GET /refunds. Branch is source of truth (docs with branch_id belong to the branch's project; docs without branch use project_id). Branch of another project → empty.
- GET /api/reports/projects-activity: per-project orders/sales for date range (restricted users see only their project).
- Reports UI refetches on project change; BranchContext resets branch to 'all' on project change; red dot for projects without data in dropdown + ProjectsActivityStrip chips when "كل المشاريع".
- Tested iteration_315 (backend 23/24 → products catalog leak fixed after; frontend 95%).
- Known pre-existing: profit-loss counts pending orders (53) vs sales (33) → "صافي الربح" can exceed sales. Not fixed (not requested).

## 2026-06 — Settings full project isolation (iterations 316-317 passed)
- Settings: SettingsProjectBar (global project select), ProjectFormSelect (required in add/edit category & product, add branch), ProjectBadge under "كل المشاريع", CopyCatalogDialog (POST /api/projects/{id}/copy-catalog; links to raw/manufactured/packaging stripped).
- Product dialog pickers (categories, manufactured, packaging) filtered by the product's project; other-project lists fetched on demand (ensureProjectLists).
- Backend: requested_project_id / project_branch_condition / delivery_commission_rate in routes/shared.py. Project-scoped GETs: categories (header too), products, manufactured-products (also fixed missing tenant filter = cross-tenant leak), raw-materials-new, packaging-materials, printers (by project branches). delivery_app_settings & tenant_invoice_settings per project with tenant fallback; order commission uses branch's project. Category move moves its products.
- /tenant/limits per project for enterprise tenants (fixed false "max branches reached").
- New projects no longer seed template categories; migration cleanup_empty_template_categories_v1 removes empty template categories.

## 2026-06 — Inventory / purchasing / manufacturing project isolation (iterations 318-319)
- routes/inventory_scope.py: ContextVar scope (set_inventory_scope dependency on inventory_system + suppliers routers) + _ScopedDB wrapper via get_db(): reads strict by project (branch collections also by project branches incl. to/from_branch_id), find_one & writes lenient (project or untagged), inserts auto-tagged, *_number counters tenant-global. Migration inventory_project_backfill_v1.
- server.py: purchase-invoices, purchase-suppliers, inventory-transfers, inventory-transactions, warehouse-purchase-requests scoped; duplicate packaging-requests/branch-packaging-inventory routes removed (inventory_system versions used).
- Projects API: POST /api/projects/inventory/move, POST /api/projects/inventory/transfer (logged in project_inventory_log + inventory_movements both sides), GET /api/projects/inventory/log.
- Frontend: PageProjectBar on WarehouseManufacturing, PurchasesPage, Purchasing, BranchOrders, InventoryReports, ExternalPurchasesReport, WarehouseTransfers, PriceIncreaseReport; InventoryProjectField in add dialogs (selecting project switches page scope); ProjectBadge on cards; MoveToProjectDialog; api.js guard blocks creates under "all" without project.
- Known minor: PriceIncreaseReport dark header contrast (pre-existing).

## 2026-06 — Transfer log, stock alerts, enterprise dashboard, admin welcome (iteration 320 + fixes)
- /project-transfers-log page (ProjectTransfersLog.jsx): filters project/date, direct print via hidden iframe (utils/printTransferLog.js). GET /api/projects/inventory/log?project_id&start_date&end_date.
- PriceIncreaseReport + PageProjectBar theme-aware (bg-background/text-foreground).
- routes/stock_alerts.py run_stock_alerts(tenant_id?) — in-app scheduler every 10 min (server startup, is_scheduler_worker): instant alert once per item until restocked (low_stock_alert_state, first run seeds silently via low_stock_seed) + daily summary ≥08:00 Baghdad (low_stock_daily_state). POST /api/projects/stock-alerts/run (owner, own tenant).
- notify_owner_multichannel recipients: + project_admin users of the project + project.owner_phone; managers of other projects excluded.
- Projects: owner_name/owner_phone fields; assign-admin sends WhatsApp welcome with credentials (whatsapp_sent/whatsapp_error).
- /api/enterprise/dashboard: branch-based attribution, purchases, inventory_value, net = revenue−expenses−purchases; EnterpriseDashboard.jsx charts (ProjectsComparisonChart, separate inventory chart), direct-load redirect fixed via ProjectContext.configLoaded. Entry: Settings → المشاريع → "لوحة المؤسسة".

## 2026-06 — Two limit systems
- Non-enterprise tenant: limits from client creation (tenant.max_branches / max_users), tenant-wide.
- Enterprise tenant: limits from enterprise activation (max_branches_per_project / max_users_per_project), per project. Applied in GET /tenant/limits, POST /branches, POST /users (new users get project_id from branch's project or selected project).


## 2026-06 — Enterprise buttons moved to Reports
- Removed 'لوحة المؤسسة' and 'سجل التحويلات' buttons from ProjectsSettings (header + project cards).
- Added them as tabs in Reports page (enterprise-enabled owner/admin/GM only); embedded mode hides back button and global report filters. Tested iteration_321 (100%).

## 2026-06 — Project colors + strict enterprise gating
- Project color: owner picks from 12-swatch palette or a custom color (projects.color, validated hex). Projects without a saved color get distinct automatic defaults (components/ProjectColor.jsx). Colors show on project cards, in selectors, in the enterprise dashboard and charts, and in the transfers log.
- Enterprise Dashboard / Transfers Log are shown only when tenant enterprise_enabled=true (ProjectContext.tenantEnterpriseActive). Backend require_tenant_enterprise guards /enterprise/dashboard and /projects/inventory/log. enterprise_owner no longer bypasses the flag. Tested iteration_322-324 (all pass).

## 2026-06: Per-project Settings (enterprise only)
- Users: project filter (GET /users by project_id/branch), project field on create/edit (validated against branch). Editing the branch syncs project_id.
- Customers are shared across projects; the filter shows customers who ordered from the selected project.
- Delivery companies are scoped to one project or to all (scope_project_id/original_project_id). The all-projects view shows one row per assignment; moving onto an existing assignment returns 409.
- Invoice, payment and call center settings are saved per project (tenant_id+project_id). The first read for the main project copies the old general settings (lazy upsert). General settings remain the runtime fallback. With "all projects" selected, the UI shows a ChooseProjectNotice.
- Security: password_vault removed from login and /auth/me responses.
- Non-enterprise tenants are unchanged (_enterprise_pid helper). Tested iteration_325-326.
- Rule from user: every future change must appear ONLY for enterprise-activated tenants.

## 2026-06: Printers per project (enterprise only)
- Printer create/edit has a project field (shown only in the all-projects view; otherwise the project selected in the bar is used). Branch list is filtered by project; backend validates branch↔project (400). Each row has a project badge. The agents monitor filters branches by project. Forms and branch filter reset when the project changes. Tested iteration_327-329.
- STANDING RULE (user): every past/future feature or fix must appear ONLY for enterprise-activated tenants; single-project tenants see no change. Apply automatically without asking.

## 2026-06: Tables, drivers and project manager isolation (enterprise only)
- Tables: project bar on /tables; project_id comes from the branch (validated). GET is filtered by project branches; project_admin guard on update/status/delete.
- Drivers (the live routes are routes/drivers_routes.py, server.py /drivers are shadowed): project_id from the branch; GET by project_id or legacy branch; PUT/DELETE tenant-scoped and guarded. Project bar and badge on /delivery.
- Project admin (role project_admin): get_current_user (server.py AND routes/shared.py) maps it to MANAGER + is_project_admin; /auth/me restores the role. RBAC middleware maps it to manager. They see their own project's settings tabs only (no projects/enterprise/system/inventory/audit tabs), and their project bar is locked. Creating users is forced to their project; they cannot create admin/GM roles. Guards via _project_admin_guard.
- Tested iteration_330-331 plus a manual curl for driver isolation.

## 2026-06: Shifts per project, project manager reports and daily summary (enterprise only)
- GET /shifts is now tenant-scoped (it previously had no tenant filter) and project-scoped via apply_project_scope (shared.py: project_id OR legacy docs on the project's branches, kept in $and). Cash closing reports use the same scope. The Reports cash tab refetches when the project changes.
- scoped_query_for_user is strict for project admins (uses _project_branch_ids injected in get_current_user).
- Owner toggles on the project card (ProjectsSettings): admin_reports_enabled (default OFF) and admin_daily_summary (default ON). These are owner-only on PUT. rbac_middleware blocks /api/reports/, /api/smart-reports/ and /api/break-even for a project_admin without the flag. Login and /me return project_reports_enabled, and AuthContext.hasPermission('reports') uses it.
- routes/project_daily_summary.py runs every 10 minutes (startup loop) and sends at 09:00 Baghdad time for yesterday's business_date via WhatsApp to project admins who have a phone. State in project_daily_summary_state is marked only on success. Manual send: POST /projects/{id}/daily-summary/test.
- Tested iteration_332. Fixes applied after it: cash tab dependencies, manual send ignores the toggle, retry on failure, dashboard/stats no longer gated.
- Contabo VPS 158.220.118.54: PHP is not installed (checked by the user), so the Oct 2026 PHP CVEs don't apply.

## 2026-06: Expenses per project, project admin toggles, weekly owner summary, cash diff alert (enterprise only)
- Expenses: GET uses apply_project_scope; POST project comes from the branch. Expenses page has a project bar, an 'all branches' option (enterprise default), and badges.
- Owner toggles per project: admin_inventory_enabled and admin_purchases_enabled (default OFF), plus cash_diff_alert_threshold (default 10000 IQD / 20 other; 0 disables). rbac_middleware _PA_GATES blocks paths for project_admin. Login and /me return project_permissions. Dashboard tiles and AuthContext follow the toggles.
- Weekly owner summary: run_owner_weekly_summaries runs Sunday 09:00 Baghdad time from closed shifts plus db.expenses per project, toggled by tenant.owner_weekly_summary. Endpoints: GET/PUT /projects/owner-weekly-summary and POST /projects/owner-weekly-summary/test (declared before /{project_id}).
- Cash diff alert: send_cash_diff_alert is hooked into POST /cash-register/close (the real UI flow) and /shifts/{id}/close. It sends WhatsApp to the project admin and logs to db.cash_diff_alerts.
- GET /raw-materials is project-scoped; POST sets project_id.
- Tested iteration_333-334.

## 2026-06: Printing delay, delivery order numbers, dine-in coupons
- Print delay root cause: print_queue had NO indexes and NO automatic cleanup. Each job keeps a ~100KB bitmap, and agents poll every 300ms per branch, so every poll scanned the whole collection, getting slower as jobs piled up. Fix: ensure_print_queue_indexes_and_cleanup() (startup and every 10 minutes) adds indexes and deletes done/failed jobs older than 2h and any job older than 2h. /complete unsets raw_data/order_data. Long-poll interval is 250ms.
- verify_print_agent accepts the key OR a real branch_id OR a claimed job_id (installed agents never send X-Print-Key → 403 risk if PRINT_AGENT_KEY is set in prod).
- Delivery company order number is unique per company only (POST /orders and /sync/orders). The receipt and kitchen ticket show 'رقم طلب الشركة' under the company name (receiptBitmap.js; POS buildPrintOrderData passes delivery_company_order_id).
- POS dine-in now has a customer/coupon input with suggestions (dine-in-customer-name).
- order-notifications 422 fixed (order_number int→str). sw-offline.js clone bug fixed (v40).
- ENV: the preview pod sometimes loses python packages and mongod (not supervised). Fix: pip install -r requirements.txt and run mongod --dbpath /data/db manually.
- Tested iteration_336.

## 2026-06: Fix — POS delivery orders showed the "طلب جديد وارد" popup
- Cause: after the 422 fix on POST /order-notifications, notifications from POS orders started saving with type new_order_cashier, the same type IncomingOrderCall uses for customer-app orders.
- Fix: POS cashier notifications are now type pos_order_cashier, source pos, is_read True. A startup migration re-tags old POS ones (id suffix _cashier). Customer-app notifications (uuid ids) are unchanged. Verified with curl.

## 2026-06: Promo videos (MaestroEGP)
- 4 videos of about 67s each (Iraqi and Egyptian, 9:16 and 16:9), made with fal Veo 3.1 fast (Universal Key) plus real app screenshots and a logo watermark/end card. Scripts are in /app/promo (gen.py, assemble.py, shots.py).
- Temporarily served from frontend/public/promo/*.mp4 (≈64MB). DELETE them after the user downloads, so they don't bloat the production build.
- Universal Key ran out of balance at clip 31/32. iq 9:16 scene 1 is a letterboxed copy of the 16:9 clip.

## 2026-12-18: Login after tenant/user edit + WhatsApp to new numbers (iteration_337)
- Root causes:
  - Login read `password_hash` first, while tenant/user edits only updated `password` → new password rejected. Login now prefers `password`, and all edits write both.
  - Settings user edit changed the password through reset-password; with 2FA ON that returns 202 (OTP), which was ignored. The edit now sends the password in PUT /users/{id}, and reset-password prompts for the OTP.
  - The welcome option overwrote the typed owner password with a temp one.
  - Email was case/space sensitive. Login now also accepts the username.
  - Changing subscription_end now updates expires_at too; login uses the later of the two (tenant_expiry).
  - Tenant name change now updates the slug (unique `-2` suffix, old slug kept in old_slugs; menu_slug untouched), owner username and name_en.
- WhatsApp:
  - A number without a country code was sent as +7… → `_phone_to_e164` and `whatsapp_free.normalize_phone` default to +964.
  - Baileys 6.7.16 → 7.2.4 (ESM, dynamic import), assertSessions(force=false), onWhatsApp jid used, history sync not disabled. This fixes `bad-request` for new contacts.
  - PhoneCountryInput now has a world country list and auto-fixes stored numbers without a code.
- Promo video v2 paused by user (clips2/ has 22/24 presenter clips; missing eg_16x9_6, eg_16x9_7; assemble2.py ready).
- 2026-12-18 (b): update_tenant now repairs a stale slug on ANY save. If the slug no longer matches the current latin name (tenants renamed before the fix), it is regenerated. The old slug is kept in old_slugs, and the owner username follows the new slug.
- Promo v3 (new concept: 3AM call → cracked concrete pillar → collapse → Maestro). Presenter images use the user's face swapped onto the same suit/studio (gen3.py IMG). Blocked on Universal Key balance; nothing generated yet.
