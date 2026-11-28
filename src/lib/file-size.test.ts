import { describe, expect, it } from "vitest";
import { TASK_FILE_MAX_BYTES, TASK_FILES_MAX } from "@/config/task-files";
import { fileSizeText } from "@/lib/file-size";
import { DOCUMENT_MAX_BYTES } from "@/lib/object-store";

describe("the size of a file", () => {
  it("is written in KB below a megabyte and in MB (decimal comma) above", () => {
    expect(fileSizeText(0)).toBe("0 KB");
    expect(fileSizeText(1)).toBe("1 KB");
    expect(fileSizeText(850 * 1024)).toBe("850 KB");
    expect(fileSizeText(1.5 * 1024 * 1024)).toBe("1,5 MB");
    expect(fileSizeText(20 * 1024 * 1024)).toBe("20 MB");
    expect(fileSizeText(Number.NaN)).toBe("0 KB");
  });
  it("the limits the screen knows are the ones the server keeps", () => {
    expect(TASK_FILE_MAX_BYTES).toBe(DOCUMENT_MAX_BYTES);
    expect(TASK_FILES_MAX).toBe(10);
  });
});
