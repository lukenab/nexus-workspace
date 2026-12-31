import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { NoteBlock } from "@/types/nexus";
import type { PlanOptionsDoc } from "@/types/plan-options";

/**
 * Nexus database (Postgres). Every table that holds a person's own data carries `user_id` (NOT NULL, indexed,
 * ON DELETE CASCADE) and is under row level security (drizzle/0001_rls.sql). Children repeat `user_id` and point to
 * their parent with a composite key (user_id, id), so a child can never belong to somebody else than its parent.
 * Every unique constraint includes `user_id`.
 */

const id = () => uuid("id").primaryKey().defaultRandom();
const userId = () => uuid("user_id").notNull();
const at = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();

/** The only table without `user_id`: a row is a person. Created through `nexus_upsert_user()` at sign-in. */
export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name"),
  image: text("image"),
  /** Set once the first-login sample data has been created. */
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
  createdAt: at("created_at"),
  /** The last time the person opened the app (at most one write an hour, see touchLastSeen): the numbers of the admin page. */
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
});

const owner = () => userId().references(() => users.id, { onDelete: "cascade" });

/**
 * Who may use the Gmail trial and who may use Spotify (not who may sign in: anybody with a verified Google account may). Not personal data (no `user_id`): it is the
 * guest list the owner keeps. The app role has no direct access: it reads and changes it only through the SECURITY DEFINER
 * functions nexus_allowed_email(), nexus_allow_email(), nexus_disallow_email() and nexus_list_allowed_emails() (drizzle/0010).
 */
export const allowedEmails = pgTable(
  "allowed_emails",
  {
    email: text("email").primaryKey(),
    role: text("role").notNull().default("member"),
    gmailBeta: boolean("gmail_beta").notNull().default(false),
    /** May use Spotify in Nexus (the owner of the project always may). */
    spotify: boolean("spotify").notNull().default(false),
    note: text("note").notNull().default(""),
    invitedAt: at("invited_at"),
  },
  (t) => [
    check("allowed_emails_email_check", sql`${t.email} = lower(btrim(${t.email})) and ${t.email} like '_%@_%._%'`),
    check("allowed_emails_role_check", sql`${t.role} in ('owner', 'member')`),
  ],
);

/** Personal settings (the settings store) and the quote shown above the plan table. */
export const userSettings = pgTable("user_settings", {
  userId: owner().primaryKey(),
  settings: jsonb("settings").$type<Record<string, unknown>>().notNull().default({}),
  quote: text("quote").notNull().default(""),
  /** IANA time zone: what "today" means for this person (Asia/Ho_Chi_Minh unless they change it). */
  tz: text("tz").notNull().default("Asia/Ho_Chi_Minh"),
  /** The statuses and priorities the person added to the built-in ones (their names, colors and what a status counts as). */
  planOptions: jsonb("plan_options").$type<PlanOptionsDoc>().notNull().default({ status: [], prio: [] }),
  updatedAt: at("updated_at"),
});

/**
 * The person's subjects (môn): the shared list that tasks (and later decks and documents) point to by id. The name is unique
 * per person ignoring case; `archived_at` hides a subject from the choices without touching its data. Deleting one that is still
 * pointed to is refused by the foreign keys.
 */
export const subjects = pgTable(
  "subjects",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    /** One of the eight palette colors (checked in code). */
    color: text("color").notNull(),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: at("created_at"),
  },
  (t) => [
    unique("subjects_user_id_key").on(t.userId, t.id),
    uniqueIndex("subjects_user_name_key").on(t.userId, sql`lower(${t.name})`),
    index("subjects_user_idx").on(t.userId),
    check("subjects_name_check", sql`char_length(${t.name}) between 1 and 30 and ${t.name} = btrim(${t.name})`),
  ],
);

