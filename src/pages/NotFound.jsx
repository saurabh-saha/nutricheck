import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import { ROUTES } from "../routes";

// Any address the app doesn't have: a page with the usual header and tab bar, not a blank screen.
export default function NotFound() {
  return (
    <Layout>
      <div className="space-y-3 py-10 text-center">
        <h1 className="text-2xl font-bold">We can't find that page</h1>
        <p className="text-sm text-gray-600 dark:text-gray-300">The address may be old or mistyped.</p>
        <Link to={ROUTES.home} className="inline-flex min-h-11 items-center rounded-2xl bg-blue-600 px-5 font-semibold text-white active:scale-[0.98]">Go to Home</Link>
      </div>
    </Layout>
  );
}
