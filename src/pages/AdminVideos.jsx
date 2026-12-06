import { useEffect, useMemo, useRef, useState } from "react"
import { useAuthState } from "react-firebase-hooks/auth"
import { Loader2, Trash2, Upload, Video, ShieldAlert, Search } from "lucide-react"
import Layout from "../components/Layout"
import ExerciseIcon from "../components/ExerciseIcon"
import { auth } from "../utils/firebaseConfig"
import { EXERCISES } from "../utils/exercises"
import { fuzzyFilter } from "../utils/fuzzy"
import { PARTS, PART_LABEL } from "../utils/gymPlan"
import { CORE } from "../utils/planRules"
import { amIAdmin, checkVideos, uploadVideo, deleteVideo, videoUrl } from "../utils/videos"
import { toast } from "../hooks/use-toast"

const MAX_MB = 30
const GROUPS = [...PARTS, "core"]
const partOfEx = (e) => (CORE.includes(e.id) ? "core" : e.category)

// Admin: upload, replace and delete the clip for each gym exercise. The server checks you're an admin
// (ADMIN_EMAILS); this page only hides itself from everyone else.
export default function AdminVideos() {
  const [user, loading] = useAuthState(auth)
  const [admin, setAdmin] = useState(null)
  const [have, setHave] = useState(new Set())
  const [busy, setBusy] = useState({}) // id -> progress 0..1, or "delete"
  const [filter, setFilter] = useState("all")
  const [query, setQuery] = useState("")
  const pick = useRef(null)
  const target = useRef(null)

  useEffect(() => { if (!loading) amIAdmin().then(setAdmin) }, [user, loading])
  const list = useMemo(() => EXERCISES.filter((e) => e.kind === "reps" && GROUPS.includes(partOfEx(e))), [])
  // Which exercises have a clip: asked of the bucket itself, fresh each time this page opens.
  useEffect(() => { if (admin) checkVideos(list.map((e) => e.id), Date.now(), true).then(setHave) }, [admin, list])
  const byFilter = list.filter((e) => filter === "all" || (filter === "missing" ? !have.has(e.id) : partOfEx(e) === filter))
  const shown = query.trim() ? fuzzyFilter(query, byFilter, (e) => e.name) : byFilter

  const choose = (id) => { target.current = id; pick.current.value = ""; pick.current.click() }
  const onFile = async (file) => {
    const id = target.current
    if (!file || !id) return
    if (file.type !== "video/mp4") { toast({ title: "Use an .mp4 file", description: "Export the clip as MP4 (H.264) from your phone or editor.", variant: "destructive" }); return }
    if (file.size > MAX_MB * 1024 * 1024) { toast({ title: `Under ${MAX_MB} MB, please`, description: "Trim to 10-20 seconds or export at 480p.", variant: "destructive" }); return }
    setBusy((b) => ({ ...b, [id]: 0 }))
    try {
      await uploadVideo(id, file, (p) => setBusy((b) => ({ ...b, [id]: p })))
      setHave((h) => new Set([...h, id]))
      toast({ title: "✅ Video saved", description: `${list.find((e) => e.id === id)?.name}: live in the app now.` })
    } catch (err) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" })
    }
    setBusy((b) => { const n = { ...b }; delete n[id]; return n })
  }
  const remove = async (e) => {
    if (!window.confirm(`Delete the video for ${e.name}? This can't be undone.`)) return
    setBusy((b) => ({ ...b, [e.id]: "delete" }))
    try { await deleteVideo(e.id); setHave((h) => new Set([...h].filter((x) => x !== e.id))); toast({ title: "Video deleted", description: e.name }) }
    catch (err) { toast({ title: "Couldn't delete", description: err.message, variant: "destructive" }) }
    setBusy((b) => { const n = { ...b }; delete n[e.id]; return n })
  }

  if (loading || admin === null) return <Layout><p className="flex items-center gap-2 text-sm text-gray-500"><Loader2 size={16} className="animate-spin" /> Checking access…</p></Layout>
  if (!admin) return (
    <Layout>
      <div className="mx-auto max-w-md rounded-3xl bg-gray-50 p-5 text-sm dark:bg-gray-800/70">
        <p className="flex items-center gap-2 font-semibold"><ShieldAlert size={18} className="text-amber-600" /> Admins only</p>
        <p className="mt-1 text-gray-500 dark:text-gray-400">{user ? "This account isn't an admin." : "Log in with an admin account to manage videos."}</p>
      </div>
    </Layout>
  )

  return (
    <Layout>
      <div className="mx-auto max-w-2xl space-y-4 pb-16">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><Video size={22} className="text-blue-600" /> Exercise videos</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {have.size} of {list.length} exercises have a video. One short MP4 per exercise (10–20 s, side view, under {MAX_MB} MB).
            Only upload clips you filmed or have the rights to.
          </p>
        </div>

        <label className="relative block">
          <span className="sr-only">Search exercises</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search exercises (bench, squat, curl…)"
            className="w-full rounded-2xl bg-gray-100 py-2.5 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-800" />
        </label>

        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {["all", "missing", ...GROUPS].map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${filter === f ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"}`}>
              {f === "all" ? "All" : f === "missing" ? "No video yet" : PART_LABEL[f]}
            </button>
          ))}
        </div>

        <input ref={pick} type="file" accept="video/mp4" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />

        {shown.length === 0 && <p className="rounded-2xl bg-gray-50 p-4 text-center text-sm text-gray-500 dark:bg-gray-800/70 dark:text-gray-400">No exercise matches “{query}”{filter !== "all" ? " in this filter" : ""}.</p>}

        <ul className="divide-y divide-gray-100 rounded-3xl bg-white dark:divide-gray-800 dark:bg-gray-900">
          {shown.map((e) => {
            const b = busy[e.id]
            return (
              <li key={e.id} className="flex items-center gap-3 p-3">
                <ExerciseIcon id={e.id} category={partOfEx(e)} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{e.name}</p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    {PART_LABEL[partOfEx(e)]} · <code>{e.id}.mp4</code>{" · "}
                    {have.has(e.id) ? <a href={videoUrl(e.id)} target="_blank" rel="noreferrer" className="font-semibold text-emerald-700 dark:text-emerald-300">Has video ▶</a> : <span>No video</span>}
                  </p>
                  {typeof b === "number" && <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-full bg-blue-600" style={{ width: `${Math.round(b * 100)}%` }} /></div>}
                </div>
                <button type="button" disabled={b !== undefined} onClick={() => choose(e.id)}
                  className="flex shrink-0 items-center gap-1 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 disabled:opacity-50 dark:bg-blue-900/30 dark:text-blue-300">
                  {typeof b === "number" ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} {have.has(e.id) ? "Replace" : "Upload"}
                </button>
                {have.has(e.id) && (
                  <button type="button" disabled={b !== undefined} onClick={() => remove(e)} aria-label={`Delete video for ${e.name}`}
                    className="shrink-0 rounded-full p-1.5 text-gray-400 hover:text-red-600 disabled:opacity-50">
                    {b === "delete" ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </Layout>
  )
}
