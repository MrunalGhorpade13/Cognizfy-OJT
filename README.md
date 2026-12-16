# Cognifyz Full Stack Tasks 1–4 — Express + EJS Web Application

A single Node.js, Express, and EJS server-rendered web application completing **Cognifyz Tasks 1, 2, 3, and 4**: SSR forms, client/server validation, in-memory storage, advanced responsive CSS with transitions & animations, and complex dynamic DOM manipulation.

---

## Features

### Task 1 & Task 2 — SSR, Validation & In-Memory Storage
- **Server-Side Rendering (EJS)** with reusable `header.ejs` and `footer.ejs` partials
- **Two Interactive HTML Forms** on `/`:
  - **Registration Form**: Full Name, Email, Phone (10 digits), Age (16–100), Password (min 8 chars, letter + number), Confirm Password, Gender (radio), Course (select), Interests (checkboxes), and Terms acceptance
  - **Feedback Form**: Name, Email, Rating (1–5), and Message
- **Inline Client-Side Validation** via inline `<script>` inside `views/index.ejs` (`blur`, `change`, `input`, and `submit`)
- **Strict Server-Side Validation** in `app.js` returning **HTTP 400** with preserved entered values and field errors when invalid
- **Duplicate Email Protection**: Rejects duplicate registration emails (case-insensitive)
- **Sanitization & XSS Prevention**: Trims/sanitizes input and escapes all rendered output with EJS `<%= %>` tags
- **In-Memory Temporary Storage**: Stores `users` and `feedbacks` with auto-incrementing `id` and `createdAt` ISO timestamp; passwords are never stored or displayed in plain text (masked on `success.ejs` and `submissions.ejs`)
- **404 & Error Handling**: Dedicated `404.ejs` view and Express global error-handling middleware

### Task 3 — Advanced CSS & Responsive Design
- **Multi-Breakpoint Responsiveness**: Tuned layouts for desktop (`> 1024px`), tablet (`<= 1024px`, `<= 900px`), and mobile (`<= 640px`, `<= 420px`)
- **Smooth Transitions & Hover Effects**: Interactive card elevation, button lift/press states, input focus rings, chip selection highlights, rating pills, and table row/feedback card hover states
- **Subtle Keyframe Animations**: `fadeSlideUp`, `slideDownFade`, and `chipPop` animations with `prefers-reduced-motion` support
- **Responsive Navigation**: Collapsible mobile hamburger drawer (`#navToggle` + `#primaryNav`) with keyboard `Escape` support and consistent styling across all views

### Task 4 — Complex Validation & Dynamic DOM Manipulation
- **Live Password Strength Indicator**: Real-time 4-level progress bar (`Weak`, `Fair`, `Good`, `Strong`) and criteria checklist (`8+ chars`, `letter`, `number`, `upper/symbol bonus`)
- **Real-Time Password Matching**: Live match/mismatch indicator (`#password-match-status`) and show/hide password toggles
- **Dynamic Validation Messages & Visual Field States**: Live re-validation after touch, `.has-error` / `.has-success` styling, and a live character counter (`0 / 1000`) on the feedback message
- **Interactive Interest Selection**: Highlighted interest chips, live selected counter badge, selected summary text, and `Select All` / `Clear` actions
- **Dynamic Notifications**: Dismissible inline form alert banners (`#reg-dynamic-alert`, `#fb-dynamic-alert`) and floating toast notifications (`#toast-container`)
- **Client-Side Navigation**: Form view switcher tabs (`Show Both Forms`, `Registration Form`, `Feedback Form`) with URL hash sync on `/`, header quick-jump links, and live section/search filtering on `/submissions`

---

## Folder Structure

```text
cognifyz-task1-2/
├── app.js
├── package.json
├── README.md
├── public/
│   └── style.css
├── test/
│   └── app.test.js
└── views/
    ├── 404.ejs
    ├── index.ejs
    ├── submissions.ejs
    ├── success.ejs
    └── partials/
        ├── footer.ejs
        └── header.ejs
```

---

## How to Run

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the server:**
   ```bash
   npm start
   ```
   *(Or use `npm run dev` to run with `nodemon` during development.)*

3. **Run automated tests:**
   ```bash
   npm test
   ```
   Uses Node's built-in `node:test` runner (`test/app.test.js`) with zero extra dependencies.

4. **Open in your browser:**
   - Forms Home: `http://localhost:3000/`
   - Stored Submissions: `http://localhost:3000/submissions`

---

## Routes Table

