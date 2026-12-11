-- =====================================================
-- CropFit Agricultural Marketplace Platform
-- File: 04_rls_policies.sql
-- Purpose: Document existing Row Level Security policies
-- Source: Supabase production database
--
-- IMPORTANT:
-- COMMENT-ONLY documentation.
-- RLS is enabled on all 14 public tables.
-- These policies already exist in Supabase.
-- Do not execute this file to recreate policies.
-- =====================================================


-- =====================================================
-- 1. BUYER PROFILES
-- =====================================================

-- Policy: read own buyer
-- Command: SELECT
-- Role: authenticated
-- USING: user_id = current_user_id()

-- Policy: update own buyer
-- Command: UPDATE
-- Role: authenticated
-- USING: user_id = current_user_id()
-- WITH CHECK: user_id = current_user_id()


-- =====================================================
-- 2. CROP CATEGORIES
-- =====================================================

-- Policy: public read
-- Command: SELECT
-- Roles: anon, authenticated
-- USING: true


-- =====================================================
-- 3. CROP LISTINGS
-- =====================================================

-- Policy: add own listing
-- Command: INSERT
-- Role: authenticated
-- WITH CHECK: seller_profile_id = current_seller_id()

-- Policy: delete own listing
-- Command: DELETE
-- Role: authenticated
-- USING: seller_profile_id = current_seller_id()

-- Policy: edit own listing
-- Command: UPDATE
-- Role: authenticated
-- USING: seller_profile_id = current_seller_id()
-- WITH CHECK: seller_profile_id = current_seller_id()

-- Policy: read listings
-- Command: SELECT
-- Role: authenticated
-- USING:
-- status = 'ACTIVE'
-- OR seller_profile_id = current_seller_id()
--
-- Policy: admins read all crop listings
-- Command: SELECT
-- Role: authenticated
-- USING: has_app_role('ADMIN')


-- =====================================================
-- 4. CROP REQUESTS
-- =====================================================

-- Policy: manage own requests
-- Command: ALL
-- Role: authenticated
-- USING: buyer_profile_id = current_buyer_id()
-- WITH CHECK: buyer_profile_id = current_buyer_id()

-- Policy: sellers read open requests
-- Command: SELECT
-- Role: authenticated
-- USING:
-- status = 'OPEN'
-- AND current_seller_id() IS NOT NULL


-- =====================================================
-- 5. CROP TYPE UNITS
-- =====================================================

-- Policy: public read
-- Command: SELECT
-- Roles: anon, authenticated
-- USING: true


-- =====================================================
-- 6. CROP TYPES
-- =====================================================

-- Policy: public read
-- Command: SELECT
-- Roles: anon, authenticated
-- USING: true


-- =====================================================
-- 7. LISTING IMAGES
-- =====================================================

-- Policy: manage own images
-- Command: ALL
-- Role: authenticated
-- USING: EXISTS (
--     SELECT 1
--     FROM crop_listings
--     WHERE crop_listings.listing_id = listing_images.listing_id
--     AND crop_listings.seller_profile_id = current_seller_id()
-- )
--
-- WITH CHECK: Same EXISTS condition.

-- Policy: read images
-- Command: SELECT
-- Role: authenticated
-- USING: EXISTS (
--     SELECT 1
--     FROM crop_listings
--     WHERE crop_listings.listing_id = listing_images.listing_id
-- )


-- =====================================================
-- 8. LOCATIONS
-- =====================================================

-- Policy: public read
-- Command: SELECT
-- Roles: anon, authenticated
-- USING: true


-- =====================================================
-- 9. MATCH RESULTS
-- =====================================================

-- Policy: buyer updates match status
-- Command: UPDATE
-- Role: authenticated
-- USING: EXISTS (
--     SELECT 1
--     FROM crop_requests
--     WHERE crop_requests.request_id = match_results.request_id
--     AND crop_requests.buyer_profile_id = current_buyer_id()
-- )
-- WITH CHECK: true

-- Policy: read my matches
-- Command: SELECT
-- Role: authenticated
-- USING:
-- EXISTS (
--     SELECT 1
--     FROM crop_requests
--     WHERE crop_requests.request_id = match_results.request_id
--     AND crop_requests.buyer_profile_id = current_buyer_id()
-- )
-- OR EXISTS (
--     SELECT 1
--     FROM crop_listings
--     WHERE crop_listings.listing_id = match_results.listing_id
--     AND crop_listings.seller_profile_id = current_seller_id()
-- )


-- =====================================================
-- 10. ROLES
-- =====================================================

-- Policy: public read
-- Command: SELECT
-- Roles: anon, authenticated
-- USING: true


-- =====================================================
-- 11. SELLER PROFILES
-- =====================================================

-- Policy: read sellers
-- Command: SELECT
-- Role: authenticated
-- USING: true

-- Policy: update own seller
-- Command: UPDATE
-- Role: authenticated
-- USING: user_id = current_user_id()
-- WITH CHECK: user_id = current_user_id()


-- =====================================================
-- 12. UNITS
-- =====================================================

-- Policy: public read
-- Command: SELECT
-- Roles: anon, authenticated
-- USING: true


-- =====================================================
-- 13. USER ROLES
-- =====================================================

-- Policy: read own roles
-- Command: SELECT
-- Role: authenticated
-- USING: user_id = current_user_id()
--
-- Policy: admins read all user roles (added by the admin console migration)
-- Command: SELECT
-- Role: authenticated
-- USING: has_app_role('ADMIN')


-- =====================================================
-- 14. USERS
-- =====================================================

-- Policy: read own account
-- Command: SELECT
-- Role: authenticated
-- USING: auth_id = auth.uid()

-- Policy: update own account
-- Command: UPDATE
-- Role: authenticated
-- USING: auth_id = auth.uid()
-- WITH CHECK: auth_id = auth.uid()
--
-- Policy: admins read all user accounts
-- Command: SELECT
-- Role: authenticated
-- USING: has_app_role('ADMIN')


-- =====================================================
-- 15. PURCHASE ORDERS (added by the admin checkout migration)
-- =====================================================
--
-- The following policies are created by
-- supabase/migrations/202612110001_admin_cod_checkout.sql.
-- They are not active until that migration has been applied.
--
-- Buyers read their own orders.
-- Sellers read orders for their own listings.
-- Admins read all orders and buyer profile details.
-- Order creation and admin status changes use server-side database functions;
-- direct INSERT and UPDATE access is not granted to authenticated users.
-- Seller order and limited buyer contact details are returned through the
-- seller_list_own_cod_orders() SECURITY DEFINER function in the follow-up migration.
--
-- The migration also adds an admin-only SELECT policy to users and buyer_profiles.
-- supabase/migrations/202612110003_admin_console.sql adds admin-only SELECT
-- policies for crop_listings and user_roles, and creates the admin overview,
-- account-status, and listing-moderation database functions.
-- supabase/migrations/202612110004_admin_role_management.sql adds the admin-only
-- role assignment function. Role changes are performed through this function,
-- not through direct INSERT or DELETE permissions on user_roles.
-- supabase/migrations/202612110005_custom_admin_role_labels.sql permits custom
-- role labels. They are identification labels only and grant no app permissions.


-- =====================================================
-- END OF RLS POLICY DOCUMENTATION
-- =====================================================