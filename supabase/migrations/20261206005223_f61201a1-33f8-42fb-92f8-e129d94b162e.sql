ALTER TABLE public.markets
  ADD COLUMN IF NOT EXISTS embed_url text,
  ADD COLUMN IF NOT EXISTS embed_title text,
  ADD COLUMN IF NOT EXISTS embed_button_text text,
  ADD COLUMN IF NOT EXISTS embed_icon text;

DROP POLICY IF EXISTS "Public read settings" ON public.site_settings;
CREATE POLICY "Public read settings" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (
    is_public IS TRUE
    AND key = ANY (ARRAY['site_alert','community_links','site_links','global_notice','banner_notice','market_toggles','how_it_works','promo_banners','derby_banners']::text[])
  );