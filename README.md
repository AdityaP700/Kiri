# Shoebox: how to start

You need Node 20.9 or newer, Git, Claude Code, and Chrome with the Claude in Chrome extension.

1. Unzip this folder and open a normal Windows terminal in it (not WSL, the browser link does not work there).
2. In Chrome, sign in to X and Mobbin if you want references from them.
3. Run `claude --chrome`
4. Type: `Read PROMPT.md and carry it out from Step 0.`

It asks what it needs at the start, then works through all the steps. To check the hero before it goes further, change `PAUSE_AFTER = none` to `PAUSE_AFTER = 2` near the top of PROMPT.md.

To follow along, read `CHANGELOG.md`. To hand the work to another agent, give it `HANDOFF.md`.

To see today's version: `npx serve reference -l 5173`, then open http://localhost:5173
