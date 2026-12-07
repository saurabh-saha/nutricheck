// Where the Health page lives and its sections. Every health link uses these, so a route rename is one edit here (and in App.jsx).
export const HEALTH_PATH = "/health";
export const FOOD_FOCUS_ID = "food-focus";
export const DOCTOR_NOTES_ID = "doctor-notes";
export const OTHER_RESULTS_ID = "other-results";
export const healthLink = (sectionId) => (sectionId ? `${HEALTH_PATH}#${sectionId}` : HEALTH_PATH);
export const healthEditLink = (reportId) => `${HEALTH_PATH}?edit=${reportId}`;
