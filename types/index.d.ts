/** The season's own scene: one of these joins the pick, by the month. */
export type Season = 'winter' | 'spring' | 'summer' | 'fall'

/**
 * What he does for one run of a skill: at the desk typing, thinking until his
 * idea's light bulb pops, on the treadmill, at the desk until the laptop blows up, waving until he sees smoke, dozing
 * off on his feet, falling out of bed, or the current season's mishap.
 */
export type Scene = 'work' | 'think' | 'run' | 'boom' | 'lab' | 'snooze' | 'sleep' | Season

/**
 * The animation on show. Every scene but `boom` has one of its own name; the
 * `boom` scene starts on `work`, moves to `boom` (the laptop overheats and
 * goes off) and ends on `fried` (carrying on at the wreck). Whatever the scene,
 * `wait` takes over while Claude's question dialog is open, and an ending
 * follows when the turn does: `cheer`, the celebration, or `error` when an API
 * error ended the turn, each for five seconds, or `wait` again, until the next
 * prompt, when the answer ends on a question.
 */
export type Art = Scene | 'fried' | 'wait' | 'cheer' | 'error'

/**
 * The skill of yours that is running now, the scene picked for this run, the
 * animation it has reached, and the run's number (a timer left over from an
 * earlier run changes nothing).
 */
export type Active = { skill: string; scene: Scene; art: Art; run: number }

declare module 'claude-code' {
  interface PluginState {
    'skill-buddy': { active: Active | null }
  }
}
