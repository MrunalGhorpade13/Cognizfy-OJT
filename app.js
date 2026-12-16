/**
 * Cognifyz Full Stack Development Internship - Task 1 & Task 2
 * Express + EJS Server with Server-Side Rendering, Dual Validation, and In-Memory Storage
 */

const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// ---------------------------------------------------------------------------
// View Engine & Middleware Configuration
// ---------------------------------------------------------------------------
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Parse URL-encoded form bodies (extended: true supports array inputs like checkboxes)
app.use(express.urlencoded({ extended: true }));

// Serve static assets (CSS, images, etc.) from /public
app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------------------
// Allowed Form Options (Shared with EJS views for consistency)
// ---------------------------------------------------------------------------
const FORM_OPTIONS = {
  genders: ['Male', 'Female', 'Non-binary', 'Prefer not to say'],
  courses: [
    'Full Stack Web Development',
    'Data Science & Analytics',
    'UI/UX Design',
    'Cloud Computing & DevOps',
    'Mobile App Development',
  ],
  interests: ['Frontend', 'Backend', 'Databases', 'AI / ML', 'Cybersecurity'],
};

// ---------------------------------------------------------------------------
// In-Memory Temporary Storage (Task 2)
// ---------------------------------------------------------------------------
const users = [];
const feedbacks = [];
let nextUserId = 1;
let nextFeedbackId = 1;

// ---------------------------------------------------------------------------
// Sanitization & Validation Helpers
// ---------------------------------------------------------------------------

/**
 * Trims surrounding whitespace and strips ASCII control characters
 * (preserving standard newlines/tabs for multi-line messages).
 * HTML output escaping is handled by EJS `<%= %>` tags to prevent XSS
 * without double-encoding characters.
 */
function sanitizeText(value, allowNewlines = false) {
  if (typeof value !== 'string') return '';
  const pattern = allowNewlines
    ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g
    : /[\u0000-\u001F\u007F]/g;
  return value.replace(pattern, '').trim();
}

/**
 * Normalizes a form field that may arrive as undefined, a string, or an array.
 */
function normalizeArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.length > 0) return [value];
  return [];
}

/**
 * Masks a password for safe display without ever storing or exposing plain text.
 */
