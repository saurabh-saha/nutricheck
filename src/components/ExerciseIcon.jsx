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
const iconFor = (id = "", category = "other") =>
  BY_ID.find(([re]) => re.test(id))?.[1] ?? BY_CATEGORY[category] ?? Activity

/** The exercise's icon: a plain blue line icon (like the meal icons), or your image if one is in the icons folder. */
export default function ExerciseIcon({ id, category, size = 28, className = "" }) {
  const img = IMAGES[id] ?? (id === "cable-lateral" ? IMAGES.lateral : undefined)
  if (img) {
    return (
      <span aria-hidden className={`grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size }}>
        <img src={img} alt="" loading="lazy" className="h-full w-full object-contain" />
      </span>
    )
  }
  const Icon = iconFor(id, category)
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center text-blue-600 dark:text-blue-400 ${className}`} style={{ width: size, height: size }}>
      <Icon size={Math.round(size * 0.65)} strokeWidth={2} />
    </span>
  )
}

/** A body part's plain blue icon, for the headings of the day's lists. */
export function PartIcon({ part, size = 18 }) {
  const Icon = BY_CATEGORY[part] ?? Activity
  return <Icon size={size} className="text-blue-600 dark:text-blue-400" aria-hidden />
}
