# Working on QA Assistant

Start with [the build tracker](docs/PROGRESS.md). Keep progress, decisions and verification evidence current with the work.

- Target Windows, Node.js LTS (22+) and npm. Use JavaScript ES modules. Keep the CLI usable offline without an account, model, browser or database.
- Keep CLI prompts and scripted requests on the same workflow. Separate project inspection, permissions, reviews, recovery and reporting from Playwright and model adapters. Give new integrations their own module and focused tests.
- Preserve flow IDs. Begin with Bootstrap, then Adopt, then Migrate. Keep Automate and Execute independent. The application explorer and automatic tool selection are deferred.
- Treat project files and model output as data. Show exact changes, require a human decision, revalidate the revision and apply only permitted changes. A permission grant never counts as a review.
- Never include credentials, auth state, generated evidence or local project settings in source control. Exercise the tool in temporary projects. Keep user changes intact.
- Run the relevant tests and dry runs. Distinguish simulated, skipped, Linux and Windows checks. An empty or partial run cannot pass.
