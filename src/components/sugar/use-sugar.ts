"use client";

import { startTransition, useCallback, useEffect, useOptimistic, useRef, useState } from "react";
import type { EditReadingInput, LogReadingInput, SugarResult } from "@/app/actions/sugar";
import type { Reading } from "@/lib/glucose";
import { kindPhrase } from "./sugar-mark";

export type SugarSave = {
  log: (r: LogReadingInput) => Promise<SugarResult>;
  edit: (r: EditReadingInput) => Promise<SugarResult>;
  remove: (id: string) => Promise<SugarResult>;
};
export type SugarToast = { id: number; label: string; undo: string[] | null; error: boolean };

type Op = { t: "add"; r: Reading } | { t: "replace"; r: Reading } | { t: "remove"; id: string };
const TOAST_MS = 7000;
const OFFLINE: SugarResult = { ok: false, error: "That didn't save. Check your connection and try again." };

// Readings change on screen at once and save in the background; the saved list from the server replaces
// the optimistic one when it arrives. A new reading offers Undo for a few seconds.
export function useSugar(base: Reading[], save: SugarSave) {
  const [readings, apply] = useOptimistic(base, (cur: Reading[], op: Op) => {
    if (op.t === "add") return [...cur.filter((r) => r.id !== op.r.id), op.r];
    if (op.t === "replace") return cur.map((r) => (r.id === op.r.id ? op.r : r));
    return cur.filter((r) => r.id !== op.id);
  });
  const [toast, setToast] = useState<SugarToast | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast((t) => (t?.id === toast.id ? null : t)), TOAST_MS);
    return () => window.clearTimeout(id);
  }, [toast]);

  const fail = (r: SugarResult) => {
    if (!r.ok) setToast({ id: ++seq.current, label: r.error, undo: null, error: true });
  };

  const log = useCallback(
    (r: Reading, time?: string) => {
      startTransition(async () => {
        apply({ t: "add", r });
        const phrase = kindPhrase(r.kind);
        setToast({ id: ++seq.current, label: `Saved ${r.valueMgdl}${phrase ? ` ${phrase}` : ""}`, undo: [r.id], error: false });
        fail(await save.log({ id: r.id, kind: r.kind, value: r.valueMgdl, time, notes: r.notes ?? undefined }).catch(() => OFFLINE));
      });
    },
    [apply, save],
  );

  const edit = useCallback(
    (r: Reading, time: string) => {
      startTransition(async () => {
        apply({ t: "replace", r });
        setToast({ id: ++seq.current, label: "Reading updated", undo: null, error: false });
        fail(await save.edit({ id: r.id, careDate: r.careDate, kind: r.kind, value: r.valueMgdl, time, notes: r.notes ?? undefined }).catch(() => OFFLINE));
      });
    },
    [apply, save],
  );

  const remove = useCallback(
    (id: string, label = "Reading deleted") => {
      startTransition(async () => {
        apply({ t: "remove", id });
        setToast({ id: ++seq.current, label, undo: null, error: false });
        fail(await save.remove(id).catch(() => OFFLINE));
      });
    },
    [apply, save],
  );

  const undo = useCallback(() => {
    const id = toast?.undo?.[0];
    if (!id) return;
    setToast(null);
    startTransition(async () => {
      apply({ t: "remove", id });
      fail(await save.remove(id).catch(() => OFFLINE));
    });
  }, [toast, apply, save]);

  return { readings, log, edit, remove, toast, undo, dismiss: () => setToast(null) };
}
