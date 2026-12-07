// What each marker is, in plain words: curated by hand, not written by an AI at runtime. General education only: nothing here is a
// diagnosis, a treatment, a dose or a supplement. Wording stays neutral ("often linked to", "can be related to").
// A test checks that every marker in the catalogue has an entry and that no text uses dosing or diagnosis words.

/**
 * icon: a lucide icon name (see markerIcons.js). impact: the one word shown next to it.
 * measures: what it is. high / low: what it can mean. why: why it matters. food: what it means for food (or that there is no food advice).
 */
const i = (icon, impact, measures, high, low, why, food) => ({ icon, impact, measures, high, low, why, food });
const NOFOOD = "There is no food advice for this one. It is worth a mention to your doctor.";
const SEE = (what) => `Your food focus covers this: ${what}.`;

export const INFO = {
  // ---- Cholesterol and lipids
  total_cholesterol: i("HeartPulse", "Heart", "All the cholesterol travelling in your blood, from both the helpful and the less helpful kinds.", "Often linked to a diet higher in saturated fat, and to family patterns.", "Not often a concern on its own; it can be related to diet or to other health factors.", "It is one of several numbers used to look at heart and blood-vessel health.", SEE("more fibre and less saturated fat")),
  ldl: i("HeartPulse", "Heart", "The cholesterol carried in LDL particles, often called the less helpful kind.", "Often linked to saturated fat in the diet, low fibre intake and family patterns.", "Usually seen as favourable; very low values are worth a word with your doctor.", "Higher LDL over years is linked to more build-up inside blood vessels.", SEE("more fibre, less saturated fat")),
  hdl: i("HeartPulse", "Heart", "The cholesterol carried in HDL particles, often called the helpful kind.", "Usually seen as favourable.", "Can be related to low activity levels, smoking, or a diet high in refined carbohydrates.", "Higher HDL is linked to better heart health.", "Regular movement helps as much as food. Healthy fats and fibre fit this one."),
  triglycerides: i("HeartPulse", "Heart", "A type of fat in the blood that mostly comes from sugar, refined carbohydrates and extra calories.", "Often linked to sugary foods and drinks, refined flour, alcohol and extra body fat.", "Rarely a concern on its own.", "High levels are linked to heart and metabolic health.", SEE("less sugar and refined carbs")),
  vldl: i("HeartPulse", "Heart", "A fat-carrying particle that is mostly worked out from triglycerides.", "Often moves with triglycerides.", "Rarely a concern on its own.", "It is a calculated companion to triglycerides.", SEE("less sugar and refined carbs")),
  non_hdl: i("HeartPulse", "Heart", "All the cholesterol except the helpful HDL kind: a wider look than LDL alone.", "Often linked to saturated fat, refined carbohydrates and family patterns.", "Usually seen as favourable.", "It reflects all the cholesterol types linked to vessel build-up.", SEE("more fibre, less saturated fat")),
  ldl_hdl_ratio: i("HeartPulse", "Heart", "LDL divided by HDL, worked out by the lab.", "A higher ratio is linked to a less favourable cholesterol balance.", "A lower ratio is usually favourable.", "It sums up the balance between the less helpful and helpful cholesterol.", SEE("more fibre, less saturated fat")),
  hdl_ldl_ratio: i("HeartPulse", "Heart", "HDL divided by LDL: the same balance as LDL/HDL, turned upside down.", "A higher ratio is usually favourable.", "A lower ratio is linked to a less favourable cholesterol balance.", "It is the same information as the LDL/HDL ratio, so there is no need to read both.", SEE("more fibre, less saturated fat")),
  chol_hdl_ratio: i("HeartPulse", "Heart", "Total cholesterol divided by HDL, worked out by the lab.", "A higher ratio is linked to a less favourable cholesterol balance.", "A lower ratio is usually favourable.", "It sums up the balance of all cholesterol against the helpful kind.", SEE("more fibre, less saturated fat")),

  // ---- Blood sugar
  hba1c: i("Droplet", "Blood sugar", "Your average blood sugar over the last two to three months.", "Often linked to higher blood sugar on average, from food, activity and body weight.", "Rarely a concern on its own.", "It shows the longer picture that a single reading cannot.", SEE("lower glycaemic load")),
  eag: i("Droplet", "Blood sugar", "The average blood sugar worked out from your HbA1c.", "Goes up when HbA1c goes up.", "Goes down when HbA1c goes down.", "It puts HbA1c in the same units as a finger-prick reading.", SEE("lower glycaemic load")),
  glucose_fasting: i("Droplet", "Blood sugar", "Blood sugar after not eating overnight.", "Often linked to a high-carbohydrate or sugary diet, little activity, stress or poor sleep.", "Can be related to going a long time without food.", "It shows how well your body manages sugar between meals.", SEE("lower glycaemic load")),
  glucose_pp: i("Droplet", "Blood sugar", "Blood sugar a couple of hours after a meal.", "Often linked to large portions of refined carbohydrates or sugary foods.", "Can be related to a very light meal or a long gap since eating.", "It shows how your body copes after eating.", SEE("lower glycaemic load")),
  insulin_fasting: i("Droplet", "Blood sugar", "The hormone that moves sugar from blood into cells, measured after fasting.", "Often linked to extra body fat, low activity and a high-sugar diet.", "Can be related to low food intake or other factors your doctor can look at.", "It shows how hard your body works to manage blood sugar.", SEE("lower glycaemic load")),

  // ---- Blood count
  hemoglobin: i("Droplets", "Blood", "The protein in red blood cells that carries oxygen around the body.", "Can be related to dehydration, living at altitude or smoking.", "Can be related to low iron, low B12 or folate, blood loss or other causes.", "It affects energy and how well you can be active.", SEE("iron, folate and B12 foods")),
  rbc: i("Droplets", "Blood", "How many red blood cells are in a small amount of blood.", "Can be related to dehydration or living at altitude.", "Can be related to low iron, B12 or folate, or blood loss.", "Red cells carry oxygen to your body.", NOFOOD),
  pcv: i("Droplets", "Blood", "The share of your blood made up of red cells.", "Often moves with dehydration.", "Often moves with low haemoglobin.", "It is read together with haemoglobin and red cell count.", NOFOOD),
  mcv: i("Droplets", "Blood", "The average size of your red blood cells.", "Larger cells can be related to low B12 or folate, or to alcohol.", "Smaller cells can be related to low iron.", "It helps your doctor work out why a blood count is off.", NOFOOD),
  mch: i("Droplets", "Blood", "The average amount of haemoglobin in each red cell.", "Moves with larger red cells.", "Moves with smaller or paler red cells.", "It is read with MCV and haemoglobin.", NOFOOD),
  mchc: i("Droplets", "Blood", "How concentrated haemoglobin is inside red cells.", "Rarely a concern on its own.", "Can be related to paler red cells.", "It is read with MCV and MCH.", NOFOOD),
  rdw_cv: i("Droplets", "Blood", "How much your red blood cells vary in size.", "More variation can be related to low iron, B12 or folate.", "Rarely a concern.", "It can show a change in blood cells before haemoglobin moves.", NOFOOD),
  rdw_sd: i("Droplets", "Blood", "A measure of the spread in red blood cell size.", "More spread can be related to low iron, B12 or folate.", "Rarely a concern.", "It is read with RDW-CV.", NOFOOD),
  wbc: i("ShieldCheck", "Immunity", "How many white blood cells are in your blood: the cells that defend the body.", "Often linked to the body responding to an illness, stress or recent exercise.", "Can be related to a recent illness, or to some medicines or other factors.", "White cells are part of your immune defences.", NOFOOD),
  neutrophils: i("ShieldCheck", "Immunity", "The most common white cell, first to respond to illness.", "Often linked to the body responding to an illness or to stress.", "Can be related to a recent illness or some medicines.", "They are a main part of the immune response.", NOFOOD),
  lymphocytes: i("ShieldCheck", "Immunity", "White cells that remember and fight specific germs.", "Often linked to the body recovering from an illness.", "Can be related to stress, illness or some medicines.", "They are a main part of long-term immunity.", NOFOOD),
  monocytes: i("ShieldCheck", "Immunity", "White cells that clear up damaged cells and germs.", "Often linked to recovery from an illness.", "Rarely a concern on its own.", "They help the body recover.", NOFOOD),
  eosinophils: i("ShieldCheck", "Immunity", "White cells involved in allergies and in defence against parasites.", "Often linked to allergies or to the body reacting to something.", "Rarely a concern on its own.", "They are part of the allergy response.", NOFOOD),
  basophils: i("ShieldCheck", "Immunity", "The least common white cell, involved in allergic reactions.", "Rarely a concern on its own.", "Rarely a concern on its own.", "They are part of the allergy response.", NOFOOD),
  abs_neutrophils: i("ShieldCheck", "Immunity", "The actual number of neutrophils, rather than their share of white cells.", "Often linked to the body responding to an illness or to stress.", "Can be related to a recent illness or some medicines.", "It is a more exact view than the percentage.", NOFOOD),
  abs_lymphocytes: i("ShieldCheck", "Immunity", "The actual number of lymphocytes.", "Often linked to recovery from an illness.", "Can be related to stress, illness or some medicines.", "It is a more exact view than the percentage.", NOFOOD),
  abs_monocytes: i("ShieldCheck", "Immunity", "The actual number of monocytes.", "Often linked to recovery from an illness.", "Rarely a concern on its own.", "It is a more exact view than the percentage.", NOFOOD),
  abs_eosinophils: i("ShieldCheck", "Immunity", "The actual number of eosinophils.", "Often linked to allergies.", "Rarely a concern on its own.", "It is a more exact view than the percentage.", NOFOOD),
  abs_basophils: i("ShieldCheck", "Immunity", "The actual number of basophils.", "Rarely a concern on its own.", "Rarely a concern on its own.", "It is a more exact view than the percentage.", NOFOOD),
  platelets: i("Activity", "Clotting", "Small cell pieces that help blood clot after a cut.", "Can be related to recent illness, low iron, or inflammation.", "Can be related to some illnesses, some medicines or other causes. Worth a word with your doctor.", "They help stop bleeding.", NOFOOD),
  mpv: i("Activity", "Clotting", "The average size of your platelets.", "Larger platelets can be related to the body making new ones quickly.", "Smaller platelets are less often a concern on their own.", "It is read together with the platelet count.", NOFOOD),
  pdw: i("Activity", "Clotting", "How much your platelets vary in size.", "More variation is read together with MPV and the platelet count.", "Rarely a concern.", "It is a supporting detail for the platelet count.", NOFOOD),
  plcr: i("Activity", "Clotting", "The share of your platelets that are large.", "More large platelets is read together with MPV and the platelet count.", "Rarely a concern.", "It is a supporting detail for the platelet count.", NOFOOD),
  plcc: i("Activity", "Clotting", "The number of large platelets.", "Read together with MPV and the platelet count.", "Rarely a concern.", "It is a supporting detail for the platelet count.", NOFOOD),
  pct: i("Activity", "Clotting", "The share of blood volume taken up by platelets.", "Moves with a higher platelet count.", "Moves with a lower platelet count.", "It is a supporting detail for the platelet count.", NOFOOD),

  // ---- Iron studies
  ferritin: i("Droplets", "Iron", "How much iron is stored in your body.", "Can be related to inflammation, or to plenty of stored iron.", "Often linked to low iron stores, which can build up from a diet low in iron or from blood loss.", "Stored iron supports energy and healthy red cells.", SEE("iron-rich foods")),
  iron: i("Droplets", "Iron", "The iron travelling in your blood right now.", "Can change with a recent meal and is read with the other iron tests.", "Can be related to low iron intake or blood loss.", "It is read with ferritin and TIBC.", SEE("iron-rich foods")),
  tibc: i("Droplets", "Iron", "How much iron your blood could carry.", "Often rises when iron stores are low.", "Can be related to inflammation or plenty of iron.", "It is read with iron and ferritin.", NOFOOD),
  uibc: i("Droplets", "Iron", "The spare iron-carrying capacity in your blood.", "Often rises when iron stores are low.", "Can be related to plenty of iron.", "It is read with iron and TIBC.", NOFOOD),
  transferrin_sat: i("Droplets", "Iron", "How full your iron carriers are.", "Can be related to plenty of iron.", "Can be related to low iron.", "It is read with iron and ferritin.", NOFOOD),

  // ---- Liver
  sgpt: i("FlaskConical", "Liver", "An enzyme found mostly in the liver that leaks into the blood when liver cells are stressed.", "Often linked to alcohol, extra body fat around the liver, or some medicines.", "Rarely a concern on its own.", "It is one of the first liver numbers to move.", SEE("lighter on fried and sugary food")),
  sgot: i("FlaskConical", "Liver", "An enzyme found in the liver and muscles.", "Often linked to alcohol, heavy exercise or stress on the liver.", "Rarely a concern on its own.", "It is read with ALT.", SEE("lighter on fried and sugary food")),
  ast_alt_ratio: i("FlaskConical", "Liver", "AST divided by ALT, worked out by the lab.", "Read together with AST and ALT.", "Read together with AST and ALT.", "It gives your doctor a clue about where the enzymes come from.", NOFOOD),
  alp: i("FlaskConical", "Liver", "An enzyme found in the liver and bones.", "Can be related to the liver, bile flow or bone activity.", "Rarely a concern on its own.", "It is read with the other liver tests.", NOFOOD),
  ggt: i("FlaskConical", "Liver", "An enzyme in the liver and bile ducts.", "Often linked to alcohol or stress on the liver.", "Rarely a concern on its own.", "It is read with the other liver tests.", "Alcohol is the biggest food-side factor for liver numbers."),
  bilirubin_total: i("FlaskConical", "Liver", "A yellow substance made when old red blood cells are broken down.", "Can be related to the liver, bile flow, or faster breakdown of red cells.", "Rarely a concern.", "The liver clears it from the blood.", NOFOOD),
  bilirubin_direct: i("FlaskConical", "Liver", "The part of bilirubin the liver has already processed.", "Can be related to bile flow or the liver.", "Rarely a concern.", "It is read with total bilirubin.", NOFOOD),
  bilirubin_indirect: i("FlaskConical", "Liver", "The part of bilirubin the liver has not yet processed.", "Can be related to faster breakdown of red cells or to how the liver handles it.", "Rarely a concern.", "It is read with total bilirubin.", NOFOOD),
  total_protein: i("FlaskConical", "Liver", "All the protein in the liquid part of your blood.", "Can be related to dehydration or inflammation.", "Can be related to low protein intake, or to the liver or kidneys.", "It shows overall nutrition and liver function.", "Dal, curd, paneer, eggs and other protein foods fit."),
  albumin: i("FlaskConical", "Liver", "The main protein made by the liver, which keeps fluid in your blood vessels.", "Often moves with dehydration.", "Can be related to low protein intake, or to the liver or kidneys.", "It reflects nutrition and liver function.", "Dal, curd, paneer, eggs and other protein foods fit."),
  globulin: i("FlaskConical", "Liver", "A group of proteins that includes antibodies.", "Can be related to inflammation or ongoing immune activity.", "Can be related to low protein intake or reduced immune proteins.", "It is read with albumin.", NOFOOD),
  ag_ratio: i("FlaskConical", "Liver", "Albumin divided by globulin, worked out by the lab.", "Read together with albumin and globulin.", "Read together with albumin and globulin.", "It balances the two main blood proteins.", NOFOOD),

  // ---- Kidney
  creatinine: i("Bean", "Kidney", "A waste product from muscles that the kidneys clear.", "Can be related to hydration, a lot of muscle, a high-meat meal, or how well the kidneys filter.", "Often seen with low muscle mass.", "It is one of the main numbers for kidney function.", "Do not change how much protein, salt or potassium you eat for this without your doctor's advice."),
  urea: i("Bean", "Kidney", "A waste product made when the body uses protein.", "Can be related to dehydration, a high-protein diet, or kidney function.", "Can be related to low protein intake or the liver.", "It is read with creatinine.", "Do not change how much protein, salt or potassium you eat for this without your doctor's advice."),
  bun: i("Bean", "Kidney", "Nitrogen from urea in the blood: another way of reading urea.", "Can be related to dehydration, a high-protein diet, or kidney function.", "Can be related to low protein intake or the liver.", "It is read with creatinine.", "Do not change how much protein, salt or potassium you eat for this without your doctor's advice."),
  bun_creat_ratio: i("Bean", "Kidney", "BUN divided by creatinine, worked out by the lab.", "Often moves with dehydration.", "Read together with BUN and creatinine.", "It helps tell the cause of a kidney number change.", NOFOOD),
  urea_creat_ratio: i("Bean", "Kidney", "Urea divided by creatinine, worked out by the lab.", "Often moves with dehydration.", "Read together with urea and creatinine.", "It helps tell the cause of a kidney number change.", NOFOOD),
  egfr: i("Bean", "Kidney", "An estimate of how well your kidneys filter blood, worked out from creatinine, age and sex.", "Rarely a concern.", "A lower value can be related to how well the kidneys are filtering. Worth a word with your doctor.", "It is the main summary of kidney function.", "Do not change how much protein, salt or potassium you eat for this without your doctor's advice."),
  uric_acid: i("Bean", "Kidney", "A waste product made when the body breaks down certain foods and its own cells.", "Often linked to a diet high in purines, sugary drinks or alcohol, and to family patterns.", "Rarely a concern.", "Higher levels can be linked to joint discomfort.", SEE("easier on purines")),

  // ---- Thyroid
  tsh: i("Gauge", "Thyroid", "The signal your brain sends to tell the thyroid how hard to work.", "Often means the brain is asking the thyroid to work harder.", "Often means the brain is asking the thyroid to ease off.", "The thyroid helps set your energy use and metabolism.", "Food does not fix a thyroid result. Your doctor decides what to do."),
  t3: i("Gauge", "Thyroid", "The active thyroid hormone, total amount in the blood.", "Can be related to an overactive thyroid.", "Can be related to an underactive thyroid or illness.", "It is read with TSH and T4.", "Food does not fix a thyroid result. Your doctor decides what to do."),
  t4: i("Gauge", "Thyroid", "The main hormone the thyroid makes, total amount in the blood.", "Can be related to an overactive thyroid.", "Can be related to an underactive thyroid.", "It is read with TSH and T3.", "Food does not fix a thyroid result. Your doctor decides what to do."),
  ft3: i("Gauge", "Thyroid", "The part of T3 that is free to act on the body.", "Can be related to an overactive thyroid.", "Can be related to an underactive thyroid or illness.", "It is read with TSH and free T4.", "Food does not fix a thyroid result. Your doctor decides what to do."),
  ft4: i("Gauge", "Thyroid", "The part of T4 that is free to act on the body.", "Can be related to an overactive thyroid.", "Can be related to an underactive thyroid.", "It is read with TSH and free T3.", "Food does not fix a thyroid result. Your doctor decides what to do."),

  // ---- Vitamins
  vitamin_d: i("Sun", "Bones", "The vitamin the skin makes in sunlight, which helps the body use calcium.", "Rarely a concern from food and sunlight alone.", "Often linked to little sun exposure, and common in people who spend most of the day indoors.", "It supports bones and muscles.", SEE("vitamin D foods; sunlight matters more than food here")),
  vitamin_b12: i("Zap", "Energy", "A vitamin needed for nerves and for making red blood cells.", "Rarely a concern from food alone.", "Often linked to a diet with little milk, curd, paneer, eggs, fish or meat.", "It supports energy and nerve health.", SEE("vitamin B12 foods")),
  folate: i("Zap", "Energy", "A B vitamin needed to make new cells, including red blood cells.", "Rarely a concern from food alone.", "Often linked to few leafy greens, dal and beans in the diet.", "It supports blood cells and growth.", SEE("folate foods")),

  // ---- Electrolytes and minerals
  calcium: i("Bone", "Bones", "The mineral that builds bones and helps muscles and nerves work.", "Can be related to hormones or to dehydration. Worth a word with your doctor.", "Can be related to low vitamin D or low intake. Worth a word with your doctor.", "Your body keeps blood calcium in a narrow range.", SEE("calcium foods")),
  sodium: i("Atom", "Fluids", "A salt in the blood that helps manage water balance.", "Can be related to dehydration.", "Can be related to drinking a lot of water or to some medicines.", "It helps control fluid balance and nerve signals.", NOFOOD),
  potassium: i("Atom", "Fluids", "A mineral that helps muscles and the heart beat steadily.", "Can be related to kidney function or some medicines. Worth a word with your doctor.", "Can be related to fluid loss or low intake.", "It keeps muscles and the heartbeat steady.", "Do not change how much potassium you eat for this without your doctor's advice."),
  chloride: i("Atom", "Fluids", "A salt in the blood that works with sodium.", "Often moves with sodium.", "Often moves with sodium.", "It helps balance fluids.", NOFOOD),
  magnesium: i("Atom", "Fluids", "A mineral that supports muscles, nerves and energy use.", "Can be related to kidney function.", "Can be related to low intake or fluid loss.", "It helps muscles and nerves work.", "Nuts, beans and whole grains are good sources."),
  phosphorus: i("Bone", "Bones", "A mineral that works with calcium to build bones.", "Can be related to kidney function.", "Can be related to low intake.", "It is read with calcium and vitamin D.", NOFOOD),

  // ---- Inflammation
  crp: i("Flame", "Inflammation", "A protein the liver makes when there is inflammation in the body.", "Often linked to the body fighting an illness or injury.", "Not a concern.", "It shows how much inflammation is around right now.", NOFOOD),
  hscrp: i("Flame", "Inflammation", "A very sensitive test of the same inflammation protein.", "Slightly higher values over time are linked to heart health.", "Not a concern.", "It picks up low-level inflammation.", NOFOOD),
  esr: i("Flame", "Inflammation", "How fast blood cells settle in a tube in an hour: faster can mean more inflammation.", "Often linked to inflammation or recent illness.", "Rarely a concern.", "It is a general signal, not a specific one.", NOFOOD),
  homocysteine: i("Flame", "Inflammation", "An amino acid in the blood that B vitamins help clear.", "Can be related to low B12 or folate, and is linked to heart health.", "Rarely a concern.", "It is read with B12 and folate.", SEE("vitamin B12 or folate foods")),

  // ---- Urine
  urine_ph: i("TestTube", "Urine", "How acidic or alkaline your urine is.", "Can change with diet, and with some foods.", "Can change with diet and hydration.", "It varies a lot through the day.", NOFOOD),
  urine_sg: i("TestTube", "Urine", "How concentrated your urine is.", "Often moves with not drinking enough water.", "Often moves with drinking a lot of water.", "It reflects hydration.", "Drinking water through the day fits."),

  // ---- Hormones
  testosterone: i("Waves", "Hormones", "A hormone that affects muscle, energy and mood.", "Read together with your doctor's questions about symptoms.", "Can be related to sleep, stress, body weight and age.", "It affects energy and strength.", NOFOOD),
  cortisol: i("Waves", "Hormones", "The body's main stress hormone, which follows a daily rhythm.", "Can be related to stress, poor sleep or the time of day the blood was taken.", "Can be related to the time of day or other factors.", "It helps manage energy and stress.", NOFOOD),
  prolactin: i("Waves", "Hormones", "A hormone with many roles, including in milk production.", "Can be related to stress, sleep or some medicines.", "Rarely a concern.", "Your doctor reads it with your symptoms.", NOFOOD),
};

/** The entry for a marker key, or a generic one that still lets the page show the range bar. */
export const UNKNOWN = { icon: "CircleHelp", impact: "Other", measures: "There is no explanation for this test yet.", high: null, low: null, why: null, food: NOFOOD, unknown: true };
export const infoFor = (key) => INFO[key] || UNKNOWN;

export const EXPLAINER_DISCLAIMER = "General wellness information, not medical advice. Talk to your doctor about your results.";
