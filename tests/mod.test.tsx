import { expect, mock, test } from 'claude-code/testing'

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

// The scene is picked at random, so a test reads which one it got. The boom
// scene opens as the working one does.
// The tests' clock starts at the turn of a year, so the season is winter.
const LINES = {
  'Working on daily-organizer…': 'work.svg',
  'Thinking about daily-organizer…': 'think.svg',
  'Running daily-organizer…': 'run.svg',
  'Keeping an eye on daily-organizer…': 'lab.svg',
  'Dozing through daily-organizer…': 'snooze.svg',
  'Sleeping on daily-organizer…': 'sleep.svg',
  'Snowed under by daily-organizer…': 'winter.svg',
} as const

test('one of my skills shows one scene, the same one until the turn ends', async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('fs.read', (_, e) => ({ value: `<svg xmlns="http://www.w3.org/2000/svg"><title>${e.path}</title></svg>` }))
  const clock = mock.clock(on)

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

  // A subagent's turn ending leaves him there; the main loop's brings the
  // cheer, and five seconds on the band clears.
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't1', agentId: 'a1', reason: 'answer' })
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe(line)
  await ui.unmount()

  await $.turn.complete({ answer: 'Done.', durationMs: 1, isAborted: false, turnId: 't0', reason: 'answer' })
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('Finished daily-organizer!')
  expect(String((await ui.find({ type: 'Svg' }))?.props.source)).toContain('cheer.svg')
  await ui.unmount()

  await clock.advance(4_000)
  const later = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await later.find({ type: 'Text' }))?.text).toBe('Finished daily-organizer!')
  await later.unmount()

  await clock.advance(1_000)
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  expect(await ui.find({ type: 'Text' })).toBeUndefined()
  await ui.unmount()
})

test('over many runs every scene in the pick turns up', async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('fs.read', (_, e) => ({ value: `<svg xmlns="http://www.w3.org/2000/svg"><title>${e.path}</title></svg>` }))
  const clock = mock.clock(on)

  // Which animation is up 58 seconds in tells the scenes apart.
  const seen = new Set<string>()
  for (let run = 0; run < 200; run += 1) {
    await $.skill.prompt(MINE)
    await clock.advance(58_000)
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    seen.add(/(\w+)\.svg/.exec(String((await ui.find({ type: 'Svg' }))?.props.source ?? ''))?.[1] ?? '')
    await ui.unmount()
    await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: `t${run}`, reason: 'answer' })
  }

  expect([...seen].sort()).toEqual(['boom', 'lab', 'run', 'sleep', 'snooze', 'think', 'winter', 'work'])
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
  mock.clock(on)

  await $.skill.prompt({ ...SKILL, skill: 'my-notes', source: 'userSettings' })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toMatch(/^(Working on|Thinking about|Running|Keeping an eye on|Dozing through|Sleeping on|Snowed under by) my-notes…$/)
  await ui.unmount()
})

test('the scene option fixes what he does', { options: { scene: 'run' } }, async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  mock.clock(on)

  for (let run = 0; run < 10; run += 1) {
    await $.skill.prompt(MINE)
    const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
    expect((await terminal.find({ type: 'Text' }))?.text).toBe('Running daily-organizer…')
    await terminal.unmount()
    await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: `t${run}`, reason: 'answer' })
  }
})