function maskPassword(password) {
  return '*'.repeat(Math.max(8, Math.min(password.length, 16)));
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\d{10}$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

/**
 * Validates and sanitizes Registration form input on the server.
 * Mirrors all client-side rules and adds duplicate email checking.
 */
function validateRegistration(body) {
  const fullName = sanitizeText(body.fullName);
  const email = sanitizeText(body.email);
  const phone = sanitizeText(body.phone);
  const ageRaw = sanitizeText(body.age);
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword =
    typeof body.confirmPassword === 'string' ? body.confirmPassword : '';
  const gender = sanitizeText(body.gender);
  const course = sanitizeText(body.course);
  const rawInterests = normalizeArray(body.interests).map((item) =>
    sanitizeText(item)
  );
  const interests = rawInterests.filter((item) =>
    FORM_OPTIONS.interests.includes(item)
  );
  const termsAccepted = body.terms === 'on' || body.terms === 'true';

  const errors = {};

  if (!fullName) {
    errors.fullName = 'Full name is required.';
  } else if (fullName.length < 2 || fullName.length > 100) {
    errors.fullName = 'Full name must be between 2 and 100 characters.';
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_REGEX.test(email) || email.length > 150) {
    errors.email = 'Please enter a valid email address.';
  } else {
    const duplicate = users.some(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );
    if (duplicate) {
      errors.email = 'This email is already registered. Please use another email.';
    }
  }

  if (!phone) {
    errors.phone = 'Phone number is required.';
  } else if (!PHONE_REGEX.test(phone)) {
    errors.phone = 'Phone number must be exactly 10 digits.';
  }

  const ageNum = Number(ageRaw);
  if (!ageRaw) {
    errors.age = 'Age is required.';
  } else if (!/^\d+$/.test(ageRaw) || ageNum < 16 || ageNum > 100) {
    errors.age = 'Age must be a whole number between 16 and 100.';
  }

  if (!password) {
    errors.password = 'Password is required.';
  } else if (!PASSWORD_REGEX.test(password)) {
    errors.password =
      'Password must be at least 8 characters and include a letter and a number.';
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  if (!gender || !FORM_OPTIONS.genders.includes(gender)) {
    errors.gender = 'Please select a gender option.';
  }

  if (!course || !FORM_OPTIONS.courses.includes(course)) {
    errors.course = 'Please select a valid course.';
  }

  if (!termsAccepted) {
    errors.terms = 'You must accept the terms and conditions.';
  }

  return {
    errors,
    values: {
      fullName,
      email,
      phone,
      age: ageRaw,
      gender,
      course,
      interests,
      terms: termsAccepted,
    },
    sanitized: {
      fullName,
      email,
      phone,
      age: ageNum,
      maskedPassword: maskPassword(password),
      gender,
      course,
      interests,
      termsAccepted,
    },
  };
}

/**
 * Validates and sanitizes Feedback form input on the server.
 */
function validateFeedback(body) {
  const name = sanitizeText(body.name);
  const email = sanitizeText(body.email);
  const ratingRaw = sanitizeText(body.rating);
  const message = sanitizeText(body.message, true);

  const errors = {};

  if (!name) {
    errors.name = 'Name is required.';
  } else if (name.length < 2 || name.length > 100) {
    errors.name = 'Name must be between 2 and 100 characters.';
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_REGEX.test(email) || email.length > 150) {
    errors.email = 'Please enter a valid email address.';
  }

  const ratingNum = Number(ratingRaw);
  if (!ratingRaw) {
    errors.rating = 'Please select a rating between 1 and 5.';
  } else if (!/^[1-5]$/.test(ratingRaw)) {
    errors.rating = 'Rating must be a whole number from 1 to 5.';
  }

  if (!message) {
    errors.message = 'Feedback message is required.';
  } else if (message.length < 5 || message.length > 1000) {
    errors.message = 'Message must be between 5 and 1000 characters.';
  }

  return {
    errors,
    values: {
      name,
      email,
      rating: ratingRaw,
      message,
    },
    sanitized: {
      name,
      email,
      rating: ratingNum,
      message,
    },
  };
}

/**
 * Builds the default view model for index.ejs.
 */
function buildIndexViewModel(overrides = {}) {
  return {
    pageTitle: 'Cognifyz Portal — Registration & Feedback',
    activePage: 'home',
    options: FORM_OPTIONS,
    regErrors: {},
    regValues: {},
    feedbackErrors: {},
    feedbackValues: {},
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

// GET / — Render main page with Registration and Feedback forms
app.get('/', (req, res) => {
  res.render('index', buildIndexViewModel());
});

// POST /register — Validate, store user record (without plain password), render success
app.post('/register', (req, res) => {
  const { errors, values, sanitized } = validateRegistration(req.body);

  if (Object.keys(errors).length > 0) {
    return res.status(400).render(
      'index',
      buildIndexViewModel({
        regErrors: errors,
        regValues: values,
      })
    );
  }

  const newUser = {
    id: nextUserId++,
    ...sanitized,
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);

  return res.status(201).render('success', {
    pageTitle: 'Registration Successful',
    activePage: '',
    submissionType: 'registration',
    record: newUser,
  });
});

// POST /feedback — Validate, store feedback record, render success
app.post('/feedback', (req, res) => {
  const { errors, values, sanitized } = validateFeedback(req.body);

  if (Object.keys(errors).length > 0) {
    return res.status(400).render(
      'index',
      buildIndexViewModel({
        feedbackErrors: errors,
        feedbackValues: values,
      })
    );
  }

  const newFeedback = {
    id: nextFeedbackId++,
    ...sanitized,
    createdAt: new Date().toISOString(),
  };

  feedbacks.push(newFeedback);

  return res.status(201).render('success', {
    pageTitle: 'Feedback Received',
    activePage: '',
    submissionType: 'feedback',
    record: newFeedback,
  });
});

// GET /submissions — Render all stored registrations and feedback records
app.get('/submissions', (req, res) => {
  res.render('submissions', {
    pageTitle: 'Stored Submissions',
    activePage: 'submissions',
    users,
    feedbacks,
  });
});

// ---------------------------------------------------------------------------
// 404 & Error-Handling Middleware
// ---------------------------------------------------------------------------

// Catch unmatched routes and render 404 page
app.use((req, res) => {
  res.status(404).render('404', {
    pageTitle: '404 — Page Not Found',
    activePage: '',
    statusCode: 404,
    errorTitle: 'Page Not Found',
    errorMessage: `The requested path "${req.originalUrl}" could not be found.`,
  });
});

// Global error-handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  const statusCode = err.status || 500;
  res.status(statusCode).render('404', {
    pageTitle: `${statusCode} — Server Error`,
    activePage: '',
    statusCode,
    errorTitle: 'Something Went Wrong',
    errorMessage:
      'An unexpected error occurred while processing your request. Please try again.',
  });
});

// ---------------------------------------------------------------------------
// Start Server (only when run directly, also exports app for testing if needed)
// ---------------------------------------------------------------------------
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Cognifyz Task 1 & 2 server running at http://localhost:${PORT}`);
  });
}

module.exports = app;
