import { atom, read, update } from 'claude-code'
import type { Register, Timer } from 'claude-code'

import type { Art, Scene, Season } from '../types'

// The plugins whose skills count as yours when the `plugins` option is empty.
const DEFAULT_PLUGINS =
  'daily-organizer, generate-docs, git-repo-creator, jira-dashboard, project-progress'

// The scenes that are in the pick all year. The current season's joins them.
const ALWAYS: readonly Scene[] = ['work', 'think', 'run', 'boom', 'lab', 'snooze', 'sleep']

// The season of each month, January first (northern hemisphere).
const SEASONS: readonly Season[] = [
  'winter', 'winter',
  'spring', 'spring', 'spring',
  'summer', 'summer', 'summer',
  'fall', 'fall', 'fall',
  'winter',
]

// The animation a scene opens with, when it is not the one of its own name:
// the boom scene looks like the working one until its minute is up.
const FIRST_ART: Partial<Record<Scene, Art>> = { boom: 'work' }

// The boom animation spends its first two seconds overheating, so it starts
// two seconds early and the bang lands on the minute. Five seconds in, the
// smoke has cleared and it shows what the fried animation opens with: the
// change is made there, just before the boom animation would loop.
const BOOM_AFTER_MS = 58_000
const FRIED_AFTER_MS = 5_000

// How long the ending stays up once the turn is over, the cheer or the error:
// one pass of the animation, which ends with him standing still.
const ENDING_MS = 5_000
const CHEER: Art = 'cheer'
const ERROR: Art = 'error'
const WAIT: Art = 'wait'

// An answer that ends on a question, give or take closing quotes and markup.
const ASKS = /\?[\s*_)"'’”`]*$/

// What closes the line of text. While a skill runs it trails off.
const LINE_END: Partial<Record<Art, string>> = { cheer: '!', error: '.' }

const WORDS: Record<Art, { label: string; alt: string }> = {
  work: {
    label: 'Working on',
    alt: 'Pixel character typing at a laptop, knocking his coffee over it and mopping up',
  },
  think: {
    label: 'Thinking about',
    alt: 'Pixel character with a hand on his chin under a thought bubble, where a light bulb comes on and pops',
  },
  run: {
    label: 'Running',
    alt: 'Pixel character jogging on a treadmill, tripping, being thrown off the side and climbing back on',
  },
  boom: {
    label: 'Working on',
    alt: 'Pixel character typing at a laptop that overheats and blows up',
  },
  fried: {
    label: 'Still working on',
    alt: 'Pixel character covered in soot, still at the charred laptop',
  },
  lab: {
    label: 'Keeping an eye on',
    alt: 'Pixel character waving, then panicking as smoke rises from the corner',
  },
  snooze: {
    label: 'Dozing through',
    alt: 'Pixel character dozing off on his feet, tipping over, then getting back up',
  },
  sleep: {
    label: 'Sleeping on',
    alt: 'Pixel character asleep in bed, falling out of it and climbing back in',
  },
  cheer: {
    label: 'Finished',
    alt: 'Pixel character whose party popper goes off in his face, then cheering under falling confetti',
  },
  wait: {
    label: 'Waiting for your answer on',
    alt: 'Pixel character under a question mark, tapping his foot and checking his watch as a tumbleweed rolls past',
  },
  error: {
    label: 'Hit an error in',
    alt: 'Pixel character hemmed in by error windows, his face in his hand',
  },
  winter: {
    label: 'Snowed under by',
    alt: 'Pixel character in a beanie and scarf, buried by a heap of snow, then shaking it off',
  },
  spring: {
    label: 'Flying through',
    alt: 'Pixel character flying a kite that is struck by lightning',
  },
  summer: {
    label: 'Taking a swing at',
    alt: 'Pixel character taking a golf swing, the ball landing in a pond',
  },
  fall: {
    label: 'Brewing up',
    alt: 'Pixel character with a coffee, startled by a ghost that comes out from behind a pumpkin',
  },
}

const active = atom({ plugin: 'skill-buddy', key: 'active' } as const, null)

const names = (list: unknown): Set<string> => {
  const text = typeof list === 'string' && list.trim() !== '' ? list : DEFAULT_PLUGINS

  return new Set(
    text
      .split(',')
      .map(name => name.trim())
      .filter(name => name !== ''),
  )
}

