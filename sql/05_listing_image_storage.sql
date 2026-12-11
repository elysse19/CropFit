-- Crop listing images use the existing public.listing_images table.
-- Run this once in the Supabase SQL Editor to configure the public image bucket.
-- Public reads are intentional; writes and deletes are restricted to the listing's seller.
-- Review existing storage.objects policies first; permissive policies combine with OR.

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'crop-listing-images',
    'crop-listing-images',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
    name = EXCLUDED.name,
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS cropfit_seller_upload_listing_images ON storage.objects;
CREATE POLICY cropfit_seller_upload_listing_images
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'crop-listing-images'
    AND EXISTS (
        SELECT 1
        FROM public.crop_listings AS listing
        WHERE listing.listing_id = CASE
            WHEN split_part(name, '/', 1) ~ '^[0-9]{1,18}$'
                THEN split_part(name, '/', 1)::bigint
            ELSE NULL
        END
        AND listing.seller_profile_id = public.current_seller_id()
        AND EXISTS (
            SELECT 1
            FROM public.seller_profiles AS seller
            JOIN public.users AS app_user ON app_user.user_id = seller.user_id
            WHERE seller.seller_profile_id = listing.seller_profile_id
              AND app_user.auth_id = auth.uid()
              AND app_user.account_status = 'ACTIVE'
        )
    )
);

DROP POLICY IF EXISTS cropfit_seller_delete_listing_images ON storage.objects;
CREATE POLICY cropfit_seller_delete_listing_images
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'crop-listing-images'
    AND EXISTS (
        SELECT 1
        FROM public.crop_listings AS listing
        WHERE listing.listing_id = CASE
            WHEN split_part(name, '/', 1) ~ '^[0-9]{1,18}$'
                THEN split_part(name, '/', 1)::bigint
            ELSE NULL
        END
        AND listing.seller_profile_id = public.current_seller_id()
        AND EXISTS (
            SELECT 1
            FROM public.seller_profiles AS seller
            JOIN public.users AS app_user ON app_user.user_id = seller.user_id
            WHERE seller.seller_profile_id = listing.seller_profile_id
              AND app_user.auth_id = auth.uid()
              AND app_user.account_status = 'ACTIVE'
        )
    )
);
