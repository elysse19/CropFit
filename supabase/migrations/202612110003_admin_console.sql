-- CropFit admin console: overview, account controls, and listing moderation.

ALTER TABLE public.crop_listings DROP CONSTRAINT ck_listing_status;
ALTER TABLE public.crop_listings
  ADD CONSTRAINT ck_listing_status
  CHECK (status IN ('DRAFT', 'ACTIVE', 'SOLD_OUT', 'EXPIRED', 'WITHDRAWN', 'SUSPENDED'));

ALTER TABLE public.crop_listings DROP CONSTRAINT ck_listing_qty;
ALTER TABLE public.crop_listings
  ADD CONSTRAINT ck_listing_qty CHECK (quantity_available >= 0);

ALTER TABLE public.crop_listings DROP CONSTRAINT ck_listing_minord;
ALTER TABLE public.crop_listings
  ADD CONSTRAINT ck_listing_minord
  CHECK (min_order_quantity IS NULL OR min_order_quantity > 0);

CREATE POLICY "Admins read all user roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (public.has_app_role('ADMIN'));

CREATE POLICY "Admins read all crop listings"
  ON public.crop_listings FOR SELECT TO authenticated
  USING (public.has_app_role('ADMIN'));

CREATE OR REPLACE FUNCTION public.admin_get_overview()
RETURNS TABLE (
  total_users bigint,
  suspended_users bigint,
  total_listings bigint,
  active_listings bigint,
  total_orders bigint,
  pending_orders bigint,
  cod_outstanding numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
BEGIN
  IF NOT public.has_app_role('ADMIN') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ADMIN_REQUIRED';
  END IF;

  RETURN QUERY
  SELECT
    (SELECT count(*) FROM public.users),
    (SELECT count(*) FROM public.users WHERE account_status = 'SUSPENDED'),
    (SELECT count(*) FROM public.crop_listings),
    (SELECT count(*) FROM public.crop_listings WHERE status = 'ACTIVE'),
    (SELECT count(*) FROM public.purchase_orders),
    (SELECT count(*) FROM public.purchase_orders WHERE order_status = 'PENDING'),
    COALESCE((
      SELECT sum(total_amount)
      FROM public.purchase_orders
      WHERE payment_status = 'UNPAID'
        AND order_status <> 'CANCELLED'
    ), 0);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_overview() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_overview() TO authenticated;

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

REVOKE ALL ON FUNCTION public.admin_set_user_status(bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_status(bigint, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_listing_status(
  p_listing_id bigint,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_listing public.crop_listings%ROWTYPE;
BEGIN
  IF NOT public.has_app_role('ADMIN') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ADMIN_REQUIRED';
  END IF;

  SELECT cl.*
    INTO v_listing
    FROM public.crop_listings cl
    WHERE cl.listing_id = p_listing_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'LISTING_NOT_FOUND';
  END IF;

  IF v_listing.status = 'ACTIVE' AND p_status = 'SUSPENDED' THEN
    UPDATE public.crop_listings
      SET status = 'SUSPENDED',
          updated_at = now()
      WHERE listing_id = p_listing_id;
  ELSIF v_listing.status = 'SUSPENDED' AND p_status = 'ACTIVE' THEN
    IF v_listing.quantity_available <= 0
      OR v_listing.available_from > CURRENT_DATE
      OR (v_listing.available_until IS NOT NULL AND v_listing.available_until < CURRENT_DATE)
    THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'LISTING_CANNOT_BE_REACTIVATED';
    END IF;

    UPDATE public.crop_listings
      SET status = 'ACTIVE',
          updated_at = now()
      WHERE listing_id = p_listing_id;
  ELSE
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'INVALID_LISTING_STATUS';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_listing_status(bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_listing_status(bigint, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.prevent_seller_reactivating_suspended_listing()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, auth
AS $$
BEGIN
  IF OLD.status = 'SUSPENDED'
    AND NEW.status <> 'SUSPENDED'
    AND NOT public.has_app_role('ADMIN')
  THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'LISTING_SUSPENDED_BY_ADMIN';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER protect_admin_suspended_listings
  BEFORE UPDATE OF status ON public.crop_listings
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_seller_reactivating_suspended_listing();

CREATE OR REPLACE FUNCTION public.place_cod_order(
  p_listing_id bigint,
  p_quantity numeric
)
RETURNS TABLE (order_id bigint, total_amount numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_user_id bigint;
  v_buyer_profile_id bigint;
  v_listing public.crop_listings%ROWTYPE;
  v_listing_title varchar(200);
  v_crop_name varchar(150);
  v_unit_code varchar(20);
  v_seller_name varchar(150);
  v_total numeric(14, 2);
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'SIGN_IN_REQUIRED';
  END IF;

  SELECT u.user_id
    INTO v_user_id
    FROM public.users u
    WHERE u.auth_id = auth.uid()
      AND u.account_status = 'ACTIVE';

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ACCOUNT_INACTIVE';
  END IF;

  SELECT bp.buyer_profile_id
    INTO v_buyer_profile_id
    FROM public.buyer_profiles bp
    WHERE bp.user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'BUYER_REQUIRED';
  END IF;

  IF p_quantity IS NULL OR p_quantity <= 0 OR p_quantity <> round(p_quantity, 2) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'QUANTITY_INVALID';
  END IF;

  SELECT cl.*
    INTO v_listing
    FROM public.crop_listings cl
    WHERE cl.listing_id = p_listing_id
    FOR UPDATE;

  IF NOT FOUND
    OR v_listing.status <> 'ACTIVE'
    OR v_listing.price_per_unit <= 0
    OR v_listing.available_from > CURRENT_DATE
    OR (v_listing.available_until IS NOT NULL AND v_listing.available_until < CURRENT_DATE)
  THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'LISTING_UNAVAILABLE';
  END IF;

  IF p_quantity > v_listing.quantity_available THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'INSUFFICIENT_STOCK';
  END IF;

  IF v_listing.min_order_quantity IS NOT NULL AND p_quantity < v_listing.min_order_quantity THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'MINIMUM_ORDER_NOT_MET';
  END IF;

  SELECT
      COALESCE(NULLIF(v_listing.title, ''), COALESCE(NULLIF(v_listing.custom_crop_name, ''), ct.name)),
      COALESCE(NULLIF(v_listing.custom_crop_name, ''), ct.name)
    INTO v_listing_title, v_crop_name
    FROM public.crop_types ct
    WHERE ct.crop_type_id = v_listing.crop_type_id;

  SELECT un.code INTO v_unit_code
    FROM public.units un
    WHERE un.unit_id = v_listing.unit_id;

  SELECT sp.display_name INTO v_seller_name
    FROM public.seller_profiles sp
    WHERE sp.seller_profile_id = v_listing.seller_profile_id;

  v_total := round(p_quantity * v_listing.price_per_unit, 2);

  INSERT INTO public.purchase_orders (
    buyer_profile_id, listing_id, listing_title, crop_name, unit_code, seller_name,
    quantity, unit_price, total_amount
  )
  VALUES (
    v_buyer_profile_id, v_listing.listing_id, v_listing_title, v_crop_name, v_unit_code,
    v_seller_name, p_quantity, v_listing.price_per_unit, v_total
  )
  RETURNING purchase_orders.order_id, purchase_orders.total_amount
    INTO order_id, total_amount;

  UPDATE public.crop_listings AS cl
    SET quantity_available = cl.quantity_available - p_quantity,
        status = CASE
          WHEN cl.quantity_available - p_quantity = 0 THEN 'SOLD_OUT'
          ELSE cl.status
        END,
        updated_at = now()
    WHERE cl.listing_id = v_listing.listing_id;

  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_cod_order(
  p_order_id bigint,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_order public.purchase_orders%ROWTYPE;
BEGIN
  IF NOT public.has_app_role('ADMIN') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ADMIN_REQUIRED';
  END IF;

  SELECT po.*
    INTO v_order
    FROM public.purchase_orders po
    WHERE po.order_id = p_order_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORDER_NOT_FOUND';
  END IF;

  IF NOT (
    (v_order.order_status = 'PENDING' AND p_status IN ('CONFIRMED', 'CANCELLED'))
    OR (v_order.order_status = 'CONFIRMED' AND p_status IN ('DELIVERED', 'CANCELLED'))
    OR (v_order.order_status = 'DELIVERED' AND p_status = 'COMPLETED')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'INVALID_ORDER_STATUS';
  END IF;

  UPDATE public.purchase_orders AS po
    SET order_status = p_status,
        payment_status = CASE WHEN p_status = 'COMPLETED' THEN 'PAID' ELSE po.payment_status END,
        updated_at = now()
    WHERE po.order_id = p_order_id;

  IF p_status = 'CANCELLED' THEN
    UPDATE public.crop_listings AS cl
      SET quantity_available = cl.quantity_available + v_order.quantity,
          status = CASE
            WHEN cl.status = 'SOLD_OUT'
              AND cl.available_from <= CURRENT_DATE
              AND (cl.available_until IS NULL OR cl.available_until >= CURRENT_DATE)
            THEN 'ACTIVE'
            ELSE cl.status
          END,
          updated_at = now()
      WHERE cl.listing_id = v_order.listing_id;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.seller_update_cod_order(
  p_order_id bigint,
  p_status text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_seller_profile_id bigint;
  v_order public.purchase_orders%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'SIGN_IN_REQUIRED';
  END IF;

  SELECT sp.seller_profile_id
    INTO v_seller_profile_id
    FROM public.users u
    JOIN public.seller_profiles sp ON sp.user_id = u.user_id
    WHERE u.auth_id = auth.uid()
      AND u.account_status = 'ACTIVE';

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'SELLER_REQUIRED';
  END IF;

  SELECT po.*
    INTO v_order
    FROM public.purchase_orders po
    JOIN public.crop_listings cl ON cl.listing_id = po.listing_id
    WHERE po.order_id = p_order_id
      AND cl.seller_profile_id = v_seller_profile_id
    FOR UPDATE OF po;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORDER_NOT_FOUND';
  END IF;

  IF NOT (
    (v_order.order_status = 'PENDING' AND p_status IN ('CONFIRMED', 'CANCELLED'))
    OR (v_order.order_status = 'CONFIRMED' AND p_status IN ('DELIVERED', 'CANCELLED'))
    OR (v_order.order_status = 'DELIVERED' AND p_status = 'COMPLETED')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'INVALID_ORDER_STATUS';
  END IF;

  UPDATE public.purchase_orders AS po
    SET order_status = p_status,
        payment_status = CASE WHEN p_status = 'COMPLETED' THEN 'PAID' ELSE po.payment_status END,
        updated_at = now()
    WHERE po.order_id = p_order_id;

  IF p_status = 'CANCELLED' THEN
    UPDATE public.crop_listings AS cl
      SET quantity_available = cl.quantity_available + v_order.quantity,
          status = CASE
            WHEN cl.status = 'SOLD_OUT'
              AND cl.available_from <= CURRENT_DATE
              AND (cl.available_until IS NULL OR cl.available_until >= CURRENT_DATE)
            THEN 'ACTIVE'
            ELSE cl.status
          END,
          updated_at = now()
      WHERE cl.listing_id = v_order.listing_id;
  END IF;
END;
$$;

NOTIFY pgrst, 'reload schema';