export const register: Register = (on, options) => {
  // Off: the mod stays installed, for the plugins that depend on it, and
  // registers nothing.
  if (options.show === false) {
    return
  }

  // On: every skill counts, whoever made it, and the two options below are
  // not consulted.
  const isEverySkill = options.allSkills === true
  const myPlugins = names(options.plugins)
  const hasUserSkills = options.includeUserSkills !== false
  const fixed = ALWAYS.find(scene => scene === options.scene)
  const isSeasonOnly = options.scene === 'season'
  const doesCelebrate = options.celebrate !== false
  const art = new Map<Art, string>()
  let runs = 0
  let isRunning = false
  // While Claude's question dialog is open: the animation to go back to.
  let resume: Art | undefined
  let timers: Timer[] = []

  const stopTimers = (): void => {
    for (const timer of timers) {
      timer.cancel()
    }

    timers = []
  }

  // Each run of a skill gets one scene and keeps it: the one the `scene`
  // option names, or one picked at random from the seven that are always in
  // and the current season's. Within the boom scene the animation moves on by
  // the clock.
  const pickScene = (nowMs: number): Scene => {
    const season = SEASONS[new Date(nowMs).getMonth()] ?? 'winter'

    if (isSeasonOnly) {
      return season
    }

    const pool = [...ALWAYS, season]

    return pool[Math.floor(Math.random() * pool.length)] ?? 'work'
  }

  // A band left over from a session that stopped mid-turn would never clear:
  // start clean.
  on('session.start', async ($, e, next) => {
    stopTimers()
    isRunning = false
    resume = undefined
    await update($, active, () => null)

    return next(e)
  })

  on('skill.prompt', async ($, e, next) => {
    const isMine =
      isEverySkill ||
      (hasUserSkills && e.source === 'userSettings') ||
      myPlugins.has(e.pluginName ?? e.skill.split(':')[0] ?? '')

    if (isMine) {
      const skill = e.skill.split(':').pop() ?? e.skill
      const scene = fixed ?? pickScene(await $.clock.now())
      const run = (runs += 1)

      stopTimers()
      isRunning = true
      resume = undefined
      await update($, active, () => ({ skill, scene, art: FIRST_ART[scene] ?? scene, run }))

      if (scene === 'boom') {
        // Moves this run's animation on; a run that has ended, or been
        // replaced by another skill's, is left alone.
        const move = (to: Art): Promise<unknown> => {
          // He is waiting on an answer: the move is kept for when it comes.
          if (resume !== undefined && runs === run) {
            resume = to

            return Promise.resolve()
          }

          return update($, active, now => (now !== null && now.run === run ? { ...now, art: to } : now))
        }

        timers.push(
          $.clock.after(BOOM_AFTER_MS, () => {
            void move('boom')
            timers.push(
              $.clock.after(FRIED_AFTER_MS, () => {
                void move('fried')
              }),
            )
          }),
        )
      }
    }

    return next(e)
  })

  // While Claude's question dialog is open he waits; the answer puts the
  // run's own animation back.
  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    const run = runs

    if (isRunning && resume === undefined) {
      await update($, active, now => {
        if (now === null || now.run !== run || now.art === WAIT) {
          return now
        }

        resume = now.art

        return { ...now, art: WAIT }
      })
    }

    try {
      return await next(e)
    } finally {
      const back = resume

      if (back !== undefined && runs === run) {
        resume = undefined
        await update($, active, now => (now !== null && now.run === run && now.art === WAIT ? { ...now, art: back } : now))
      }
    }
  })

  // A turn that ended on a question leaves him waiting: the person's next
  // prompt is the answer, and takes the row down.
  on('prompt.submit', async ($, e, next) => {
    if (!isRunning && e.isMeta !== true) {
      await update($, active, now => (now !== null && now.art === WAIT ? null : now))
    }

    return next(e)
  })

  // The main loop's turn ending is the skill's end; a subagent's is not. A
  // turn that ran one of the skills gets an ending: the error if an API error
  // killed the turn; if Claude answered, waiting when the answer ends on a
  // question and the cheer when it does not. A timer takes the cheer and the
  // error down; the waiting stays for the person's next prompt. An interrupted
  // or refused turn, or one with nothing running, just clears.
  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      const run = runs

      stopTimers()

      const cheer = doesCelebrate ? CHEER : undefined
      const answered = e.reason !== 'answer' ? undefined : ASKS.test(e.answer) ? WAIT : cheer
      const ending = !isRunning ? undefined : e.reason === 'error' ? ERROR : answered

      resume = undefined

      if (ending !== undefined) {
        await update($, active, now => (now !== null && now.run === run ? { ...now, art: ending } : null))

        if (ending !== WAIT) {
          timers.push(
            $.clock.after(ENDING_MS, () => {
              void update($, active, now => (now !== null && now.run === run ? null : now))
            }),
          )
        }
      } else {
        await update($, active, () => null)
      }

      isRunning = false
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const now = await read($, active)

    if (e.props.hasSurvey || now === null) {
      return next(e)
    }

    const words = WORDS[now.art]
    const line = `${words.label} ${now.skill}${LINE_END[now.art] ?? '…'}`

    // The terminal has no vector element: it gets the words alone.
    if (e.surface === 'terminal') {
      const { Text } = $.ui.resolve(e)

      return <Text dimColor>{line}</Text>
    }

    const { Box, Svg, Text } = $.ui.resolve(e)
    let source = art.get(now.art)

    if (source === undefined) {
      try {
        source = await $.fs.read(`${$.plugin.root}/assets/${now.art}.svg`)
        art.set(now.art, source)
      } catch {
        return <Text dimColor>{line}</Text>
      }
    }

    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        <Svg source={source} alt={words.alt} width={72} height={72} isInteractive />
        <Text dimColor>{line}</Text>
      </Box>
    )
  })
}
