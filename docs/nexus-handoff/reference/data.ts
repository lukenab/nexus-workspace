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
