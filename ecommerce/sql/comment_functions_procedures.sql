-- Error codes: P0001 validation, P0002 not found, 42501 not allowed

CREATE OR REPLACE PROCEDURE public.create_comment(
    p_member_id INT, p_review_id INT, p_parent_comment_id INT, p_comment_text TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_review_author_id  INT;
    v_parent_review_id  INT;
    v_parent_member_id  INT;
    v_parent_is_deleted BOOLEAN;
BEGIN
    IF p_member_id IS NULL OR p_review_id IS NULL THEN
        RAISE EXCEPTION 'Member and review are required.';
    END IF;
    IF p_comment_text IS NULL OR TRIM(p_comment_text) = '' THEN
        RAISE EXCEPTION 'Comment cannot be empty.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.member WHERE id = p_member_id) THEN
        RAISE EXCEPTION 'Member % does not exist.', p_member_id;
    END IF;

    SELECT member_id INTO v_review_author_id FROM public.review WHERE id = p_review_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review % does not exist.', p_review_id USING ERRCODE = 'P0002';
    END IF;

    IF p_parent_comment_id IS NULL THEN
        -- Top-level: the review author cannot comment on their own review
        IF v_review_author_id = p_member_id THEN
            RAISE EXCEPTION 'You cannot comment on your own review. You can reply to comments from other members instead.'
                USING ERRCODE = '42501';
        END IF;
    ELSE
        SELECT review_id, member_id, is_deleted
        INTO v_parent_review_id, v_parent_member_id, v_parent_is_deleted
        FROM public.comment WHERE id = p_parent_comment_id;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'Comment % does not exist.', p_parent_comment_id USING ERRCODE = 'P0002';
        END IF;
        IF v_parent_review_id <> p_review_id THEN
            RAISE EXCEPTION 'You can only reply to a comment on the same review.';
        END IF;
        IF v_parent_is_deleted THEN
            RAISE EXCEPTION 'You cannot reply to a deleted comment.';
        END IF;
        -- The review author may only reply to comments by OTHER members
        IF v_review_author_id = p_member_id AND v_parent_member_id = p_member_id THEN
            RAISE EXCEPTION 'As the review author, you can only reply to comments from other members.'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    INSERT INTO public.comment (review_id, member_id, parent_comment_id, comment_text)
    VALUES (p_review_id, p_member_id, p_parent_comment_id, TRIM(p_comment_text));
END;
$$;

-- get_comments: the comment tree of one review in display order (replies under their parent).
-- depth 0 = top-level; is_own marks the caller's comments. Usage: SELECT * FROM get_comments(2, 1);
CREATE OR REPLACE FUNCTION public.get_comments(p_member_id INT, p_review_id INT)
RETURNS TABLE (
    comment_id INT, parent_comment_id INT, depth INT, username VARCHAR,
    comment_text TEXT, is_deleted BOOLEAN, is_own BOOLEAN,
    is_review_author BOOLEAN, created_at TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_member_id IS NULL OR p_review_id IS NULL THEN
        RAISE EXCEPTION 'Member and review are required.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.review r WHERE r.id = p_review_id) THEN
        RAISE EXCEPTION 'Review % does not exist.', p_review_id USING ERRCODE = 'P0002';
    END IF;

    RETURN QUERY
    WITH RECURSIVE thread AS (
        SELECT c.id, c.parent_comment_id, c.member_id, c.comment_text,
               c.is_deleted, c.created_at, 0 AS depth, ARRAY[c.id] AS path
        FROM public.comment c
        WHERE c.review_id = p_review_id AND c.parent_comment_id IS NULL
        UNION ALL
        SELECT c.id, c.parent_comment_id, c.member_id, c.comment_text,
               c.is_deleted, c.created_at, t.depth + 1, t.path || c.id
        FROM public.comment c
        JOIN thread t ON c.parent_comment_id = t.id
    )
    SELECT t.id, t.parent_comment_id, t.depth, m.username,
           CASE WHEN t.is_deleted THEN NULL ELSE t.comment_text END,
           t.is_deleted,
           (t.member_id = p_member_id AND NOT t.is_deleted),
           (t.member_id = r.member_id),
           TO_CHAR(t.created_at, 'DD Mon YYYY, HH12:MI AM')
    FROM thread t
    JOIN public.member m ON m.id = t.member_id
    JOIN public.review r ON r.id = p_review_id
    WHERE NOT t.is_deleted
       OR EXISTS (SELECT 1 FROM thread d
                  WHERE t.id = ANY(d.path) AND d.id <> t.id AND NOT d.is_deleted)
    ORDER BY t.path;
END;
$$;

-- delete_comment: soft delete of the member's OWN comment (replies stay)
CREATE OR REPLACE PROCEDURE public.delete_comment(p_member_id INT, p_comment_id INT)
LANGUAGE plpgsql
AS $$
DECLARE
    v_owner_id   INT;
    v_is_deleted BOOLEAN;
BEGIN
    IF p_member_id IS NULL OR p_comment_id IS NULL THEN
        RAISE EXCEPTION 'Member and comment are required.';
    END IF;
    SELECT member_id, is_deleted INTO v_owner_id, v_is_deleted
    FROM public.comment WHERE id = p_comment_id;
    IF NOT FOUND OR v_is_deleted THEN
        RAISE EXCEPTION 'Comment % does not exist.', p_comment_id USING ERRCODE = 'P0002';
    END IF;
    IF v_owner_id <> p_member_id THEN
        RAISE EXCEPTION 'You can only delete your own comments.' USING ERRCODE = '42501';
    END IF;
    UPDATE public.comment SET is_deleted = TRUE WHERE id = p_comment_id;
END;
$$;