export const planTasks = pgTable(
  "plan_tasks",
  {
    id: id(),
    userId: owner(),
    title: text("title").notNull().default(""),
    /** null = Cá nhân */
    subjectId: uuid("subject_id"),
    status: text("status").notNull().default("todo"),
    prio: text("prio").notNull().default("mid"),
    /** The id of the status the person made (its group is in `status`); null = the built-in one of that group. */
    statusKey: text("status_key"),
    /** The id of the priority the person made (`prio` then stays "mid"); null = the built-in one. */
    prioKey: text("prio_key"),
    /** null = no date */
    dueDate: date("due_date", { mode: "string" }),
    /** 'HH:MM' or '' */
    dueTime: text("due_time").notNull().default(""),
    /** When to remind, in minutes before the time of the task: null = the person's default, -1 = never, 0 = at the time. */
    remindMin: integer("remind_min"),
    /** How long the person expects the task to take, in minutes (null = not said): what "Nhìn lại" compares the time really spent with. */
    estimateMin: integer("estimate_min"),
    note: text("note").notNull().default(""),
    starred: boolean("starred").notNull().default(false),
    position: integer("position").notNull().default(0),
    /** When the task became Xong (null while it is not): what "Nhìn lại" counts per day. Tasks finished before this column existed have none. */
    doneAt: timestamp("done_at", { withTimezone: true }),
    /** Put away (Lưu trữ): hidden everywhere until restored. */
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    /** "Xóa vĩnh viễn": hidden at once, wiped for good by nexus_purge_deleted() after 24 hours so "Hoàn tác" has time. */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: at("created_at"),
    updatedAt: at("updated_at"),
  },
  (t) => [
    unique("plan_tasks_user_id_key").on(t.userId, t.id),
    foreignKey({ columns: [t.userId, t.subjectId], foreignColumns: [subjects.userId, subjects.id], name: "plan_tasks_subject_fk" }),
    index("plan_tasks_user_idx").on(t.userId),
    index("plan_tasks_user_subject_idx").on(t.userId, t.subjectId),
    index("plan_tasks_user_archived_idx").on(t.userId, t.archivedAt),
    index("plan_tasks_user_deleted_idx").on(t.userId, t.deletedAt),
    index("plan_tasks_user_due_idx").on(t.userId, t.dueDate),
    check("plan_tasks_status_check", sql`${t.status} in ('todo', 'doing', 'done')`),
    check("plan_tasks_prio_check", sql`${t.prio} in ('high', 'mid', 'low')`),
    check("plan_tasks_estimate_check", sql`${t.estimateMin} is null or (${t.estimateMin} between 1 and 14400)`),
    check("plan_tasks_remind_check", sql`${t.remindMin} is null or (${t.remindMin} >= -1 and ${t.remindMin} <= 10080)`),
  ],
);

export const planSubtasks = pgTable(
  "plan_subtasks",
  {
    id: id(),
    userId: userId(),
    taskId: uuid("task_id").notNull(),
    position: integer("position").notNull().default(0),
    text: text("text").notNull().default(""),
    done: boolean("done").notNull().default(false),
  },
  (t) => [
    foreignKey({ columns: [t.userId, t.taskId], foreignColumns: [planTasks.userId, planTasks.id], name: "plan_subtasks_task_fk" }).onDelete("cascade"),
    index("plan_subtasks_user_idx").on(t.userId),
    index("plan_subtasks_task_idx").on(t.taskId),
  ],
);

export const noteCategories = pgTable(
  "note_categories",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull(),
    color: text("color").notNull().default("#8a9592"),
    position: integer("position").notNull().default(0),
  },
  (t) => [
    unique("note_categories_user_id_key").on(t.userId, t.id),
    unique("note_categories_user_name_key").on(t.userId, t.name),
    index("note_categories_user_idx").on(t.userId),
  ],
);

