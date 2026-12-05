import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'skill-buddy',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 12,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 12 },
    view: {},
  },
} as const

const SKILL = { text: 'Do the thing.', path: '/skills/x/SKILL.md' } as const
const MINE = {
  ...SKILL,
  skill: 'daily-organizer:daily-organizer',
  pluginName: 'daily-organizer',
  source: 'plugin',
} as const

// The scene is picked at random, so a test reads which one it got.
const LINES = {
  'Working on daily-organizer…': 'work.svg',
  'Running daily-organizer…': 'run.svg',
} as const

test('one of my skills shows one scene, the same one until the turn ends', async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('fs.read', (_, e) => ({ value: `<svg xmlns="http://www.w3.org/2000/svg"><title>${e.path}</title></svg>` }))

  await $.skill.prompt(MINE)

  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const line = (await ui.find({ type: 'Text' }))?.text ?? ''
  expect(Object.keys(LINES)).toContain(line)
  const file = LINES[line as keyof typeof LINES]
  expect(String((await ui.find({ type: 'Svg' }))?.props.source)).toContain(file)
  await ui.unmount()

  // Drawn again later, it is the same scene.
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe(line)
  expect(String((await ui.find({ type: 'Svg' }))?.props.source)).toContain(file)
  await ui.unmount()

  // The terminal gets the words alone.
  const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await terminal.find({ type: 'Text' }))?.text).toBe(line)
  await terminal.unmount()

  // A subagent's turn ending leaves him there; the main loop's clears the band.
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't1', agentId: 'a1', reason: 'answer' })
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe(line)
  await ui.unmount()

  await $.turn.complete({ answer: 'Done.', durationMs: 1, isAborted: false, turnId: 't0', reason: 'answer' })
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  expect(await ui.find({ type: 'Text' })).toBeUndefined()
  await ui.unmount()
})

test('over many runs both scenes turn up', async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))

  const seen = new Set<string>()
  for (let run = 0; run < 40; run += 1) {
    await $.skill.prompt(MINE)
    const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
    seen.add((await terminal.find({ type: 'Text' }))?.text ?? '')
    await terminal.unmount()
    await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: `t${run}`, reason: 'answer' })
  }

  expect([...seen].sort()).toEqual(Object.keys(LINES).sort())
})

test('a skill that is not mine shows nothing', async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))

  await $.skill.prompt({ ...SKILL, skill: 'anthropic-skills:pdf', pluginName: 'anthropic-skills', source: 'plugin' })
  await $.skill.prompt({ ...SKILL, skill: 'code-review', source: 'built-in' })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})

test('a skill from my own skills folder counts as mine', async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('fs.read', () => ({ value: '<svg xmlns="http://www.w3.org/2000/svg"/>' }))

  await $.skill.prompt({ ...SKILL, skill: 'my-notes', source: 'userSettings' })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toMatch(/^(Working on|Running) my-notes…$/)
  await ui.unmount()
})

test('the scene option fixes what he does', { options: { scene: 'run' } }, async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))

  for (let run = 0; run < 10; run += 1) {
    await $.skill.prompt(MINE)
    const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
    expect((await terminal.find({ type: 'Text' }))?.text).toBe('Running daily-organizer…')
    await terminal.unmount()
    await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: `t${run}`, reason: 'answer' })
  }
})

test(
  'the plugins option replaces the list, and my skills folder can be left out',
  { options: { plugins: 'release-notes , other', includeUserSkills: false, scene: 'work' } },
  async ($, on) => {
    on('skill.prompt', (_, e) => ({ text: e.text }))
    on('turn.complete', (_, e) => ({ text: e.answer }))

    await $.skill.prompt(MINE)
    await $.skill.prompt({ ...SKILL, skill: 'my-notes', source: 'userSettings' })
    let terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
    expect(await terminal.find({ type: 'Text' })).toBeUndefined()
    await terminal.unmount()

    await $.skill.prompt({ ...SKILL, skill: 'release-notes:draft', pluginName: 'release-notes', source: 'plugin' })
    terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
    expect((await terminal.find({ type: 'Text' }))?.text).toBe('Working on draft…')
    await terminal.unmount()
  },
)

test('with show off he never appears', { options: { show: false } }, async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))

  await $.skill.prompt(MINE)

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text' })).toBeUndefined()
    await ui.unmount()
  }
})
