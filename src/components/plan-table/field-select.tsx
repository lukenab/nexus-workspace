"use client";

import type { CSSProperties } from "react";
import { subjectPillStyle } from "@/components/plan-table/course-badge";
import { OptionPicker, type ColorChoice, type PickerEditor, type PickerOption, type Tone } from "@/components/plan-table/option-picker";
import { OPTION_COLORS, optionHex, STATUS_GROUP_LABEL } from "@/config/plan-options";
import { SUBJECT_COPY, SUBJECT_MESSAGES, SUBJECT_PALETTE } from "@/config/subjects";
import { useSubjectList } from "@/hooks/use-subjects";
import { prioOf, prioOptions, statusOf, statusOptions, type OptionView } from "@/lib/plan-options";
import { pillColors } from "@/lib/subjects";
import { changePrioOption, changeStatusOption, deletePrioOption, deleteStatusOption } from "@/stores/plan-option-actions";
import { usePlanOptions } from "@/stores/plan-options-store";
import { usePlan } from "@/stores/plan-store";
import { useSubjects } from "@/stores/subjects-store";
import { useUi } from "@/stores/ui-store";
import type { PlanPriority, PlanStatus, PlanTask } from "@/types/nexus";
import type { OptionColor, StatusGroup } from "@/types/plan-options";

/** Props every field select takes. */
type SelectUi = {
  /** Called with true while the menu is open, so the table can keep rows still. */
  onEditingChange?: (editing: boolean) => void;
  /** Always show the small arrow (the detail dialog); the table shows it on hover/focus. */
  showArrow?: boolean;
  className?: string;
};

/** Inline pill colors of an option the person made (the CSS reads --pill-bg / --pill-fg / --pill-dot). */
const optionPillStyle = (color: OptionColor): CSSProperties => {
  const hex = optionHex(color);
  const { bg, fg } = pillColors(hex);
  return { "--pill-bg": bg, "--pill-fg": fg, "--pill-dot": hex } as CSSProperties;
};

const toneOf = (field: "status" | "prio", o: OptionView): Tone => ({
  attr: field === "status" ? "data-status" : "data-prio",
  key: o.builtIn ? o.id : "custom",
  style: o.builtIn || !o.color ? undefined : optionPillStyle(o.color),
});

const GROUPS = (["todo", "doing", "done"] as StatusGroup[]).map((id) => ({ id, label: STATUS_GROUP_LABEL[id] }));
const COLORS: ColorChoice[] = OPTION_COLORS;

/** Trạng thái: the three built-in statuses and the ones the person made, which can be added, recolored and moved to another group. */
export function StatusSelect({ task, ...ui }: SelectUi & { task: PlanTask }) {
  const custom = usePlanOptions((s) => s.status);
  const { setStatus } = usePlan.getState();
  const views = statusOptions(custom);
  const options: PickerOption[] = views.map((o) => ({ value: o.id, label: o.name, tone: toneOf("status", o), editable: !o.builtIn, group: o.group }));
  const editor: PickerEditor = {
    colors: COLORS,
    read: (id) => {
      const o = usePlanOptions.getState().status.find((x) => x.id === id);
      return o ? { name: o.name, color: o.color, group: o.group } : null;
    },
    rename: (id, name) => {
      const r = changeStatusOption(id, { name });
      return r.ok ? null : r.error;
    },
    recolor: (id, color) => void changeStatusOption(id, { color: color as OptionColor }),
    groups: GROUPS,
    regroup: (id, group) => void changeStatusOption(id, { group: group as StatusGroup }),
    remove: (id) => {
      deleteStatusOption(id);
      return null;
    },
  };
  return (
    <OptionPicker
      {...ui}
      label="Trạng thái"
      triggerDot
      value={statusOf(task, custom).id}
      options={options}
      onPick={(id) => {
        const view = views.find((o) => o.id === id);
        if (!view) return;
        if (view.builtIn) setStatus(task.id, id as PlanStatus);
        else setStatus(task.id, view.group!, id);
      }}
      groups={GROUPS}
      create={{
        onCreate: (name, group) => {
          const r = usePlanOptions.getState().addStatus(name, (group as StatusGroup | undefined) ?? "todo");
          return r.ok ? { ok: true, value: r.option.id } : r;
        },
      }}
      editor={editor}
    />
  );
}

