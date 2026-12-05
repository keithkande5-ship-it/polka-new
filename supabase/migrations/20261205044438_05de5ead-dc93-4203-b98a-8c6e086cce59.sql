CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_caller uuid := auth.uid();
BEGIN
  IF v_caller IS NULL OR _user_id IS NULL THEN
    RETURN false;
  END IF;
  IF _user_id <> v_caller
     AND NOT EXISTS (
       SELECT 1 FROM public.user_roles
       WHERE user_id = v_caller AND role = 'super_admin'::public.app_role
     ) THEN
    RETURN false;
  END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_caller uuid := auth.uid();
BEGIN
  IF v_caller IS NULL OR _user_id IS NULL THEN
    RETURN false;
  END IF;
  IF _user_id <> v_caller
     AND NOT EXISTS (
       SELECT 1 FROM public.user_roles
       WHERE user_id = v_caller AND role = 'super_admin'::public.app_role
     ) THEN
    RETURN false;
  END IF;
  RETURN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id);
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_frozen(p_user uuid, p_frozen boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Staff only';
  END IF;
  IF p_user IS NULL OR p_frozen IS NULL THEN
    RAISE EXCEPTION 'A trader and freeze status are required';
  END IF;
  IF p_user = auth.uid()
     AND NOT public.has_role(auth.uid(), 'super_admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only a super-admin can change their own freeze status';
  END IF;
  UPDATE public.profiles SET frozen = p_frozen WHERE id = p_user;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Trader profile not found';
  END IF;
  RETURN jsonb_build_object('success', true);
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.set_frozen(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_frozen(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.request_withdrawal(p_amount numeric, p_fee numeric, p_phone text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_prof public.profiles%ROWTYPE;
  v_id uuid;
  v_fee numeric;
  v_phone text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  IF p_amount IS NULL OR p_amount <> trunc(p_amount) OR p_amount < 20 OR p_amount > 150000 THEN
    RAISE EXCEPTION 'Withdraw between KES 20 and KES 150,000';
  END IF;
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
  IF p_amount <= v_fee THEN RAISE EXCEPTION 'Withdrawal amount must exceed the M-Pesa transfer fee'; END IF;
  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile missing'; END IF;
  IF v_prof.frozen THEN RAISE EXCEPTION 'Account is frozen'; END IF;
  v_phone := regexp_replace(coalesce(v_prof.phone, ''), '[^0-9]', '', 'g');
  IF v_phone ~ '^0[17][0-9]{8}$' THEN
    v_phone := '254' || substr(v_phone, 2);
  ELSIF v_phone ~ '^[17][0-9]{8}$' THEN
    v_phone := '254' || v_phone;
  END IF;
  IF v_phone !~ '^254(7|1)[0-9]{8}$' THEN
    RAISE EXCEPTION 'Save a valid M-Pesa number to your profile first';
  END IF;
  IF v_prof.balance < p_amount THEN RAISE EXCEPTION 'Insufficient balance'; END IF;
  UPDATE public.profiles SET balance = balance - p_amount WHERE id = v_uid;
  INSERT INTO public.cashier_transactions (user_id, type, amount, fee, net, phone, status, reference)
  VALUES (v_uid::text, 'withdrawal', p_amount, v_fee, p_amount - v_fee, v_phone, 'pending',
          'WD' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)))
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('success', true, 'id', v_id, 'fee', v_fee, 'net', p_amount - v_fee);
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.request_withdrawal(numeric, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(numeric, numeric, text) TO authenticated;