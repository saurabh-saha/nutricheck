import Layout from "../components/Layout";

const SECTIONS = [
  { title: "Not medical advice", body: "NutriCheck is for general information. Calorie, nutrient and workout figures are AI-generated estimates and can be wrong. Talk to a doctor or registered dietitian before changing your diet or training, especially if you are pregnant, have a medical condition, or have had an eating disorder." },
  { title: "Your data", body: "Without an account, your logs stay on this device only (clearing your browser data removes them). When you log in with Google, your logs, profile and goals are saved to your account so they sync between devices. If email reminders are on, we use your email address to send them; you can turn them off in Settings." },
  { title: "Using NutriCheck", body: "Use the app for your own personal tracking. Do not try to break it, overload it or use it to build a competing service. We may change or stop features at any time." },
  { title: "No guarantees", body: "NutriCheck is provided as is, without promises that it will always be available or error-free. To the extent the law allows, we are not responsible for decisions made or losses caused by using the figures in the app." },
];

// Terms and disclaimer: the long text that used to sit in every page's footer.
export default function Terms() {
  return (
    <Layout>
      <div className="space-y-4 pb-8">
        <h1 className="text-2xl font-bold">Terms &amp; disclaimer</h1>
        {SECTIONS.map((s) => (
          <section key={s.title} className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
            <h2 className="font-semibold">{s.title}</h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{s.body}</p>
          </section>
        ))}
      </div>
    </Layout>
  );
}
