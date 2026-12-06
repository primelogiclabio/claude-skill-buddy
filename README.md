# skill-buddy

A Claude Code mod that shows a pixel character in a row above the prompt
while one of your own skills is running. Each run he does one thing, picked
at random, and keeps at it until Claude finishes the turn. Seven are in the
pick all year:

| Working | Running | Working, until it blows up |
| --- | --- | --- |
| ![The character typing at a laptop, knocking his coffee over it and mopping up](docs/working.gif) | ![The character jogging on a treadmill, tripping, being thrown off the side and climbing back on](docs/running.gif) | ![The character typing at a laptop that overheats and blows up, then carrying on covered in soot](docs/boom.gif) |
| "Working on *skill-name*…" | "Running *skill-name*…" | "Working on *skill-name*…", then "Still working on *skill-name*…" |
| Typing at a laptop, code in his glasses, a mug steaming. He knocks the coffee over the laptop, it sparks, and he mops up | Jogging on a treadmill. He trips, is thrown off the side with a crash, climbs back on and runs again | The working scene, coffee and all, for a minute. Then the laptop overheats and blows up, and he carries on at the wreck, covered in soot except behind his glasses |

The third one's picture is shortened: in a session the bang comes a minute
after the skill starts, so a run that ends sooner never gets there.

| Thinking | Keeping an eye out | Dozing off | Asleep |
| --- | --- | --- | --- |
| ![The character with a hand on his chin under a thought bubble, where a light bulb comes on and pops](docs/thinking.gif) | ![The character waving, then panicking as smoke rises from the corner](docs/lab.gif) | ![The character dozing off on his feet, tipping over, then getting back up](docs/snoozing.gif) | ![The character asleep in bed, falling out of it and climbing back in](docs/sleeping.gif) |
| "Thinking about *skill-name*…" | "Keeping an eye on *skill-name*…" | "Dozing through *skill-name*…" | "Sleeping on *skill-name*…" |
| A hand on his chin, dots coming and going in a thought bubble. A light bulb comes on, his finger goes up, and the bulb goes "POP!" | He waves hello. Smoke starts rising from the corner; he freezes, panics, and settles once it clears | Dozing on his feet, he tips over, sleeps on where he lands, wakes with a start and gets back up | In bed with his teddy, he rolls off the edge onto the floor with a "THUD!", then climbs back in |

An eighth joins the pick by the month, so each has one chance in eight:

| Winter (Dec to Feb) | Spring (Mar to May) | Summer (Jun to Aug) | Fall (Sep to Nov) |
| --- | --- | --- | --- |
| ![The character buried by a heap of snow, then shaking it off](docs/winter.gif) | ![The character flying a kite that is struck by lightning](docs/spring.gif) | ![The character taking a golf swing and the ball landing in a pond](docs/summer.gif) | ![The character startled by a ghost that comes out from behind a pumpkin](docs/fall.gif) |
| "Snowed under by *skill-name*…" | "Flying through *skill-name*…" | "Taking a swing at *skill-name*…" | "Brewing up *skill-name*…" |
| A heap of snow lands on him; his glasses peer out, he shakes it off | Lightning runs down the kite string; he is left sooty until a new kite goes up | A full golf swing, and the ball drops into the pond by his feet: "PLOP" | A ghost behind the pumpkin goes "BOO!"; he jumps and catches his coffee |

The month is the computer's own, and the seasons are the northern
hemisphere's.

Whatever the scene, he stops to wait when Claude asks you something:

| Waiting |
| --- |
| ![The character under a question mark, tapping his foot and checking his watch as a tumbleweed rolls past](docs/waiting.gif) |
| "Waiting for your answer on *skill-name*…" |
| A question mark over his head and one foot tapping. He checks his watch, and a tumbleweed rolls past |

That is while Claude's question dialog is open, after which he goes back to
what he was doing, and when Claude ends the turn on a question, where he
waits until your next message.

When Claude finishes the turn without one, he celebrates for five seconds,
and then the row goes:

| Finished |
| --- |
| ![The character whose party popper goes off in his face, then cheering under falling confetti](docs/celebrating.gif) |
| "Finished *skill-name*!" |
| The party popper does nothing until he looks into it. Then the cheer: arms up, jumping under falling confetti |

A turn you interrupt gets no cheer, and the `celebrate` option turns it off.

If the turn dies on an API error instead (retries used up, the context limit),
he gets this for the same five seconds:

| Failed |
| --- |
| ![The character hemmed in by error windows, his face in his hand](docs/error.gif) |
| "Hit an error in *skill-name*." |
| Error windows pop up around him one after another. He looks from one to the next, panics, and ends with his face in his hand |

Claude Code reports a turn that failed, not a skill that did: a skill whose own
steps go wrong while Claude still answers counts as finished.

It only draws the row. It doesn't change what the skill does, what Claude
reads, or any tool call.

## Which skills count as yours

- Skills from the plugins named in the `plugins` option. The default is
  `daily-organizer, generate-docs, git-repo-creator, jira-dashboard, project-progress`.
- Skills in your own `~/.claude/skills` folder, unless `includeUserSkills` is off.

Built-in skills, other plugins' skills and a project's own skills
(`.claude/skills` in a repo) don't count.

To see him for every skill, whoever made it, turn the `allSkills` option on.

## How it works

