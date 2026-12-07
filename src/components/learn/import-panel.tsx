"use client";

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FLASHCARD_PROMPT, IMPORT_COPY, KIND_LABEL, QUIZ_PROMPT } from "@/config/learn";
import { detectSeparators, parseImport, withoutRepeats } from "@/lib/deck-import";
import type { DraftItem, ItemKind } from "@/lib/deck-items";
import { cn } from "@/lib/utils";

const FIELD = "min-h-11 rounded-xl border border-card-line bg-card px-3 text-sm text-ink";
const FILE_MAX = 2 * 1024 * 1024;
const PROBLEMS_SHOWN = 5;

type Between = "tab" | "comma" | "custom";
type Rows = "newline" | "semicolon" | "custom";

type Props = {
  /** The kind of the deck being written, and whether it may still become the kind of what is imported (a new deck with nothing written yet). */
  kind: ItemKind;
  canSwitchKind: boolean;
  onApply: (kind: ItemKind, items: DraftItem[], title?: string) => void;
  onBack: () => void;
  notify: (message: string) => void;
};

/**
 * "Nhập", the way Quizlet has it: paste, choose what separates a term from its definition and a card from the next, look at the cards,
 * and import. A file (CSV, TSV, TXT, JSON) is the same thing loaded into the box. JSON, a table with a header row and multiple-choice
 * text are recognised without choosing anything.
 */
