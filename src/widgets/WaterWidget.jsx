import WaterCard from "../components/WaterCard";
import { getTodayDate } from "../utils/nutritionTracker";

/** Water: the same card as on Track (it has its own skeleton, + button and amount sheet). */
export default function WaterWidget() {
  return <WaterCard date={getTodayDate()} />;
}