| Method | Path | Description | Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Renders Registration & Feedback forms | `200` (`views/index.ejs`) |
| `POST` | `/register` | Validates & stores a registration record | `201` (`views/success.ejs`) or `400` (`views/index.ejs`) |
| `POST` | `/feedback` | Validates & stores a feedback record | `201` (`views/success.ejs`) or `400` (`views/index.ejs`) |
| `GET` | `/submissions` | Lists all stored users (masked passwords) & feedbacks | `200` (`views/submissions.ejs`) |
| `*` | *(unmatched)* | Catch-all 404 handler | `404` (`views/404.ejs`) |

---

## Task 1–4 Implementation Checklist

### Task 1 — HTML Structure, Express Server & SSR
- [x] Project structure (`app.js`, `package.json`, `/views`, `/public`, `README.md`) — `app.js`, `package.json`, `views/`, `public/`, `README.md`
- [x] Express server on port `3000` with `express.urlencoded()` and static `/public` folder — `app.js`
- [x] `GET /` renders Registration and Feedback forms — `app.js`, `views/index.ejs`
- [x] `POST /register` and `POST /feedback` handle form submissions — `app.js`
- [x] Dynamic EJS `success.ejs` page with submitted details — `views/success.ejs`
- [x] Dynamic EJS `/submissions` page looping over stored records — `views/submissions.ejs`
- [x] Shared layout partials — `views/partials/header.ejs`, `views/partials/footer.ejs`

### Task 2 — Inline JS Validation, Server-Side Validation & Temporary Storage
- [x] Inline `<script>` validating fields on `submit` and `blur` — `views/index.ejs`
- [x] Inline error messages under fields & invalid submit blocked — `views/index.ejs`, `public/style.css`
- [x] Server-side validation repeating all checks, HTTP `400` with preserved values — `app.js`, `views/index.ejs`
- [x] Input sanitization/trimming & EJS `<%= %>` XSS escaping — `app.js`, `views/*.ejs`
- [x] In-memory `users` & `feedbacks` arrays with `id` and `createdAt` — `app.js`
- [x] Passwords masked and never exposed in plain text — `app.js`, `views/success.ejs`, `views/submissions.ejs`
- [x] Duplicate email rejection on registration — `app.js`

### Task 3 — Advanced CSS & Responsive Design
- [x] Responsive desktop, tablet, and mobile breakpoints (`1024px`, `900px`, `640px`, `420px`) — `public/style.css`
- [x] Smooth CSS transitions and hover effects on cards, buttons, inputs, chips, pills, and tables — `public/style.css`
- [x] Subtle keyframe animations (`fadeSlideUp`, `slideDownFade`, `chipPop`) with `prefers-reduced-motion` — `public/style.css`
- [x] Improved form layouts & spacing preserving original design — `public/style.css`, `views/index.ejs`
- [x] Responsive mobile navigation drawer with toggle button — `views/partials/header.ejs`, `views/partials/footer.ejs`, `public/style.css`
- [x] Consistent styling across all views — `public/style.css`, `views/*.ejs`

### Task 4 — Complex Validation & Dynamic DOM Manipulation
- [x] Live password strength indicator (bar + 4-item checklist) — `views/index.ejs`, `public/style.css`
- [x] Real-time password matching & show/hide toggles — `views/index.ejs`
- [x] Dynamic validation messages, `.has-success` / `.has-error` states, and message character counter — `views/index.ejs`
- [x] Interactive interest selection (`Select All`, `Clear`, count badge, summary) — `views/index.ejs`, `public/style.css`
- [x] Dynamic success & error notifications (inline alerts + dismissible toast banners) — `views/index.ejs`, `views/partials/header.ejs`, `public/style.css`
- [x] Client-side form view switcher & `/submissions` live filter/search — `views/index.ejs`, `views/submissions.ejs`, `views/partials/header.ejs`

---

## Testing Results

Automated suite (`npm test` -> `node --test` in `test/app.test.js`): **13/13 tests passed** (`0` failed, `0` skipped):
- `GET /` rendering Registration & Feedback forms with Task 3/4 UI elements
- `GET /style.css` responsive breakpoints, transitions, animations, and reduced-motion rules
- Responsive mobile nav toggle (`Escape` & click) and client-side form view switcher (`All`, `Registration`, `Feedback`, header shortcuts)
- Live password strength progression (`Weak` -> `Fair` -> `Good` -> `Strong`), real-time password matching, and password visibility toggle
- Interactive interest selection (`Select All`, `Clear`, counter, summary) and feedback character counter
- Client-side `blur` / `submit` validation, dynamic inline alerts, and toast notifications
- Server-side `POST /register` invalid (`400` + preserved values), valid (`201` + XSS escaping + masked password), and duplicate email (`400`)
- Server-side `POST /feedback` invalid (`400` + preserved values) and valid (`201` + XSS escaping)
- `GET /submissions` rendering stored records, masked passwords, and client-side tab/search filtering
- `GET /unknown-route` returning `404` page
