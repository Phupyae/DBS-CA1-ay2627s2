-- ============================================
-- create_review
-- A member reviews a product they bought in a COMPLETED order.
-- One review per member per product.
-- ============================================
CREATE OR REPLACE PROCEDURE public.create_review(
    p_member_id   INT,
    p_product_id  INT,
    p_rating      INT,
    p_review_text TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
    -- 1. Required inputs
    IF p_member_id IS NULL OR p_product_id IS NULL OR p_rating IS NULL THEN
        RAISE EXCEPTION 'Member, product and rating are required.';
    END IF;

    -- 2. Rating range (the CHECK constraint also enforces this; this gives a clearer message)
    IF p_rating NOT BETWEEN 1 AND 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    -- 3. Member and product must exist
    IF NOT EXISTS (SELECT 1 FROM public.member WHERE id = p_member_id) THEN
        RAISE EXCEPTION 'Member % does not exist.', p_member_id;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.product WHERE id = p_product_id) THEN
        RAISE EXCEPTION 'Product % does not exist.', p_product_id;
    END IF;

    -- 4. Business rule: member must have this product in a COMPLETED order
    IF NOT EXISTS (
        SELECT 1
        FROM public.sale_order so
        JOIN public.sale_order_item soi ON soi.sale_order_id = so.id
        WHERE so.member_id   = p_member_id
          AND soi.product_id = p_product_id
          AND so.status      = 'COMPLETED'
    ) THEN
        RAISE EXCEPTION 'You can only review products from your completed orders.';
    END IF;

    -- 5. Business rule: one review per member per product
    IF EXISTS (
        SELECT 1 FROM public.review
        WHERE member_id = p_member_id AND product_id = p_product_id
    ) THEN
        RAISE EXCEPTION 'You have already reviewed this product. Update your existing review instead.';
    END IF;

    -- 6. Insert (blank text is stored as NULL because review text is optional)
    INSERT INTO public.review (member_id, product_id, rating, review_text)
    VALUES (p_member_id, p_product_id, p_rating, NULLIF(TRIM(p_review_text), ''));
END;
$$;