-- =====================================================
-- CropFit Agricultural Marketplace Platform
-- File: 02_constraints.sql
-- Purpose: Document existing database constraints
-- Source: Verified Supabase production database
--
-- IMPORTANT:
-- This is COMMENT-ONLY documentation.
-- All constraints listed below already exist in Supabase.
-- Do not execute this file to recreate constraints.
-- =====================================================


-- =====================================================
-- 1. PRIMARY KEY CONSTRAINTS
-- =====================================================

-- users: PRIMARY KEY (user_id)
-- roles: PRIMARY KEY (role_id)
-- user_roles: PRIMARY KEY (user_id, role_id)
-- locations: PRIMARY KEY (location_id)
-- seller_profiles: PRIMARY KEY (seller_profile_id)
-- buyer_profiles: PRIMARY KEY (buyer_profile_id)
-- crop_categories: PRIMARY KEY (category_id)
-- units: PRIMARY KEY (unit_id)
-- crop_types: PRIMARY KEY (crop_type_id)
-- crop_type_units: PRIMARY KEY (crop_type_id, unit_id)
-- crop_listings: PRIMARY KEY (listing_id)
-- crop_requests: PRIMARY KEY (request_id)
-- listing_images: PRIMARY KEY (image_id)
-- match_results: PRIMARY KEY (match_id)
-- purchase_orders: PRIMARY KEY (order_id)


-- =====================================================
-- 2. FOREIGN KEY CONSTRAINTS
-- =====================================================

-- users
-- users_auth_id_fkey:
-- FOREIGN KEY (auth_id)
-- REFERENCES auth.users(id)
-- ON DELETE CASCADE

-- user_roles
-- user_roles_user_id_fkey:
-- FOREIGN KEY (user_id)
-- REFERENCES users(user_id)
-- ON DELETE CASCADE

-- user_roles_role_id_fkey:
-- FOREIGN KEY (role_id)
-- REFERENCES roles(role_id)
-- ON DELETE RESTRICT

-- locations
-- locations_parent_location_id_fkey:
-- FOREIGN KEY (parent_location_id)
-- REFERENCES locations(location_id)
-- ON DELETE RESTRICT

-- seller_profiles
-- seller_profiles_location_id_fkey:
-- FOREIGN KEY (location_id)
-- REFERENCES locations(location_id)
-- ON DELETE SET NULL

-- seller_profiles_user_id_fkey:
-- FOREIGN KEY (user_id)
-- REFERENCES users(user_id)
-- ON DELETE CASCADE

-- buyer_profiles
-- buyer_profiles_location_id_fkey:
-- FOREIGN KEY (location_id)
-- REFERENCES locations(location_id)
-- ON DELETE SET NULL

-- buyer_profiles_user_id_fkey:
-- FOREIGN KEY (user_id)
-- REFERENCES users(user_id)
-- ON DELETE CASCADE

-- crop_types
-- crop_types_base_unit_id_fkey:
-- FOREIGN KEY (base_unit_id)
-- REFERENCES units(unit_id)
-- ON DELETE RESTRICT

-- crop_types_category_id_fkey:
-- FOREIGN KEY (category_id)
-- REFERENCES crop_categories(category_id)
-- ON DELETE RESTRICT

-- crop_type_units
-- crop_type_units_crop_type_id_fkey:
-- FOREIGN KEY (crop_type_id)
-- REFERENCES crop_types(crop_type_id)
-- ON DELETE CASCADE

-- crop_type_units_unit_id_fkey:
-- FOREIGN KEY (unit_id)
-- REFERENCES units(unit_id)
-- ON DELETE RESTRICT

-- crop_listings
-- crop_listings_location_id_fkey:
-- FOREIGN KEY (location_id)
-- REFERENCES locations(location_id)
-- ON DELETE RESTRICT

-- crop_listings_seller_profile_id_fkey:
-- FOREIGN KEY (seller_profile_id)
-- REFERENCES seller_profiles(seller_profile_id)
-- ON DELETE CASCADE

-- fk_listing_crop_unit:
-- FOREIGN KEY (crop_type_id, unit_id)
-- REFERENCES crop_type_units(crop_type_id, unit_id)
-- ON DELETE RESTRICT

-- crop_requests
-- crop_requests_buyer_profile_id_fkey:
-- FOREIGN KEY (buyer_profile_id)
-- REFERENCES buyer_profiles(buyer_profile_id)
-- ON DELETE CASCADE

-- crop_requests_location_id_fkey:
-- FOREIGN KEY (location_id)
-- REFERENCES locations(location_id)
-- ON DELETE RESTRICT

-- fk_request_crop_unit:
-- FOREIGN KEY (crop_type_id, unit_id)
-- REFERENCES crop_type_units(crop_type_id, unit_id)
-- ON DELETE RESTRICT

-- listing_images
-- listing_images_listing_id_fkey:
-- FOREIGN KEY (listing_id)
-- REFERENCES crop_listings(listing_id)
-- ON DELETE CASCADE

-- match_results
-- match_results_listing_id_fkey:
-- FOREIGN KEY (listing_id)
-- REFERENCES crop_listings(listing_id)
-- ON DELETE CASCADE

-- match_results_request_id_fkey:
-- FOREIGN KEY (request_id)
-- REFERENCES crop_requests(request_id)
-- ON DELETE CASCADE