export const notes = pgTable(
  "notes",
  {
    id: id(),
    userId: owner(),
    /** null = no category (shown in "Hộp thư") */
    categoryId: uuid("category_id"),
    title: text("title").notNull().default(""),
    pinned: boolean("pinned").notNull().default(false),
    /** Text of the "Viết tiếp…" box. */
    draft: text("draft").notNull().default(""),
    blocks: jsonb("blocks").$type<NoteBlock[]>().notNull().default([]),
    /** Where the note came from ('gmail' for emails saved from the mailbox). */
    source: text("source").notNull().default("manual"),
    /** Put away (Lưu trữ): hidden everywhere until restored. */
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    /** "Xóa vĩnh viễn": hidden at once, wiped for good by nexus_purge_deleted() after 24 hours so "Hoàn tác" has time. */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: at("created_at"),
    updatedAt: at("updated_at"),
  },
  (t) => [
    unique("notes_user_id_key").on(t.userId, t.id),
    foreignKey({ columns: [t.userId, t.categoryId], foreignColumns: [noteCategories.userId, noteCategories.id], name: "notes_category_fk" }),
    index("notes_user_idx").on(t.userId),
    index("notes_user_category_idx").on(t.userId, t.categoryId),
    index("notes_user_archived_idx").on(t.userId, t.archivedAt),
    index("notes_user_deleted_idx").on(t.userId, t.deletedAt),
    check("notes_source_check", sql`${t.source} in ('manual', 'gmail')`),
  ],
);

/** Task ↔ note links (a link is one row, so both sides see it). */
export const taskNoteLinks = pgTable(
  "task_note_links",
  { userId: userId(), taskId: uuid("task_id").notNull(), noteId: uuid("note_id").notNull() },
  (t) => [
    primaryKey({ columns: [t.userId, t.taskId, t.noteId] }),
    foreignKey({ columns: [t.userId, t.taskId], foreignColumns: [planTasks.userId, planTasks.id], name: "task_note_links_task_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.noteId], foreignColumns: [notes.userId, notes.id], name: "task_note_links_note_fk" }).onDelete("cascade"),
    index("task_note_links_user_idx").on(t.userId),
  ],
);

export const habits = pgTable(
  "habits",
  {
    id: id(),
    userId: owner(),
    name: text("name").notNull().default(""),
    color: text("color").notNull(),
    /** 0 = T2 … 6 = CN, at least one. */
    days: smallint("days").array().notNull(),
    /** 0 = tick once a day, > 0 = a count per day. */
    target: integer("target").notNull().default(0),
    unit: text("unit").notNull().default(""),
    /** Not read any more: it was how much one tap added when a habit could be counted in ml (500). Migration 0056 made those habits plain counts and left the number, so its rollback can tell which they were. */
    step: integer("step").notNull().default(1),
    position: integer("position").notNull().default(0),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: at("created_at"),
  },
  (t) => [
    unique("habits_user_id_key").on(t.userId, t.id),
    index("habits_user_idx").on(t.userId),
    index("habits_user_archived_idx").on(t.userId, t.archivedAt),
    index("habits_user_deleted_idx").on(t.userId, t.deletedAt),
    check("habits_days_check", sql`cardinality(${t.days}) between 1 and 7`),
    check("habits_target_check", sql`${t.target} between 0 and 99`),
    check("habits_step_check", sql`${t.step} between 1 and 10000`),
  ],
);

export const habitLogs = pgTable(
  "habit_logs",
  {
    userId: userId(),
    habitId: uuid("habit_id").notNull(),
    day: date("day", { mode: "string" }).notNull(),
    value: integer("value").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.habitId, t.day] }),
    foreignKey({ columns: [t.userId, t.habitId], foreignColumns: [habits.userId, habits.id], name: "habit_logs_habit_fk" }).onDelete("cascade"),
    index("habit_logs_user_idx").on(t.userId),
    index("habit_logs_user_day_idx").on(t.userId, t.day),
    check("habit_logs_value_check", sql`${t.value} > 0`),
  ],
);

/** What a person wrote in "Feedback Nexus" (the sidebar): the owner of the project reads it on the admin page (drizzle/0024). */
export const feedback = pgTable(
  "feedback",
  {
    id: id(),
    userId: owner(),
    message: text("message").notNull(),
    /** The page the person was on when they sent it, e.g. "/note". */
    page: text("page").notNull().default(""),
    /** What the owner of the project sorted it as: "" (not yet), bug, idea, ui or other (config/feedback.ts). */
    category: text("category").notNull().default(""),
    /** Where the owner is with it: new, doing or done. */
    status: text("status").notNull().default("new"),
    createdAt: at("created_at"),
  },
  (t) => [
    index("feedback_user_idx").on(t.userId),
    check("feedback_message_check", sql`char_length(${t.message}) between 1 and 2000`),
    check("feedback_page_check", sql`char_length(${t.page}) <= 200`),
    check("feedback_category_check", sql`${t.category} in ('', 'bug', 'idea', 'ui', 'other')`),
    check("feedback_status_check", sql`${t.status} in ('new', 'doing', 'done')`),
  ],
);

