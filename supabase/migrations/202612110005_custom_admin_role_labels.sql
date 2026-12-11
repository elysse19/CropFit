-- Allow admins to create and assign custom role labels without granting app permissions.
-- Apply after the admin role management migration.

ALTER TABLE public.roles DROP CONSTRAINT ck_roles_code;
ALTER TABLE public.roles
  ADD CONSTRAINT ck_roles_code
  CHECK (
    role_code IN ('SELLER', 'BUYER', 'ADMIN')
    OR role_code ~ '^CUSTOM_[0-9]{1,5}$'
  );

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
  v_role_code varchar(20);
  v_role_name text;
  v_has_profile boolean;
  v_other_active_admins bigint;
  v_next_role_id integer;
BEGIN
  IF NOT public.has_app_role('ADMIN') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ADMIN_REQUIRED';
  END IF;

  IF p_user_id IS NULL
    OR p_role_code IS NULL
    OR p_action IS NULL
    OR p_action NOT IN ('ADD', 'REMOVE', 'ADD_CUSTOM', 'REMOVE_CUSTOM')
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

  IF p_action IN ('ADD_CUSTOM', 'REMOVE_CUSTOM') THEN
    v_role_name := btrim(p_role_code);
    IF v_role_name = ''
      OR length(v_role_name) > 80
      OR v_role_name !~ '[[:alnum:]]'
    THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'INVALID_ROLE_NAME';
    END IF;

    LOCK TABLE public.roles IN SHARE ROW EXCLUSIVE MODE;

    SELECT r.role_id, r.role_code
      INTO v_role_id, v_role_code
      FROM public.roles r
      WHERE left(r.role_code, 7) = 'CUSTOM_'
        AND lower(btrim(r.description)) = lower(v_role_name)
      LIMIT 1;

    IF NOT FOUND AND p_action = 'ADD_CUSTOM' THEN
      SELECT COALESCE(max(r.role_id), 0) + 1
        INTO v_next_role_id
        FROM public.roles r;

      IF v_next_role_id > 32767 THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ROLE_LIMIT_REACHED';
      END IF;

      v_role_id := v_next_role_id::smallint;
      v_role_code := ('CUSTOM_' || v_role_id::text)::varchar(20);

      INSERT INTO public.roles (role_id, role_code, description)
      VALUES (v_role_id, v_role_code, v_role_name);
    ELSIF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ROLE_NOT_ASSIGNED';
    END IF;

    IF p_action = 'ADD_CUSTOM' THEN
      INSERT INTO public.user_roles (user_id, role_id)
      VALUES (p_user_id, v_role_id)
      ON CONFLICT (user_id, role_id) DO NOTHING;
    ELSE
      IF NOT EXISTS (
        SELECT 1
        FROM public.user_roles ur
        WHERE ur.user_id = p_user_id
          AND ur.role_id = v_role_id
      ) THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ROLE_NOT_ASSIGNED';
      END IF;

      DELETE FROM public.user_roles
        WHERE user_id = p_user_id
          AND role_id = v_role_id;
    END IF;
    RETURN;
  END IF;

  IF p_role_code NOT IN ('BUYER', 'SELLER', 'ADMIN') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'INVALID_ROLE_CHANGE';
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

NOTIFY pgrst, 'reload schema';
