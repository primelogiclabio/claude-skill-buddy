/** Which animation the band shows: at the desk typing, or on the treadmill. */
export type Scene = 'work' | 'run'

/** The skill of yours that is running now, and the scene picked for this run. */
export type Active = { skill: string; scene: Scene }

declare module 'claude-code' {
  interface PluginState {
    'skill-buddy': { active: Active | null }
  }
}