/** The shared daily streak (chuỗi lửa): one row per person. */
export const streakState = pgTable("streak_state", {
  userId: owner().primaryKey(),
  count: integer("count").notNull().default(0),
  best: integer("best").notNull().default(0),
  lastCountedDay: date("last_counted_day", { mode: "string" }),
  day: date("day", { mode: "string" }),
  todayTaskIds: text("today_task_ids").array().notNull().default(sql`'{}'::text[]`),
  history: jsonb("history").$type<Record<string, string>>().notNull().default({}),
  restoreMonth: text("restore_month").notNull().default(""),
  restoreUsed: integer("restore_used").notNull().default(0),
  pending: jsonb("pending").$type<{ k: number; prev: number; since: string } | null>(),
  updatedAt: at("updated_at"),
});

/** A deck of cards or quiz questions of one subject (Học tập). */
export const decks = pgTable(
  "decks",
  {
    id: id(),
    userId: owner(),
    subjectId: uuid("subject_id"),
    title: text("title").notNull().default(""),
    /** 'cards' (flip a card) or 'quiz' (pick an answer). */
    kind: text("kind").notNull().default("cards"),
    /** When it was last studied, for "Tiếp tục học". */
    lastAt: timestamp("last_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    /** "Tạm dừng ôn": the deck's items do not count as due (and are left out of today's round) while this is on; the progress is kept. */
    paused: boolean("paused").notNull().default(false),
    /** The last day it stays paused ('YYYY-MM-DD'); null = until the person resumes it. */
    pausedUntil: date("paused_until", { mode: "string" }),
    createdAt: at("created_at"),
    updatedAt: at("updated_at"),
  },
  (t) => [
    unique("decks_user_id_key").on(t.userId, t.id),
    foreignKey({ columns: [t.userId, t.subjectId], foreignColumns: [subjects.userId, subjects.id], name: "decks_subject_fk" }),
    index("decks_user_idx").on(t.userId),
    index("decks_user_subject_idx").on(t.userId, t.subjectId),
    index("decks_user_archived_idx").on(t.userId, t.archivedAt),
    index("decks_user_deleted_idx").on(t.userId, t.deletedAt),
    check("decks_kind_check", sql`${t.kind} in ('cards', 'quiz')`),
  ],
);

/**
 * A picture of a question (a table, a diagram: whatever the text cannot say), kept in the private bucket under `storageKey` like a document.
 * Not tied to a deck or an item by a foreign key at this end: the browser sends the picture first and the item later, so a row may wait for
 * its item for a while. A row that no item (and no share waiting to be answered) uses, after two days, is swept by the daily cron route
 * (`nexus_sweep_item_images`, drizzle/0041): that covers a question that was removed, a picture that was replaced, a deck wiped for good and an upload that was abandoned.
 */
export const itemImages = pgTable(
  "item_images",
  {
    id: id(),
    userId: owner(),
    storageKey: text("storage_key").notNull(),
    mime: text("mime").notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    /** 'uploading' until the browser says the file is there and the server has seen it, then 'ready'. */
    status: text("status").notNull().default("uploading"),
    createdAt: at("created_at"),
  },
  (t) => [
    unique("item_images_user_id_key").on(t.userId, t.id),
    index("item_images_user_idx").on(t.userId),
    check("item_images_status_check", sql`${t.status} in ('uploading', 'ready')`),
    check("item_images_mime_check", sql`${t.mime} in ('image/webp', 'image/jpeg', 'image/png')`),
  ],
);

/** One card or question of a deck, with where it is in the spaced repetition (ease, interval in days, the day it is due). */
export const deckItems = pgTable(
  "deck_items",
  {
    id: id(),
    userId: userId(),
    deckId: uuid("deck_id").notNull(),
    position: integer("position").notNull().default(0),
    question: text("question").notNull().default(""),
    answer: text("answer").notNull().default(""),
    /** Quiz only: the options, which one is right, and why. */
    options: jsonb("options").$type<string[] | null>(),
    answerIndex: integer("answer_index"),
    /** Quiz only: when two or more options are right, the positions of all of them (in order, `answer_index` is the first); null for one right answer. */
    answerIndexes: smallint("answer_indexes").array(),
    explanation: text("explanation"),
    /** A question's picture (see `itemImages`); null for none. */
    imageId: uuid("image_id"),
    ease: doublePrecision("ease").notNull().default(2.5),
    intervalDays: integer("interval_days").notNull().default(0),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    /** How the item stands in the current pass through its deck, for the bar of the deck: 0 not done yet, 1 done and not forgotten, 2 forgotten; null = never recorded (read from the schedule). */
    lastResult: smallint("last_result"),
    updatedAt: at("updated_at"),
  },
  (t) => [
    unique("deck_items_user_id_key").on(t.userId, t.id),
    foreignKey({ columns: [t.userId, t.deckId], foreignColumns: [decks.userId, decks.id], name: "deck_items_deck_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.imageId], foreignColumns: [itemImages.userId, itemImages.id], name: "deck_items_image_fk" }),
    index("deck_items_user_idx").on(t.userId),
    index("deck_items_deck_idx").on(t.userId, t.deckId),
    check("deck_items_interval_check", sql`${t.intervalDays} between 0 and 36500`),
    check("deck_items_last_result_check", sql`${t.lastResult} is null or ${t.lastResult} between 0 and 2`),
    check("deck_items_answer_indexes_check", sql`${t.answerIndexes} is null or cardinality(${t.answerIndexes}) between 2 and 8`),
  ],
);

/** A file the person added (the file itself is in R2 under `storageKey`; null for a document that was only noted down, with no file). */
export const documents = pgTable(
  "documents",
  {
    id: id(),
    userId: owner(),
    subjectId: uuid("subject_id"),
    name: text("name").notNull(),
    /** "PDF", "PPTX", "DOCX" or "ẢNH". */
    ext: text("ext").notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    storageKey: text("storage_key"),
    /** 'uploading' until the browser says the file is there and the server has seen it, then 'ready'; 'nofile' when there is none. */
    status: text("status").notNull().default("uploading"),
    createdAt: at("created_at"),
  },
  (t) => [
    unique("documents_user_id_key").on(t.userId, t.id),
    foreignKey({ columns: [t.userId, t.subjectId], foreignColumns: [subjects.userId, subjects.id], name: "documents_subject_fk" }),
    index("documents_user_idx").on(t.userId),
    index("documents_user_subject_idx").on(t.userId, t.subjectId),
    check("documents_status_check", sql`${t.status} in ('uploading', 'ready', 'nofile')`),
  ],
);

/**
 * A file attached to a task in Kế hoạch or to a note in Ghi chú (exactly one of `taskId` and `noteId`; the file itself is in R2 under
 * `storageKey`, like a document of Học tập). Goes with its task or note. The name says "task" because tasks came first.
 */
export const taskFiles = pgTable(
  "task_files",
  {
    id: id(),
    userId: owner(),
    taskId: uuid("task_id"),
    noteId: uuid("note_id"),
    name: text("name").notNull(),
    /** "PDF", "PPTX", "DOCX", "XLSX", "TXT" or "ẢNH". */
    ext: text("ext").notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    storageKey: text("storage_key").notNull(),
    /** 'uploading' until the browser says the file is there and the server has seen it, then 'ready'. */
    status: text("status").notNull().default("uploading"),
    createdAt: at("created_at"),
  },
  (t) => [
    unique("task_files_user_id_key").on(t.userId, t.id),
    foreignKey({ columns: [t.userId, t.taskId], foreignColumns: [planTasks.userId, planTasks.id], name: "task_files_task_fk" }).onDelete("cascade"),
    foreignKey({ columns: [t.userId, t.noteId], foreignColumns: [notes.userId, notes.id], name: "task_files_note_fk" }).onDelete("cascade"),
    index("task_files_user_idx").on(t.userId),
    index("task_files_user_task_idx").on(t.userId, t.taskId),
    index("task_files_user_note_idx").on(t.userId, t.noteId),
    check("task_files_status_check", sql`${t.status} in ('uploading', 'ready')`),
    check("task_files_owner_check", sql`(${t.taskId} is null) <> (${t.noteId} is null)`),
  ],
);

/** How many items were reviewed, and how many remembered right, on one day for one subject (null = no subject): the numbers of Tiến độ. */
export const reviewTally = pgTable(
  "review_tally",
  {
    userId: owner(),
    day: date("day", { mode: "string" }).notNull(),
    subjectId: uuid("subject_id"),
    n: integer("n").notNull().default(0),
    right: integer("right").notNull().default(0),
    /** How many of the `n` answers were on an item never answered before (the new items of the day: what the daily limit of new items counts). */
    fresh: integer("fresh").notNull().default(0),
  },
  (t) => [
    uniqueIndex("review_tally_key").on(t.userId, t.day, sql`coalesce(${t.subjectId}, '00000000-0000-0000-0000-000000000000'::uuid)`),
    foreignKey({ columns: [t.userId, t.subjectId], foreignColumns: [subjects.userId, subjects.id], name: "review_tally_subject_fk" }).onDelete("cascade"),
    index("review_tally_user_idx").on(t.userId),
    check("review_tally_check", sql`${t.n} >= 0 and ${t.right} between 0 and ${t.n}`),
    check("review_tally_fresh_check", sql`${t.fresh} between 0 and ${t.n}`),
  ],
);

/** Minutes of focus (the Pomodoro timer) on one day, the number behind "đã tập trung bao lâu" in Nexa's summary. One row per person and day. */
export const focusTally = pgTable(
  "focus_tally",
  {
    userId: owner(),
    day: date("day", { mode: "string" }).notNull(),
    minutes: integer("minutes").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.day] }),
    index("focus_tally_user_idx").on(t.userId),
    check("focus_tally_minutes_check", sql`${t.minutes} between 1 and 1440`),
  ],
);