test(
  'the boom scene types for a minute, blows up, then carries on at the wreck',
  { options: { scene: 'boom' } },
  async ($, on) => {
    on('skill.prompt', (_, e) => ({ text: e.text }))
    on('turn.complete', (_, e) => ({ text: e.answer }))
    on('fs.read', (_, e) => ({ value: `<svg xmlns="http://www.w3.org/2000/svg"><title>${e.path}</title></svg>` }))
    const clock = mock.clock(on)

    const shown = async (): Promise<{ line: string; art: string }> => {
      const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
      const line = (await ui.find({ type: 'Text' }))?.text ?? ''
      const art = /(\w+)\.svg/.exec(String((await ui.find({ type: 'Svg' }))?.props.source ?? ''))?.[1] ?? ''
      await ui.unmount()

      return { line, art }
    }
    const endTurn = (turnId: string): Promise<unknown> =>
      $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId, reason: 'answer' })

    // It opens as the working scene and stays so until two seconds short of the minute.
    await $.skill.prompt(MINE)
    expect(await shown()).toEqual({ line: 'Working on daily-organizer…', art: 'work' })
    await clock.advance(57_000)
    expect(await shown()).toEqual({ line: 'Working on daily-organizer…', art: 'work' })

    // The laptop overheats and goes off; five seconds on, he is at the wreck, and stays there.
    await clock.advance(1_000)
    expect(await shown()).toEqual({ line: 'Working on daily-organizer…', art: 'boom' })
    await clock.advance(5_000)
    expect(await shown()).toEqual({ line: 'Still working on daily-organizer…', art: 'fried' })
    await clock.advance(120_000)
    expect(await shown()).toEqual({ line: 'Still working on daily-organizer…', art: 'fried' })

    await endTurn('t0')
    expect(await shown()).toEqual({ line: 'Finished daily-organizer!', art: 'cheer' })
    await clock.advance(5_000)
    expect(await shown()).toEqual({ line: '', art: '' })

    // A run that ends inside the minute never blows up, then or later.
    await $.skill.prompt(MINE)
    await clock.advance(30_000)
    await endTurn('t1')
    await clock.advance(60_000)
    expect(await shown()).toEqual({ line: '', art: '' })

    // A second skill in the same turn starts the minute again.
    await $.skill.prompt(MINE)
    await clock.advance(40_000)
    await $.skill.prompt({ ...MINE, skill: 'generate-docs:generate-docs', pluginName: 'generate-docs' })
    await clock.advance(20_000)
    expect(await shown()).toEqual({ line: 'Working on generate-docs…', art: 'work' })
    await clock.advance(38_000)
    expect(await shown()).toEqual({ line: 'Working on generate-docs…', art: 'boom' })
  },
)

test('the season scene follows the month', { options: { scene: 'season' } }, async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('fs.read', (_, e) => ({ value: `<svg xmlns="http://www.w3.org/2000/svg"><title>${e.path}</title></svg>` }))
  const clock = mock.clock(on)

  const year = [
    [0, 'winter', 'Snowed under by'],
    [3, 'spring', 'Flying through'],
    [6, 'summer', 'Taking a swing at'],
    [9, 'fall', 'Brewing up'],
    [11, 'winter', 'Snowed under by'],
  ] as const

  for (const [month, art, label] of year) {
    await clock.set(new Date(2030, month, 15, 12).getTime())
    await $.skill.prompt(MINE)

    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect((await ui.find({ type: 'Text' }))?.text).toBe(`${label} daily-organizer…`)
    expect(String((await ui.find({ type: 'Svg' }))?.props.source)).toContain(`${art}.svg`)
    await ui.unmount()
    await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: `m${month}`, reason: 'answer' })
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

test('with allSkills on, every skill counts', { options: { allSkills: true, includeUserSkills: false, scene: 'work' } }, async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  mock.clock(on)

  const others = [
    [{ ...SKILL, skill: 'anthropic-skills:pdf', pluginName: 'anthropic-skills', source: 'plugin' }, 'pdf'],
    [{ ...SKILL, skill: 'code-review', source: 'built-in' }, 'code-review'],
    [{ ...SKILL, skill: 'my-notes', source: 'userSettings' }, 'my-notes'],
  ] as const

  for (const [skill, name] of others) {
    await $.skill.prompt(skill)
    const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
    expect((await terminal.find({ type: 'Text' }))?.text).toBe(`Working on ${name}…`)
    await terminal.unmount()
    await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: name, reason: 'answer' })
  }
})

test('a turn that was interrupted, or a second turn, gets no cheer', { options: { scene: 'work' } }, async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  const clock = mock.clock(on)

  const line = async (): Promise<string> => {
    const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
    const text = (await terminal.find({ type: 'Text' }))?.text ?? ''
    await terminal.unmount()

    return text
  }

  await $.skill.prompt(MINE)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: true, turnId: 't0', reason: 'aborted' })
  expect(await line()).toBe('')

  // A refusal is neither a finish nor a failure of the skill: the row just goes.
  await $.skill.prompt(MINE)
  await $.turn.complete({
    answer: '',
    durationMs: 1,
    isAborted: false,
    turnId: 'r0',
    reason: 'refusal',
    refusal: { category: null, explanation: null },
  })
  expect(await line()).toBe('')

  // A turn with no skill in it that ends while he is cheering takes the cheer down.
  await $.skill.prompt(MINE)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' })
  expect(await line()).toBe('Finished daily-organizer!')
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't2', reason: 'answer' })
  expect(await line()).toBe('')

  // A skill that starts during the cheer takes over, and the cheer's timer leaves it alone.
  await $.skill.prompt(MINE)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't3', reason: 'answer' })
  await clock.advance(2_000)
  await $.skill.prompt({ ...MINE, skill: 'generate-docs:generate-docs', pluginName: 'generate-docs' })
  await clock.advance(10_000)
  expect(await line()).toBe('Working on generate-docs…')
})