/** Ưu tiên: the three built-in priorities and the ones the person made. */
export function PrioritySelect({ task, ...ui }: SelectUi & { task: PlanTask }) {
  const custom = usePlanOptions((s) => s.prio);
  const { setPrio } = usePlan.getState();
  const views = prioOptions(custom);
  const options: PickerOption[] = views.map((o) => ({ value: o.id, label: o.name, tone: toneOf("prio", o), editable: !o.builtIn }));
  const editor: PickerEditor = {
    colors: COLORS,
    read: (id) => {
      const o = usePlanOptions.getState().prio.find((x) => x.id === id);
      return o ? { name: o.name, color: o.color } : null;
    },
    rename: (id, name) => {
      const r = changePrioOption(id, { name });
      return r.ok ? null : r.error;
    },
    recolor: (id, color) => void changePrioOption(id, { color: color as OptionColor }),
    remove: (id) => {
      deletePrioOption(id);
      return null;
    },
  };
  return (
    <OptionPicker
      {...ui}
      label="Ưu tiên"
      value={prioOf(task, custom).id}
      options={options}
      onPick={(id) => {
        const view = views.find((o) => o.id === id);
        if (!view) return;
        if (view.builtIn) setPrio(task.id, id as PlanPriority);
        else setPrio(task.id, "mid", id);
      }}
      addLabel="Thêm mức ưu tiên"
      create={{
        onCreate: (name) => {
          const r = usePlanOptions.getState().addPrio(name);
          return r.ok ? { ok: true, value: r.option.id } : r;
        },
      }}
      editor={editor}
    />
  );
}

/** The subject palette with names, for the color list of a subject (the stored value is the shade itself). */
const SUBJECT_COLOR_NAMES = ["Tím", "Xanh lam", "Xanh lá", "Đỏ", "Vàng đất", "Xanh ngọc", "Hồng", "Xanh rêu"];
const SUBJECT_COLORS: ColorChoice[] = SUBJECT_PALETTE.map((hex, i) => ({ id: hex, name: SUBJECT_COLOR_NAMES[i] ?? hex, hex }));

/**
 * Môn: "Cá nhân", the subjects that are not archived (plus the task's own subject when it is archived, marked), and a box to type a new
 * one. A subject can be renamed, recolored and removed from its ⋯ (the same rules as in Cài đặt → Môn học: one that has data is refused).
 * The value is the subject's id; "" is Cá nhân.
 */
export function CourseSelect({ subjectId, onChange, ...ui }: SelectUi & { subjectId: string | null; onChange: (id: string | null) => void }) {
  const { active, byId } = useSubjectList();
  const own = byId(subjectId);
  const listed = own && own.archivedAt ? [...active, own] : active;
  const options: PickerOption[] = [
    { value: "", label: SUBJECT_COPY.personal, tone: { attr: "data-course", key: "personal" } },
    ...listed.map((s) => ({
      value: s.id,
      label: s.archivedAt ? `${s.name} ${SUBJECT_COPY.archivedTag}` : s.name,
      tone: { attr: "data-course" as const, key: "subject", style: subjectPillStyle(s.color) },
      editable: !s.archivedAt,
    })),
  ];
  const editor: PickerEditor = {
    colors: SUBJECT_COLORS,
    read: (id) => {
      const s = useSubjects.getState().subjects.find((x) => x.id === id);
      return s ? { name: s.name, color: s.color } : null;
    },
    rename: (id, name) => {
      const r = useSubjects.getState().rename(id, name);
      return r.ok ? null : r.error;
    },
    recolor: (id, color) => void useSubjects.getState().setColor(id, color),
    remove: (id) => {
      const { remove, restore } = useSubjects.getState();
      const r = remove(id);
      if (!r.ok) return r.error;
      useUi.getState().notify(SUBJECT_MESSAGES.removed(r.removed.name), 6000, { label: "Hoàn tác", run: () => restore(r.removed, r.index) });
      if (subjectId === id) onChange(null);
      return null;
    },
  };
  return (
    <OptionPicker
      {...ui}
      label="Môn"
      value={own ? own.id : ""}
      options={options}
      onPick={(v) => onChange(v || null)}
      addLabel="Thêm môn"
      create={{
        onCreate: (name) => {
          const r = useSubjects.getState().create(name);
          return r.ok ? { ok: true, value: r.subject.id } : r;
        },
      }}
      editor={editor}
    />
  );
}