/**
 * One stretch of focus (the Pomodoro timer on a task): when it began, how many seconds it counted, and the task it was for. A row is never changed, only added or deleted (the id is made by the browser,
 * so sending it twice adds it once). `title` and `subject_id` are the task's as they were, so a task that is deleted or moved later does not empty the record; `task_id` has no foreign key for the same reason.
 * `day` is the habit day (it starts at 04:00 in the person's time zone), decided by the browser.
 */
export const focusSessions = pgTable(
  "focus_sessions",
  {
    id: id(),
    userId: owner(),
    taskId: uuid("task_id"),
    title: text("title").notNull().default(""),
    subjectId: uuid("subject_id"),
    /** 'pomodoro'; 'manual' is a stopwatch the app no longer has, still accepted for rows that were already sent. */
    kind: text("kind").notNull().default("pomodoro"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    seconds: integer("seconds").notNull(),
    day: date("day", { mode: "string" }).notNull(),
    createdAt: at("created_at"),
  },
  (t) => [
    index("focus_sessions_user_day_idx").on(t.userId, t.day),
    index("focus_sessions_user_task_idx").on(t.userId, t.taskId),
    check("focus_sessions_kind_check", sql`${t.kind} in ('pomodoro', 'manual')`),
    check("focus_sessions_seconds_check", sql`${t.seconds} between 1 and 14400`),
    check("focus_sessions_title_check", sql`char_length(${t.title}) <= 200`),
  ],
);

/**
 * The person's Gmail connection (one row each). The refresh token is stored encrypted (AES-256-GCM, key from
 * GMAIL_TOKEN_KEY); it never leaves the server. `last_attempt_at` is the last time a sync was started (rate limit),
 * `last_sync_at` the last time one finished well.
 */
export const gmailConnections = pgTable(
  "gmail_connections",
  {
    userId: owner().primaryKey(),
    googleEmail: text("google_email").notNull(),
    refreshTokenEnc: text("refresh_token_enc").notNull(),
    scope: text("scope").notNull(),
    status: text("status").notNull().default("active"),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    createdAt: at("created_at"),
  },
  (t) => [check("gmail_connections_status_check", sql`${t.status} in ('active', 'reauth')`)],
);

/** Emails fetched from Gmail: only who, what, a short extract, when and the ids. Never the full message. */
export const gmailItems = pgTable(
  "gmail_items",
  {
    id: id(),
    userId: owner(),
    gmailMessageId: text("gmail_message_id").notNull(),
    threadId: text("thread_id").notNull().default(""),
    fromName: text("from_name").notNull().default(""),
    subject: text("subject").notNull().default(""),
    snippet: text("snippet").notNull().default(""),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),
    status: text("status").notNull().default("pending"),
    /** The note made when the email was saved (null otherwise; set null again if that note is deleted, see drizzle/0003). */
    noteId: uuid("note_id"),
    createdAt: at("created_at"),
  },
  (t) => [
    unique("gmail_items_user_message_key").on(t.userId, t.gmailMessageId),
    unique("gmail_items_user_id_key").on(t.userId, t.id),
    index("gmail_items_user_idx").on(t.userId),
    index("gmail_items_user_status_idx").on(t.userId, t.status, t.receivedAt),
    check("gmail_items_status_check", sql`${t.status} in ('pending', 'saved', 'skipped')`),
  ],
);

