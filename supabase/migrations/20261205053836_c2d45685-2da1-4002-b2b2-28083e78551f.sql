ALTER TABLE public.markets ADD COLUMN IF NOT EXISTS social jsonb;

CREATE TABLE public.social_metric_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  market_id text NOT NULL REFERENCES public.markets(id) ON DELETE CASCADE,
  metric_value numeric NOT NULL,
  captured_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.social_metric_snapshots TO anon;
GRANT SELECT, INSERT ON public.social_metric_snapshots TO authenticated;
GRANT ALL ON public.social_metric_snapshots TO service_role;
ALTER TABLE public.social_metric_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can view snapshots for visible social markets"
  ON public.social_metric_snapshots FOR SELECT TO anon, authenticated
  USING (EXISTS (
    SELECT 1 FROM public.markets m
    WHERE m.id = social_metric_snapshots.market_id
      AND m.is_public IS TRUE
      AND m.state IN ('open', 'closed', 'proposed', 'settled')
      AND m.social IS NOT NULL
  ));
CREATE POLICY "Staff can create initial social snapshots"
  ON public.social_metric_snapshots FOR INSERT TO authenticated
  WITH CHECK (public.is_staff(auth.uid()));
CREATE INDEX social_metric_snapshots_market_time_idx
  ON public.social_metric_snapshots (market_id, captured_at DESC);

CREATE OR REPLACE FUNCTION public.claim_social_metric_sync(p_market_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_market public.markets%ROWTYPE;
  v_social jsonb;
  v_sync_count integer := 0;
  v_last_fetched timestamptz;
  v_lock_until timestamptz;
  v_retry_after timestamptz;
  v_now timestamptz := clock_timestamp();
  v_delay interval;
BEGIN
  IF p_market_id IS NULL OR length(p_market_id) < 1 OR length(p_market_id) > 200 THEN
    RETURN jsonb_build_object('status', 'invalid_market');
  END IF;
  SELECT * INTO v_market FROM public.markets
   WHERE id = p_market_id AND is_public IS TRUE
   FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'unavailable'); END IF;
  IF v_market.state <> 'open' OR v_market.resolved IS TRUE
     OR (v_market.closes_at IS NOT NULL AND v_market.closes_at <= v_now) THEN
    RETURN jsonb_build_object('status', 'closed');
  END IF;
  v_social := v_market.social;
  IF jsonb_typeof(v_social) <> 'object'
     OR coalesce(v_social->>'platform', '') NOT IN ('youtube', 'tiktok', 'x', 'instagram')
     OR coalesce(v_social->>'metric', '') = ''
     OR coalesce(v_social->>'sourceUrl', '') !~ '^https://'
     OR coalesce(v_social->>'target', '') !~ '^[0-9]+(\\.[0-9]+)?$' THEN
    RETURN jsonb_build_object('status', 'not_social');
  END IF;
  IF coalesce(v_social->>'syncCount', '') ~ '^[0-9]+$' THEN
    v_sync_count := (v_social->>'syncCount')::integer;
  END IF;
  BEGIN v_last_fetched := nullif(v_social->>'lastFetchedAt', '')::timestamptz;
  EXCEPTION WHEN others THEN v_last_fetched := NULL; END;
  v_last_fetched := coalesce(v_last_fetched, v_market.created_at);
  BEGIN v_lock_until := nullif(v_social->>'syncLockUntil', '')::timestamptz;
  EXCEPTION WHEN others THEN v_lock_until := NULL; END;
  BEGIN v_retry_after := nullif(v_social->>'syncRetryAfter', '')::timestamptz;
  EXCEPTION WHEN others THEN v_retry_after := NULL; END;
  IF v_lock_until > v_now THEN
    RETURN jsonb_build_object('status', 'busy', 'social', v_social, 'retryAt', v_lock_until);
  END IF;
  IF v_retry_after > v_now THEN
    RETURN jsonb_build_object('status', 'cooldown', 'social', v_social, 'retryAt', v_retry_after);
  END IF;
  v_delay := CASE WHEN v_sync_count = 0 THEN interval '1 hour' ELSE interval '2 hours' END;
  IF v_last_fetched + v_delay > v_now THEN
    RETURN jsonb_build_object('status', 'cooldown', 'social', v_social, 'retryAt', v_last_fetched + v_delay);
  END IF;
  v_social := jsonb_set(v_social, '{syncLockUntil}', to_jsonb((v_now + interval '5 minutes')::text), true);
  UPDATE public.markets SET social = v_social WHERE id = p_market_id;
  RETURN jsonb_build_object('status', 'claimed', 'social', v_social, 'closesAt', v_market.closes_at);
