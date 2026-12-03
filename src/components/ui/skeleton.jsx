import { createElement } from "react"

/**
 * A placeholder block for content that is still loading. Give it the size of what will replace it (h-4 w-24 …).
 * It stays invisible for 150 ms and then shimmers (see `.sk` in index.css); with reduced motion it is a still block.
 *   onColor: on a coloured card (the blue "Your day" card) instead of a grey one.
 */
export function Skeleton({ className = "", onColor = false, ...rest }) {
  return (
    <div aria-hidden="true" {...rest}
      className={`sk ${onColor ? "sk-on-color bg-white/20" : "bg-gray-200/90 dark:bg-gray-700/70"} ${className.includes("rounded") ? "" : "rounded-lg"} ${className}`} />
  )
}

/** Wraps a loading section so screen readers hear "Loading" once, instead of reading empty blocks. */
export function SkeletonRegion({ label = "Loading", as: Tag = "div", className = "", children, ...rest }) {
  return createElement(Tag, { role: "status", "aria-busy": "true", "aria-label": label, className, ...rest }, children)
}