/**
 * Where a person stopped in a round on a deck, so the round can go on on any device: a round of multiple choice
 * (components/learn/quiz-session.tsx, `kind` 'quiz') or of flashcards (components/learn/review-session.tsx, `kind` 'cards'); one row for
 * each deck and kind, replaced after every answer. `state` is what lib/quiz-save.ts packs (the order of the questions, the answers
 * so far, what each card still owes); it holds no more than the deck's own text. The row goes when the round ends or the deck is deleted.
 */
export const quizRuns = pgTable(
  "quiz_runs",
  {
    userId: owner(),
    deckId: uuid("deck_id").notNull(),
    kind: text("kind").notNull().default("quiz"),
    state: jsonb("state").$type<Record<string, unknown>>().notNull(),
    updatedAt: at("updated_at"),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.deckId, t.kind] }),
    foreignKey({ columns: [t.userId, t.deckId], foreignColumns: [decks.userId, decks.id], name: "quiz_runs_deck_fk" }).onDelete("cascade"),
    index("quiz_runs_user_idx").on(t.userId),
    check("quiz_runs_kind_check", sql`${t.kind} in ('quiz', 'cards')`),
    check("quiz_runs_size_check", sql`pg_column_size(${t.state}) <= 262144`),
  ],
);

/**
 * Which rows a person got as sample data when they first signed in (a task, a note, a habit, a deck): the page shows "Xóa dữ liệu mẫu" while
 * any of them is still in use, and that button puts exactly these rows away. The rows themselves are ordinary rows of their own tables, so
 * nothing else in the app knows about samples; the admin numbers leave them out (drizzle/0036). `row_id` points at a row of `table_name`
 * (no foreign key: it is one of four tables), and a row that went with its target costs nothing: it is deleted with the person.
 */
