# Testing Report

**Read this first.** Results are split into what was actually executed and what has not been run yet. Nothing in section B is claimed to have passed.

## A. Tests actually executed (build environment)

The build environment had no internet access, so `npm install` was impossible and the Express server could not be started there.

| # | Check | How it was run | Result |
|---|-------|----------------|--------|
| A1 | Syntax of `server.js`, all files in `routes/`, `database/`, `middleware/` | `node --check` | Passed |
| A2 | Syntax of `public/js/app.js` and the inline script of all 10 pages | `node --check` | Passed |
| A3 | Database layer: schema creation, sample data (5 events, 2 users), registration code format, duplicate blocked, full event blocked, seat count after register/cancel, double-cancel blocked, cancelling another user's registration blocked, freed seat reusable, re-register after cancel, past-deadline blocked, unknown event, UNIQUE constraint, foreign key, cascade delete | Script calling `database/db.js` and `database/registrations.js` | 16 of 16 passed |

**Limitation of A3:** it used Node's built-in `node:sqlite` through a small adapter in place of `better-sqlite3`, and a stub in place of `bcryptjs`. The SQL and transaction logic were exercised, but the real libraries, the Express routes, sessions and the browser pages were **not** run.

## B. Manual test cases (not yet executed)

Run `npm install && npm start`, then fill in the Result column. Demo password: `Password123`.

| ID | Area | Steps | Expected result | Result |
|----|------|-------|-----------------|--------|
| T1 | Auth | Sign up with valid details as participant | Account created, logged in, redirected to Browse | Not run |
| T2 | Auth | Sign up with an existing email | Error "account already exists" | Not run |
| T3 | Auth | Sign up with password `abc` | Rejected (frontend and backend) | Not run |
| T4 | Auth | Log in with wrong password | "Incorrect email or password" | Not run |
| T5 | Auth | Log in, then Log out | Nav returns to Log in / Sign up | Not run |
| T6 | Event CRUD | As organizer, create an event with valid data | Appears on dashboard and Browse | Not run |
| T7 | Event CRUD | Create with capacity 0, empty title, negative fee | Rejected with a message each time | Not run |
| T8 | Event CRUD | Edit the event title and capacity | Changes shown on details page | Not run |
| T9 | Event CRUD | Edit capacity lower than current registrations | Rejected | Not run |
| T10 | Event CRUD | Delete an event | Removed; its registrations gone | Not run |
| T11 | Search | Search "workshop", then a nonsense word | Matching events; then empty-state message | Not run |
| T12 | Registration | As participant, register for an open event | Confirmation page with `REG-` ID; seats left decreases by 1 | Not run |
| T13 | Duplicate | Register for the same event again (second tab or API) | Rejected: already registered | Not run |
| T14 | Cancellation | Cancel from My registrations | Status cancelled; seats left increases by 1 | Not run |
| T15 | Capacity | Fill "Startup Pitch Night" (3 seats) with 3 accounts, try a 4th | 4th rejected; button shows "Event is full" | Not run |
| T16 | Deadline | Open "Data Science Meetup" (deadline passed) and try to register | Button disabled; API call returns 400 | Not run |
| T17 | Participants | As organizer, open Participants for an event with registrations | Names, emails, IDs, status listed | Not run |
| T18 | Authorization | Logged out, open `/dashboard` | Redirected to login | Not run |
| T19 | Authorization | As participant, call `POST /api/events` | 403 | Not run |
| T20 | Authorization | As organizer B, `PUT`/`DELETE`/participants on organizer A's event | 403 | Not run |
| T21 | Authorization | As participant, open another user's `/confirmation?id=` | 403 error message | Not run |
| T22 | Deployment | Deploy to Render with disk; create data; redeploy | Data still present | Not run |

## C. Known gaps
No automated tests of the HTTP layer exist. No test of two truly simultaneous requests was run; the overbooking protection is covered by the transaction design and by the sequential full-event test A3.
