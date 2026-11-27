-- Removes the copies made when the same browser data was imported twice (for example once from localhost and once from the real
-- site, before the import was limited to an empty account). For each group of identical items the OLDEST is kept and the newer
-- copies are removed. What hangs on a removed copy is moved to the kept one first: the links between tasks and notes, and the ticked
-- days of a habit. Run it with the OWNER connection (neondb_owner) in the Neon SQL Editor.
--
--   1. In the SQL Editor run:  select id, email from users;   and copy the id of your account.
--   2. In the line `select set_config('app.user_id', ...)` below, replace the words between the quotes (after the comma) with that id.
--   3. Run the whole script as it is: it ends with ROLLBACK, so NOTHING is changed, and the last result is a table with how many
--      copies it WOULD remove for each kind. If the numbers are what you expect (a copy of everything you imported twice), go on.
--   4. Change the last line `rollback;` to `commit;` and run the whole script again. That removes the copies.
--
-- Items that were changed after the import (a task ticked on one copy only, say) differ from their copy, so they are not seen as
-- copies and stay. Only your own account is touched.
begin;

select set_config('app.user_id', 'PASTE-USER-ID-HERE', true);

-- notes: same category, title, draft, content, source and state
create temp table _notes on commit drop as
select id, first_value(id) over w as keep_id
from notes
where user_id = current_setting('app.user_id')::uuid
window w as (partition by coalesce(category_id::text, ''), title, draft, blocks::text, source, archived_at is null, deleted_at is null order by created_at, id);

-- tasks: same title, subject, day, time, description and priority
create temp table _tasks on commit drop as
select id, first_value(id) over w as keep_id
from plan_tasks
where user_id = current_setting('app.user_id')::uuid
window w as (partition by title, coalesce(subject_id::text, ''), coalesce(due_date::text, ''), due_time, note, prio, archived_at is null, deleted_at is null order by created_at, id);

-- habits: same name, color, days, target, unit and state
create temp table _habits on commit drop as
select id, first_value(id) over w as keep_id
from habits
where user_id = current_setting('app.user_id')::uuid
window w as (partition by name, color, days::text, target, unit, archived_at is null, deleted_at is null order by created_at, id);

-- decks: same title, kind, subject, state and number of items
create temp table _decks on commit drop as
select d.id, first_value(d.id) over w as keep_id
from decks d
where d.user_id = current_setting('app.user_id')::uuid
window w as (partition by d.title, d.kind, coalesce(d.subject_id::text, ''), d.archived_at is null, d.deleted_at is null, (select count(*) from deck_items i where i.deck_id = d.id) order by d.created_at, d.id);

-- documents: same name, type, subject and state
create temp table _docs on commit drop as
select id, first_value(id) over w as keep_id
from documents
where user_id = current_setting('app.user_id')::uuid
window w as (partition by name, ext, coalesce(subject_id::text, ''), status order by created_at, id);

-- what hangs on a copy goes to the kept one first
insert into task_note_links (user_id, task_id, note_id)
select l.user_id, tk.keep_id, nk.keep_id
from task_note_links l
join _tasks tk on tk.id = l.task_id
join _notes nk on nk.id = l.note_id
where l.user_id = current_setting('app.user_id')::uuid
on conflict do nothing;

insert into habit_logs (user_id, habit_id, day, value)
select l.user_id, h.keep_id, l.day, l.value
from habit_logs l
join _habits h on h.id = l.habit_id
where l.user_id = current_setting('app.user_id')::uuid
on conflict do nothing;

-- how many copies there are (the result you read before you commit)
create temp table _result on commit drop as
select 'tasks' as kind, count(*) filter (where id <> keep_id)::int as copies_removed, count(*) filter (where id = keep_id)::int as kept from _tasks
union all select 'notes', count(*) filter (where id <> keep_id)::int, count(*) filter (where id = keep_id)::int from _notes
union all select 'habits', count(*) filter (where id <> keep_id)::int, count(*) filter (where id = keep_id)::int from _habits
union all select 'decks', count(*) filter (where id <> keep_id)::int, count(*) filter (where id = keep_id)::int from _decks
union all select 'documents', count(*) filter (where id <> keep_id)::int, count(*) filter (where id = keep_id)::int from _docs;

delete from plan_tasks where id in (select id from _tasks where id <> keep_id);
delete from notes where id in (select id from _notes where id <> keep_id);
delete from habits where id in (select id from _habits where id <> keep_id);
delete from decks where id in (select id from _decks where id <> keep_id);
delete from documents where id in (select id from _docs where id <> keep_id);

select * from _result order by kind;

rollback;
