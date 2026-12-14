# vLight

If the dev server is reachable on http://localhost:8001, you are free to access it; prefer the Playwright MCP server.
Do not hesitate to change state (try to revert any changes as good as possible), usually there are no actual lights connected during development.

Development uses the config and projects in `config-dev` (`yarn dev` sets `VLIGHT_CONFIG_DIR`). Do not change `config`, it belongs to the users.

Don't be alarmed when state changed between turns, I like to verify any changes manually.

After changes, add VERY BRIEF changelog entries. Multi-turn refinements in one session still only create one entry for each feature. Do not add a changelog entry for a change to a feature that was itself only introduced in the same month.

Also add E2E tests for new functionality, preferring extending existing suites where it makes sense.

If styles don't recompute correctly after changes, touch the file again; the Linaria cache is not perfect.

Format code via `yarn format` (`vp fmt`), NOT Prettier.

Also check the frontend build output for React compiler warnings; the lint rules around this are still incomplete.

E2E tests run against the built frontend, so build first after changes.
 
## Worktrees / parallel sessions

When working in a git worktree (or otherwise next to a running dev server):

- Run `yarn install` first (also builds everything)
- Start the dev server with `VLIGHT_PORT_OFFSET=<n> VLIGHT_DISABLE_DEVICES=1 BROWSER=none yarn dev`
  - Pick an offset that is not in use, e.g. 10 → backend on 8010, frontend on 8011
- E2E tests use random free ports and can run in parallel to other sessions
