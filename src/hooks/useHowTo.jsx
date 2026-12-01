import { useCallback, useEffect, useMemo, useState } from "react"
import HowToSheet from "../components/HowToSheet"
import { knownVideos, checkVideos, saveForOffline } from "../utils/videos"

/**
 * How-to for any exercise (form cues, and its clip when there is one), from any page.
 *   ids: the exercises on screen (their clips are looked up, and today's are saved on the phone)
 *   onLog(exercise): what "Log sets" does
 * -> { has(id), open(exercise), sheet }  put `sheet` anywhere in the page.
 */
export function useHowTo(ids = [], onLog) {
  const [videos, setVideos] = useState(() => knownVideos())
  const [exercise, setExercise] = useState(null)
  const key = [...new Set(ids)].join(",")

  useEffect(() => {
    if (!key) return
    const list = key.split(",")
    checkVideos(list).then((has) => {
      setVideos((v) => new Set([...[...v].filter((id) => !list.includes(id)), ...has]))
      saveForOffline([...has])
    })
  }, [key])

  const has = useCallback((id) => videos.has(id), [videos])
  // Opening one looks that exercise up first, so a clip uploaded a minute ago shows.
  const open = useCallback((ex) => {
    setExercise(ex)
    checkVideos([ex.id]).then((found) => setVideos((v) => (found.has(ex.id) ? new Set([...v, ex.id]) : v)))
  }, [])

  const sheet = useMemo(() => (
    <HowToSheet exercise={exercise} hasVideo={Boolean(exercise && videos.has(exercise.id))} onClose={() => setExercise(null)}
      onLog={onLog ? () => { const ex = exercise; setExercise(null); onLog(ex) } : undefined} />
  ), [exercise, videos, onLog])

  return { has, open, sheet }
}