test(
  'a turn that dies on an API error gets the error scene, with celebrate off too',
  { options: { scene: 'work', celebrate: false } },
  async ($, on) => {
    on('skill.prompt', (_, e) => ({ text: e.text }))
    on('turn.complete', (_, e) => ({ text: e.answer }))
    on('fs.read', (_, e) => ({ value: `<svg xmlns="http://www.w3.org/2000/svg"><title>${e.path}</title></svg>` }))
    const clock = mock.clock(on)

    await $.skill.prompt(MINE)
    await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't0', reason: 'error' })

    let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect((await ui.find({ type: 'Text' }))?.text).toBe('Hit an error in daily-organizer.')
    expect(String((await ui.find({ type: 'Svg' }))?.props.source)).toContain('error.svg')
    await ui.unmount()

    await clock.advance(5_000)
    ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect(await ui.find({ type: 'Text' })).toBeUndefined()
    await ui.unmount()

    // An error in a turn that ran no skill shows nothing.
    await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'error' })
    ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect(await ui.find({ type: 'Text' })).toBeUndefined()
    await ui.unmount()
  },
)

test("while Claude's question is open he waits, then goes back to what he was doing", { options: { scene: 'run' } }, async ($, on) => {
  let open: () => void = () => {}
  let answer: () => void = () => {}
  const opened = new Promise<void>(resolve => {
    open = resolve
  })
  const answered = new Promise<void>(resolve => {
    answer = resolve
  })

  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('tool.call', async () => {
    open()
    await answered

    return { result: {} }
  })
  on('fs.read', (_, e) => ({ value: `<svg xmlns="http://www.w3.org/2000/svg"><title>${e.path}</title></svg>` }))
  mock.clock(on)

  const shown = async (): Promise<{ line: string; art: string }> => {
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    const line = (await ui.find({ type: 'Text' }))?.text ?? ''
    const art = /(\w+)\.svg/.exec(String((await ui.find({ type: 'Svg' }))?.props.source ?? ''))?.[1] ?? ''
    await ui.unmount()

    return { line, art }
  }

  await $.skill.prompt(MINE)
  const asked = $.tool.call({
    tool: 'AskUserQuestion',
    questions: [{ question: 'Which one?', header: 'Pick', options: [], multiSelect: false }],
  })
  await opened
  expect(await shown()).toEqual({ line: 'Waiting for your answer on daily-organizer…', art: 'wait' })

  answer()
  await asked
  expect(await shown()).toEqual({ line: 'Running daily-organizer…', art: 'run' })
})

test(
  'a turn that ends on a question leaves him waiting until the next prompt',
  { options: { scene: 'work', celebrate: false } },
  async ($, on) => {
    on('skill.prompt', (_, e) => ({ text: e.text }))
    on('turn.complete', (_, e) => ({ text: e.answer }))
    on('prompt.submit', (_, e) => ({ text: e.text }))
    const clock = mock.clock(on)

    const line = async (): Promise<string> => {
      const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
      const text = (await terminal.find({ type: 'Text' }))?.text ?? ''
      await terminal.unmount()

      return text
    }

    await $.skill.prompt(MINE)
    await $.turn.complete({
      answer: 'Two ways to do this.\n\n**Which one do you want?**',
      durationMs: 1,
      isAborted: false,
      turnId: 't0',
      reason: 'answer',
    })
    expect(await line()).toBe('Waiting for your answer on daily-organizer…')

    // No timer takes it down: it is the person's turn.
    await clock.advance(600_000)
    expect(await line()).toBe('Waiting for your answer on daily-organizer…')

    await $.prompt.submit({ text: 'The first one.', wait: true, origin: { kind: 'composer' } })
    expect(await line()).toBe('')
  },
)

test('with celebrate off the row goes when the turn ends', { options: { celebrate: false } }, async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  mock.clock(on)

  await $.skill.prompt(MINE)
  await $.turn.complete({ answer: '', durationMs: 1, isAborted: false, turnId: 't0', reason: 'answer' })

  const terminal = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await terminal.find({ type: 'Text' })).toBeUndefined()
  await terminal.unmount()
})

test('with show off he never appears', { options: { show: false } }, async ($, on) => {
  on('skill.prompt', (_, e) => ({ text: e.text }))

  await $.skill.prompt(MINE)

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text' })).toBeUndefined()
    await ui.unmount()
  }
})
