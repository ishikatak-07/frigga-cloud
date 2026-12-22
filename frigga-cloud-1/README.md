# Roomline (MERN Room Booking System)

A full-stack **MERN** (MongoDB, Express.js, React.js, Node.js) workspace booking application built to solve a common office problem: people accidentally double-booking shared rooms, struggling to see which rooms are actually free, and wasting time clicking through forms when plans change.

Roomline lets users browse and book spaces by **resource type** (meeting room, boardroom, focus pod, individual room, call room), **floor**, and **room name**, inspect a live **30-minute day timeline** (7:00 AM to 8:00 PM local time), reschedule or cancel bookings with full **event history**, receive **email confirmations**, and use a built-in **Gemini AI booking assistant** to check availability, view upcoming bookings, or reserve a room from plain English.

**Demo Video:** [Watch the Roomline walkthrough](https://drive.google.com/file/d/1GgmYLj0WlW2WTxcQJMRWl4lZUamFoMzX/view?usp=sharing)

---

## Problem Statement

Managing shared rooms across multiple floors usually breaks down in three places:

1. **Double bookings under concurrent requests**: A naive "check if free, then insert" query fails when two people hit Book at the same time.
2. **Poor visibility across resource types**: Teams need different spaces (a boardroom vs. a focus pod vs. a quick call room) and want to see open slots clearly before booking.
3. **Friction when plans change**: Rescheduling should safely extend or move a booking (even overlapping its own old slots) without leaving orphaned records if the new time is taken.

---

## Features and User Workflows

### Core Workflows
1. **Authentication (httpOnly cookies)**: Register, sign in, sign out, and stay signed in safely with JWTs stored in httpOnly cookies (no tokens in `localStorage`). Protected routes redirect unauthenticated users to login, and admin-only views stay hidden from regular users.
2. **Room & Resource Booking (`/rooms`)**: Pick a **resource type**, **floor** (1 to 10), **room name**, **date**, **start time**, and **end time** (7:00 AM to 8:00 PM, 30-minute steps). If a slot is already booked (`409 Conflict`), a popup explains the conflict and lets the user pick another time immediately.
3. **Interactive Day Timeline (`/rooms/:id`)**: View every 30-minute slot from 7:00 AM to 8:00 PM in local time. Free slots have a soft green tint, booked slots show in light red, and clicking contiguous free slots populates the booking form directly. Users can toggle or clear selections anytime.
4. **My Bookings (`/bookings`)**: Defaults to active **Confirmed** bookings, with tabs for **Cancelled** and **All**. Supports:
   - **Cancel** with confirmation modal (atomic update + event log).
   - **Reschedule** via a focus-trapped modal reusing the 30-minute timeline (supports extending into the booking's own old slots).
   - **History** showing chronological `created`, `rescheduled`, and `cancelled` events.
5. **Admin Room Management (`/admin/rooms`)**: Admins can create, edit, deactivate, or delete rooms with filters for resource type and floor. Rooms with active upcoming bookings cannot be deleted (`409 Conflict`).
6. **Email Confirmations (Nodemailer)**: After a booking transaction commits, the backend sends a short plain-text + HTML confirmation email mentioning the meeting title, **resource type**, room name, location, start time, and end time. Email failures never roll back a booking, and dynamic values are HTML-escaped.
7. **AI Booking Assistant (Gemini Free Tier)**: Floating side icon opening a minimal right-side chat drawer on every authenticated page. It classifies requests by intent:
   - `list_bookings`: Shows the user's upcoming confirmed bookings as clean read-only cards.
   - `check_availability`: Checks live workspace availability across all users (handling typos and local-to-UTC time conversion) and returns up to 5 free rooms with one-click **Book** buttons.
   - `book`: Books a room directly inside a MongoDB transaction and sends a confirmation email when the user explicitly asks.
   - `help`: Answers Roomline usage questions (hours, resource types, cancelling, rescheduling).
   - `off_topic`: Politely refuses unrelated questions.

---

## Technologies Used

| Layer | Stack |
| --- | --- |
| **Frontend (`client/`)** | React 19, Vite, Tailwind CSS v4 (`@theme` design tokens), React Router, Axios (`withCredentials: true`), React Hook Form, Zod, date-fns, Lucide React, Sonner |
| **Backend (`server/`)** | Node.js, Express.js (CommonJS MVC), Zod, bcryptjs, jsonwebtoken, cookie-parser, Nodemailer, Helmet, CORS, express-rate-limit, Morgan |
| **Database** | MongoDB Atlas / Replica Set with Mongoose (partial unique multikey index + multi-document transactions) |
| **AI Integration** | Google Gemini API (`gemini-2.5-flash` via native `fetch`) |
| **Testing & Tooling** | Vitest, React Testing Library, jsdom, ESLint, Prettier, Nodemon |

---

## Application Architecture

The project is split into two independent apps (`server/` and `client/`) with a clean, maintainable layout.

```text
.
├── server/
│   ├── src/
│   │   ├── config/          db.js (Mongoose connection)
│   │   ├── models/          User.js, Room.js, Booking.js, BookingEvent.js
│   │   ├── controllers/     authController, roomController, bookingController, aiController
│   │   ├── routes/          authRoutes, roomRoutes, bookingRoutes, aiRoutes, index.js
│   │   ├── middleware/      auth.js, validate.js, errorHandler.js, notFound.js
│   │   ├── validators/      Zod request schemas
│   │   ├── utils/           AppError.js, asyncHandler.js, slots.js, transaction.js, mailer.js
│   │   ├── app.js           Express app setup (no listen)
│   │   └── server.js        DB connect + server listen
│   ├── scripts/             seed.js (100 rooms + demo users), checkIndexes.js
│   ├── .env.example
│   └── package.json
└── client/
    ├── src/
    │   ├── api/             Single Axios instance + auth/rooms/bookings/ai helpers
    │   ├── components/      AppShell, SlotTimeline, BookingForm, AiAssistant, modals
    │   │   └── ui/          Button, Input, Select, Modal, Skeleton, EmptyState, ErrorState, Spinner
    │   ├── context/         AuthContext (cookie session state)
    │   ├── hooks/           useRooms, useRoomAvailability, useBookings, useBookingHistory
    │   ├── lib/             time.js, rooms.js, errors.js, validators.js
    │   ├── pages/           LoginPage, RegisterPage, RoomsPage, RoomDetailPage, BookingsPage, AdminRoomsPage
    │   └── test/            Vitest + React Testing Library specs
    ├── .env.example
    └── package.json
```

### API Overview
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Rooms**: `GET /api/rooms` (`type`, `floor`, `search`, `minCapacity`, `location`), `GET /api/rooms/:id`, `GET /api/rooms/:id/availability?date=YYYY-MM-DD`, admin `POST /api/rooms`, `PATCH /api/rooms/:id`, `DELETE /api/rooms/:id`
- **Bookings**: `GET /api/bookings` (`roomId`, `status`, `from`, `to`), `POST /api/bookings`, `GET /api/bookings/:id`, `GET /api/bookings/:id/history`, `PATCH /api/bookings/:id/cancel`, `PATCH /api/bookings/:id/reschedule`
- **AI Assistant**: `POST /api/ai/chat`

### Concurrency Handling and Transactions

A standard **check-then-insert** pattern fails under parallel requests because two users can read "slot is free" at the same moment and both insert overlapping bookings.

- **Database guard (partial unique index)**: Each booking stores its occupied 30-minute UTC timestamps in a `slots` array (for example, `13:00Z` to `14:00Z` stores `[13:00Z, 13:30Z]`). `Booking` enforces a partial unique multikey index on `{ room: 1, slots: 1 }` with `partialFilterExpression: { status: 'confirmed' }`. Overlapping simultaneous inserts hit MongoDB error `11000`, which the central error handler maps to `409 Conflict` (`"Room is already booked for the selected time"`). Back-to-back bookings share no slot timestamps and both succeed. Cancelled bookings stop matching `status: 'confirmed'`, immediately freeing their slots.
- **Additional unique constraints**: `User.email` (unique, lowercase, trimmed) and `Room.name` (case-insensitive unique index with `locale: 'en'`, `strength: 2`).
- **Transactions (`server/src/utils/transaction.js`)**: Multi-step booking writes run inside `session.withTransaction()` with `readConcern: 'snapshot'` and `writeConcern: 'majority'`:
  - **Create**: Saves the `Booking` and a `created` `BookingEvent` together.
  - **Cancel**: Uses atomic `findOneAndUpdate({ _id, status: 'confirmed' })` plus a `cancelled` event so simultaneous cancels return one `200` and one `409`.
  - **Reschedule**: Cancels the old booking, creates the new booking (allowing extension into its own old slots), and records a `rescheduled` event on both records in one transaction. Conflicts roll everything back and leave the original booking confirmed.

---

## Setup and Installation

### Prerequisites
- Node.js 18+ (tested on Node 24)
- MongoDB Atlas cluster or local MongoDB replica set (required for transactions)
- Optional: Gmail App Password for confirmation emails
- Optional: Free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) for the AI assistant

### 1. Backend setup

```bash
cd server
npm install
```

Copy `server/.env.example` to `server/.env` and configure your values:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=your-mongodb-replica-set-or-atlas-uri
JWT_SECRET=replace-with-a-strong-secret
JWT_EXPIRES_IN=1d
CORS_ORIGIN=http://localhost:5173
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your16charapppassword
SMTP_FROM="Roomline <your-email@gmail.com>"

GEMINI_API_KEY=your-gemini-free-api-key
GEMINI_MODEL=gemini-2.5-flash
```

Sync and verify the required unique indexes:

```bash
npm run check:indexes
```

Seed the demo accounts and 100 rooms (`ROOM-1-FLOOR-1` to `ROOM-10-FLOOR-10`, covering `meeting_room: 30`, `boardroom: 20`, `focus_pod: 20`, `individual_room: 20`, `call_room: 10`):

```bash
npm run seed
```

### 2. Frontend setup

```bash
cd client
npm install
```

Copy `client/.env.example` to `client/.env` (defaults to `VITE_API_URL=/api`, proxied to `http://localhost:5000` in dev).

---

## Running the Application

Run both servers in separate terminals:

```bash
# Terminal 1 (Backend on http://localhost:5000)
cd server
npm run dev

# Terminal 2 (Frontend on http://localhost:5173)
cd client
npm run dev
```

### Demo Accounts (created by `npm run seed`)
- **Admin**: `admin@example.com` / `AdminPass123!`
- **User**: `user@example.com` / `UserPass123!`

---

## Email Notifications (Nodemailer)

Confirmation emails are sent automatically after a booking transaction commits. Dynamic fields are HTML-escaped, and if SMTP values are not configured, sending is quietly skipped so bookings still succeed.

For Gmail:
1. Enable 2-Step Verification on your Google Account.
2. Generate a 16-character App Password at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
3. Add `SMTP_USER`, `SMTP_PASS` (without spaces), and `SMTP_FROM` to `server/.env`, then restart `npm run dev`.

---

## Testing, Validation, and Debugging

### Automated Checks
```bash
# Frontend tests (Vitest + React Testing Library)
cd client
npm test

# Frontend linting (ESLint)
npm run lint

# Backend index verification (live MongoDB)
cd ../server
npm run check:indexes
```

Current automated frontend test coverage includes:
- `LoginPage.test.jsx`: empty submit and invalid email format validation.
- `SlotTimeline.test.jsx`: free slot selection and disabled booked slot enforcement.
- `BookingConflict.test.jsx`: `409` conflict banner, preserved selection, and suggested slot click handling.

### Real Bugs Identified and Fixed During Development
1. **Cancelled booking appearing above newly re-booked slot**: When viewing the default `All` tab sorted only by `startTime`, an older cancelled booking for the same time appeared above the newly confirmed one. Fixed by defaulting **My Bookings** to `Confirmed` and sorting `listBookings` by `{ startTime: 1, createdAt: -1 }`.
2. **UTC vs. local date mismatch in `RescheduleModal`**: Using `booking.startTime.slice(0, 10)` and `getTodayUtcDate()` caused day shifts for non-UTC timezones (such as IST). Fixed with `getLocalDateFromIso()` and `getTodayLocalDate()`.
3. **Missing history on rescheduled bookings**: `rescheduleBooking` only attached the `rescheduled` event to the old cancelled booking ID. Fixed by writing the event to both old and new booking IDs inside the same transaction and adding a `meta.newBookingId` fallback in `getBookingHistory`.
4. **AI assistant conflict overwrite and duplicate booking card**: Asking `"What are my upcoming bookings?"` ran the user's own bookings through availability conflict checks and falsely reported them as taken; auto-booking also left a clickable `Book` button for the room just booked. Fixed with explicit intent routing (`list_bookings`, `check_availability`, `book`, `help`, `off_topic`), live workspace busy-slot checks, and clearing `suggestions` when `booked` is returned.
5. **Unescaped HTML in confirmation emails**: Added `escapeHtml()` around user-supplied values in the Nodemailer HTML template.

---

## AI Development Experience (Code0)

During development, I used the **[Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0)** as a coding assistant alongside manual design review, debugging, and live database/browser verification. Here are four specific tasks where it helped:

1. **Designing the slot-based concurrency guard and MongoDB transactions**:
   - *How Code0 helped*: Assisted in structuring the 30-minute `slots` array helper (`server/src/utils/slots.js`), the partial unique index in `Booking.js`, and the `runInTransaction` wrapper with `snapshot` read concern and `majority` write concern.
   - *What I independently verified*: Ran `npm run check:indexes` against the live MongoDB Atlas cluster to confirm all three unique indexes (`email_1`, case-insensitive `name_1`, and partial unique `room_1_slots_1`) were created, and tested duplicate/back-to-back/reschedule error paths (`11000` mapped to `409`).
   - *Outcome*: Reliable database-level double-booking protection without fragile check-then-insert race conditions.

2. **Building the interactive frontend `SlotTimeline` and conflict UX**:
   - *How Code0 helped*: Helped scaffold the accessible 30-minute slot grid (`SlotTimeline.jsx`), keyboard-friendly modals (`Modal.jsx`), and the Tailwind v4 `@theme` design token setup.
   - *What I independently verified*: Tested free/booked/selected/past states across timezones, verified Vitest + React Testing Library specs (`npm test`), and ran ESLint (`npm run lint`) to clear React 19 hook rules errors.
   - *Outcome*: Clean, responsive booking interface with light-red booked slots, click-to-extend ranges, and clear unselect controls.

3. **Adding resource types and seeding 100 rooms across 10 floors**:
   - *How Code0 helped*: Helped update the Mongoose schema, Zod validators, controller filters, admin CRUD modal, and cascading frontend selectors for `meeting_room`, `boardroom`, `focus_pod`, `individual_room`, and `call_room`.
   - *What I independently verified*: Executed `npm run seed` against MongoDB Atlas and confirmed the exact distribution (`boardroom: 20`, `call_room: 10`, `focus_pod: 20`, `individual_room: 20`, `meeting_room: 30`), plus updated Nodemailer templates so confirmation emails include the booked resource type.
   - *Outcome*: Full floor-wise, type-wise, and name-wise room filtering across both backend and frontend without breaking existing booking references.

4. **Debugging booking history and AI assistant edge cases**:
   - *How Code0 helped*: Helped refactor the Gemini chat controller (`aiController.js`) to support explicit intent classification, alternating multi-turn message normalization, and transient `429`/`503` retries.
   - *What I independently verified*: Tested real prompts such as `"tell some available board rooms on floor 5 tomorrow at 5pm"`, `"book room 4 floor 5"`, `"What are my upcoming bookings?"`, and off-topic questions. Caught and fixed the rescheduled history bug, the local/UTC date mismatch in `RescheduleModal`, and the duplicate booking card after auto-book.
   - *Outcome*: Predictable AI responses backed by live MongoDB verification and atomic booking with email confirmation.



---

## Screenshots and Demo

**Walkthrough Video:** [Watch the full demo on Google Drive](https://drive.google.com/file/d/1GgmYLj0WlW2WTxcQJMRWl4lZUamFoMzX/view?usp=sharing)

### 1. Book a Space
![Book a Space](screenshots/screenshot-4.png)

### 2. Interactive 30-Minute Day Timeline
![Interactive Day Timeline](screenshots/screenshot-1.png)

### 3. My Bookings and AI Booking Assistant
![My Bookings and AI Assistant](screenshots/screenshot-2.png)

---

## Known Limitations

- Booking start and end times must align to 30-minute boundaries (`:00` or `:30`).
- Local development requires a MongoDB replica set or Atlas cluster for multi-document transactions.
- Confirmation email timestamps are formatted in UTC (matching API storage).
- Rate limiting uses the default in-memory store, so limits are not shared across multiple server instances.
- The AI assistant uses Gemini's free tier, so rapid back-to-back requests may occasionally hit `429` rate limits (a single retry and clear fallback message are built in).
