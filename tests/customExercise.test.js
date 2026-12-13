import { describe, test, expect } from 'vitest'
import { sanitizeAiExercise, makeCustomExercise } from '../src/utils/customExercise.js'
import { caloriesBurned, exerciseById, registerExercise } from '../src/utils/exercises.js'

describe('custom exercises from the AI', () => {
  test('a known exercise comes back as a match; an unknown id does not', () => {
    expect(sanitizeAiExercise({ match: 'bench' }, ['bench', 'squat'])).toEqual({ match: 'bench' })
    expect(sanitizeAiExercise({ match: 'nope', name: 'cable fly', category: 'chest', kind: 'reps' }, ['bench']).match).toBe(null)
  })

  test('a new strength exercise is cleaned and clamped', () => {
    const r = sanitizeAiExercise({ match: null, name: '  cable lateral raise ', category: 'shoulders', kind: 'reps', met: 50, secPerRep: 0 }, [])
    expect(r.exercise).toEqual({ name: 'Cable lateral raise', category: 'shoulders', kind: 'reps', met: 8, secPerRep: 1.5 })
  })

  test('a bad group falls back to other, which is timed', () => {
    const r = sanitizeAiExercise({ name: 'Frisbee', category: 'wings', kind: 'reps', met: [3, 4, 5] }, [])
    expect(r.exercise.category).toBe('other')
    expect(r.exercise.kind).toBe('time')
    expect(r.exercise.met).toEqual([3, 4, 5])
  })

  test('garbage is rejected', () => {
    expect(sanitizeAiExercise(null)).toBe(null)
    expect(sanitizeAiExercise([])).toBe(null)
    expect(sanitizeAiExercise({ name: '' })).toBe(null)
  })

  test('a custom exercise works like a built-in one once registered', () => {
    const ex = makeCustomExercise({ name: 'Cable lateral raise', category: 'shoulders', kind: 'reps', met: 3.5, secPerRep: 3 })
    expect(ex.id).toBe('custom-cable-lateral-raise')
    registerExercise(ex)
    expect(exerciseById(ex.id).name).toBe('Cable lateral raise')
    expect(caloriesBurned(ex, { sets: [{ reps: 12, kg: 10 }] })).toBeGreaterThan(0)
  })
})

describe("F-503: a core exercise from the AI is counted in sets, reps and kg", () => {
  test("cable woodchopper, category core, is a rep exercise", () => {
    const r = sanitizeAiExercise({ match: null, name: "cable woodchopper", category: "core", kind: "reps", met: 3.5, secPerRep: 3 }, []);
    expect(r.exercise.kind).toBe("reps");
    const ex = makeCustomExercise(r.exercise);
    expect(ex.kind).toBe("reps");
    expect(ex.defaults).toEqual({ sets: 3, reps: 12 });
  });
  test("a rep exercise the AI files under other stays reps; cardio and timed stay timed", () => {
    expect(makeCustomExercise(sanitizeAiExercise({ name: "Woodchopper", category: "other", kind: "reps", met: 3.5 }, []).exercise).kind).toBe("reps");
    expect(makeCustomExercise(sanitizeAiExercise({ name: "Rowing sprint", category: "other", kind: "time", met: [5, 7, 9] }, []).exercise).kind).toBe("time");
    expect(makeCustomExercise(sanitizeAiExercise({ name: "Zumba", category: "other", met: [4, 5, 6] }, []).exercise).kind).toBe("time");
  });
});
