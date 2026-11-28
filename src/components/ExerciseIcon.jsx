import {
  Activity, ArrowBigUp, ArrowDownToLine, ArrowUpFromLine, Baby, Bike, BicepsFlexed, Dribbble, Dumbbell, Flag, Flower2,
  Footprints, Gauge, Goal, Hand, Mountain, Music, Orbit, Rabbit, Repeat, RotateCw, Ship, Sparkles, Swords, Trees,
  TrendingUp, Volleyball, Waves, Weight, Wind, Zap,
} from "lucide-react"

// First matching rule wins; otherwise the body part's icon.
// Images dropped into src/assets/exercise-icons/ (named <exercise id>.svg|png|webp|jpg) are used automatically.
const IMAGES = Object.fromEntries(
  Object.entries(import.meta.glob("../assets/exercise-icons/*.{svg,png,webp,jpg,jpeg}", { eager: true, query: "?url", import: "default" }))
    .map(([path, url]) => [path.split("/").pop().replace(/\.[^.]+$/, ""), url]),
)

const BY_ID = [
  [/^(walk|dog-walk|shopping)/, Footprints],
  [/^(run|high-knees)/, Rabbit],
  [/^treadmill/, Gauge],
  [/^(cycle|bike)$|^cycle-km/, Bike],
  [/^bicycle/, RotateCw],
  [/^swim/, Waves],
  [/^rowing/, Ship],
  [/^elliptical/, Orbit],
  [/^(stairs|stairmaster)/, TrendingUp],
  [/^(hiking|climbing|mountain)/, Mountain],
  [/^(hiit|burpee|jacks|battle-rope|crossfit|circuit|bear-crawl)/, Zap],
  [/^(skipping|jump-rope)/, Repeat],
  [/^(zumba|dance|aerobics)/, Music],
  [/^(yoga|power-yoga|pilates|stretch|taichi|surya)/, Flower2],
  [/^(boxing|martial)/, Swords],
  [/^(basketball)/, Dribbble],
  [/^(football)/, Goal],
  [/^(badminton|volleyball|tennis|table-tennis|squash|cricket|kabaddi)/, Volleyball],
  [/^golf/, Flag],
  [/^(skating)/, Wind],
  [/^(gardening)/, Trees],
  [/^(housework|carwash)/, Sparkles],
  [/^kids/, Baby],
  [/^(weights|calisthenics)/, Dumbbell],
  [/^(curl|hammer|conc-curl|tri-dip|pushdown|skull|oh-tri|close-pushup)/, BicepsFlexed],
  [/^(pushup|chest-dip)/, ArrowDownToLine],
  [/^(pullup|chinup|lat-pull)/, ArrowUpFromLine],
  [/^(deadlift|rdl|kb-swing|clean-press|thruster)/, Weight],
  [/^(cable-row|bent-row|db-row|face-pull)/, Hand],
]
const BY_CATEGORY = { chest: Dumbbell, back: ArrowUpFromLine, shoulders: ArrowBigUp, arms: BicepsFlexed, legs: Footprints, glutes: Footprints, other: Activity }
const TONE = {
  chest: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  back: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  shoulders: "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  arms: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  legs: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  glutes: "bg-pink-100 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300",
  other: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
}

const iconFor = (id = "", category = "other") =>
  BY_ID.find(([re]) => re.test(id))?.[1] ?? BY_CATEGORY[category] ?? Activity

/** A small coloured tile with the exercise's icon; the colour is its body part. */
export default function ExerciseIcon({ id, category, size = 40, className = "" }) {
  const img = IMAGES[id]
  if (img) {
    return (
      <span aria-hidden className={`grid shrink-0 place-items-center overflow-hidden rounded-xl bg-white ring-1 ring-gray-200 dark:ring-gray-700 ${className}`} style={{ width: size, height: size }}>
        <img src={img} alt="" loading="lazy" className="h-full w-full object-contain p-0.5" />
      </span>
    )
  }
  const Icon = iconFor(id, category)
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-xl ${TONE[category] ?? TONE.other} ${className}`} style={{ width: size, height: size }}>
      <Icon size={Math.round(size * 0.5)} strokeWidth={2.2} />
    </span>
  )
}
