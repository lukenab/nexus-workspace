// Nexus UI data, copied from the approved preview (reference/artifact-source.html).
// Icons are 24x24 stroke paths: render with
// <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg>

export type PageId = 'today' | 'plan' | 'note' | 'habit' | 'learn' | 'gym' | 'relax' | 'archive' | 'settings';
export type NavItem = { id: PageId; label: string; icon: string; mt?: string };
export type TaskGroup = 'over' | 'today' | 'soon';
export type TagName = 'Thiết kế' | 'Dự án' | 'Gym' | 'Tiếng Anh' | 'Thói quen' | 'Học tập';
export type Task = { id: string; g: TaskGroup; when: string; title: string; tag: TagName; done: boolean; star: boolean };
export type SoundId = 'rain' | 'river' | 'street' | 'lofi';
export type SettingsTab = 'ui' | 'remind' | 'account';
export type ThemeMode = 'light' | 'dark' | 'auto';   // auto = dark from 18:00 to 06:00
export type MotionLevel = 0 | 1 | 2 | 3 | 4;

// Logo "Phố chữ N" (two towers joined into an N). Stroke width 2 at 30px in the sidebar.
export const LOGO_PATH = 'M6 21V8.5l2.5-2V21M15.5 21V8c0-1.6.7-3 1.5-4.5.8 1.5 1.5 2.9 1.5 4.5v13M8.5 8.5l7 10M3 21h18';

