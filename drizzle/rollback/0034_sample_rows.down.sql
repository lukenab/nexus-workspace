-- Rolls back 0034_sample_rows, 0035_sample_rows_rls and 0036_admin_usage_without_samples: drops the sample_rows table (with its policy) and puts the
-- admin usage function of 0030 back. sample_rows only says which rows were given as sample data; the rows stay, they just stop being "samples".
-- Run it by hand with the OWNER connection, then delete the last three rows of drizzle.__drizzle_migrations (by created_at) so a later
-- `npm run db:migrate` applies them again. It can be run twice.
CREATE OR REPLACE FUNCTION nexus_admin_usage()
RETURNS TABLE (feature text, total bigint, last_7d bigint, people integer)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  u uuid;
  tot bigint[] := ARRAY[0, 0, 0, 0, 0, 0]::bigint[];
  wk bigint[] := ARRAY[0, 0, 0, 0, 0, 0]::bigint[];
  ppl integer[] := ARRAY[0, 0, 0, 0, 0, 0];
  a bigint;
  b bigint;
BEGIN
  FOR u IN SELECT id FROM users LOOP
    PERFORM set_config('app.user_id', u::text, true);
    SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '7 days') INTO a, b FROM plan_tasks WHERE user_id = u;
    tot[1] := tot[1] + a; wk[1] := wk[1] + b; IF a > 0 THEN ppl[1] := ppl[1] + 1; END IF;
    SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '7 days') INTO a, b FROM notes WHERE user_id = u;
    tot[2] := tot[2] + a; wk[2] := wk[2] + b; IF a > 0 THEN ppl[2] := ppl[2] + 1; END IF;
    SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '7 days') INTO a, b FROM habits WHERE user_id = u;
    tot[3] := tot[3] + a; wk[3] := wk[3] + b; IF a > 0 THEN ppl[3] := ppl[3] + 1; END IF;
    SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '7 days') INTO a, b FROM decks WHERE user_id = u;
    tot[4] := tot[4] + a; wk[4] := wk[4] + b; IF a > 0 THEN ppl[4] := ppl[4] + 1; END IF;
    SELECT coalesce(sum(minutes), 0), coalesce(sum(minutes) FILTER (WHERE day > (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 7), 0) INTO a, b FROM focus_tally WHERE user_id = u;
    tot[5] := tot[5] + a; wk[5] := wk[5] + b; IF a > 0 THEN ppl[5] := ppl[5] + 1; END IF;
    SELECT coalesce(sum(n), 0), coalesce(sum(n) FILTER (WHERE day > (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 7), 0) INTO a, b FROM review_tally WHERE user_id = u;
    tot[6] := tot[6] + a; wk[6] := wk[6] + b; IF a > 0 THEN ppl[6] := ppl[6] + 1; END IF;
  END LOOP;
  PERFORM set_config('app.user_id', '', true);
  RETURN QUERY
    SELECT x.f, x.t, x.w, x.p
    FROM unnest(ARRAY['tasks', 'notes', 'habits', 'decks', 'focus', 'review'], tot, wk, ppl) AS x(f, t, w, p);
END
$$;
--> statement-breakpoint
DROP TABLE IF EXISTS sample_rows;
