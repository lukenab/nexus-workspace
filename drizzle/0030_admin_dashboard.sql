-- The numbers of the admin dashboard: new accounts per day, and how much each feature is used. Both give counts only, never anything a person
-- wrote. They run as the owner, like the other admin functions (drizzle/0022): who may CALL them (only the owner of the project) is decided in
-- the app by requireOwner().

-- New accounts per day for the last p_days days (today included), in Vietnam time, with a zero for a day nobody joined.
CREATE FUNCTION nexus_admin_signups(p_days integer)
RETURNS TABLE (day date, n integer)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT d::date, (count(u.id))::integer
  FROM generate_series((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - (greatest(least(p_days, 366), 1) - 1), (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, interval '1 day') AS d
  LEFT JOIN users u ON (u.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = d::date
  GROUP BY d
  ORDER BY d
$$;
--> statement-breakpoint
-- How much each feature is used, over every account: how many were made (minutes for focus, cards for review), how many of those in the last
-- 7 days, and how many people have any. The personal tables force row level security, so, like nexus_purged_file_keys (0026), it visits the
-- people one by one and sets who is asking for each.
CREATE FUNCTION nexus_admin_usage()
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
REVOKE ALL ON FUNCTION nexus_admin_signups(integer) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION nexus_admin_usage() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_admin_signups(integer) TO nexus_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION nexus_admin_usage() TO nexus_app;
