-- Allow active admins to add and remove roles from existing user accounts.
-- Apply after the admin console migration.

CREATE OR REPLACE FUNCTION public.admin_update_user_role(
  p_user_id bigint,
  p_role_code text,
  p_action text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_target_auth_id uuid;
  v_target_status text;
  v_role_id smallint;
  v_has_profile boolean;
  v_other_active_admins bigint;
BEGIN
  IF NOT public.has_app_role('ADMIN') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ADMIN_REQUIRED';
  END IF;

  IF p_role_code IS NULL
    OR p_action IS NULL
    OR p_role_code NOT IN ('BUYER', 'SELLER', 'ADMIN')
    OR p_action NOT IN ('ADD', 'REMOVE')
  THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'INVALID_ROLE_CHANGE';
  END IF;

  SELECT u.auth_id, u.account_status
    INTO v_target_auth_id, v_target_status
    FROM public.users u
    WHERE u.user_id = p_user_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'USER_NOT_FOUND';
  END IF;

  SELECT r.role_id
    INTO v_role_id
    FROM public.roles r
    WHERE r.role_code = p_role_code;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ROLE_NOT_FOUND';
  END IF;

  IF p_action = 'ADD' THEN
    IF p_role_code = 'BUYER' THEN
      SELECT EXISTS (
        SELECT 1 FROM public.buyer_profiles bp WHERE bp.user_id = p_user_id
      ) INTO v_has_profile;
      IF NOT v_has_profile THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BUYER_PROFILE_REQUIRED';
      END IF;
    ELSIF p_role_code = 'SELLER' THEN
      SELECT EXISTS (
        SELECT 1 FROM public.seller_profiles sp WHERE sp.user_id = p_user_id
      ) INTO v_has_profile;
      IF NOT v_has_profile THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'SELLER_PROFILE_REQUIRED';
      END IF;
    END IF;

    INSERT INTO public.user_roles (user_id, role_id)
    VALUES (p_user_id, v_role_id)
    ON CONFLICT (user_id, role_id) DO NOTHING;
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = p_user_id
      AND ur.role_id = v_role_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ROLE_NOT_ASSIGNED';
  END IF;

  IF p_role_code = 'ADMIN' THEN
    IF v_target_auth_id = auth.uid() THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'CANNOT_REMOVE_SELF_ADMIN';
    END IF;

    PERFORM pg_advisory_xact_lock(20261211, 404);

    IF v_target_status = 'ACTIVE' THEN
      SELECT count(DISTINCT u.user_id)
        INTO v_other_active_admins
        FROM public.users u
        JOIN public.user_roles ur ON ur.user_id = u.user_id
        JOIN public.roles r ON r.role_id = ur.role_id
        WHERE u.user_id <> p_user_id
          AND u.account_status = 'ACTIVE'
          AND r.role_code = 'ADMIN';

      IF v_other_active_admins = 0 THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'LAST_ACTIVE_ADMIN';
      END IF;
    END IF;
  END IF;

  DELETE FROM public.user_roles
    WHERE user_id = p_user_id
      AND role_id = v_role_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_user_role(bigint, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_user_role(bigint, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_user_status(
  p_user_id bigint,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_target_auth_id uuid;
  v_target_is_active_admin boolean;
  v_other_active_admins bigint;
BEGIN
  IF NOT public.has_app_role('ADMIN') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ADMIN_REQUIRED';
  END IF;

  IF p_status NOT IN ('ACTIVE', 'SUSPENDED') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'INVALID_ACCOUNT_STATUS';
  END IF;

  SELECT u.auth_id
    INTO v_target_auth_id
    FROM public.users u
    WHERE u.user_id = p_user_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'USER_NOT_FOUND';
  END IF;

  IF p_status = 'SUSPENDED' AND v_target_auth_id = auth.uid() THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'CANNOT_SUSPEND_SELF';
  END IF;

  IF p_status = 'SUSPENDED' THEN
    PERFORM pg_advisory_xact_lock(20261211, 404);

    SELECT EXISTS (
      SELECT 1
      FROM public.users u
      JOIN public.user_roles ur ON ur.user_id = u.user_id
      JOIN public.roles r ON r.role_id = ur.role_id
      WHERE u.user_id = p_user_id
        AND u.account_status = 'ACTIVE'
        AND r.role_code = 'ADMIN'
    ) INTO v_target_is_active_admin;

    IF v_target_is_active_admin THEN
      SELECT count(DISTINCT u.user_id)
        INTO v_other_active_admins
        FROM public.users u
        JOIN public.user_roles ur ON ur.user_id = u.user_id
        JOIN public.roles r ON r.role_id = ur.role_id
        WHERE u.user_id <> p_user_id
          AND u.account_status = 'ACTIVE'
          AND r.role_code = 'ADMIN';

      IF v_other_active_admins = 0 THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'LAST_ACTIVE_ADMIN';
      END IF;
    END IF;
  END IF;

  UPDATE public.users
    SET account_status = p_status,
        updated_at = now()
    WHERE user_id = p_user_id;
END;
$$;

NOTIFY pgrst, 'reload schema';
