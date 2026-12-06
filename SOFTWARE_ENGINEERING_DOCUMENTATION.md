# Software Engineering Documentation: Eventide

## 1. Project Overview and Problem Statement
Small organizations run events using spreadsheets and messaging apps. This leads to overbooked venues, duplicate sign-ups, missed deadlines and no reliable attendee list. Eventide is a web application where organizers publish events with a seat limit and deadline, and participants register and cancel online. The system enforces capacity, deadline and duplicate rules automatically.

## 2. Requirements

### Functional requirements
| ID | Requirement |
|----|-------------|
| FR1 | Users can register, log in and log out; passwords are stored as bcrypt hashes. |
| FR2 | Each account has one role: Organizer or Participant; access is restricted by role. |
| FR3 | Organizers can create, edit, view and delete their own events. |
| FR4 | An event has title, description, date, time, venue, registration deadline, capacity and fee. |
| FR5 | Anyone can browse and search events (title, description, venue). |
| FR6 | Event details show the remaining seats. |
| FR7 | Participants can register; the system issues a unique registration ID and a confirmation page. |
| FR8 | Participants can cancel their registration; the seat is released. |
| FR9 | Organizers can view the participant list of their own events. |
| FR10 | Duplicate registrations are rejected. |
| FR11 | Registration is rejected when the event is full or the deadline has passed. |
| FR12 | All important inputs are validated on the frontend and the backend. |

### Non-functional requirements
- **Security:** passwords hashed with bcrypt; HTTP-only session cookies; role and ownership checks on every protected API; all database queries use bound parameters; all dynamic text is HTML-escaped on output.
- **Data integrity:** registration and cancellation run in transactions; database constraints (foreign keys, unique, check) back up the application rules.
- **Usability:** responsive layout, no external UI framework, clear error messages.
- **Portability:** one `npm install` / `npm start`; no external database service.

## 3. Actors and Interactions
- **Visitor (not logged in):** browses and searches events, views details, signs up, logs in.
- **Participant:** everything a visitor can do, plus registers, views "My registrations", views confirmations, cancels.
- **Organizer:** creates, edits and deletes own events; views participants; cannot register for events.

## 4. Edge Cases
1. **Last seat, two users at once:** registration runs in a transaction that recounts seats before inserting, so only one succeeds.
2. **Registering twice:** rejected by an application check and by `UNIQUE(event_id, user_id)`.
3. **Deadline passes while the page is open:** the server re-checks the deadline; the user sees an error and the page refreshes.
4. **Re-registering after cancelling:** the existing row is reactivated with a new registration ID (the unique constraint allows one row per user and event).
5. **Lowering capacity below current registrations:** the edit is rejected.
6. **Deleting an event with registrations:** confirmation prompt, then registrations are removed by `ON DELETE CASCADE`.
7. **Organizer opens another organizer's event URL:** API returns 403.

## 5. System Architecture
Three layers: **Browser** (static HTML pages + vanilla JS calling a JSON API with `fetch`) → **Express server** (routes, session and role middleware, validation) → **SQLite file** (accessed synchronously through better-sqlite3).

```mermaid
flowchart LR
  B[Browser: HTML, CSS, JS] -->|fetch JSON + session cookie| E[Express routes]
  E --> M[Middleware: session, role checks]
  M --> S[Transactions and validation]
  S --> D[(SQLite file)]
```

API summary: `/api/auth/*` (register, login, logout, me), `/api/events` (list/search, mine, detail, create, update, delete, participants, register), `/api/registrations` (mine, detail, cancel).

## 6. Database Design

```mermaid
erDiagram
  USERS ||--o{ EVENTS : organizes
  USERS ||--o{ REGISTRATIONS : makes
  EVENTS ||--o{ REGISTRATIONS : receives
  USERS {
    int id PK
    text name
    text email UK
    text password_hash
    text role
    text created_at
  }
  EVENTS {
    int id PK
    int organizer_id FK
    text title
    text description
    text event_date
    text event_time
    text venue
    text registration_deadline
    int capacity
    real fee
  }
  REGISTRATIONS {
    int id PK
    text registration_code UK
    int event_id FK
    int user_id FK
    text status
    text registered_at
    text cancelled_at
  }
```

Key constraints: `users.email` unique; `role` limited to organizer/participant; `capacity > 0`; `fee >= 0`; `registration_code` unique; `UNIQUE(event_id, user_id)`; foreign keys with `ON DELETE CASCADE`; `status` limited to registered/cancelled. Seats left = `capacity − count(status = 'registered')`, computed on demand so it can never drift out of sync. A fourth technical table, `sessions`, stores login sessions.

## 7. Testing Plan
Four levels: (1) syntax checks of all JavaScript; (2) database-layer tests of registration, cancellation and constraints; (3) manual end-to-end tests through the browser following `TESTING_REPORT.md`; (4) manual authorization tests by calling the API while logged out and with the wrong role. Results, including what has and has not been run, are in `TESTING_REPORT.md`.

## 8. Deployment Overview
Source is hosted on GitHub and deployed as a Render Web Service (`npm install`, `npm start`). The app reads `process.env.PORT`. SQLite lives at `DB_PATH`, which points to a Render Persistent Disk (`/var/data/events.db`) so data survives redeploys. `SESSION_SECRET` is set as an environment variable. No external database is needed.
