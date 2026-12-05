import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Scene } from '../types'

// The plugins whose skills count as yours when the `plugins` option is empty.
const DEFAULT_PLUGINS =
  'daily-organizer, generate-docs, git-repo-creator, jira-dashboard, project-progress'

const SCENES: readonly Scene[] = ['work', 'run']

const WORDS: Record<Scene, { label: string; alt: string }> = {
  work: {
    label: 'Working on',
    alt: 'Pixel character typing at a laptop',
  },
  run: {
    label: 'Running',
    alt: 'Pixel character jogging on a treadmill, tripping and getting back up',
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

  const myPlugins = names(options.plugins)
  const hasUserSkills = options.includeUserSkills !== false
  const fixed = SCENES.find(scene => scene === options.scene)
  const art = new Map<Scene, string>()

  // Each run of a skill gets one scene and keeps it: the one the `scene`
  // option names, or one picked at random.
  const pickScene = (): Scene =>
    fixed ?? SCENES[Math.floor(Math.random() * SCENES.length)] ?? 'work'

  // A band left over from a session that stopped mid-turn would never clear:
  // start clean.
  on('session.start', async ($, e, next) => {
    await update($, active, () => null)

    return next(e)
  })

  on('skill.prompt', async ($, e, next) => {
    const isMine =
      (hasUserSkills && e.source === 'userSettings') ||
      myPlugins.has(e.pluginName ?? e.skill.split(':')[0] ?? '')

    if (isMine) {
      const skill = e.skill.split(':').pop() ?? e.skill
      const scene = pickScene()

      await update($, active, () => ({ skill, scene }))
    }

    return next(e)
  })

  // The main loop's turn ending is the skill's end; a subagent's is not.
  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, active, () => null)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const now = await read($, active)

    if (e.props.hasSurvey || now === null) {
      return next(e)
    }

    const words = WORDS[now.scene]
    const line = `${words.label} ${now.skill}…`

    // The terminal has no vector element: it gets the words alone.
    if (e.surface === 'terminal') {
      const { Text } = $.ui.resolve(e)

      return <Text dimColor>{line}</Text>
    }

    const { Box, Svg, Text } = $.ui.resolve(e)
    let source = art.get(now.scene)

    if (source === undefined) {
      try {
        source = await $.fs.read(`${$.plugin.root}/assets/${now.scene}.svg`)
        art.set(now.scene, source)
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