// mt = extra top margin: "Lưu trữ" starts a second group.
export const NAV: NavItem[] = [
{ id: 'today', label: 'Hôm nay', icon: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4M12 8a4 4 0 100 8 4 4 0 000-8z' },
{ id: 'plan', label: 'Kế hoạch', icon: 'M8 3v3M16 3v3M4 8h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM9 14l2 2 4-4' },
{ id: 'note', label: 'Ghi chú', icon: 'M6 3h9l4 4v13a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zM14 3v5h5M8 13h8M8 17h5' },
{ id: 'habit', label: 'Thói quen', icon: 'M12 3c1 3 4 4.5 4 8.5a4 4 0 11-8 0c0-1.7.7-2.8 1.5-3.8.3 1.2 1 1.8 1.7 2C11.2 8 11 5.5 12 3z' },
{ id: 'learn', label: 'Học tập', icon: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13' },
{ id: 'gym', label: 'Gym', icon: 'M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12' },
{ id: 'relax', label: 'Relax', icon: 'M12 21v-5M12 3l5 7h-3l4 6H6l4-6H7l5-7z' },
{ id: 'archive', label: 'Lưu trữ', icon: 'M3 7l9-4 9 4-9 4-9-4zM3 12l9 4 9-4M3 17l9 4 9-4', mt: '16px' },
{ id: 'settings', label: 'Cài đặt', icon: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6' }
];

export const TASK_GROUPS: { k: TaskGroup; t: string; dotVar: string }[] = [
  { k: 'over', t: 'Quá hạn', dotVar: '--dot-overdue' },
  { k: 'today', t: 'Hôm nay', dotVar: '--dot-today' },
  { k: 'soon', t: 'Sắp tới', dotVar: '--dot-soon' },
];

// tag -> CSS variable prefix in tokens (bg/fg)
export const TAG_VARS: Record<TagName, string> = {
  'Thiết kế': 'design', 'Dự án': 'project', 'Gym': 'gym', 'Tiếng Anh': 'english', 'Thói quen': 'habit', 'Học tập': 'study',
};

export const SAMPLE_TASKS: Task[] = [
{ id: 'a', g: 'over', when: '22/11 · 18:00', title: 'Viết wireframe 5 màn hình', tag: 'Thiết kế', done: false, star: false },
{ id: 'b', g: 'over', when: '23/11 · 20:00', title: 'Tạo repo Nexus trên GitHub', tag: 'Dự án', done: false, star: false },
{ id: 'c', g: 'today', when: '07:30', title: 'Tập Push day: ngực, vai, tay sau', tag: 'Gym', done: false, star: false },
{ id: 'd', g: 'today', when: '09:00', title: 'Dựng appshell Nexus bằng Next.js', tag: 'Dự án', done: false, star: true },
{ id: 'e', g: 'today', when: '14:00', title: 'IELTS Listening: 30 phút', tag: 'Tiếng Anh', done: true, star: false },
{ id: 'f', g: 'today', when: '21:00', title: 'Ghi lại thói quen trong ngày', tag: 'Thói quen', done: false, star: false },
{ id: 'g', g: 'soon', when: '25/11 · 10:00', title: 'Deploy bản xem trước lên Vercel', tag: 'Dự án', done: false, star: true },
{ id: 'h', g: 'soon', when: '27/11 · 19:30', title: 'Ôn roadmap React: hooks nâng cao', tag: 'Học tập', done: false, star: false }
];

export const SAMPLE_HABITS = [
  { name: 'Tiếng Anh 30 phút', now: 5, max: 7 },
  { name: 'Tập gym', now: 3, max: 4 },
  { name: 'Ngủ trước 23:30', now: 4, max: 7 },
];

export const LEVEL_LABELS = ['Tĩnh', 'Rất nhẹ', 'Nhẹ', 'Vừa', 'Sống động'];
export const LEVEL_DESCRIPTIONS = ['Cảnh đứng yên hoàn toàn.', 'Mây trôi, sao lấp lánh khi trời tối.', 'Thêm mặt sông gợn sóng và du thuyền bập bềnh.', 'Thêm ghe chèo qua sông.', 'Thêm xe máy và bảng LED chạy chữ khi trời tối.'];

// Effective level: Relax always uses `level`; other pages use min(level, 2) when `calmAtWork` is on.
export const effectiveLevel = (level: MotionLevel, isRelax: boolean, calmAtWork: boolean): MotionLevel =>
  (isRelax || !calmAtWork ? level : (Math.min(level, 2) as MotionLevel));

export const SOUNDS: [SoundId, string, string][] = [
['rain', 'Mưa', 'M20 16.6A5 5 0 0 0 18 7h-1.3A8 8 0 1 0 4 15.2M8 19v2M8 13v2M16 19v2M16 13v2M12 21v2M12 15v2'],
['river', 'Sóng sông', 'M2 7c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0'],
['street', 'Phố đêm', 'M3 21h18M5 21V8l5-3v16M14 21V10h5v11'],
['lofi', 'Lo-fi', 'M3 14v-2a9 9 0 0 1 18 0v2M3 14h3v6H3zM18 14h3v6h-3z']
];

export const BREAK_PRESETS = [5, 10, 15];          // minutes; custom input accepts 1-180
export const REMIND_TIMES = ['06:30', '07:00', '08:00', '09:00'];
export const REMIND_BEFORE = [5, 15, 30];

export const SETTINGS_TABS: [SettingsTab, string, string, string][] = [
['ui', 'Giao diện', 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-7.8-9-7.8zM7.5 11.5h.01M10.5 7.5h.01M15.5 8.5h.01', 'Chủ đề, cảnh nền và chuyển động. Áp dụng cho mọi trang.'],
['remind', 'Nhắc việc', 'M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0', 'Giờ nhắc mặc định và cách Nexus báo cho bạn.'],
['account', 'Tài khoản', 'M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z', 'Thông tin đăng nhập và dữ liệu của bạn.']
];

// ===== Kế hoạch & Ghi chú (bổ sung) =====
export type CourseCode = 'SWD392' | 'MMA301' | 'SDN302' | 'EXE101';
export type PlanStatus = 'todo' | 'doing' | 'done';
export type PlanPriority = 'high' | 'mid' | 'low';
export type SubTask = { t: string; done: boolean };
// course '' = Cá nhân. date 'YYYY-MM-DD', time 'HH:MM'. links = ids of notes (one source of truth; a note shows tasks that link to it).
export type PlanTask = { id: string; title: string; course: CourseCode | ''; status: PlanStatus; prio: PlanPriority; date: string; time: string; note: string; subs: SubTask[]; links: string[] };

// pill [background, text] — light pills are used in both themes
export const COURSE_PILL: Record<CourseCode | '', [string, string]> = {
  SWD392: ['#e6dcf7', '#5b3a9a'], MMA301: ['#d9e6f7', '#2c5a92'], SDN302: ['#d8efe0', '#2b6b45'], EXE101: ['#f8dcd8', '#9b2c22'], '': ['#ece6d8', '#6b5a2e'],
};
export const COURSE_LABEL = (c: CourseCode | '') => c || 'Cá nhân';
// [label, background, text, dot]
export const STATUS_PILL: Record<PlanStatus, [string, string, string, string]> = {
  todo: ['Chưa bắt đầu', '#e7e9e8', '#3f4a48', '#8a9592'], doing: ['Đang thực hiện', '#dbe8f7', '#24548a', '#2f6f9c'], done: ['Xong', '#dcefe2', '#256b40', '#3f8a6a'],
};
export const STATUS_NEXT: Record<PlanStatus, PlanStatus> = { todo: 'doing', doing: 'done', done: 'todo' };
export const PRIORITY_PILL: Record<PlanPriority, [string, string, string]> = {
  high: ['Cao', '#f8dcd8', '#9b2c22'], mid: ['Trung bình', '#f6e8c9', '#7a5410'], low: ['Thấp', '#e7e9e8', '#3f4a48'],
};
export const PLAN_FILTERS = [['all', 'Tất cả'], ['open', 'Chưa xong'], ['late', 'Quá hạn']] as const;

// Editable, persisted. Shown under the table title; click to edit (text + author).
export const DEFAULT_QUOTE = {
  text: 'Success isn’t always about greatness. It’s about consistency. Consistent hard work leads to success. Greatness will come.',
  by: 'Dwayne Johnson',
};

// dayOffset is relative to today, so sample data always looks current.
export const SAMPLE_PLAN: (Omit<PlanTask, 'date'> & { dayOffset: number })[] = [
  { id: 'p1', title: 'Hoàn thiện API', course: 'SWD392', status: 'doing', prio: 'high', dayOffset: 0, time: '16:00', note: 'Check PR • Hoàn thiện API • Tách backlog', subs: [{ t: 'Check PR', done: true }, { t: 'Hoàn thiện API', done: false }, { t: 'Tách backlog', done: false }], links: ['n2'] },
  { id: 'p2', title: 'Nộp CP3', course: 'EXE101', status: 'todo', prio: 'high', dayOffset: -2, time: '23:59', note: 'Chapter 2 (từ 2.4 đến 2.5)', subs: [], links: [] },
  { id: 'p3', title: 'Giải đề PE', course: 'MMA301', status: 'doing', prio: 'mid', dayOffset: 1, time: '19:30', note: 'Đã làm PE, chưa tìm hiểu Firebase', subs: [], links: ['n3'] },
  { id: 'p4', title: 'Thi thử', course: 'SWD392', status: 'todo', prio: 'high', dayOffset: 2, time: '08:00', note: '', subs: [], links: [] },
  { id: 'p5', title: 'Làm assignment 5', course: 'SDN302', status: 'todo', prio: 'high', dayOffset: 3, time: '23:00', note: 'Assignment lấy điểm bonus', subs: [], links: [] },
  { id: 'p6', title: 'Hoàn thành MVP, soạn slide', course: 'EXE101', status: 'doing', prio: 'high', dayOffset: 4, time: '17:00', note: 'Soạn slide và kịch bản demo', subs: [{ t: 'Slide', done: false }, { t: 'Kịch bản demo', done: false }], links: ['n6'] },
  { id: 'p7', title: 'Báo cáo Design Pattern', course: 'SWD392', status: 'done', prio: 'mid', dayOffset: -3, time: '10:00', note: 'Ứng dụng liên quan tới repository, strategy', subs: [], links: ['n1'] },
  { id: 'p8', title: 'Review assignment 3', course: 'SDN302', status: 'done', prio: 'high', dayOffset: -4, time: '21:00', note: 'Làm lại assignment 3 và học cách connect', subs: [], links: [] },
  { id: 'p9', title: 'Tập Push day', course: '', status: 'done', prio: 'mid', dayOffset: 0, time: '07:30', note: 'Ngực, vai, tay sau', subs: [], links: [] },
  { id: 'p10', title: 'IELTS Listening 30 phút', course: '', status: 'todo', prio: 'mid', dayOffset: 0, time: '20:00', note: 'Cambridge 18, Test 2', subs: [], links: ['n5'] },
  { id: 'p11', title: 'Cập nhật website Gia Sư Nhà Mình', course: '', status: 'todo', prio: 'mid', dayOffset: 1, time: '21:00', note: 'Bàn lại tagline, nội dung landing', subs: [], links: [] },
  { id: 'p12', title: 'Đi chợ cuối tuần', course: '', status: 'todo', prio: 'low', dayOffset: 5, time: '09:00', note: '', subs: [], links: [] },
];

export type NoteBlock =
  | { k: 'h' | 'p' | 'quote' | 'code'; text: string }
  | { k: 'check'; items: SubTask[] };
export type NoteCategory = { id: string; name: string; color: string };
export type Note = { id: string; cat: string; title: string; edited: string; pinned: boolean; blocks: NoteBlock[] };

export const NOTE_CATEGORIES: NoteCategory[] = [
  { id: 'inbox', name: 'Hộp thư', color: '#8a9592' }, { id: 'swd', name: 'SWD392', color: '#7a56c4' }, { id: 'mma', name: 'MMA301', color: '#3a73b8' },
  { id: 'sdn', name: 'SDN302', color: '#3a8a5a' }, { id: 'exe', name: 'EXE101', color: '#c2453c' }, { id: 'idea', name: 'Ý tưởng', color: '#d9962b' },
  { id: 'personal', name: 'Cá nhân', color: '#a07b3c' }, { id: 'meet', name: 'Ghi chú họp', color: '#1f6f78' },
];
export const NEW_CATEGORY_COLORS = ['#5a8fd8', '#c96fa8', '#4aa39a', '#b98a3a'];

export const SAMPLE_NOTES: Note[] = [
  { id: 'n1', cat: 'swd', title: 'Design Pattern trong dự án', edited: '3 ngày trước', pinned: true, blocks: [
    { k: 'p', text: 'Ghi lại các pattern nhóm đã dùng và lý do chọn, để trình bày trong buổi báo cáo.' },
    { k: 'h', text: 'Các pattern đã dùng' },
    { k: 'check', items: [{ t: 'Repository cho tầng truy cập dữ liệu', done: true }, { t: 'Strategy cho phần tính điểm sprint', done: true }, { t: 'Vẽ class diagram minh họa', done: false }] },
    { k: 'code', text: 'interface ScoreStrategy {\n  score(task: Task): number;\n}' },
    { k: 'quote', text: 'Chọn pattern vì vấn đề, không chọn vấn đề vì pattern.' }] },
  { id: 'n2', cat: 'meet', title: 'Họp nhóm SWD392 tuần 12', edited: 'Hôm qua', pinned: false, blocks: [
    { k: 'p', text: 'Thống nhất chia lại backlog và review PR trước thứ Sáu.' },
    { k: 'check', items: [{ t: 'Luke: hoàn thiện API task', done: false }, { t: 'Cả nhóm: review PR dashboard', done: true }] }] },
  { id: 'n3', cat: 'mma', title: 'Firebase cơ bản', edited: '2 ngày trước', pinned: false, blocks: [
    { k: 'h', text: 'Cần nắm' }, { k: 'p', text: 'Authentication, Firestore, quy tắc bảo mật và cách gọi từ React Native.' }] },
  { id: 'n4', cat: 'idea', title: 'Ý tưởng cho Nexus', edited: 'Hôm nay', pinned: true, blocks: [
    { k: 'p', text: 'Bảng việc dạng dòng như Notion, ghi chú theo mục, cảnh nền Sài Gòn có chế độ đêm.' },
    { k: 'check', items: [{ t: 'Trang Kế hoạch dạng bảng', done: true }, { t: 'Trang Ghi chú theo mục', done: true }, { t: 'Quản lý dự án môn học', done: false }] }] },
  { id: 'n5', cat: 'personal', title: 'Từ vựng IELTS tuần 47', edited: 'Hôm qua', pinned: false, blocks: [{ k: 'p', text: 'reluctant, consistent, deadline-driven, prioritize.' }] },
  { id: 'n6', cat: 'exe', title: 'Tagline Gia Sư Nhà Mình', edited: '5 ngày trước', pinned: false, blocks: [{ k: 'p', text: 'Ba phương án tagline để nhóm bình chọn trước buổi demo.' }] },
  { id: 'n7', cat: 'inbox', title: 'Xem lại bài giảng OAuth', edited: 'Hôm nay', pinned: false, blocks: [{ k: 'p', text: 'Từ ô Ghi nhanh: xem lại phần refresh token.' }] },
];

export const NOTE_TEMPLATES: Record<'blank' | 'lesson' | 'meet', { label: string; blocks: NoteBlock[] }> = {
  blank: { label: 'Trống', blocks: [] },
  lesson: { label: 'Bài học', blocks: [{ k: 'h', text: 'Mục tiêu bài học' }, { k: 'h', text: 'Ý chính' }, { k: 'check', items: [{ t: 'Ôn lại sau 1 ngày', done: false }] }] },
  meet: { label: 'Ghi chú họp', blocks: [{ k: 'p', text: 'Thành phần, thời gian:' }, { k: 'h', text: 'Quyết định' }, { k: 'h', text: 'Việc cần làm' }, { k: 'check', items: [{ t: 'Việc 1', done: false }] }] },
};

// ===== Relax: Pomodoro & Spotify (bổ sung) =====
export type PomodoroPhase = 'focus' | 'short' | 'long';
export type PomodoroConfig = { focus: number; short: number; long: number; every: number }; // minutes; every = focus sessions before a long break
export const POMODORO_PRESETS: Record<'50' | '25', PomodoroConfig> = {
  '50': { focus: 50, short: 10, long: 20, every: 4 },   // default
  '25': { focus: 25, short: 5, long: 15, every: 4 },
};
export const POMODORO_LIMITS = { focus: 180, short: 60, long: 90, every: 8 }; // custom inputs accept 1..limit
export const PHASE_LABEL: Record<PomodoroPhase, string> = { focus: 'Tập trung', short: 'Nghỉ ngắn', long: 'Nghỉ dài' };
export const PHASE_COLOR: Record<PomodoroPhase, string> = { focus: '#1f6f78', short: '#3f8a6a', long: '#2f6f9c' };
export const POMODORO_MESSAGES = {
  toShort: (min: number) => `Xong phiên tập trung. Nghỉ ${min} phút.`,
  toLong: (every: number, min: number) => `Xong ${every} phiên. Nghỉ dài ${min} phút nhé.`,
  toFocus: (session: number) => `Hết giờ nghỉ. Bắt đầu phiên tập trung ${session}.`,
};

// Spotify: UI copy and the scopes the Web Playback SDK flow needs (verify against current Spotify docs).
export const SPOTIFY_SCOPES = ['streaming', 'user-read-email', 'user-read-private', 'user-read-playback-state', 'user-modify-playback-state', 'playlist-read-private'];
export const SPOTIFY_PLAYER_NAME = 'Nexus';
// Mock data used only by the preview when no account is connected.
export const MOCK_TRACKS = [
  { title: 'Mưa trên phố cổ', artist: 'Lo-fi Sài Gòn', seconds: 184, cover: 'linear-gradient(135deg, #1f6f78, #9fd0c9)' },
  { title: 'Bến cảng lúc sáu giờ', artist: 'Chill Beats', seconds: 203, cover: 'linear-gradient(135deg, #3c4f86, #c9a3f0)' },
];