export function ImportPanel({ kind, canSwitchKind, onApply, onBack, notify }: Props) {
  const [text, setText] = useState("");
  const [between, setBetween] = useState<{ pick: Between; custom: string } | null>(null);
  const [rows, setRows] = useState<{ pick: Rows; custom: string } | null>(null);
  const [dropRepeats, setDropRepeats] = useState(true);
  const file = useRef<HTMLInputElement>(null);

  const detected = useMemo(() => detectSeparators(text), [text]);
  const chosenBetween = between ? (between.pick === "tab" ? "\t" : between.pick === "comma" ? "," : between.custom) : detected.between;
  const chosenRows = rows ? (rows.pick === "newline" ? "\n" : rows.pick === "semicolon" ? ";" : rows.custom) : detected.rows;
  const parsed = useMemo(() => parseImport(text, { between: chosenBetween, rows: chosenRows }), [text, chosenBetween, chosenRows]);
  const repeats = useMemo(() => withoutRepeats(parsed.items), [parsed.items]);
  /** What will be imported: with the repeated cards left out while the box is ticked. */
  const result = useMemo(() => (dropRepeats ? { ...parsed, items: repeats.items } : parsed), [parsed, repeats, dropRepeats]);

  const betweenPick: Between = between?.pick ?? (detected.between === "\t" ? "tab" : detected.between === "," ? "comma" : "custom");
  const rowsPick: Rows = rows?.pick ?? (detected.rows === "\n" ? "newline" : detected.rows === ";" ? "semicolon" : "custom");
  const betweenCustom = between?.custom ?? (betweenPick === "custom" ? detected.between : "");
  const rowsCustom = rows?.custom ?? "";

  const quizTab = kind === "quiz";
  const isJson = result.format === "json";
  const problems = result.problems;
  /** The quiz tab takes JSON only: text of another shape is told so instead of being read. */
  const jsonOnly = quizTab && text.trim() !== "" && !isJson;
  const differs = !jsonOnly && problems.length === 0 && result.items.length > 0 && result.kind !== kind;
  /** The data is of the other kind: where the deck may still change kind it is asked, where it may not it is refused. */
  const mismatch = differs && !canSwitchKind;
  const askSwitch = differs && canSwitchKind;
  const blocked = jsonOnly || problems.length > 0 || result.items.length === 0 || mismatch || askSwitch;

  const loadFile = async (f: File | undefined) => {
    if (file.current) file.current.value = "";
    if (!f) return;
    if (f.size > FILE_MAX) return notify(IMPORT_COPY.fileTooBig);
    try {
      setText(await f.text());
      setBetween(null);
      setRows(null);
    } catch {
      notify(IMPORT_COPY.fileError);
    }
  };
  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(quizTab ? QUIZ_PROMPT : FLASHCARD_PROMPT);
      notify(IMPORT_COPY.copied);
    } catch {
      notify(IMPORT_COPY.fileError);
    }
  };

  const radio = (name: string, label: string, checked: boolean, onChange: () => void) => (
    <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="size-4 accent-[var(--accent)]" />
      {label}
    </label>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-base font-extrabold">{IMPORT_COPY.title}</h3>
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" onClick={() => file.current?.click()}>
            {IMPORT_COPY.pickFile}
          </Button>
          <Button size="sm" title={IMPORT_COPY.copyTip} onClick={() => void copyPrompt()}>
            {IMPORT_COPY.copyPrompt}
          </Button>
        </div>
        <input ref={file} type="file" hidden accept=".txt,.csv,.tsv,.json,text/plain,text/csv,application/json" aria-label="Chọn tệp để nhập" onChange={(e) => void loadFile(e.target.files?.[0])} />
      </div>

      <p className="m-0 -mt-2 text-[13px] text-muted">{IMPORT_COPY.copyHelp}</p>

      <label className="flex flex-col gap-1.5 text-[13px] font-bold">
        {IMPORT_COPY.paste}
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} placeholder={quizTab ? IMPORT_COPY.placeholderQuiz : IMPORT_COPY.placeholder} spellCheck={false} className={cn(FIELD, "min-h-[160px] resize-y py-2.5 font-mono text-[13px] font-normal leading-normal")} />
      </label>

      {text.trim() !== "" && !jsonOnly && <p className="m-0 text-[13px] font-bold text-muted">{IMPORT_COPY.detected(IMPORT_COPY.formats[result.format])}</p>}

      {!quizTab && result.format === "delimited" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <fieldset className="m-0 flex min-w-0 flex-col gap-0.5 border-0 p-0">
            <legend className="mb-1 p-0 text-[13px] font-bold">{IMPORT_COPY.between}</legend>
            {radio("imp-between", IMPORT_COPY.tab, betweenPick === "tab", () => setBetween({ pick: "tab", custom: betweenCustom }))}
            {radio("imp-between", IMPORT_COPY.comma, betweenPick === "comma", () => setBetween({ pick: "comma", custom: betweenCustom }))}
            <div className="flex items-center gap-2">
              {radio("imp-between", IMPORT_COPY.custom, betweenPick === "custom", () => setBetween({ pick: "custom", custom: betweenCustom || "::" }))}
              <input aria-label={`${IMPORT_COPY.between}: ${IMPORT_COPY.customLabel}`} value={betweenCustom} maxLength={8} disabled={betweenPick !== "custom"} onChange={(e) => setBetween({ pick: "custom", custom: e.target.value })} className={cn(FIELD, "min-h-9 w-24")} />
            </div>
          </fieldset>
          <fieldset className="m-0 flex min-w-0 flex-col gap-0.5 border-0 p-0">
            <legend className="mb-1 p-0 text-[13px] font-bold">{IMPORT_COPY.rows}</legend>
            {radio("imp-rows", IMPORT_COPY.newline, rowsPick === "newline", () => setRows({ pick: "newline", custom: rowsCustom }))}
            {radio("imp-rows", IMPORT_COPY.semicolon, rowsPick === "semicolon", () => setRows({ pick: "semicolon", custom: rowsCustom }))}
            <div className="flex items-center gap-2">
              {radio("imp-rows", IMPORT_COPY.custom, rowsPick === "custom", () => setRows({ pick: "custom", custom: rowsCustom || "|" }))}
              <input aria-label={`${IMPORT_COPY.rows}: ${IMPORT_COPY.customLabel}`} value={rowsCustom} maxLength={8} disabled={rowsPick !== "custom"} onChange={(e) => setRows({ pick: "custom", custom: e.target.value })} className={cn(FIELD, "min-h-9 w-24")} />
            </div>
          </fieldset>
        </div>
      )}

      {jsonOnly && (
        <p role="alert" className="m-0 text-sm text-danger">
          {IMPORT_COPY.quizJsonOnly}
        </p>
      )}

      {!jsonOnly && result.error && (
        <p role="alert" className="m-0 text-sm text-danger">
          {result.error}
        </p>
      )}

      {!jsonOnly && problems.length > 0 && (
        <div role="alert" className="flex flex-col gap-1 text-sm text-danger">
          <p className="m-0 font-bold">{IMPORT_COPY.problemsTitle(problems.length)}</p>
          <ul className="m-0 flex list-disc flex-col gap-0.5 pl-5">
            {problems.slice(0, PROBLEMS_SHOWN).map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
          {problems.length > PROBLEMS_SHOWN && <p className="m-0">{IMPORT_COPY.problemsMore(problems.length - PROBLEMS_SHOWN)}</p>}
        </div>
      )}

      {text.trim() !== "" && !jsonOnly && !result.error && problems.length === 0 && (
        <section aria-label="Xem trước" className="flex flex-col gap-2 rounded-[14px] border border-card-line bg-card p-3.5">
          <h4 className="m-0 text-sm font-extrabold">{IMPORT_COPY.preview(result.items.length)}</h4>
          {result.items.length === 0 ? (
            <p className="m-0 text-sm text-muted">{IMPORT_COPY.nothing}</p>
          ) : (
            // Every item is listed; a long list scrolls inside the panel (the box takes the focus so the arrow keys scroll it too).
            <div role="region" aria-label={IMPORT_COPY.previewList} tabIndex={0} className="nx-scroll max-h-[min(340px,45vh)] overflow-y-auto rounded-lg pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
                {result.items.map((it, i) => (
                  <li key={i} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2">
                    <span className="text-muted tabular-nums">{i + 1}</span>
                    <span className="min-w-0">
                      <span className="font-bold">{it.q}</span>
                      {it.needsImage && <span className="ml-2 rounded-pill bg-track px-2 py-0.5 text-xs font-semibold">{IMPORT_COPY.needsImage}</span>}
                      <span className="block truncate text-muted">{it.opts ? it.opts.map((o, k) => `${String.fromCharCode(65 + k)}. ${o}${(it.multi ? it.multi.includes(k) : k === it.ans) ? " ✓" : ""}`).join("  ") : it.a}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {result.items.some((it) => it.needsImage) && <p className="m-0 text-[13px] text-muted">{IMPORT_COPY.needsImages(result.items.filter((it) => it.needsImage).length)}</p>}
          {repeats.repeated > 0 && (
            <label className="flex min-h-9 cursor-pointer items-start gap-2 text-[13px]">
              <input type="checkbox" checked={dropRepeats} onChange={(e) => setDropRepeats(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent)]" />
              <span>
                <span className="font-bold">{IMPORT_COPY.repeated(repeats.repeated)}</span> {IMPORT_COPY.dropRepeated}
              </span>
            </label>
          )}
          {result.skipped > 0 && !isJson && <p className="m-0 text-[13px] text-muted">{IMPORT_COPY.skipped(result.skipped)}</p>}
          {result.truncated && <p className="m-0 text-[13px] text-muted">{IMPORT_COPY.truncated(500)}</p>}
        </section>
      )}

      {mismatch && (
        <p role="alert" className="m-0 text-sm text-danger">
          {IMPORT_COPY.wrongKind(KIND_LABEL[kind], KIND_LABEL[result.kind])}
        </p>
      )}
      {askSwitch && (
        <p role="alert" className="m-0 text-sm text-danger">
          {IMPORT_COPY.kindAsk(KIND_LABEL[result.kind], KIND_LABEL[kind])}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {askSwitch ? (
          <Button variant="primary" className="min-h-12 flex-1 text-[15px]" onClick={() => onApply(result.kind, result.items, result.title)}>
            {IMPORT_COPY.kindSwitch(KIND_LABEL[result.kind], result.items.length)}
          </Button>
        ) : (
          <Button variant="primary" className="min-h-12 flex-1 text-[15px]" disabled={blocked} onClick={() => onApply(result.kind, result.items, result.title)}>
            {IMPORT_COPY.apply(result.items.length, quizTab)}
          </Button>
        )}
        <Button className="min-h-12" onClick={onBack}>
          {IMPORT_COPY.back}
        </Button>
      </div>
    </div>
  );
}
