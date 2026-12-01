// How to do each exercise: what it trains and 3-4 short form cues. Our own words; ships with the app, so it
// works at the gym with no signal. Videos (when there is one) come from the exercise-videos bucket (videos.js).
export const FORM_TIPS = {
  // ---- Chest ----
  pushup: { works: "Chest, shoulders, triceps", tips: ["Hands a bit wider than shoulders, body in one straight line.", "Lower until your chest is a fist above the floor.", "Elbows about 45° from your body, not flared out.", "Push the floor away; don't let your hips sag."] },
  "pushup-incline": { works: "Chest, shoulders, triceps", tips: ["Hands on a bench or bar, body straight from head to heels.", "Lower your chest to the edge, elbows at about 45°.", "Press back up without shrugging.", "The higher the bench, the easier it is."] },
  "pushup-decline": { works: "Upper chest, shoulders", tips: ["Feet on a bench, hands on the floor.", "Keep a straight line; squeeze your glutes.", "Lower slowly, press up hard.", "Harder than a floor push-up: start with fewer reps."] },
  "pushup-diamond": { works: "Triceps, inner chest", tips: ["Hands together under your chest, thumbs and fingers making a diamond.", "Elbows stay close to your sides.", "Lower until your chest touches your hands.", "Drop to your knees if your form breaks."] },
  "chest-press": { works: "Chest, shoulders, triceps", tips: ["Set the seat so the handles line up with mid-chest.", "Shoulder blades back and down against the pad.", "Press out without locking your elbows hard.", "Two seconds back, feel the stretch, then press."] },
  bench: { works: "Chest, shoulders, triceps", tips: ["Eyes under the bar, feet flat, shoulder blades squeezed together.", "Grip a little wider than shoulders; wrists straight.", "Lower to the lower chest, elbows about 45°.", "Press up and slightly back. Use a spotter or safety bars when heavy."] },
  "bench-incline": { works: "Upper chest, shoulders", tips: ["Bench at about 30°, dumbbells over your upper chest.", "Lower to the sides of your chest, elbows under the weights.", "Press up and slightly in, without clanking them together.", "Keep your back and head on the bench."] },
  fly: { works: "Chest", tips: ["Lie flat, dumbbells above your chest, palms facing.", "Keep a soft bend in your elbows the whole time.", "Open wide until you feel a stretch across the chest.", "Hug a tree to bring them back up; go light."] },
  "chest-dip": { works: "Lower chest, triceps", tips: ["Lean your body forward a little.", "Lower until your shoulders are just below your elbows.", "Elbows slightly out, not straight back.", "Use the assisted machine or a band until you can do 8 clean reps."] },
  "cable-cross": { works: "Chest", tips: ["Pulleys high, step forward, slight lean.", "Soft elbows; bring the handles together in front of your hips.", "Squeeze for a second, then let them back slowly.", "Keep your shoulders down, not rolled forward."] },
  "pec-deck": { works: "Chest", tips: ["Seat so the handles are at chest height.", "Back flat on the pad, elbows slightly bent.", "Bring the handles together and squeeze.", "Let them open slowly until you feel the stretch."] },

  // ---- Back ----
  pullup: { works: "Lats, upper back, biceps", tips: ["Grip just wider than shoulders, palms away.", "Start from a dead hang, pull your shoulder blades down first.", "Chest to the bar, elbows to your ribs.", "Lower all the way with control. Use a band or the assisted machine to start."] },
  chinup: { works: "Lats, biceps", tips: ["Palms facing you, hands shoulder width.", "Pull until your chin is over the bar.", "Keep your legs still: no swinging.", "Lower slowly to a full hang."] },
  "lat-pull": { works: "Lats, upper back, biceps", tips: ["Knees under the pad, grip a little wider than shoulders.", "Lean back slightly, chest up.", "Pull the bar to your upper chest, elbows down and back.", "Let it rise slowly until your arms are straight."] },
  "bent-row": { works: "Upper back, lats, biceps", tips: ["Hinge at the hips, back flat, torso about 45°.", "Pull the bar to your lower ribs.", "Squeeze your shoulder blades together at the top.", "Lower with control; don't stand up as you row."] },
  "cable-row": { works: "Mid back, lats", tips: ["Sit tall, knees soft, chest up.", "Pull the handle to your belly, elbows close.", "Squeeze your shoulder blades, then let your arms go long.", "Don't rock your body to move the weight."] },
  "db-row": { works: "Lats, upper back", tips: ["One hand and knee on the bench, back flat.", "Pull the dumbbell toward your hip, not your chest.", "Elbow close to your side; squeeze at the top.", "Lower until your arm is straight, then repeat."] },
  deadlift: { works: "Back, glutes, hamstrings", tips: ["Bar over mid-foot, shins close.", "Hips back, chest up, back flat before you pull.", "Push the floor away; bar stays against your legs.", "Stand tall at the top, then hinge back down. Learn it light."] },
  superman: { works: "Lower back, glutes", tips: ["Lie face down, arms forward.", "Lift arms, chest and legs a little off the floor.", "Hold for 2-3 seconds, breathing.", "Keep your neck long: look at the floor."] },
  "back-ext": { works: "Lower back, glutes, hamstrings", tips: ["Pad just below your hips, feet locked in.", "Hinge down with a flat back.", "Rise until your body is in a straight line, no further.", "Squeeze your glutes at the top."] },
  "face-pull": { works: "Rear shoulders, upper back", tips: ["Rope at face height, thumbs toward you.", "Pull the rope to your forehead, hands apart.", "Elbows high and wide; squeeze your upper back.", "Light weight, slow reps."] },

  // ---- Shoulders ----
  "shoulder-press": { works: "Shoulders, triceps", tips: ["Seat so the handles start at shoulder height.", "Back against the pad, core tight.", "Press up without locking your elbows hard.", "Lower to just below chin height."] },
  ohp: { works: "Shoulders, triceps, core", tips: ["Bar on your upper chest, grip just outside shoulders.", "Squeeze glutes and abs; don't lean back.", "Press straight up, moving your head back as the bar passes.", "Finish with the bar over your mid-foot."] },
  lateral: { works: "Side shoulders", tips: ["Dumbbells at your sides, slight bend in the elbows.", "Raise out to the sides to shoulder height.", "Lead with your elbows, pinkies not higher than thumbs.", "Lower slowly; go lighter than you think."] },
  "cable-lateral": { works: "Side shoulders", tips: ["Set the pulley low; stand side-on and hold the handle with the far hand.", "Slight bend in the elbow; raise out to the side to shoulder height.", "Lead with your elbow, not your hand; no leaning or swinging.", "Lower slowly. Do one arm, then the other."] },
  "front-raise": { works: "Front shoulders", tips: ["Dumbbells in front of your thighs.", "Raise straight ahead to shoulder height.", "Keep your body still; no swinging.", "Lower over 2 seconds."] },
  arnold: { works: "Shoulders", tips: ["Start with dumbbells at your chin, palms facing you.", "Rotate your palms forward as you press up.", "Reverse the turn as you lower.", "Smooth and controlled; sit if you can."] },
  upright: { works: "Side shoulders, traps", tips: ["Hands shoulder width or wider on the bar.", "Pull up along your body to mid-chest, elbows leading.", "Stop below shoulder height if it pinches.", "Lower slowly."] },
  shrug: { works: "Traps", tips: ["Hold dumbbells at your sides, arms straight.", "Lift your shoulders straight up toward your ears.", "Hold one second at the top.", "No rolling: up and down only."] },
  pike: { works: "Shoulders, triceps", tips: ["Hands on the floor, hips high in an upside-down V.", "Bend your elbows to bring your head toward the floor.", "Press back up to the V.", "Feet on a bench makes it harder."] },
  "rear-delt": { works: "Rear shoulders, upper back", tips: ["Hinge forward, back flat, light dumbbells hanging.", "Raise your arms out to the sides, elbows soft.", "Squeeze between your shoulder blades.", "Lower slowly; keep it light."] },
  "reverse-pec": { works: "Rear shoulders, upper back", tips: ["Face the pad, handles at shoulder height.", "Arms slightly bent, pull the handles back and apart.", "Squeeze your upper back for a second.", "Let them come forward slowly."] },

  // ---- Arms ----
  curl: { works: "Biceps", tips: ["Stand tall, elbows pinned to your sides.", "Curl up while turning your palms to face you.", "Squeeze at the top, then lower over 2 seconds.", "No swinging: if you have to, go lighter."] },
  hammer: { works: "Biceps, forearms", tips: ["Palms face each other the whole time.", "Elbows stay at your sides.", "Curl up to shoulder height, lower slowly.", "Alternate arms or both together."] },
  "conc-curl": { works: "Biceps", tips: ["Sit, elbow resting on the inside of your thigh.", "Curl the dumbbell toward your shoulder.", "Squeeze at the top, lower all the way.", "Only your forearm moves."] },
  "tri-dip": { works: "Triceps", tips: ["Hands on a bench behind you, fingers forward.", "Lower until your elbows are at 90°, elbows pointing back.", "Press up until your arms are straight.", "Keep your hips close to the bench."] },
  pushdown: { works: "Triceps", tips: ["Elbows tucked at your sides, slight lean forward.", "Push the bar or rope down until your arms are straight.", "Pause, then let it rise only to 90°.", "Your upper arms don't move."] },
  skull: { works: "Triceps", tips: ["Lie on a bench, bar or dumbbells over your shoulders.", "Bend only at the elbows to lower toward your forehead.", "Elbows point to the ceiling, not out.", "Extend back up; start light."] },
  "oh-tri": { works: "Triceps", tips: ["Hold one dumbbell overhead with both hands.", "Lower it behind your head, elbows pointing up.", "Extend until your arms are straight.", "Ribs down; don't arch your back."] },
  "close-pushup": { works: "Triceps, chest", tips: ["Hands under your shoulders, body straight.", "Elbows brush your sides as you lower.", "Chest to just above the floor.", "Press back up; knees down if needed."] },

  // ---- Legs ----
  squat: { works: "Quads, glutes", tips: ["Feet shoulder width, toes slightly out.", "Sit down and back, chest up, knees over toes.", "Go as low as you can with a flat back.", "Drive up through your whole foot. Use safety bars."] },
  goblet: { works: "Quads, glutes, core", tips: ["Hold a dumbbell at your chest, elbows down.", "Squat between your knees, chest tall.", "Pause at the bottom.", "Stand up by pushing the floor away."] },
  "jump-squat": { works: "Quads, glutes, power", tips: ["Squat to about half depth.", "Jump straight up as high as you can.", "Land softly, knees bending, and go straight into the next.", "Stop when the landings get loud."] },
  lunge: { works: "Quads, glutes", tips: ["Step forward, lower until both knees are at 90°.", "Front knee over your foot, torso upright.", "Push back to standing through the front heel.", "Alternate legs."] },
  "walk-lunge": { works: "Quads, glutes", tips: ["Lunge forward, then bring the back foot through into the next lunge.", "Knees at about 90°, back knee near the floor.", "Stay tall; don't lean over.", "Count each step as a rep."] },
  bulgarian: { works: "Quads, glutes", tips: ["Back foot on a bench, front foot a big step ahead.", "Lower straight down until your back knee is near the floor.", "Front knee tracks over your toes.", "Push up through the front heel. Hold dumbbells when it gets easy."] },
  "leg-press": { works: "Quads, glutes", tips: ["Feet shoulder width in the middle of the plate.", "Lower until your knees are at about 90°; lower back stays on the pad.", "Press up through your heels.", "Don't lock your knees at the top."] },
  "leg-ext": { works: "Quads", tips: ["Pad just above your ankles, knees lined up with the pivot.", "Straighten your legs fully and squeeze.", "Lower over 2 seconds.", "Hold the handles; stay seated."] },
  "leg-curl": { works: "Hamstrings", tips: ["Pad just above your heels, knees at the pivot.", "Curl your heels toward you as far as you can.", "Squeeze for a second.", "Let it back slowly; hips stay down."] },
  rdl: { works: "Hamstrings, glutes", tips: ["Stand tall, bar or dumbbells against your thighs.", "Push your hips back, knees soft, back flat.", "Lower until you feel your hamstrings stretch, around mid-shin.", "Drive your hips forward to stand. The weight stays close."] },
  calf: { works: "Calves", tips: ["Balls of your feet on a step, heels hanging.", "Rise as high as you can.", "Pause at the top, then lower below the step.", "Slow reps work better than bouncing."] },
  "step-up": { works: "Quads, glutes", tips: ["Whole foot on a knee-high box or bench.", "Step up by pushing through that heel, not the back foot.", "Stand tall at the top.", "Lower slowly; alternate or finish one side."] },
  "box-jump": { works: "Legs, power", tips: ["Stand a foot from a low box.", "Swing your arms and jump up, landing softly with both feet.", "Stand up fully, then step down (don't jump down).", "Start with a box you clear easily."] },
  "wall-sit": { works: "Quads", tips: ["Back flat against the wall, slide down.", "Thighs parallel to the floor, knees over ankles.", "Hold and breathe.", "Stop before your form slips."] },

  // ---- Glutes ----
  "hip-thrust": { works: "Glutes, hamstrings", tips: ["Upper back on a bench, bar over your hips (use a pad).", "Feet flat, shins vertical at the top.", "Drive your hips up until your body is flat, chin tucked.", "Squeeze your glutes for a second at the top."] },
  "hip-thrust-machine": { works: "Glutes, hamstrings", tips: ["Back on the pad, belt across your hips.", "Feet flat, about hip width.", "Push your hips up until your body is flat.", "Squeeze at the top, lower with control."] },
  "leg-press-glute": { works: "Glutes, hamstrings", tips: ["Feet high and a little wide on the plate.", "Lower deep, keeping your lower back on the pad.", "Press through your heels.", "Pause at the bottom for more glute work."] },
  "glute-bridge": { works: "Glutes", tips: ["Lie on your back, knees bent, feet flat near your hips.", "Push through your heels to lift your hips.", "Squeeze your glutes at the top, ribs down.", "Lower slowly."] },
  "single-bridge": { works: "Glutes", tips: ["Like a glute bridge, one foot on the floor, the other leg straight.", "Lift your hips level, without twisting.", "Squeeze at the top.", "Finish one side, then switch."] },
  "hip-abduction": { works: "Side glutes", tips: ["Sit tall, pads on the outside of your knees.", "Push your knees out as far as you can.", "Pause, then let them come back slowly.", "Leaning slightly forward works the glutes more."] },
  "cable-kickback": { works: "Glutes", tips: ["Ankle strap on, hold the machine, slight lean forward.", "Kick your leg straight back, squeezing your glute.", "Don't arch your lower back.", "Return slowly; finish one leg then switch."] },
  donkey: { works: "Glutes", tips: ["On hands and knees, back flat.", "Keep the knee bent and press one foot up toward the ceiling.", "Squeeze at the top, no arching.", "Lower and repeat; then switch sides."] },
  hydrant: { works: "Side glutes", tips: ["On hands and knees.", "Lift one bent knee out to the side.", "Keep your hips level.", "Lower slowly; switch sides."] },
  "frog-pump": { works: "Glutes", tips: ["Lie on your back, soles of your feet together, knees out.", "Drive your hips up.", "Squeeze hard at the top.", "Quick, controlled reps."] },
  sumo: { works: "Glutes, inner thighs, quads", tips: ["Wide stance, toes out, dumbbell held between your legs.", "Sit straight down, knees pushing out.", "Chest stays tall.", "Stand by squeezing your glutes."] },
  "good-morning": { works: "Hamstrings, glutes, lower back", tips: ["Bar on your upper back, knees soft.", "Push your hips back, back flat, until your torso is near horizontal.", "Drive your hips forward to stand.", "Start very light."] },

  // ---- Core ----
  "leg-raise": { works: "Lower abs", tips: ["Lie flat, hands under your hips.", "Raise straight legs until they point up.", "Lower slowly without your back arching off the floor.", "Bend your knees to make it easier."] },
  crunch: { works: "Abs", tips: ["Lie on your back, knees bent, hands by your ears.", "Curl your shoulders off the floor, ribs toward hips.", "Don't pull on your neck.", "Pause, then lower slowly."] },
  russian: { works: "Obliques, abs", tips: ["Sit with knees bent, lean back a little, back straight.", "Turn your chest and hands side to side.", "Heels down to start; lift them to make it harder.", "Each side counts as one rep."] },
  bicycle: { works: "Obliques, abs", tips: ["Lie on your back, hands by your ears.", "Bring one knee in as the opposite elbow turns toward it.", "Straighten the other leg; switch sides smoothly.", "Slow is better than fast."] },
};

/** The form tips for an exercise, or null if we haven't written them. */
export const formTipsFor = (id) => FORM_TIPS[id] || null;
