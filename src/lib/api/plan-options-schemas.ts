import { z } from "zod";
import { OPTION_COLOR_IDS, OPTION_NAME_MAX, OPTIONS_MAX } from "@/config/plan-options";
import { PRIORITY_LABEL, STATUS_LABEL } from "@/config/plan";

const name = z.string().trim().min(1, "Hãy nhập tên.").max(OPTION_NAME_MAX, `Tên tối đa ${OPTION_NAME_MAX} ký tự.`);
const color = z.enum(OPTION_COLOR_IDS);

/** Names are unique within a field, ignoring case, and never the same as a built-in one. */
const distinct = (builtIn: string[]) => (list: { name: string }[]) => {
  const seen = new Set(builtIn.map((n) => n.toLocaleLowerCase("vi")));
  for (const o of list) {
    const key = o.name.toLocaleLowerCase("vi");
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
};
const unique = (list: { id: string }[]) => new Set(list.map((o) => o.id)).size === list.length;

/** The statuses and priorities the person added to the built-in ones. Saved as a whole. */
export const planOptionsBody = z.object({
  status: z
    .array(z.object({ id: z.uuid(), name, color, group: z.enum(["todo", "doing", "done"]) }))
    .max(OPTIONS_MAX)
    .refine(unique, { message: "Mã bị lặp." })
    .refine(distinct(Object.values(STATUS_LABEL)), { message: "Đã có tùy chọn trùng tên." }),
  prio: z
    .array(z.object({ id: z.uuid(), name, color }))
    .max(OPTIONS_MAX)
    .refine(unique, { message: "Mã bị lặp." })
    .refine(distinct(Object.values(PRIORITY_LABEL)), { message: "Đã có tùy chọn trùng tên." }),
});
