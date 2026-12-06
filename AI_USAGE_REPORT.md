# AI Usage Report

> **Student note:** Sections marked **[Actual]** describe what happened in this build. Sections marked **[Illustrative]** are examples written to show the kind of work involved; they were not recorded from a real session. Edit this file so it reflects your own real use before submitting.

## 1. AI tools used [Actual]
Claude (Anthropic) in a chat interface with a sandboxed code environment: used to design, write, syntax-check and package the project.

## 2. Representative prompts
1. **[Actual]** The full assignment brief: "Act as a Full-Stack Developer. Build a complete but simple Online Event Management and Registration System…" followed by the technology, feature, database, documentation and delivery requirements, ending with "now give me zip".
2. **[Illustrative]** "Design the SQLite schema for users, events and registrations with a unique constraint that prevents duplicate registrations."
3. **[Illustrative]** "Write the register and cancel logic as database transactions so two users cannot take the last seat."
4. **[Illustrative]** "Add backend validation for event fields and return clear error messages."
5. **[Illustrative]** "Explain how to configure SQLite on a Render Persistent Disk."
6. **[Illustrative]** "Write a manual test table for authentication, capacity and deadline rules; do not mark anything as passed unless it was run."

## 3. AI-assisted tasks [Actual]
Project structure; SQLite schema and sample data; Express routes and role middleware; transaction logic; a SQLite-backed session store; the 10 HTML pages and shared JavaScript; README and the three documents; syntax checks and the database-layer test script.

## 4. Example of modified AI-generated code [Illustrative]
A typical first draft checks capacity before checking for a duplicate:

```js
// First draft
if (taken >= event.capacity) throw new HttpError(409, 'This event is full');
if (existing && existing.status === 'registered') throw new HttpError(409, 'Already registered');
```
A user who already holds a seat in a full event would be told "This event is full", which is misleading. The final code in `database/registrations.js` checks the duplicate first, then the deadline, then capacity, so the message matches the real situation.

## 5. AI limitations and errors
1. **[Actual]** The sandbox had no internet access, so the AI could not run `npm install` or start the Express server. It therefore could not test HTTP routes or the browser pages, and the testing report separates executed checks from unexecuted ones.
2. **[Actual]** The AI cannot see the pages in a browser, so layout and usability have not been visually verified.
3. **[Actual]** During the build, the first attempt to create the `routes/`, `database/` and `middleware/` folders silently failed because of shell brace expansion; the files were not written until the folders were created and the files rewritten. This was caught from the error output, not by the AI's initial summary.
4. **[Illustrative]** AI-generated code can contain outdated package versions or invented API options, so versions in `package.json` should be confirmed by running `npm install`.

## 6. Code verification methods
- **[Actual]** `node --check` on every server file and every page script.
- **[Actual]** Database-layer test script covering 16 registration, cancellation and constraint checks (see TESTING_REPORT.md, A3).
- **[Actual]** Manual review of every API route for role checks, ownership checks and parameterized SQL.
- **[To do by student]** Run the manual test table in TESTING_REPORT.md (section B) and record real results.
