-- =====================================================
-- CropFit Agricultural Marketplace Platform
-- File: 03_indexes.sql
-- Purpose: Document existing database indexes
-- Source: Verified Supabase production database
--
-- IMPORTANT:
-- COMMENT-ONLY documentation.
-- These indexes already exist in Supabase.
-- Do not execute this file to recreate indexes.
-- =====================================================


-- =====================================================
-- 1. BUYER PROFILES
-- =====================================================

-- ix_buyer_profiles_location
-- Table: buyer_profiles
-- Columns: location_id


-- =====================================================
-- 2. CROP LISTINGS
-- =====================================================

-- ix_listings_active_expiry
-- Table: crop_listings
-- Columns: available_until
-- Condition: status = 'ACTIVE'

-- ix_listings_active_match
-- Table: crop_listings
-- Columns: crop_type_id, unit_id, price_per_unit
-- Condition: status = 'ACTIVE'

-- ix_listings_crop_unit
-- Table: crop_listings
-- Columns: crop_type_id, unit_id

-- ix_listings_location
-- Table: crop_listings
-- Columns: location_id

-- ix_listings_seller_status
-- Table: crop_listings
-- Columns: seller_profile_id, status


-- =====================================================
-- 3. CROP REQUESTS
-- =====================================================

-- ix_requests_buyer_status
-- Table: crop_requests
-- Columns: buyer_profile_id, status

-- ix_requests_crop_unit
-- Table: crop_requests
-- Columns: crop_type_id, unit_id

-- ix_requests_location
-- Table: crop_requests
-- Columns: location_id

-- ix_requests_open_match
-- Table: crop_requests
-- Columns: crop_type_id, unit_id, budget_per_unit_max
-- Condition: status = 'OPEN'

-- ix_requests_open_needed
-- Table: crop_requests
-- Columns: needed_by
-- Condition: status = 'OPEN'


-- =====================================================
-- 4. CROP TYPE UNITS
-- =====================================================

-- ix_crop_type_units_unit
-- Table: crop_type_units
-- Columns: unit_id


-- =====================================================
-- 5. CROP TYPES
-- =====================================================

-- ix_crop_types_base_unit
-- Table: crop_types
-- Columns: base_unit_id

-- ix_crop_types_category
-- Table: crop_types
-- Columns: category_id


-- =====================================================
-- 6. LOCATIONS
-- =====================================================

-- ix_locations_parent
-- Table: locations
-- Columns: parent_location_id

-- ix_locations_type_active
-- Table: locations
-- Columns: location_type
-- Condition: is_active = true


-- =====================================================
-- 7. MATCH RESULTS
-- =====================================================

-- ix_match_buyer_status
-- Table: match_results
-- Columns: request_id, buyer_status

-- ix_match_listing
-- Table: match_results
-- Columns: listing_id

-- ix_match_request_score
-- Table: match_results
-- Columns: request_id, match_score


-- =====================================================
-- 8. SELLER PROFILES
-- =====================================================

-- ix_seller_profiles_location
-- Table: seller_profiles
-- Columns: location_id


-- =====================================================
-- 9. USER ROLES
-- =====================================================

-- ix_user_roles_role
-- Table: user_roles
-- Columns: role_id


-- =====================================================
-- 10. AUTOMATICALLY CREATED INDEXES
-- =====================================================

-- PostgreSQL automatically creates indexes for:
-- - Primary key constraints
-- - Unique constraints
--
-- These are documented in 02_constraints.sql.
--
-- Examples:
-- - users_pkey
-- - users_email_key
-- - buyer_profiles_pkey
-- - crop_listings_pkey
-- - uq_listing_image_order
-- - uq_match_pair


-- =====================================================
-- 11. PARTIAL UNIQUE INDEX
-- =====================================================

-- uq_listing_one_primary
-- Table: listing_images
-- Column: listing_id
-- Condition: is_primary = true
--
-- Purpose:
-- Ensures only one primary image per crop listing.
-- Documented in 02_constraints.sql.


-- =====================================================
-- END OF INDEX DOCUMENTATION
-- =====================================================