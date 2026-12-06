# Day 1: Core launch wiring
- [ ] Implement the requested consolidated pass: secure PalPluss withdrawals, production-backed admin operations where the existing schema supports them, expired-market locks, trade-driven P2P charts, and homepage promo placement.
- [ ] Respect the user’s credit constraint: minimize inspection to mapped files, apply focused changes in one batch, and report verification limits honestly.
- [ ] Verify the resulting build and central cashier/admin flows; clearly report any provider or database confirmation that cannot be exercised safely in preview.

## Selected security scan fixes
- [x] Bind cashier recipients to saved profile numbers; restrict role lookups and self-unfreezing.
- [ ] Isolate HTML embeds (awaiting confirmation because some widgets may lose features).
- [ ] Enforce server-verified Flash payouts (awaiting confirmation to pause Flash without a trusted quote source).
- [ ] Restrict market settlement to super-admins (awaiting permission-change confirmation).
- [ ] Enable leaked-password protection in the Supabase dashboard.
## Derby and market image fixes
- [ ] Replace the Derby card text/gradient treatment with a clean image-first carousel.
- [ ] Compress Derby and embed-icon images in the browser because public Storage is workspace-blocked; preserve transparency and cap the saved payload.
- [ ] Add market embed icon fields and show the icon beside live data.
