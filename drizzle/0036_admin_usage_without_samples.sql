-- The numbers of the admin dashboard leave out the sample data a person gets when they first sign in (the rows listed in sample_rows,
-- drizzle/0034): they are not something the person made, so they must not count as tasks, notes, habits or decks, nor make somebody "a
-- person who uses" the feature. Same function as drizzle/0030, only the four counts that can hold samples changed. Counts only, as before.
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
    SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '7 days') INTO a, b FROM plan_tasks x WHERE x.user_id = u AND NOT EXISTS (SELECT 1 FROM sample_rows s WHERE s.user_id = u AND s.table_name = 'plan_tasks' AND s.row_id = x.id);
    tot[1] := tot[1] + a; wk[1] := wk[1] + b; IF a > 0 THEN ppl[1] := ppl[1] + 1; END IF;
    SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '7 days') INTO a, b FROM notes x WHERE x.user_id = u AND NOT EXISTS (SELECT 1 FROM sample_rows s WHERE s.user_id = u AND s.table_name = 'notes' AND s.row_id = x.id);
    tot[2] := tot[2] + a; wk[2] := wk[2] + b; IF a > 0 THEN ppl[2] := ppl[2] + 1; END IF;
    SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '7 days') INTO a, b FROM habits x WHERE x.user_id = u AND NOT EXISTS (SELECT 1 FROM sample_rows s WHERE s.user_id = u AND s.table_name = 'habits' AND s.row_id = x.id);
    tot[3] := tot[3] + a; wk[3] := wk[3] + b; IF a > 0 THEN ppl[3] := ppl[3] + 1; END IF;
    SELECT count(*), count(*) FILTER (WHERE created_at > now() - interval '7 days') INTO a, b FROM decks x WHERE x.user_id = u AND NOT EXISTS (SELECT 1 FROM sample_rows s WHERE s.user_id = u AND s.table_name = 'decks' AND s.row_id = x.id);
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
