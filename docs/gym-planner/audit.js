// Paste into the browser console on the running app (/planner). Generates real AI plans for a spread of
// answers and reports what the AI broke and what the person would see. Uses the AI quota (guests: 15/day).
(async () => {
  const { suggestPlanWithAI } = await import('/src/utils/gemini.jsx');
  const { finalPlan } = await import('/src/utils/planFix.js');
  const { checkPlan } = await import('/src/utils/planRules.js');
  const kg = { chest: 40, back: 45, shoulders: 25, arms: 12.5, legs: 100, glutes: 60 };
  const combos = [['new', 2, 'balanced'], ['new', 3, 'upper'], ['new', 4, 'lower'], ['some', 3, 'balanced'], ['some', 4, 'upper'], ['some', 5, 'lower'],
    ['regular', 4, 'balanced'], ['regular', 5, 'upper'], ['regular', 6, 'lower'], ['some', 2, 'upper'], ['regular', 3, 'lower']];
  for (const [level, perWeek, focus] of combos) {
    const a = { level, perWeek, focus };
    try {
      const one = await suggestPlanWithAI({ level, focus, perWeek, weekNo: 1, parts: Object.fromEntries(Object.entries(kg).map(([p, k]) => [p, { days: 0, kg: k }])), current: [] });
      const raw = [...new Set(checkPlan({ sessions: one.sessions }, a).map((i) => i.code))];
      const f = finalPlan({ sessions: one.sessions }, { ...a, kg });
      console.log(`${level}/${perWeek}/${focus} | AI broke: ${raw.join(',') || 'nothing'} | shown: ${f.source} | left: ${f.issues.map((i) => i.msg).join('; ') || '-'} | final issues: ${checkPlan(f.plan, a).length}`);
    } catch (e) { console.log(`${level}/${perWeek}/${focus} | error ${e.message}`); }
  }
})();
