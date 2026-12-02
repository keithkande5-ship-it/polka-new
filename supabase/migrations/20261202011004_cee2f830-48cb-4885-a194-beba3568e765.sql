DROP FUNCTION public.submit_referral_bonus_claim();
DROP FUNCTION public.review_referral_bonus_claim(uuid,text);

CREATE OR REPLACE FUNCTION public.submit_referral_bonus_claim(p_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_handle text;
  v_count integer;
  v_claim public.referral_bonus_claims%ROWTYPE;
BEGIN
  IF p_user_id IS NULL THEN RAISE EXCEPTION 'User required'; END IF;
  SELECT handle INTO v_handle FROM public.profiles WHERE id = p_user_id;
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
  SELECT * INTO v_claim FROM public.referral_bonus_claims WHERE user_id = p_user_id FOR UPDATE;
  IF FOUND THEN
    IF v_claim.status <> 'rejected' THEN RAISE EXCEPTION 'A claim is already pending or approved'; END IF;
    UPDATE public.referral_bonus_claims
      SET friends_count = v_count, status = 'pending', submitted_at = now(), reviewed_at = NULL, reviewed_by = NULL, credited = false
      WHERE id = v_claim.id
      RETURNING * INTO v_claim;
  ELSE
    INSERT INTO public.referral_bonus_claims (user_id, friends_count, status, credited)
      VALUES (p_user_id, v_count, 'pending', false)
      RETURNING * INTO v_claim;
  END IF;
  RETURN jsonb_build_object('id', v_claim.id, 'status', v_claim.status, 'friends_count', v_claim.friends_count, 'submitted_at', v_claim.submitted_at);
END $$;
REVOKE EXECUTE ON FUNCTION public.submit_referral_bonus_claim(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_referral_bonus_claim(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.review_referral_bonus_claim(p_id uuid, p_action text, p_reviewer_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_claim public.referral_bonus_claims%ROWTYPE;
BEGIN
  IF p_reviewer_id IS NULL OR NOT public.is_staff(p_reviewer_id) THEN RAISE EXCEPTION 'Staff only'; END IF;
  IF p_action NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Invalid review action'; END IF;
  SELECT * INTO v_claim FROM public.referral_bonus_claims WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR v_claim.status <> 'pending' THEN RAISE EXCEPTION 'Claim is not pending'; END IF;
  IF p_action = 'approved' THEN
    UPDATE public.profiles SET balance = balance + 500 WHERE id = v_claim.user_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Profile missing'; END IF;
  END IF;
  UPDATE public.referral_bonus_claims
    SET status = p_action, reviewed_at = now(), reviewed_by = p_reviewer_id, credited = (p_action = 'approved')
    WHERE id = p_id;
  RETURN jsonb_build_object('success', true, 'status', p_action, 'credited', p_action = 'approved');
END $$;
REVOKE EXECUTE ON FUNCTION public.review_referral_bonus_claim(uuid,text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_referral_bonus_claim(uuid,text,uuid) TO service_role;