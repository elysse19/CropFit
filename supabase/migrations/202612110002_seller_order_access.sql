-- Seller order access: expose only buyer details needed to fulfill own orders.

CREATE OR REPLACE FUNCTION public.seller_list_own_cod_orders()
RETURNS TABLE (
  order_id bigint,
  listing_title varchar(200),
  crop_name varchar(150),
  unit_code varchar(20),
  seller_name varchar(150),
  quantity numeric(12, 2),
  unit_price numeric(12, 2),
  total_amount numeric(14, 2),
  order_status varchar(20),
  payment_status varchar(20),
  created_at timestamptz,
  buyer_name varchar(150),
  buyer_phone varchar(20),
  buyer_location text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  v_seller_profile_id bigint;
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

  RETURN QUERY
  SELECT
    po.order_id,
    po.listing_title,
    po.crop_name,
    po.unit_code,
    po.seller_name,
    po.quantity,
    po.unit_price,
    po.total_amount,
    po.order_status,
    po.payment_status,
    po.created_at,
    u.full_name,
    COALESCE(u.phone, ''),
    COALESCE(buyer_location.location_name, 'Not provided')
  FROM public.purchase_orders po
  JOIN public.crop_listings cl ON cl.listing_id = po.listing_id
  JOIN public.buyer_profiles bp ON bp.buyer_profile_id = po.buyer_profile_id
  JOIN public.users u ON u.user_id = bp.user_id
  LEFT JOIN LATERAL (
    WITH RECURSIVE location_chain AS (
      SELECT l.location_id, l.parent_location_id, l.name, 0 AS depth
      FROM public.locations l
      WHERE l.location_id = bp.location_id

      UNION ALL

      SELECT parent.location_id, parent.parent_location_id, parent.name, child.depth + 1
      FROM public.locations parent
      JOIN location_chain child ON parent.location_id = child.parent_location_id
      WHERE child.depth < 5
    )
    SELECT string_agg(location_chain.name, ', ' ORDER BY location_chain.depth DESC) AS location_name
    FROM location_chain
  ) buyer_location ON true
  WHERE cl.seller_profile_id = v_seller_profile_id
  ORDER BY po.created_at DESC
  LIMIT 500;
END;
$$;

REVOKE ALL ON FUNCTION public.seller_list_own_cod_orders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seller_list_own_cod_orders() TO authenticated;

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
    UPDATE public.crop_listings
      SET quantity_available = quantity_available + v_order.quantity,
          updated_at = now()
      WHERE listing_id = v_order.listing_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.seller_update_cod_order(bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.seller_update_cod_order(bigint, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
