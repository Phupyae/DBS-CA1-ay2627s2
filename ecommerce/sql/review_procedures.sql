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
    --    Checked first because NULL NOT BETWEEN 1 AND 5 gives NULL, which IF
    --    treats as false, so an empty rating would slip past the rating check.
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
    -- The JOIN links each order to its items. If no row matches the member,
    -- product and status, they have not received it, so they cannot review it.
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

    -- 6. Insert only after every check has passed
    -- TRIM removes spaces at both ends, then NULLIF turns an empty result into
    -- NULL, so "no text" is always stored the same way.
    INSERT INTO public.review (member_id, product_id, rating, review_text)
    VALUES (p_member_id, p_product_id, p_rating, NULLIF(TRIM(p_review_text), ''));
END;
$$;

-- ============================================
-- update_review
-- A member updates the rating and text of their OWN review.
-- Error codes (so the app can pick the right HTTP status):
--   P0001 = validation error (default for RAISE EXCEPTION)
--   P0002 = review not found
--   42501 = review belongs to another member
-- ============================================
CREATE OR REPLACE PROCEDURE public.update_review(
    p_member_id   INT,
    p_review_id   INT,
    p_rating      INT,
    p_review_text TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_owner_id INT;
BEGIN
    -- 1. Required inputs
    IF p_member_id IS NULL OR p_review_id IS NULL OR p_rating IS NULL THEN
        RAISE EXCEPTION 'Member, review and rating are required.';
    END IF;

    -- 2. Rating range (the CHECK constraint also enforces this; this gives a clearer message)
    IF p_rating NOT BETWEEN 1 AND 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    -- 3. Review must exist
    SELECT member_id INTO v_owner_id
    FROM public.review
    WHERE id = p_review_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review % does not exist.', p_review_id
            USING ERRCODE = 'P0002';
    END IF;

    -- 4. Business rule: a member can only modify their own review
    IF v_owner_id <> p_member_id THEN
        RAISE EXCEPTION 'You can only update your own reviews.'
            USING ERRCODE = '42501';
    END IF;

    -- 5. Update (blank text is stored as NULL because review text is optional)
    UPDATE public.review
    SET rating      = p_rating,
        review_text = NULLIF(TRIM(p_review_text), ''),
        updated_at  = NOW()   -- shown as "Last Updated"
    WHERE id = p_review_id;
END;
$$;


-- ============================================
-- delete_review
-- A member deletes their OWN review and every comment on it.
-- Same error codes as update_review.
-- ============================================
CREATE OR REPLACE PROCEDURE public.delete_review(
    p_member_id INT,
    p_review_id INT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_owner_id INT;
BEGIN
    -- 1. Required inputs
    IF p_member_id IS NULL OR p_review_id IS NULL THEN
        RAISE EXCEPTION 'Member and review are required.';
    END IF;

    -- 2. Review must exist
    SELECT member_id INTO v_owner_id
    FROM public.review
    WHERE id = p_review_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review % does not exist.', p_review_id
            USING ERRCODE = 'P0002';
    END IF;

    -- 3. Business rule: a member can only delete their own review
    IF v_owner_id <> p_member_id THEN
        RAISE EXCEPTION 'You can only delete your own reviews.'
            USING ERRCODE = '42501';
    END IF;

    -- 4. Business rule: deleting a review deletes all its comments (including replies).
    --    Done explicitly here so the rule is visible in the procedure;
    --    ON DELETE CASCADE on comment.review_id is a second safety net.
    DELETE FROM public.comment WHERE review_id = p_review_id;
    DELETE FROM public.review  WHERE id = p_review_id;
END;
$$;


-- ============================================
-- get_reviews
-- Returns all reviews written by a member, newest update first.
-- Usage: SELECT * FROM get_reviews(2);
-- ============================================
CREATE OR REPLACE FUNCTION public.get_reviews(
    p_member_id INT
)
RETURNS TABLE (
    review_id     INT,
    product_id    INT,
    product_name  VARCHAR,
    rating        INT,
    review_text   TEXT,
    created_at    TEXT,   -- returned as formatted text: the app's camelCase helper
    updated_at    TEXT    -- turns JavaScript Date objects into {}
)
LANGUAGE plpgsql
AS $$
BEGIN
    -- 1. Required input
    IF p_member_id IS NULL THEN
        RAISE EXCEPTION 'Member is required.';
    END IF;

    -- 2. Member must exist
    IF NOT EXISTS (SELECT 1 FROM public.member m WHERE m.id = p_member_id) THEN
        RAISE EXCEPTION 'Member % does not exist.', p_member_id;
    END IF;

    -- 3. Reviews with the product name for display
    RETURN QUERY
    SELECT r.id,
           r.product_id,
           p.name,
           r.rating,
           r.review_text,
           TO_CHAR(r.created_at, 'DD Mon YYYY, HH12:MI AM'),
           TO_CHAR(r.updated_at, 'DD Mon YYYY, HH12:MI AM')
    FROM public.review r
    JOIN public.product p ON p.id = r.product_id
    WHERE r.member_id = p_member_id
    ORDER BY r.updated_at DESC, r.id DESC;
END;
$$;

-- ============================================
-- get_product_reviews
-- Returns all reviews for one product, newest update first.
-- Usage: SELECT * FROM get_product_reviews(1);
-- ============================================
CREATE OR REPLACE FUNCTION public.get_product_reviews(
    p_product_id INT
)
RETURNS TABLE (
    id               INT,
    rating           INT,
    review_text      TEXT,
    updated_at       TEXT,    -- formatted text, same reason as get_reviews
    member_username  VARCHAR
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT r.id,
           r.rating,
           r.review_text,
           TO_CHAR(r.updated_at, 'DD Mon YYYY, HH12:MI AM'),
           m.username
    FROM public.review r
    JOIN public.member m ON m.id = r.member_id
    WHERE r.product_id = p_product_id
    ORDER BY r.updated_at DESC, r.id DESC;
END;
$$;