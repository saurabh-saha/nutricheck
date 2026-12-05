import { Target } from "lucide-react";
import HomeWidget, { WidgetStat } from "../components/HomeWidget";
import { useIntake } from "../context/ProfileContext";

/** Nutrition targets: your daily calories and macros, or an invitation to set them. */
export default function TargetsWidget() {
  const { recommendedIntake: t, intakeLoaded } = useIntake();
  return (
    <HomeWidget title="Targets" icon={Target} tone="rose" to="/profile/nutrition" loading={!intakeLoaded}>
      {t
        ? <WidgetStat value={Math.round(t.calories).toLocaleString()} unit="kcal a day" pct={100} tone="bg-rose-500"
            caption={`${Math.round(t.protein)} g protein · ${Math.round(t.carbs)} g carbs · ${Math.round(t.fat)} g fat`} />
        : <WidgetStat value="Not set" pct={0} tone="bg-rose-500" caption="Tap to set your daily targets" />}
    </HomeWidget>
  );
}
