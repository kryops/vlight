# vLight

If the dev server is reachable on http://localhost:8001, you are free to access it; prefer the Playwright MCP server.
Do not hesitate to change state (try to revert any changes as good as possible), usually there are no actual lights connected during development.

Don't be alarmed when state changed between turns, I like to verify any changes manually.

After changes, add VERY BRIEF changelog entries. Multi-turn refinements in one session still only create one entry for each feature.

Also add E2E tests for new functionality, preferring extending existing suites where it makes sense.

If styles don't recompute correctly after changes, touch the file again; the Linaria cache is not perfect.

Format code via `yarn format` (`vp fmt`), NOT Prettier.

Also check the frontend build output for React compiler warnings; the lint rules around this are still incomplete.

E2E tests run against the built frontend, so build first after changes.
 