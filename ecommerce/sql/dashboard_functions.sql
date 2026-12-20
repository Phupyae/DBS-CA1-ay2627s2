-- Admin dashboard: get_sale_order_summary
-- Error codes: P0001 validation, 42501 not an admin
--
-- One row per (order, product). Every filter, the sort, and every summary figure
-- (per customer, per product and for the whole result) is worked out here, so the
-- back end and front end only pass the filters in and display what comes back.
--
-- Filters (NULL or '' = no filter, all can be combined):
--   p_start_date / p_end_date  'YYYY-MM-DD', both inclusive
--   p_product_type             a product_type that exists in product
--   p_gender                   'M' or 'F'
--   p_status                   'COMPLETED', 'PACKING' or 'CANCELLED'
--   p_age_group                'UNDER_25', '25_34', '35_44' or '45_PLUS'
--                              (the customer's age on the day of the order)
-- Sort (p_sort_by, NULL or '' = order_date):
--   order_date        latest order first
--   total_amount      largest line total first
--   customer_name     A to Z
--   status            A to Z
--   most_orders       customers with the most orders first
--   highest_spending  customers who spent the most first
--   top_selling       products with the most units sold first
--
-- Assumption: CANCELLED orders are listed and counted as orders, but they add
-- nothing to revenue, spending, units sold or average order value.

DROP FUNCTION IF EXISTS public.get_sale_order_summary(INT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.get_sale_order_summary(
    p_member_id    INT,
    p_start_date   TEXT,
    p_end_date     TEXT,
    p_product_type TEXT,
    p_gender       TEXT,
    p_status       TEXT,
    p_age_group    TEXT,
    p_sort_by      TEXT
)
RETURNS TABLE (
    order_id                INT,
    order_date              TEXT,      -- TO_CHAR text, e.g. '05 Jan 2025'
    customer_name           TEXT,
    gender                  TEXT,      -- 'Male' / 'Female'
    age_group               TEXT,      -- e.g. '25-34'
    product_name            TEXT,
    product_type            TEXT,
    quantity                NUMERIC,
    unit_price              NUMERIC,
    total_amount            NUMERIC,   -- quantity x unit price
    status                  TEXT,
    customer_order_count    BIGINT,    -- orders by this customer in the filtered result
    customer_total_spending NUMERIC,   -- this customer's spending in the filtered result
    product_units_sold      NUMERIC,   -- units of this product sold in the filtered result
    total_orders            BIGINT,    -- the four stat cards (same on every row)
    total_revenue           NUMERIC,
    total_customers         BIGINT,
    avg_order_value         NUMERIC
)
LANGUAGE plpgsql
AS $$
#variable_conflict use_column
DECLARE
    v_start_date   DATE;
    v_end_date     DATE;
    v_product_type TEXT := NULLIF(TRIM(p_product_type), '');
    v_gender       TEXT := UPPER(NULLIF(TRIM(p_gender), ''));
    v_status       TEXT := UPPER(NULLIF(TRIM(p_status), ''));
    v_age_group    TEXT := UPPER(NULLIF(TRIM(p_age_group), ''));
    v_sort_by      TEXT := LOWER(COALESCE(NULLIF(TRIM(p_sort_by), ''), 'order_date'));
BEGIN
    -- Access control: administrators only
    IF NOT EXISTS (
        SELECT 1
        FROM public.member m
        JOIN public.member_role r ON r.id = m.role
        WHERE m.id = p_member_id AND r.name = 'ADMIN'
    ) THEN
        RAISE EXCEPTION 'Only administrators can view the sales order summary.' USING ERRCODE = '42501';
    END IF;

    -- Validate the filters
    BEGIN
        v_start_date := NULLIF(TRIM(p_start_date), '')::DATE;
    EXCEPTION WHEN OTHERS THEN
        RAISE EXCEPTION 'Start date must be a valid date (YYYY-MM-DD).';
    END;
    BEGIN
        v_end_date := NULLIF(TRIM(p_end_date), '')::DATE;
    EXCEPTION WHEN OTHERS THEN
        RAISE EXCEPTION 'End date must be a valid date (YYYY-MM-DD).';
    END;
    IF v_start_date IS NOT NULL AND v_end_date IS NOT NULL AND v_start_date > v_end_date THEN
        RAISE EXCEPTION 'Start date cannot be after end date.';
    END IF;

    IF v_product_type IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM public.product p WHERE p.product_type = v_product_type) THEN
        RAISE EXCEPTION 'Product category "%" does not exist.', v_product_type;
    END IF;
    IF v_gender IS NOT NULL AND v_gender NOT IN ('M', 'F') THEN
        RAISE EXCEPTION 'Gender must be M or F.';
    END IF;
    IF v_status IS NOT NULL AND v_status NOT IN ('COMPLETED', 'PACKING', 'CANCELLED') THEN
        RAISE EXCEPTION 'Order status must be COMPLETED, PACKING or CANCELLED.';
    END IF;
    IF v_age_group IS NOT NULL AND v_age_group NOT IN ('UNDER_25', '25_34', '35_44', '45_PLUS') THEN
        RAISE EXCEPTION 'Age group must be UNDER_25, 25_34, 35_44 or 45_PLUS.';
    END IF;
    IF v_sort_by NOT IN ('order_date', 'total_amount', 'customer_name', 'status',
                         'most_orders', 'highest_spending', 'top_selling') THEN
        RAISE EXCEPTION 'Cannot sort by "%".', p_sort_by;
    END IF;

    RETURN QUERY
    WITH lines AS (
        -- Join the four tables, apply the filters, one row per order and product
        SELECT
            so.id                AS l_order_id,
            so.order_datetime    AS l_order_datetime,
            so.status::TEXT      AS l_status,
            m.id                 AS l_member_id,
            m.username::TEXT     AS l_customer_name,
            m.gender::TEXT       AS l_gender,
            CASE
                WHEN DATE_PART('year', AGE(so.order_datetime, m.dob)) < 25 THEN 'UNDER_25'
                WHEN DATE_PART('year', AGE(so.order_datetime, m.dob)) < 35 THEN '25_34'
                WHEN DATE_PART('year', AGE(so.order_datetime, m.dob)) < 45 THEN '35_44'
                ELSE '45_PLUS'
            END                  AS l_age_group,
            p.id                 AS l_product_id,
            p.name::TEXT         AS l_product_name,
            p.product_type::TEXT AS l_product_type,
            p.unit_price         AS l_unit_price,
            SUM(soi.quantity)    AS l_quantity
        FROM public.sale_order so
        JOIN public.member m           ON m.id = so.member_id
        JOIN public.sale_order_item soi ON soi.sale_order_id = so.id
        JOIN public.product p          ON p.id = soi.product_id
        WHERE (v_start_date   IS NULL OR so.order_datetime >= v_start_date)
          AND (v_end_date     IS NULL OR so.order_datetime <  v_end_date + 1)  -- end date inclusive
          AND (v_product_type IS NULL OR p.product_type = v_product_type)
          AND (v_gender       IS NULL OR m.gender = v_gender)
          AND (v_status       IS NULL OR so.status = v_status)
        GROUP BY so.id, m.id, p.id
    ),
    filtered AS (
        SELECT l.*, l.l_quantity * l.l_unit_price AS l_total
        FROM lines l
        WHERE v_age_group IS NULL OR l.l_age_group = v_age_group
    ),
    customer_stats AS (
        SELECT f.l_member_id,
               COUNT(DISTINCT f.l_order_id) AS c_orders,
               COALESCE(SUM(f.l_total) FILTER (WHERE f.l_status <> 'CANCELLED'), 0) AS c_spending
        FROM filtered f
        GROUP BY f.l_member_id
    ),
    product_stats AS (
        SELECT f.l_product_id,
               COALESCE(SUM(f.l_quantity) FILTER (WHERE f.l_status <> 'CANCELLED'), 0) AS p_units
        FROM filtered f
        GROUP BY f.l_product_id
    ),
    overall AS (
        SELECT COUNT(DISTINCT f.l_order_id) AS o_orders,
               COUNT(DISTINCT f.l_order_id) FILTER (WHERE f.l_status <> 'CANCELLED') AS o_paid_orders,
               COALESCE(SUM(f.l_total) FILTER (WHERE f.l_status <> 'CANCELLED'), 0) AS o_revenue,
               COUNT(DISTINCT f.l_member_id) AS o_customers
        FROM filtered f
    )
    SELECT
        f.l_order_id,
        TO_CHAR(f.l_order_datetime, 'DD Mon YYYY'),
        f.l_customer_name,
        CASE f.l_gender WHEN 'M' THEN 'Male' WHEN 'F' THEN 'Female' ELSE f.l_gender END,
        CASE f.l_age_group
            WHEN 'UNDER_25' THEN 'Under 25'
            WHEN '25_34'    THEN '25-34'
            WHEN '35_44'    THEN '35-44'
            ELSE '45+'
        END,
        f.l_product_name,
        f.l_product_type,
        f.l_quantity,
        ROUND(f.l_unit_price, 2),
        ROUND(f.l_total, 2),
        f.l_status,
        cs.c_orders,
        ROUND(cs.c_spending, 2),
        ps.p_units,
        o.o_orders,
        ROUND(o.o_revenue, 2),
        o.o_customers,
        ROUND(CASE WHEN o.o_paid_orders = 0 THEN 0 ELSE o.o_revenue / o.o_paid_orders END, 2)
    FROM filtered f
    JOIN customer_stats cs ON cs.l_member_id = f.l_member_id
    JOIN product_stats  ps ON ps.l_product_id = f.l_product_id
    CROSS JOIN overall o
    ORDER BY
        CASE WHEN v_sort_by = 'total_amount'     THEN f.l_total      END DESC NULLS LAST,
        CASE WHEN v_sort_by = 'customer_name'    THEN f.l_customer_name END ASC NULLS LAST,
        CASE WHEN v_sort_by = 'status'           THEN f.l_status     END ASC NULLS LAST,
        CASE WHEN v_sort_by = 'most_orders'      THEN cs.c_orders    END DESC NULLS LAST,
        CASE WHEN v_sort_by = 'highest_spending' THEN cs.c_spending  END DESC NULLS LAST,
        CASE WHEN v_sort_by = 'top_selling'      THEN ps.p_units     END DESC NULLS LAST,
        -- keep a customer's (or product's) rows together after the main sort
        CASE WHEN v_sort_by IN ('most_orders', 'highest_spending') THEN f.l_customer_name END ASC NULLS LAST,
        CASE WHEN v_sort_by = 'top_selling' THEN f.l_product_name END ASC NULLS LAST,
        -- default and tie-break: latest order first
        f.l_order_datetime DESC,
        f.l_order_id DESC,
        f.l_product_name ASC;
END;
$$;
