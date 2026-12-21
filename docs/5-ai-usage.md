# AI usage

The brief expects AI tools and asks how well they are directed. This note says which tools were used, how they were steered and checked, where they helped and where they failed.

## Tools

| Tool                                                 | Used for                                                                                                          |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Claude Code** (Claude Opus 5.5, in the terminal)   | Documents, backend, both frontends, tests, scripts, and checks in a real browser                                  |
| **Claude artifacts**                                 | The design systems of both apps and the artboards of the fan pages, reviewed before the final styles were written |
| **Subagents of Claude Code**                         | Wide but well-defined work, such as matching the administration design system to the finished code                |
| **`puppeteer-core`** with the developer's own Chrome | Screenshots, and scripted walks through the app as each role                                                      |

## How the work was directed

- **Documents first.** The product and technical design was written and reviewed. `docs/` is the source of truth. [CLAUDE.md](../CLAUDE.md) tells the assistant to read the relevant documents before each task, and to stop and list contradictions instead of choosing between the documents and the request. It also requires the documents to be updated in the same change as the code.
- **Hard limits in [CLAUDE.md](../CLAUDE.md).** The assistant may not download or install anything, and may use only approved packages. Its own tools are written only in Python or Node.js, and it may not read outside the repository. These rules kept the dependency list short and the setup reproducible with a single `docker compose up`.
- **A plan, then steps.** For each larger part, a plan was built first, usually in several rounds of refinement. The work then went step by step. After each step, the work was reviewed, and the changes were committed if everything was OK.
- **Look before final styling.** The design systems and artboards were made as artifacts and reviewed before the code was styled to match. The fan app already had a first version, which was restyled. The administration app was built from its design system.
- **Product decisions stayed with the developer.** Examples from the administration app:
  - the workspace layout: a tree of entity types, a long virtual list with filter, sort and checkboxes, and the form beside it;
  - removing test data from staging. The developer reversed the first design, in which published races could never be deleted, because regulations may require deleting data. A team or rider in a published race is anonymised instead, so results stay the same;
  - letting the public API leave out the age of an anonymous rider.

## How the output was checked

- **Tests where correctness matters:** the classification and time-gap calculation, the API against a real PostgreSQL, and in the administration app the logic of entry, start lists, stage forms, deletion and the change log. The administration app's test run has 145 unit tests, including those of the code it shares with the fan app.
- **Strict checks on every step:** TypeScript in strict mode with extra checks, ESLint, Prettier and a build plugin that allows one component per file. Ruff and ty check the Python code.
- **Every screen used in a real browser.** After each step, scripts signed in as the organiser and as the commissaire. They walked through the new flows: creating, publishing and deleting a test race, entering results, conflicts between two windows, and every confirmation. They took screenshots at 1280 and 800 px. Test data was created through the app and deleted afterwards.
- **Disagreements reported, not hidden.** When code and documents disagreed, the assistant listed the difference for the developer to decide instead of quietly changing either.

## Where it helped

- **Breadth in little time.** Services, routes, seed data with believable results, generated API types and two frontends were all built within the two days, to the same conventions.
- **Tedious consistency work:** keeping the documents, the code and the design-system artifacts in step, and writing the same error messages and confirmation texts everywhere.
- **Finding bugs by using the app.** The browser runs found problems that type checks and unit tests did not:
  - renaming a draft race changed its address and led to a "not found" page;
  - the commissaire's pages asked for lists only organisers may read;
  - a table squeezed its route column to nothing for one role;
  - section tabs ran off the screen on a stage with many sprints and climbs.

## Where it failed or needed correcting

- Regardless of how detailed a prompt is, AI almost never guesses my intentions correctly. So it's better to start with a simpler prompt and then correct, refine and improve the results in several rounds, rather than write a large prompt in one go.
- AI often either oversimplifies or overcomplicates things. Delivering an efficient solution requires several iterations of review and improvements.
- AI knows a lot of different good solutions to typical problems but regularly gives an inefficient one initially, even when asked to pick a "good one". Asking AI to use a specific solution by name gives much better results.

## What was changed by hand

- Data models. AI doesn't read my mind and it's faster to provide the structure I need directly in the code.
- Tool configuration. Here too, it's faster to make changes by hand.
- Overcomplicated documentation. Given a list of best practices and approaches I would like to follow, AI writes huge documents describing proposed implementation details. These are faster to simplify by hand than by asking AI to "make it shorter and simpler".
