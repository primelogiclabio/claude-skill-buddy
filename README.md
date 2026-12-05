# skill-buddy

A Claude Code mod that shows a pixel character in a row above the prompt
while one of your own skills is running. Each run he does one of two things,
picked at random, and keeps at it until Claude finishes the turn:

| Working | Running |
| --- | --- |
| ![The character typing at a laptop](docs/working.gif) | ![The character jogging on a treadmill, tripping and getting back up](docs/running.gif) |
| "Working on *skill-name*…" | "Running *skill-name*…" |
| Typing at a laptop, code in his glasses, a mug steaming | Jogging on a treadmill. He trips, sees stars, gets up and runs again |

It only draws the row. It doesn't change what the skill does, what Claude
reads, or any tool call.

## Which skills count as yours

- Skills from the plugins named in the `plugins` option. The default is
  `daily-organizer, generate-docs, git-repo-creator, jira-dashboard, project-progress`.
- Skills in your own `~/.claude/skills` folder, unless `includeUserSkills` is off.

Built-in skills, other plugins' skills and a project's own skills
(`.claude/skills` in a repo) don't count.

## How it works

| When | What the mod does |
| --- | --- |
| A skill starts (`skill.prompt`) | If the skill is yours, it picks a scene and stores `{ skill, scene }` in the session's state |
| The area above the prompt is drawn (`ui.render` on `AbovePrompt`) | With a skill stored, it draws that scene's animated SVG, 72 pixels square, and the line of text |
| The main conversation's turn ends (`turn.complete`) | It clears the stored value, so the row goes away |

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

## Options

Set these in `/config`, or when the plugin is installed.

| Option | Default | What it does |
| --- | --- | --- |
| `show` | `true` | Draw the character. Turn it off to keep the mod installed and see nothing |
| `plugins` | the five plugins above | Plugin names, separated by commas, whose skills count as yours |
| `includeUserSkills` | `true` | Also count skills kept in `~/.claude/skills` |
| `scene` | `random` | `random` picks typing or jogging afresh each run; `work` or `run` always shows that one |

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

The two animations are `assets/work.svg` and `assets/run.svg`. Replace them
with your own to change who shows up. Each must be one animated SVG that
loops by itself (SMIL or CSS, no script) and is at most 131,072 characters
long, which is the most Claude Code draws. `run.svg` is about 112,000, so
there is little room to make that one busier.

To add a third scene, put its SVG in `assets/`, then add its name to the
`Scene` type in `types/index.d.ts` and to `SCENES` and `WORDS` in
`hooks/register.tsx`.

## Developing

From this folder:

```sh
claude plugin validate .
claude plugin test .
```

- `hooks/register.tsx` holds everything: the four hooks, the options and the words.
- `types/index.d.ts` declares the one stored value, `skill-buddy.active`.
- `tests/mod.test.tsx` covers a skill of yours showing one scene until the
  turn ends, both scenes turning up over many runs, other skills showing
  nothing, and each option, `show` included.

## License

MIT. See [LICENSE](LICENSE).
