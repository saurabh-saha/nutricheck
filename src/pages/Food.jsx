import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import Layout from "../components/Layout";
import GuestBanner from "../components/GuestBanner";
import Disclaimer from "../components/health/Disclaimer";
import DoctorQuestions from "../components/health/DoctorQuestions";
import MySupplements from "../components/health/MySupplements";
import { FoodTab } from "../components/health/HealthViews";
import { useHealth } from "../hooks/useHealth";
import { HEALTH_PATH, NUTRITION_PATH } from "../utils/health/routes";

/**
 * Food, under "Your goals": food ideas from your lab results (tap a focus for foods to add), My supplements with "worth asking your
 * doctor about", and questions for the doctor. Targets and their reasons are on the Goals page; the numbers are in Health.
 */
export default function Food() {
  const health = useHealth();
  const navigate = useNavigate();
  const has = health.loaded && health.signedIn && health.consented && health.reports.length > 0;
  return (
    <Layout>
      <div className="space-y-3 pb-24">
        <div>
          <Link to="/profile" className="mb-1 flex items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400"><ChevronLeft size={16} /> Your goals</Link>
          <h1 className="text-2xl font-bold">Food</h1>
        </div>
        {!health.loaded ? <p className="text-sm text-gray-500">Loading…</p>
          : !health.signedIn ? <GuestBanner />
          : !has ? <p className="rounded-3xl bg-gray-50 p-4 text-sm text-gray-600 dark:bg-gray-800/70 dark:text-gray-300">Food ideas come from your lab results. Add a report in <Link to={HEALTH_PATH} className="font-semibold text-blue-600 underline dark:text-blue-400">Health</Link> to see them.</p>
          : (
            <>
              <FoodTab guidance={health.guidance} onAdd={(fix) => navigate(NUTRITION_PATH, { state: { healthAdd: fix } })} supplements={<MySupplements markers={health.markers} />} />
              <DoctorQuestions guidance={health.guidance} markers={health.markers} lastDate={health.reports[0].date} />
            </>
          )}
        <Link to={HEALTH_PATH} className="flex min-h-11 items-center justify-between rounded-2xl bg-gray-50 px-4 text-sm font-semibold dark:bg-gray-800/70">See your lab results <span className="text-blue-600 dark:text-blue-400">Open →</span></Link>
        <Disclaimer />
      </div>
    </Layout>
  );
}