END;
$$;
REVOKE ALL ON FUNCTION public.claim_social_metric_sync(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_social_metric_sync(text) TO service_role;

CREATE OR REPLACE FUNCTION public.complete_social_metric_sync(
  p_market_id text,
  p_metric_value numeric,
  p_probability_yes numeric,
  p_error_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_market public.markets%ROWTYPE;
  v_social jsonb;
  v_sync_count integer := 0;
  v_now timestamptz := clock_timestamp();
  v_outcomes jsonb;
BEGIN
  SELECT * INTO v_market FROM public.markets WHERE id = p_market_id FOR UPDATE;
  IF NOT FOUND OR v_market.social IS NULL THEN RETURN jsonb_build_object('status', 'unavailable'); END IF;
  v_social := v_market.social;
  IF p_metric_value IS NULL THEN
    v_social := v_social || jsonb_build_object(
      'syncLockUntil', NULL,
      'syncRetryAfter', (v_now + interval '30 minutes')::text,
      'syncErrorCode', coalesce(p_error_code, 'provider_unavailable')
    );
    UPDATE public.markets SET social = v_social WHERE id = p_market_id;
    RETURN jsonb_build_object('status', 'provider_unavailable', 'social', v_social);
  END IF;
  IF p_metric_value < 0 OR p_metric_value > 1000000000000000 THEN
    RAISE EXCEPTION 'Invalid social metric value';
  END IF;
  IF p_probability_yes IS NOT NULL AND (p_probability_yes < 0.02 OR p_probability_yes > 0.98) THEN
    RAISE EXCEPTION 'Invalid social market probability';
  END IF;
  IF coalesce(v_social->>'syncCount', '') ~ '^[0-9]+$' THEN
    v_sync_count := (v_social->>'syncCount')::integer;
  END IF;
  INSERT INTO public.social_metric_snapshots (market_id, metric_value, captured_at)
  VALUES (p_market_id, p_metric_value, v_now);
  v_social := v_social || jsonb_build_object(
    'current', p_metric_value,
    'lastFetchedAt', v_now::text,
    'syncCount', v_sync_count + 1,
    'syncLockUntil', NULL,
    'syncRetryAfter', NULL,
    'syncErrorCode', NULL
  );
  IF p_probability_yes IS NOT NULL AND jsonb_typeof(v_market.outcomes) = 'array'
     AND jsonb_array_length(v_market.outcomes) = 2 THEN
    SELECT jsonb_agg(
      CASE WHEN item.ordinality = 1
        THEN jsonb_set(item.value, '{prob}', to_jsonb(p_probability_yes), true)
        ELSE jsonb_set(item.value, '{prob}', to_jsonb(1 - p_probability_yes), true)
      END ORDER BY item.ordinality
    ) INTO v_outcomes
    FROM jsonb_array_elements(v_market.outcomes) WITH ORDINALITY AS item(value, ordinality);
    UPDATE public.markets SET social = v_social, outcomes = v_outcomes WHERE id = p_market_id;
  ELSE
    UPDATE public.markets SET social = v_social WHERE id = p_market_id;
  END IF;
  RETURN jsonb_build_object('status', 'updated', 'social', v_social, 'outcomes', coalesce(v_outcomes, v_market.outcomes));
END;
$$;
REVOKE ALL ON FUNCTION public.complete_social_metric_sync(text, numeric, numeric, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_social_metric_sync(text, numeric, numeric, text) TO service_role;

CREATE OR REPLACE FUNCTION public.guard_social_position_multiplier()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_market public.markets%ROWTYPE;
  v_selected jsonb;
  v_probability numeric;
  v_edge numeric := 8;
  v_pretrade_floor numeric;
  v_max_multiplier numeric;
BEGIN
  SELECT * INTO v_market FROM public.markets WHERE id = NEW.market_id;
  IF NOT FOUND OR v_market.social IS NULL THEN RETURN NEW; END IF;
  IF coalesce(v_market.social->>'houseEdgePct', '') ~ '^[0-9]+(\\.[0-9]+)?$' THEN
    v_edge := greatest(0, least(20, (v_market.social->>'houseEdgePct')::numeric));
  END IF;
  SELECT value INTO v_selected
    FROM jsonb_array_elements(v_market.outcomes) AS value
    WHERE value->>'label' = NEW.outcome
    LIMIT 1;
  IF v_selected IS NULL THEN RAISE EXCEPTION 'Unknown social market outcome'; END IF;
  v_probability := greatest(0.03, coalesce((v_selected->>'prob')::numeric, 0.5));
  -- place_order can shift an outcome by at most 12% before inserting the position.
  v_pretrade_floor := greatest(0.03, (v_probability - 0.12) / 0.88);
  v_max_multiplier := round((1 / v_pretrade_floor) * (1 - v_edge / 100), 2) + 0.02;
  IF NEW.mult > v_max_multiplier THEN
    RAISE EXCEPTION 'Social market price moved; refresh the quote';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_social_position_multiplier() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guard_social_position_multiplier() TO service_role;
DROP TRIGGER IF EXISTS guard_social_position_multiplier ON public.positions;
CREATE TRIGGER guard_social_position_multiplier
  BEFORE INSERT ON public.positions
  FOR EACH ROW EXECUTE FUNCTION public.guard_social_position_multiplier();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'markets') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.markets;
    END IF;
  END IF;
END $$;