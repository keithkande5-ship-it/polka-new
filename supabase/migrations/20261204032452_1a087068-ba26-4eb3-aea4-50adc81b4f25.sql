DROP POLICY IF EXISTS "Public read settings" ON public.site_settings;
CREATE POLICY "Public read settings" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (
    is_public IS TRUE
    AND key = ANY (ARRAY['site_alert','community_links','site_links','global_notice','banner_notice','market_toggles','how_it_works','promo_banners']::text[])
  );

CREATE OR REPLACE FUNCTION public.save_promo_banners(p_value jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item jsonb;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Only staff accounts can manage promo banners.';
  END IF;
  IF jsonb_typeof(p_value) <> 'array' OR jsonb_array_length(p_value) > 4 THEN
    RAISE EXCEPTION 'Promo banners must be a list of up to four cards.';
  END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_value) LOOP
    IF jsonb_typeof(v_item) <> 'object'
      OR length(trim(coalesce(v_item->>'id', ''))) = 0
      OR length(trim(coalesce(v_item->>'title', ''))) = 0
      OR length(coalesce(v_item->>'title', '')) > 100
      OR length(coalesce(v_item->>'subtitle', '')) > 140
      OR length(trim(coalesce(v_item->>'cta', ''))) = 0
      OR length(coalesce(v_item->>'cta', '')) > 40
      OR length(trim(coalesce(v_item->>'href', ''))) = 0
      OR NOT (coalesce(v_item->>'href', '') ~ '^/([^/]|$)' OR coalesce(v_item->>'href', '') ~ '^https://')
      OR (coalesce(v_item->>'image', '') <> '' AND coalesce(v_item->>'image', '') !~ '^https://')
      OR coalesce(v_item->>'gradient', '') NOT IN ('ruby','cobalt','violet','teal')
      OR (v_item ? 'active' AND jsonb_typeof(v_item->'active') <> 'boolean')
    THEN
      RAISE EXCEPTION 'A promo card has invalid or incomplete fields.';
    END IF;
  END LOOP;
  INSERT INTO public.site_settings (key, value, is_public, updated_at)
  VALUES ('promo_banners', p_value, true, now())
  ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value, is_public = true, updated_at = now();
  RETURN jsonb_build_object('success', true, 'count', jsonb_array_length(p_value));
END;
$$;
REVOKE EXECUTE ON FUNCTION public.save_promo_banners(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_promo_banners(jsonb) TO authenticated;