import { nutrientIcon } from "../../utils/health/nutrientIcons";

/** The small tinted rounded square with a nutrient's icon, before its name. aria-hidden: the name is always next to it. Nothing for an unknown key. */
export default function NutrientBadge({ k, size = 22, glyph = 13, className = "" }) {
  const n = nutrientIcon(k);
  if (!n) return null;
  const Icon = n.icon;
  return <span className={`grid shrink-0 place-items-center rounded-lg ${n.tone} ${className}`} style={{ width: size, height: size }} aria-hidden="true"><Icon size={glyph} /></span>;
}
