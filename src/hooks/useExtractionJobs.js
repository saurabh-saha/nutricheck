import { useCallback, useRef, useState } from "react";
import { prepareFile } from "../utils/health/pdfText";
import { beginJob, readChunk } from "../utils/health/api";
import { runChunks, collect } from "../utils/health/job";

/**
 * Reading reports in the background: one job per file, several can run at once.
 * job: { id, status: preparing|reading|done|partial|failed|cancelled, note, chunks, states, startedAt, endedAt, error, pageCount, textChunks, imageChunks, result }
 * The pieces (text or page images) live only in this memory until the job is dismissed or reviewed.
 */
export function useExtractionJobs() {
  const [jobs, setJobs] = useState([]);
  const ctl = useRef(new Map()); // job id -> AbortController
  const mem = useRef(new Map()); // job id -> { chunks, states }

  const patch = useCallback((id, p) => setJobs((js) => js.map((j) => (j.id === id ? { ...j, ...p } : j))), []);

  const read = useCallback(async (id, chunks, prior) => {
    const controller = new AbortController();
    ctl.current.set(id, controller);
    patch(id, { status: "reading", error: null, endedAt: null });
    const { states, cancelled, fatal } = await runChunks({
      chunks, states: prior, signal: controller.signal,
      call: (chunk, o) => readChunk(chunk, { jobId: id, signal: o.signal }),
      onUpdate: (st) => patch(id, { states: st }),
    });
    ctl.current.delete(id);
    mem.current.set(id, { chunks, states });
    const result = collect(chunks, states);
    const base = { states, result, endedAt: Date.now() };
    if (cancelled) return patch(id, { ...base, status: "cancelled" });
    if (result.complete && result.markers.length === 0) return patch(id, { ...base, status: "failed", error: { code: "empty" } });
    if (result.complete) return patch(id, { ...base, status: "done" });
    const firstError = fatal || chunks.map((c) => states[c.id]?.error).find(Boolean);
    return patch(id, { ...base, status: result.markers.length ? "partial" : "failed", error: firstError ? { code: firstError.code, message: firstError.message } : null });
  }, [patch]);

  const start = useCallback(async (file) => {
    const id = crypto.randomUUID();
    setJobs((js) => [...js, { id, status: "preparing", note: "Opening the file on your device", startedAt: Date.now(), endedAt: null, chunks: [], states: {}, result: null, error: null }]);
    try {
      const prepared = await prepareFile(file, { onStatus: (note) => patch(id, { note }) });
      patch(id, { chunks: prepared.chunks.map(({ id: cid, kind, pages }) => ({ id: cid, kind, pages })), pageCount: prepared.pageCount, textChunks: prepared.textChunks, imageChunks: prepared.imageChunks, note: "" });
      await beginJob(id);
      await read(id, prepared.chunks, {});
    } catch (err) {
      patch(id, { status: "failed", error: { code: err.code, message: err.message }, endedAt: Date.now() });
    }
  }, [patch, read]);

  /** Run again only what did not finish (cancelled or failed pieces); finished pieces are kept. */
  const retry = useCallback((id) => {
    const m = mem.current.get(id);
    if (m) read(id, m.chunks, m.states);
  }, [read]);
  const cancel = useCallback((id) => ctl.current.get(id)?.abort(), []);
  const dismiss = useCallback((id) => { ctl.current.get(id)?.abort(); mem.current.delete(id); setJobs((js) => js.filter((j) => j.id !== id)); }, []);

  return { jobs, start, retry, cancel, dismiss };
}
