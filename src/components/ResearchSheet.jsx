import { ShieldCheck, ExternalLink } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"

// What a plan is checked for, in plain words (the full rules and where each comes from: docs/gym-planner/research.md).
const CHECKS = [
  ["Enough work for every muscle", "Each body part gets its weekly sets in a range that grows muscle for your level: about 10 or more for a regular lifter, fewer to start."],
  ["Each muscle twice a week", "With 3 or more days, the muscles you want to grow are trained on at least 2 days."],
  ["Rest between sessions", "No muscle is trained hard two days running. It gets about 48 hours before its next workout."],
  ["Sensible days for your level", "2 to 4 days if you're just starting, up to 5 or 6 as you gain experience. 1 day is too little and 7 leaves no rest."],
  ["A balanced week", "Legs get a squat-type lift and a hamstring lift, back gets a pull-down and a row, and pulling matches pushing."],
  ["Good order and size", "Big lifts come first while you're fresh, and no single muscle gets more than 10 sets in a day."],
  ["Built-in progress", "Add weight when you hit the top reps. Every 4th week is lighter so you recover."],
]

const SOURCES = [
  ["Weekly sets and muscle growth", "Schoenfeld, Ogborn & Krieger, 2017, Journal of Sports Sciences", "https://researchgate.net/profile/Brad-Schoenfeld/publication/305455324_Dose-response_relationship_between_weekly_resistance_training_volume_and_increases_in_muscle_mass_A_systematic_review_and_meta-analysis/links/59dc0269458515e9ab4527d6/Dose-response-relationship-between-weekly-resistance-training-volume-and-increases-in-muscle-mass-A-systematic-review-and-meta-analysis.pdf"],
  ["Upper range of weekly sets", "Baz-Valle et al., 2022", "https://pmc.ncbi.nlm.nih.gov/articles/PMC8884877"],
  ["Training a muscle twice a week", "Schoenfeld et al., 2016", "https://pubmed.ncbi.nlm.nih.gov/27102172/"],
  ["Days a week and adding weight", "ACSM position stand, 2009", "https://pubmed.ncbi.nlm.nih.gov/19204579/"],
  ["Lighter weeks (deloads)", "Bell et al., 2023, Sports Medicine - Open", "https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/"],
]

/** "Research-checked": what every plan is checked for, and the studies behind it. */
export default function ResearchSheet({ open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md max-h-[92dvh] overflow-y-auto overflow-x-hidden grid-cols-[minmax(0,1fr)] gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="flex items-center gap-2 pr-9 text-left text-lg"><ShieldCheck size={20} className="text-emerald-600" aria-hidden /> How your plan is checked</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-gray-700 dark:text-gray-200">
          Every plan has to pass these checks before you see it. If the AI's plan misses one, we repair it, or give you our own plan for the same answers, which passes all of them.
        </p>

        <ul className="space-y-2.5">
          {CHECKS.map(([title, text]) => (
            <li key={title} className="flex gap-2.5">
              <ShieldCheck size={16} aria-hidden className="mt-0.5 shrink-0 text-emerald-600" />
              <span className="text-sm"><span className="font-semibold">{title}.</span> <span className="text-gray-600 dark:text-gray-300">{text}</span></span>
            </li>
          ))}
        </ul>

        <section>
          <h3 className="mb-1.5 text-sm font-semibold">The research behind it</h3>
          <ul className="divide-y divide-gray-100 overflow-hidden rounded-2xl bg-white dark:divide-gray-800 dark:bg-gray-800/70">
            {SOURCES.map(([topic, cite, href]) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-3 py-2.5 active:bg-gray-50 dark:active:bg-gray-800">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{topic}</span>
                    <span className="block text-xs text-gray-500 dark:text-gray-400">{cite}</span>
                  </span>
                  <ExternalLink size={14} aria-hidden className="shrink-0 text-gray-400" />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <p className="text-xs text-gray-500 dark:text-gray-400">
          These studies mostly cover young, healthy adults, so the numbers are averages and general guidance, not medical advice. Stop if anything hurts, and check with a doctor if you have an injury or condition.
        </p>
        <button type="button" onClick={() => onOpenChange(false)} className="w-full rounded-2xl bg-blue-600 py-3 text-base font-semibold text-white active:scale-[0.98]">Got it</button>
      </DialogContent>
    </Dialog>
  )
}
