# Lolwapa Manual Test Checklist

Use **Portals & QA controls** in the sidebar footer to toggle **Simulate empty workspace** and **Simulate API failures**, or jump directly into `/t/tok_thabo_1a` and `/v/vtok_kagiso_plumb`.

## 1. Empty States (Enable "Simulate empty workspace")
- [ ] **`/app` (Dashboard)**: Renders empty state *"Add your first property"* with single CTA routing to `/app/properties?new=1`.
- [ ] **`/app/properties`**: Renders empty state *"No properties yet"* with *"Add property"* CTA opening the creation modal.
- [ ] **`/app/properties/[id]` (invalid ID)**: Renders *"Property not found"* with *"Back to properties"* CTA.
- [ ] **`/app/tenants`**: Renders empty state *"No tenants yet — import a CSV or add one"* with *"Import CSV"* CTA.
- [ ] **`/app/rent`**: Renders empty state for selected month with idempotent *"Generate invoices for month"* CTA; switching to an empty status tab shows *"Show all invoices"* CTA.
- [ ] **`/app/tickets`**: Renders empty state *"No maintenance tickets yet"* with *"New ticket"* CTA; applying restrictive filters shows *"Clear filters"* CTA.
- [ ] **`/app/vendors`**: Renders empty state *"No vendors added yet"* with *"Add vendor"* CTA.
- [ ] **`/app/statements`**: Renders empty state for selected month with *"Generate statements"* CTA.
- [ ] **`/t/[token]` (Tenant Portal)**: Empty Receipts tab shows *"Pay rent now"* CTA; empty Maintenance tab shows *"Log an issue"* CTA.
- [ ] **`/v/[token]` (Vendor Portal)**: Vendor with zero active jobs shows *"No assigned tickets right now"* with *"Refresh work orders"* CTA.

## 2. Error States, Optimistic Rollback & Inline Validation (Enable "Simulate API failures")
- [ ] **Inline validation on blur**: Tab out of blank required fields (property name, invalid email, short phone, `<= 0` rent, end date before start date, invalid hex brand color) and verify error text explains what to do next.
- [ ] **`/app/properties/[id]`**: Edit unit rent/status → UI updates optimistically → API fails → reverts to prior unit values and displays rollback toast with **Retry**.
- [ ] **`/app/tenants` CSV Import**: Drop non-CSV file (verify inline error); load sample CSV with conflicts → verify duplicate phone, occupied unit, and unknown property rows highlight and allow per-row Skip / Overwrite / Import resolution.
- [ ] **`/app/rent`**: Record payment, send reminder, or waive invoice under error simulation → reverts invoice balance/status and shows rollback toast with **Retry**.
- [ ] **`/app/tickets`**: Drag card to new Kanban column, assign vendor, or add note under error simulation → reverts card column/vendor/timeline and shows rollback toast with **Retry**.
- [ ] **`/app/vendors`**: Edit vendor under error simulation → reverts row and shows rollback toast.
- [ ] **`/app/settings`**: Update brand color, reminder rules, SLA targets, or team roles under error simulation → reverts UI state and brand CSS variable cleanly.
- [ ] **`/t/invalid_token` & `/v/invalid_token`**: Show clean unavailable link message with guidance to request a fresh link.
- [ ] **`/t/[token]/paid` (missing `?ref=`)**: Shows *"Missing payment reference"* with CTA back to tenant portal.
- [ ] **`/t/[token]/paid?ref=...` (simulated failed Paynow)**: Polls `/public/rent/status`, settles on failure state with *"Try paying again"* and *"Return to portal"* CTAs.
- [ ] **`PhotoUpload`**: Attempt to upload a non-image file or >4 photos → verify clear inline error message and `< 1 MB` client-side compression badge on accepted photos.

## 3. Mobile 375px Behaviour Per Screen
- [ ] **Global ergonomics**: Body text is `>= 16px`, form inputs do not trigger iOS zoom, all buttons/tabs/checkboxes meet `>= 44px` tap target height, no horizontal page overflow.
- [ ] **`DashboardShell`**: Sidebar collapses into slide-over drawer triggered by 44px menu button; header remains compact (`56px`).
- [ ] **`/app`**: 4 StatCards stack 1-column cleanly; ageing table scrolls cleanly inside card; Needs attention items stack vertically without truncation clipping.
- [ ] **`/app/properties` & `/app/properties/[id]`**: Property and unit cards stack 1-column; per-unit Edit / Create lease / View tickets buttons wrap cleanly at 44px height.
- [ ] **`/app/tenants`**: Filters stack vertically; table scrolls horizontally within container; Tenant detail drawer fills 100% width with 44px close button.
- [ ] **`/app/rent`**: Month input and buttons wrap cleanly; Ageing header renders 2x2 grid; status tabs scroll horizontally; Record payment drawer fills viewport cleanly.
- [ ] **`/app/tickets`**: Desktop Kanban switches automatically to **grouped list with sticky headers** (`New`, `Triaged`, `Assigned`, `In progress`, `Resolved`, `Closed`) sticking below the `56px` top bar.
- [ ] **`/app/vendors`, `/app/statements`, `/app/settings`**: Tables scroll inside bordered cards; Settings underline tabs scroll horizontally without wrapping text onto two lines.

## 4. Both Public Portals
- [ ] **Tenant Portal (`/t/tok_thabo_1a`)**:
  - Header displays property, unit, tenant name, and org brand color/logo.
  - Balance card shows current due, next due, brand-colored **Pay now**, and **Already paid? Upload proof** modal.
  - **Pay now** initiates `POST /public/rent/initiate`, opens Paynow redirect modal, routes to `/t/tok_thabo_1a/paid?ref=...`, polls `/public/rent/status` with progress bar (no spinner), settles on Paid with downloadable receipt PDF, and reduces portal balance.
  - **Rent history** tab: clicking a paid row opens receipt view with PDF download.
  - **Receipts** tab: shows 15-minute pre-signed URL expiry and downloads PDF.
  - **Maintenance** tab: **Log an issue** compresses up to 4 photos `< 1 MB` each; ticket list shows status pills and expandable timeline history.
- [ ] **Vendor Portal (`/v/vtok_kagiso_plumb`)**:
  - Uses `PublicLinkShell` with org name and *"Assigned tickets"*.
  - Only displays tickets scoped to that vendor.
  - Shows unit, property, category, urgency chip, SLA timer, tenant description, and tappable photo grid lightbox.
  - **Accept**, **Decline** (with reason), **Mark in progress**, and **Mark resolved** (with completion note + optional cost) update optimistically and reflect immediately in the manager's `/app/tickets` Kanban and `/app/statements` maintenance spend.
