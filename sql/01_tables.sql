
-- =====================================================
-- CropFit Agricultural Marketplace Platform
-- File: 01_tables.sql
-- Purpose: Document the existing public table structures
-- Source: Supabase production database
--
-- NOTE:
-- Reference documentation only.
-- Primary keys, foreign keys, and unique constraints
-- will be documented separately.
-- Do not execute this file on the live database.
-- =====================================================

CREATE TABLE public.buyer_profiles (
    buyer_profile_id bigint NOT NULL,
    user_id bigint NOT NULL,
    location_id bigint,
    buyer_type character varying(20) NOT NULL,
    business_name character varying(150),
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.crop_categories (
    category_id integer NOT NULL,
    name character varying(100) NOT NULL,
    description text
);

CREATE TABLE public.crop_listings (
    listing_id bigint NOT NULL,
    seller_profile_id bigint NOT NULL,
    crop_type_id integer NOT NULL,
    unit_id smallint NOT NULL,
    location_id bigint NOT NULL,
    title character varying(200),
    description text,
    quantity_available numeric(12,2) NOT NULL,
    min_order_quantity numeric(12,2),
    price_per_unit numeric(12,2) NOT NULL,
    available_from date NOT NULL,
    available_until date,
    status character varying(20) NOT NULL DEFAULT 'DRAFT'::character varying,
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.crop_requests (
    request_id bigint NOT NULL,
    buyer_profile_id bigint NOT NULL,
    crop_type_id integer NOT NULL,
    unit_id smallint NOT NULL,
    location_id bigint NOT NULL,
    quantity_needed numeric(12,2) NOT NULL,
    min_quantity_acceptable numeric(12,2),
    budget_per_unit_max numeric(12,2) NOT NULL,
    needed_by date,
    max_distance_km numeric(8,2),
    notes text,
    status character varying(20) NOT NULL DEFAULT 'OPEN'::character varying,
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.crop_type_units (
    crop_type_id integer NOT NULL,
    unit_id smallint NOT NULL,
    base_units_per_unit numeric(14,4) NOT NULL
);

CREATE TABLE public.crop_types (
    crop_type_id integer NOT NULL,
    category_id integer NOT NULL,
    base_unit_id smallint NOT NULL,
    name character varying(100) NOT NULL,
    description text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.listing_images (
    image_id bigint NOT NULL,
    listing_id bigint NOT NULL,
    image_url character varying(500) NOT NULL,
    caption character varying(255),
    sort_order integer NOT NULL DEFAULT 1,
    is_primary boolean NOT NULL DEFAULT false,
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.locations (
    location_id bigint NOT NULL,
    parent_location_id bigint,
    name character varying(150) NOT NULL,
    location_type character varying(20) NOT NULL,
    latitude numeric(9,6),
    longitude numeric(9,6),
    is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.match_results (
    match_id bigint NOT NULL,
    request_id bigint NOT NULL,
    listing_id bigint NOT NULL,
    match_score numeric(5,2) NOT NULL,
    quantity_score numeric(5,2) NOT NULL,
    price_score numeric(5,2) NOT NULL,
    location_score numeric(5,2) NOT NULL,
    distance_km numeric(8,2),
    algorithm_version character varying(20) NOT NULL,
    request_updated_at_snapshot timestamp without time zone NOT NULL,
    listing_updated_at_snapshot timestamp without time zone NOT NULL,
    computed_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    buyer_status character varying(20) NOT NULL DEFAULT 'NEW'::character varying
);

CREATE TABLE public.roles (
    role_id smallint NOT NULL,
    role_code character varying(20) NOT NULL,
    description character varying(255)
);

CREATE TABLE public.seller_profiles (
    seller_profile_id bigint NOT NULL,
    user_id bigint NOT NULL,
    location_id bigint,
    display_name character varying(150) NOT NULL,
    seller_type character varying(20) NOT NULL,
    about text,
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.units (
    unit_id smallint NOT NULL,
    code character varying(20) NOT NULL,
    name character varying(50) NOT NULL,
    unit_kind character varying(20) NOT NULL,
    is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.user_roles (
    user_id bigint NOT NULL,
    role_id smallint NOT NULL,
    assigned_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE public.users (
    user_id bigint NOT NULL,
    email character varying(255) NOT NULL,
    full_name character varying(150) NOT NULL,
    phone character varying(20),
    account_status character varying(20) NOT NULL DEFAULT 'ACTIVE'::character varying,
    created_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
    auth_id uuid
);
