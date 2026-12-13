import Layout from "../components/Layout";

const SECTIONS = [
  { title: "Not medical advice", body: "NutriCheck is for general information. Calorie, nutrient and workout figures are AI-generated estimates and can be wrong. Talk to a doctor or registered dietitian before changing your diet or training, especially if you are pregnant, have a medical condition, or have had an eating disorder." },
  { title: "Your data", body: "Without an account, your logs stay on this device only (clearing your browser data removes them). When you log in with Google, your logs, profile and goals are saved to your account so they sync between devices. If email reminders are on, we use your email address to send them; you can turn them off in Settings." },
  { title: "Analytics and AI", body: "Analytics: we use Firebase Analytics (Google). It records which pages are opened, simple counts such as how many foods, exercises, glasses of water or meditation sessions were added (for example the amount in ml or minutes, the exercise and its category, the meal), whether you were logged in, and the campaign link that first brought your device here. The one exception for food names is a search link (for example from an ad), where the food in the link is recorded. It does not receive the foods you type or pick yourself, your lab results or your goal numbers (only the kind of goal, such as lose or maintain). AI: when you search for a food, type a meal or add a photo, that text or photo is sent to an AI service (Google Gemini) to estimate the nutrition. Lab results you paste are read on your device first. Only if you press \"Send to our AI\" is the text you pasted sent to Gemini, after we remove the line with a name; nothing is stored by that step. Guest data stays on this device. In Settings you can download all your data and delete your account and data." },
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