| When | What the mod does |
| --- | --- |
| A skill starts (`skill.prompt`) | If the skill is yours, it picks a scene (reading the month from the clock) and stores `{ skill, scene, art, run }` in the session's state. For the blow-up scene it also sets a timer: 58 seconds on, `art` moves from the working animation to the blow-up, and 5 seconds after that to the aftermath |
| The area above the prompt is drawn (`ui.render` on `AbovePrompt`) | With a skill stored, it draws the stored animation (`art`) as an animated SVG, 72 pixels square, and the line of text |
| Claude asks a question (`tool.call` of `AskUserQuestion`) | It moves `art` to the waiting animation until the call returns, then puts back what was there |
| The main conversation's turn ends (`turn.complete`) | It stops the timers. An answer that ends on a question moves `art` to the waiting animation, which your next prompt (`prompt.submit`) clears. Any other answer moves `art` to the celebration; five seconds on, a timer clears the stored value, so the row goes away. A turn an API error ended gets the error animation the same way. An interrupted or refused turn clears at once |

Claude Code announces a skill starting but not finishing, so "running" means
until the turn ends. If Claude does other work after the skill in the same
turn, the character stays for that too. A helper agent's turn ending doesn't
clear the row.

Each SVG animates itself (SMIL, no script), so the mod has no timer.

## It comes with these skills

The `claude-tools` skills daily-organizer, generate-docs, git-repo-creator,
jira-dashboard and project-progress each list skill-buddy as a dependency, so
installing any of them installs it too. If you'd rather not see the
character, turn the `show` option off: that keeps the mod installed, which
those skills need, and draws nothing.

jira-dashboard (0.13.0) and daily-organizer (0.29.0) also draw the character
inside their own pages, left of the title. That is separate from this mod: the
pages need nothing installed and the `show` option doesn't affect them.

## Options

Set these in `/config`, or when the plugin is installed.

| Option | Default | What it does |
| --- | --- | --- |
| `show` | `true` | Draw the character. Turn it off to keep the mod installed and see nothing |
| `allSkills` | `false` | Show the character while any skill runs, whoever made it: the next two options are then not consulted |
| `plugins` | the five plugins above | Plugin names, separated by commas, whose skills count as yours |
| `includeUserSkills` | `true` | Also count skills kept in `~/.claude/skills` |
| `celebrate` | `true` | Cheer for five seconds when the turn ends. Off: the row goes at once |
| `scene` | `random` | `random` picks afresh each run from `work`, `think`, `run`, `boom`, `lab`, `snooze`, `sleep` and the current season's scene; any of those seven names always shows that one (`think` is the idea that pops, `boom` is the one where the laptop blows up, `lab` the smoke, `snooze` the tipping over, `sleep` the fall out of bed); `season` always shows the current season's |

## Where it works

| Where | What you get |
| --- | --- |
| Desktop app, Code tab | The animated character and the text |
| Claude Code CLI | The text only: a terminal can't draw an SVG |
| VS Code extension chat panel | Nothing: the row above the prompt isn't drawn there |
| claude.ai web, desktop Chat, Cowork, cloud sessions | Nothing. Mods run only inside Claude Code |

Built and tested on Claude Code 2.1.335.

## Install

One line installs it, in either of two places:

- **Inside a Claude Code session** (CLI or desktop Code tab), type:
  ```
  /plugin install skill-buddy --marketplace primelogiclabio/claude-tools
  ```
- **From a terminal** (PowerShell, bash), run:
  ```
  claude plugin install skill-buddy --marketplace primelogiclabio/claude-tools
  ```

Both add the `claude-tools` marketplace first if you haven't added it yet.
The [repo README](https://github.com/primelogiclabio/claude-tools#installing) has the full steps.

## Using your own character

The animations are in `assets/`: `work.svg`, `think.svg`, `run.svg`, `lab.svg`,
`snooze.svg` and `sleep.svg`; `wait.svg` for a question, `cheer.svg` for the celebration and `error.svg` for a failed turn; for the blow-up
scene `boom.svg` (two seconds of overheating, the bang, the smoke clearing)
and `fried.svg` (the aftermath); and one for each season, `winter.svg`,
`spring.svg`, `summer.svg` and `fall.svg`. Replace them with your own to change who
shows up. Each must be one animated SVG that loops by itself (SMIL or CSS, no
script) and is at most 131,072 characters long, which is the most Claude Code
draws. `boom.svg` is about 118,000 and `sleep.svg` about 104,000, so there is
little room to make those busier. `boom.svg` is on show for five seconds, a
little less than one loop, and should end on what `fried.svg` opens with.

To add a scene that is in the pick all year, put its SVG in `assets/` under
the scene's name, then add the name to the `Scene` type in
`types/index.d.ts` and to `ALWAYS` and `WORDS` in `hooks/register.tsx`.

## Developing

From this folder:

```sh
claude plugin validate .
claude plugin test .
```

- `hooks/register.tsx` holds everything: the four hooks, the options, the words and the blow-up scene's timing.
- `types/index.d.ts` declares the one stored value, `skill-buddy.active`.
- `tests/mod.test.tsx` covers a skill of yours showing one scene until the
  turn ends, every scene in the pick turning up over many runs, the blow-up
  scene's timing, the season following the month, other skills showing
  nothing, and each option, `show` included.

## License

MIT. See [LICENSE](LICENSE).
