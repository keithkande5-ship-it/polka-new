CREATE TABLE public.referral_bonus_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  friends_count integer NOT NULL CHECK (friends_count >= 5),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid,
  credited boolean NOT NULL DEFAULT false
);
GRANT SELECT ON public.referral_bonus_claims TO authenticated;
GRANT ALL ON public.referral_bonus_claims TO service_role;
ALTER TABLE public.referral_bonus_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users and staff can view referral bonus claims" ON public.referral_bonus_claims
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.request_withdrawal(p_amount numeric, p_fee numeric, p_phone text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prof public.profiles%ROWTYPE;
  v_id uuid;
  v_fee numeric;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  IF p_amount IS NULL OR p_amount <> trunc(p_amount) OR p_amount < 50 OR p_amount > 150000 THEN
    RAISE EXCEPTION 'Withdraw between KES 50 and KES 150,000';
  END IF;
  -- Keep this schedule aligned with the current live database rule; p_fee is client-supplied and is not trusted.
  v_fee := CASE
    WHEN p_amount < 500 THEN 16
    WHEN p_amount < 1000 THEN 22
    WHEN p_amount < 1500 THEN 28
    WHEN p_amount < 2500 THEN 33
    WHEN p_amount < 3500 THEN 40
    WHEN p_amount < 5000 THEN 45
    WHEN p_amount < 7500 THEN 55
    WHEN p_amount < 10000 THEN 60
    ELSE 70
  END;
  IF p_amount <= v_fee THEN RAISE EXCEPTION 'Withdrawal amount must exceed processing fees'; END IF;
  IF p_phone !~ '^254(7|1)[0-9]{8}$' THEN RAISE EXCEPTION 'Invalid M-Pesa number. Use 254XXXXXXXXX'; END IF;
  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile missing'; END IF;
  IF v_prof.frozen THEN RAISE EXCEPTION 'Account is frozen'; END IF;
  IF v_prof.balance < p_amount THEN RAISE EXCEPTION 'Insufficient balance'; END IF;
  UPDATE public.profiles SET balance = balance - p_amount WHERE id = v_uid;
  INSERT INTO public.cashier_transactions (user_id, type, amount, fee, net, phone, status, reference)
  VALUES (v_uid::text, 'withdrawal', p_amount, v_fee, p_amount - v_fee, p_phone, 'pending',
          'WD' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)))
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('success', true, 'id', v_id, 'fee', v_fee, 'net', p_amount - v_fee);
END $$;
REVOKE EXECUTE ON FUNCTION public.request_withdrawal(numeric,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(numeric,numeric,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.finalize_cashier(p_id uuid, p_status text, p_receipt text, p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t public.cashier_transactions%ROWTYPE;
  v_status text := upper(coalesce(p_status, ''));
  v_credit numeric;
BEGIN
  SELECT * INTO t FROM public.cashier_transactions WHERE id = p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('skipped', 'missing'); END IF;
  IF t.status IN ('completed','failed','rejected') THEN RETURN jsonb_build_object('skipped', 'final'); END IF;
  IF t.type = 'deposit' THEN
    IF v_status = 'SUCCESS' THEN
      v_credit := coalesce(t.net, t.amount);
      UPDATE public.profiles SET balance = balance + v_credit WHERE id = t.user_id::uuid;
      UPDATE public.cashier_transactions SET status = 'completed', mpesa_receipt = p_receipt, raw_payload = p_payload, updated_at = now() WHERE id = p_id;
      PERFORM public._vault_post('deposit', t.amount, coalesce(p_receipt, p_id::text));
      INSERT INTO public.notifications (user_id, kind, title, body)
      VALUES (t.user_id::uuid, 'mpesa', 'Deposit received', 'KES ' || v_credit || coalesce(' · ' || p_receipt, ''));
    ELSIF v_status IN ('FAILED','CANCELLED','REVERSED','EXPIRED') THEN
      UPDATE public.cashier_transactions SET status = 'failed', raw_payload = p_payload, updated_at = now() WHERE id = p_id;
    END IF;
  ELSIF t.type IN ('withdrawal','payout') THEN
    IF v_status = 'SUCCESS' THEN
      UPDATE public.cashier_transactions SET status = 'completed', mpesa_receipt = p_receipt, raw_payload = p_payload, updated_at = now() WHERE id = p_id;
      PERFORM public._vault_post('withdrawal', -t.amount, coalesce(p_receipt, p_id::text));
      INSERT INTO public.notifications (user_id, kind, title, body)
      VALUES (t.user_id::uuid, 'mpesa', 'Withdrawal sent', 'KES ' || coalesce(t.net, t.amount) || coalesce(' · ' || p_receipt, ''));
    ELSIF v_status IN ('FAILED','CANCELLED','REVERSED','EXPIRED') THEN
      UPDATE public.profiles SET balance = balance + t.amount WHERE id = t.user_id::uuid;
      UPDATE public.cashier_transactions SET status = 'failed', raw_payload = p_payload, updated_at = now() WHERE id = p_id;
      INSERT INTO public.notifications (user_id, kind, title, body)
      VALUES (t.user_id::uuid, 'mpesa', 'Withdrawal failed · refunded', 'KES ' || t.amount);
    END IF;
  ELSE
    RAISE EXCEPTION 'Unsupported cashier transaction type';
  END IF;
  RETURN jsonb_build_object('success', true);
END $$;
REVOKE EXECUTE ON FUNCTION public.finalize_cashier(uuid,text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_cashier(uuid,text,text,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.submit_referral_bonus_claim()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_handle text;
  v_count integer;
  v_claim public.referral_bonus_claims%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  SELECT handle INTO v_handle FROM public.profiles WHERE id = v_uid;
  IF v_handle IS NULL THEN RAISE EXCEPTION 'Profile missing'; END IF;
  SELECT count(DISTINCT friend.id)::integer INTO v_count
  FROM public.profiles friend
  WHERE friend.referred_by = v_handle
    AND EXISTS (
      SELECT 1 FROM public.positions position
      WHERE position.user_id = friend.id::text
        AND position.status IN ('open','won','lost')
    );
  IF v_count < 5 THEN RAISE EXCEPTION 'Five referred friends must trade before claiming'; END IF;
  SELECT * INTO v_claim FROM public.referral_bonus_claims WHERE user_id = v_uid FOR UPDATE;
  IF FOUND THEN
    IF v_claim.status <> 'rejected' THEN RAISE EXCEPTION 'A claim is already pending or approved'; END IF;
    UPDATE public.referral_bonus_claims
      SET friends_count = v_count, status = 'pending', submitted_at = now(), reviewed_at = NULL, reviewed_by = NULL, credited = false
      WHERE id = v_claim.id
      RETURNING * INTO v_claim;
  ELSE
    INSERT INTO public.referral_bonus_claims (user_id, friends_count, status, credited)
      VALUES (v_uid, v_count, 'pending', false)
      RETURNING * INTO v_claim;
  END IF;
  RETURN jsonb_build_object('id', v_claim.id, 'status', v_claim.status, 'friends_count', v_claim.friends_count, 'submitted_at', v_claim.submitted_at);
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_referral_bonus_claim() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_referral_bonus_claim() TO authenticated;

CREATE OR REPLACE FUNCTION public.review_referral_bonus_claim(p_id uuid, p_action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_claim public.referral_bonus_claims%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid()) THEN RAISE EXCEPTION 'Staff only'; END IF;
  IF p_action NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Invalid review action'; END IF;
  SELECT * INTO v_claim FROM public.referral_bonus_claims WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR v_claim.status <> 'pending' THEN RAISE EXCEPTION 'Claim is not pending'; END IF;
  IF p_action = 'approved' THEN
    UPDATE public.profiles SET balance = balance + 500 WHERE id = v_claim.user_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Profile missing'; END IF;
  END IF;
  UPDATE public.referral_bonus_claims
    SET status = p_action, reviewed_at = now(), reviewed_by = auth.uid(), credited = (p_action = 'approved')
    WHERE id = p_id;
  RETURN jsonb_build_object('success', true, 'status', p_action, 'credited', p_action = 'approved');
END $$;
REVOKE EXECUTE ON FUNCTION public.review_referral_bonus_claim(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_referral_bonus_claim(uuid,text) TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'referral_bonus_claims'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.referral_bonus_claims;
  END IF;
END $$;