-- purchase_orders
-- purchase_orders_buyer_profile_id_fkey:
-- FOREIGN KEY (buyer_profile_id)
-- REFERENCES buyer_profiles(buyer_profile_id)
-- ON DELETE RESTRICT
--
-- purchase_orders_listing_id_fkey:
-- FOREIGN KEY (listing_id)
-- REFERENCES crop_listings(listing_id)
-- ON DELETE RESTRICT

-- purchase_orders
-- purchase_orders_buyer_profile_id_fkey:
-- FOREIGN KEY (buyer_profile_id)
-- REFERENCES buyer_profiles(buyer_profile_id)
-- ON DELETE RESTRICT
--
-- purchase_orders_listing_id_fkey:
-- FOREIGN KEY (listing_id)
-- REFERENCES crop_listings(listing_id)
-- ON DELETE RESTRICT


-- =====================================================
-- 3. UNIQUE CONSTRAINTS
-- =====================================================

-- users
-- users_auth_id_key: UNIQUE (auth_id)
-- users_email_key: UNIQUE (email)

-- roles
-- roles_role_code_key: UNIQUE (role_code)

-- buyer_profiles
-- buyer_profiles_user_id_key: UNIQUE (user_id)

-- seller_profiles
-- seller_profiles_user_id_key: UNIQUE (user_id)

-- crop_categories
-- crop_categories_name_key: UNIQUE (name)

-- crop_types
-- crop_types_name_key: UNIQUE (name)

-- units
-- units_code_key: UNIQUE (code)

-- listing_images
-- uq_listing_image_order: UNIQUE (listing_id, sort_order)

-- match_results
-- uq_match_pair:
-- UNIQUE (request_id, listing_id, algorithm_version)


-- =====================================================
-- 4. CHECK CONSTRAINTS
-- =====================================================

-- buyer_profiles
-- ck_buyer_type:
-- buyer_type must be INDIVIDUAL, BUSINESS, or OTHER.

-- crop_listings
-- ck_listing_dates:
-- available_until must be NULL or on/after available_from.

-- ck_listing_minord:
-- Before the admin console migration, min_order_quantity must be NULL or greater than 0
-- and must not exceed quantity_available. The migration removes the quantity comparison
-- so a partial order may leave stock below the minimum order quantity.

-- ck_listing_price:
-- price_per_unit must be greater than or equal to 0.

-- ck_listing_qty:
-- Before the admin console migration, quantity_available must be greater than 0.
-- After the migration it may be 0 for SOLD_OUT listings.

-- ck_listing_status:
-- status must be DRAFT, ACTIVE, SOLD_OUT, EXPIRED, or WITHDRAWN.
-- The admin console migration also allows SUSPENDED.

-- crop_requests
-- ck_request_budget:
-- budget_per_unit_max must be greater than or equal to 0.

-- ck_request_dist:
-- max_distance_km must be NULL or greater than or equal to 0.

-- ck_request_minqty:
-- min_quantity_acceptable must be NULL or greater than 0
-- and must not exceed quantity_needed.

-- ck_request_qty:
-- quantity_needed must be greater than 0.

-- ck_request_status:
-- status must be OPEN, FULFILLED, CANCELLED, or EXPIRED.

-- crop_type_units
-- ck_ctu_ratio:
-- base_units_per_unit must be greater than 0.

-- locations
-- ck_locations_lat:
-- latitude must be NULL or between -90 and 90.

-- ck_locations_lng:
-- longitude must be NULL or between -180 and 180.

-- ck_locations_not_self_parent:
-- A location cannot be its own parent.

-- ck_locations_type:
-- location_type must be REGION, PROVINCE,
-- CITY_MUNICIPALITY, or BARANGAY.

-- match_results
-- ck_match_buyer_st:
-- buyer_status must be NEW, VIEWED, or DISMISSED.

-- ck_match_distance:
-- distance_km must be NULL or greater than or equal to 0.

-- ck_match_loc:
-- location_score must be between 0 and 100.

-- ck_match_price:
-- price_score must be between 0 and 100.

-- ck_match_qty:
-- quantity_score must be between 0 and 100.

-- ck_match_score:
-- match_score must be between 0 and 100.

-- roles
-- ck_roles_code:
-- After applying the admin checkout migration, role_code must be SELLER, BUYER, or ADMIN.
-- The custom admin role labels migration also permits generated CUSTOM_<id> role codes.
-- Before applying the migration, the deployed constraint still allows only SELLER or BUYER.

-- seller_profiles
-- ck_seller_type:
-- seller_type must be FARMER, COOPERATIVE, TRADER, or OTHER.

-- units
-- ck_units_kind:
-- unit_kind must be WEIGHT, COUNT, or PACKAGE.

-- users
-- ck_users_status:
-- account_status must be ACTIVE or SUSPENDED.


-- =====================================================
-- 5. PARTIAL UNIQUE INDEX
-- =====================================================

-- uq_listing_one_primary
-- UNIQUE INDEX on listing_images(listing_id)
-- WHERE is_primary = true.
--
-- Purpose:
-- Ensures that each crop listing can have
-- only one image marked as its primary image.


-- =====================================================
-- END OF CONSTRAINT DOCUMENTATION
-- =====================================================