export const sampleRows = pgTable(
  "sample_rows",
  {
    userId: owner(),
    tableName: text("table_name").notNull(),
    rowId: uuid("row_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.tableName, t.rowId] }),
    index("sample_rows_user_idx").on(t.userId),
    check("sample_rows_table_check", sql`${t.tableName} in ('plan_tasks', 'notes', 'habits', 'decks')`),
  ],
);

/**
 * A deck or a note the owner of the project sent to another person: a copy made at the moment of sending (`payload`: the cards and their
 * answers, or the blocks of the note; nothing of the sender's schedule or links), which the recipient adds to their own data or turns down.
 * Nothing of the sender's own rows is shared, so row level security stays "a person reaches only their own rows": both ends see the share
 * (policies in drizzle/0038), only the sender writes it and only the recipient answers it. Once answered, `payload` is emptied (what the
 * recipient took is theirs now), and the row stays as the record. Not in USER_TABLES: it has two people, not one `user_id`. Names are kept
 * as they were when it was sent, so neither end reads the other's row in `users`.
 */
export const shares = pgTable(
  "shares",
  {
    id: id(),
    senderId: uuid("sender_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    recipientId: uuid("recipient_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    senderName: text("sender_name").notNull().default(""),
    recipientName: text("recipient_name").notNull().default(""),
    /** 'deck' (cards or multiple choice) or 'note'. */
    kind: text("kind").notNull(),
    title: text("title").notNull().default(""),
    /** How many cards or questions a deck has (0 for a note). */
    itemCount: integer("item_count").notNull().default(0),
    /** For a deck: "cards" (flashcards) or "quiz" (multiple choice), kept after the payload is emptied so the sender can still tell which they sent; null for a note, and for a share made before this was kept. */
    deckKind: text("deck_kind"),
    /** The id of the deck or note it was made from, at the sender (no foreign key: it stays when that is deleted, as the record of what was sent); null for a share made before this was kept. It is what tells that two sends are of one document. */
    sourceId: uuid("source_id"),
    payload: jsonb("payload").$type<Record<string, unknown> | null>(),
    /** 'pending' until the recipient answers: 'accepted' or 'declined'; or the sender takes it back while it is still pending: 'revoked'. */
    status: text("status").notNull().default("pending"),
    createdAt: at("created_at"),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
  },
  (t) => [
    index("shares_recipient_idx").on(t.recipientId, t.status),
    index("shares_sender_idx").on(t.senderId),
    check("shares_kind_check", sql`${t.kind} in ('deck', 'note')`),
    check("shares_deck_kind_check", sql`${t.deckKind} is null or ${t.deckKind} in ('cards', 'quiz')`),
    check("shares_status_check", sql`${t.status} in ('pending', 'accepted', 'declined', 'revoked')`),
    check("shares_not_self_check", sql`${t.senderId} <> ${t.recipientId}`),
    check("shares_payload_size_check", sql`${t.payload} is null or pg_column_size(${t.payload}) <= 2097152`),
  ],
);

/**
 * A person the owner of the row will not receive from any more (the person pressed "Chặn người gửi" on something they were sent). One row for each pair: `user_id` is the one who blocks, `blocked_id` the sender.
 * `blocked_name` is the name the sender had when it was blocked, so the list in Cài đặt needs no read of `users`. The sender cannot read this table (row level security is "only your own rows"):
 * the one thing a sender may learn is hidden behind `nexus_share_people()` (drizzle/0055), which leaves a person who blocked them out of the people they can send to, as if the person did not exist.
 */
export const shareBlocks = pgTable(
  "share_blocks",
  {
    userId: owner(),
    blockedId: uuid("blocked_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    blockedName: text("blocked_name").notNull().default(""),
    createdAt: at("created_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.blockedId] }), check("share_blocks_not_self_check", sql`${t.userId} <> ${t.blockedId}`), check("share_blocks_name_check", sql`char_length(${t.blockedName}) <= 300`)],
);

/**
 * The key of the owner's desk assistant (Mavis, a small board beside the computer), at most one per person. Only the SHA-256 of the key is kept: the key itself is shown once, when it is
 * made. It opens nothing but /api/device/* (read only). A request with a key has no person yet, so the key is looked up by nexus_device_key_person() (drizzle/0058).
 */
export const deviceKeys = pgTable(
  "device_keys",
  {
    userId: owner().primaryKey(),
    keyHash: text("key_hash").notNull(),
    createdAt: at("created_at"),
    /** The last time the key was used (written at most once a minute). */
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  },
  (t) => [index("device_keys_hash_idx").on(t.keyHash), check("device_keys_hash_check", sql`${t.keyHash} ~ '^[0-9a-f]{64}$'`)],
);

/** Tables that belong to one person: each must have `user_id`, RLS and a policy (a test checks this; RLS is forced on all but `feedback`, see drizzle/0024). */
export const USER_TABLES = [
  userSettings,
  subjects,
  planTasks,
  planSubtasks,
  noteCategories,
  notes,
  taskNoteLinks,
  habits,
  habitLogs,
  streakState,
  decks,
  itemImages,
  deckItems,
  documents,
  reviewTally,
  focusTally,
  focusSessions,
  shareBlocks,
  deviceKeys,
  gmailConnections,
  gmailItems,
  feedback,
  taskFiles,
  quizRuns,
  sampleRows,
] as const;
