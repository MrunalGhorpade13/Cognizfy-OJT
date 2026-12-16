/**
 * Automated Test Suite for Cognifyz Tasks 1–4
 * Uses Node.js built-in `node:test` and `node:assert/strict` (zero extra dependencies).
 */

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const app = require('../app');

let server;
let baseUrl;

/**
 * Helper to submit URL-encoded form data via fetch.
 */
async function postForm(endpoint, data) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(data)) {
    if (Array.isArray(value)) {
      value.forEach((item) => params.append(key, item));
    } else if (value !== undefined && value !== null) {
      params.append(key, String(value));
    }
  }

  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  return { status: res.status, html: await res.text() };
}

/**
 * Creates a lightweight mock DOM to execute and verify all inline <script>
 * features inside views/index.ejs and views/partials/footer.ejs.
 */
function createMockDomEnvironment(indexHtml) {
  const scripts = [...indexHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    (m) => m[1]
  );
  assert.ok(scripts.length >= 2, 'Index page should include form logic and nav scripts');

  function makeElement(id, tag = 'DIV', type = '') {
    const listeners = {};
    const attrs = {};
    const classes = new Set();

    const el = {
      id,
      tagName: tag,
      type,
      value: '',
      checked: false,
      textContent: '',
      focused: false,
      children: [],
      parentNode: null,
      _group: null,
      _chip: null,
      classList: {
        add(...names) {
          names.forEach((n) => classes.add(n));
        },
        remove(...names) {
          names.forEach((n) => classes.delete(n));
        },
        toggle(name, force) {
          if (force === undefined) {
            if (classes.has(name)) classes.delete(name);
            else classes.add(name);
            return;
          }
          if (force) classes.add(name);
          else classes.delete(name);
        },
        contains(name) {
          return classes.has(name);
        },
      },
      setAttribute(name, val) {
        attrs[name] = String(val);
      },
      getAttribute(name) {
        return attrs[name] ?? null;
      },
      appendChild(child) {
        child.parentNode = el;
        el.children.push(child);
        return child;
      },
      removeChild(child) {
        const idx = el.children.indexOf(child);
        if (idx >= 0) el.children.splice(idx, 1);
        child.parentNode = null;
      },
      addEventListener(evt, fn) {
        listeners[evt] = listeners[evt] || [];
        listeners[evt].push(fn);
      },
      dispatchEvent(evtObj) {
        (listeners[evtObj.type] || []).forEach((fn) => fn(evtObj));
      },
      closest(selector) {
        if (selector === '.form-group') return el._group || null;
        if (selector === '.choice-item') return el._chip || null;
        return null;
      },
      focus() {
        el.focused = true;
      },
      scrollIntoView() {},
    };
    return el;
  }

  const elements = {};
  const registerEl = (id, tag = 'DIV', type = '') => {
    const el = makeElement(id, tag, type);
    elements[id] = el;
    return el;
  };

  // Header/Nav & Toast elements
  const navToggle = registerEl('navToggle', 'BUTTON', 'button');
  navToggle.setAttribute('aria-expanded', 'false');
  const primaryNav = registerEl('primaryNav', 'NAV');
  registerEl('toast-container', 'DIV');

  // Client-side form view switcher elements
  registerEl('formsGrid', 'DIV');
  registerEl('registration-section', 'SECTION');
  registerEl('feedback-section', 'SECTION');
  registerEl('active-view-hint', 'SPAN');

  const viewTabs = ['all', 'registration', 'feedback'].map((view, i) => {
    const tab = registerEl(`view-tab-${i}`, 'BUTTON', 'button');
    tab.setAttribute('data-view', view);
    if (view === 'all') tab.classList.add('is-active');
    return tab;
  });

  const navLinks = [
    { target: 'registration', id: 'nav-link-reg' },
    { target: 'feedback', id: 'nav-link-fb' },
  ].map((item) => {
    const link = registerEl(item.id, 'A');
    link.classList.add('nav-link');
    link.setAttribute('data-nav-target', item.target);
    return link;
  });

  // Alert banners & dismiss buttons
  registerEl('reg-dynamic-alert', 'DIV').classList.add('is-hidden-panel');
  registerEl('reg-dynamic-alert-text', 'SPAN');
  registerEl('fb-dynamic-alert', 'DIV').classList.add('is-hidden-panel');
  registerEl('fb-dynamic-alert-text', 'SPAN');

  const dismissBtns = ['reg-dynamic-alert', 'fb-dynamic-alert'].map((target, i) => {
    const btn = registerEl(`dismiss-${i}`, 'BUTTON', 'button');
    btn.setAttribute('data-dismiss', target);
    return btn;
  });

  // Form inputs
  [
    ['reg-fullName', 'INPUT', 'text'],
    ['reg-email', 'INPUT', 'email'],
    ['reg-phone', 'INPUT', 'tel'],
    ['reg-age', 'INPUT', 'number'],
    ['reg-password', 'INPUT', 'password'],
    ['reg-confirmPassword', 'INPUT', 'password'],
    ['reg-course', 'SELECT', 'select-one'],
    ['reg-terms', 'INPUT', 'checkbox'],
    ['fb-name', 'INPUT', 'text'],
    ['fb-email', 'INPUT', 'email'],
    ['fb-message', 'TEXTAREA', 'textarea'],
  ].forEach(([id, tag, type]) => registerEl(id, tag, type));

  // Password strength, match, and toggles
  registerEl('toggle-reg-password', 'BUTTON', 'button');
  registerEl('toggle-reg-confirmPassword', 'BUTTON', 'button');
  registerEl('password-strength-label', 'SPAN');
  registerEl('password-strength-bar', 'DIV');
  registerEl('pw-check-length', 'LI');
  registerEl('pw-check-letter', 'LI');
  registerEl('pw-check-number', 'LI');
  registerEl('pw-check-bonus', 'LI');
  registerEl('password-match-status', 'SPAN');
  registerEl('fb-message-count', 'SPAN');

  // Error spans
  [
    'err-reg-fullName',
    'err-reg-email',
    'err-reg-phone',
    'err-reg-age',
    'err-reg-password',
    'err-reg-confirmPassword',
    'err-reg-gender',
    'err-reg-course',
    'err-reg-terms',
    'err-fb-name',
    'err-fb-email',
    'err-fb-rating',
    'err-fb-message',
  ].forEach((id) => {
    const errEl = registerEl(id, 'SPAN');
    errEl._group = makeElement(`group-${id}`, 'DIV');
  });

  // Radios & interactive interests
  const genderRadios = ['Male', 'Female'].map((val, i) => {
    const r = registerEl(`reg-gender-${i}`, 'INPUT', 'radio');
    r.value = val;
    r._chip = makeElement(`gender-chip-${i}`, 'LABEL');
    return r;
  });

  const interestCheckboxes = ['Frontend', 'Backend', 'Databases'].map((val, i) => {
    const cb = registerEl(`reg-interest-${i}`, 'INPUT', 'checkbox');
    cb.value = val;
    cb._chip = makeElement(`interest-chip-${i}`, 'LABEL');
    return cb;
  });
  registerEl('interests-count', 'SPAN');
  registerEl('interests-summary', 'DIV');
  registerEl('select-all-interests', 'BUTTON', 'button');
  registerEl('clear-interests', 'BUTTON', 'button');

  const ratingRadios = ['1', '5'].map((val, i) => {
    const r = registerEl(`fb-rating-${val}`, 'INPUT', 'radio');
    r.value = val;
    return r;
  });

  const regForm = registerEl('registrationForm', 'FORM');
  regForm.querySelectorAll = (sel) => {
    if (sel.includes('gender')) return genderRadios;
    if (sel.includes('interests')) return interestCheckboxes;
    return [];
  };
  regForm.querySelector = (sel) => {
    if (sel === 'input[name="gender"]:checked') {
      return genderRadios.find((r) => r.checked) || null;
    }
    if (sel === 'input[name="gender"]') return genderRadios[0];
    return null;
  };

  const fbForm = registerEl('feedbackForm', 'FORM');
  fbForm.querySelectorAll = (sel) => (sel.includes('rating') ? ratingRadios : []);
  fbForm.querySelector = (sel) => {
    if (sel === 'input[name="rating"]:checked') {
      return ratingRadios.find((r) => r.checked) || null;
    }
    if (sel === 'input[name="rating"]') return ratingRadios[0];
    return null;
  };

  const docListeners = {};
  const documentMock = {
    getElementById: (id) => elements[id] || null,
    createElement: (tag) => makeElement('', tag.toUpperCase()),
    querySelectorAll: (sel) => {
      if (sel === '.alert-dismiss') return dismissBtns;
      if (sel === '.client-tab') return viewTabs;
      if (sel === '[data-nav-target]') return navLinks;
      return [];
    },
    addEventListener(evt, fn) {
      docListeners[evt] = docListeners[evt] || [];
      docListeners[evt].push(fn);
    },
    dispatchEvent(evtObj) {
      (docListeners[evtObj.type] || []).forEach((fn) => fn(evtObj));
    },
  };

  const windowMock = {
    history: {
      lastHash: '',
      replaceState(_s, _t, url) {
        this.lastHash = url;
      },
    },
  };

  const context = {
    document: documentMock,
    window: windowMock,
    setTimeout: () => 0,
  };

  scripts.forEach((code) => vm.runInNewContext(code, context));

  return {
    elements,
    documentMock,
    windowMock,
    regForm,
    fbForm,
    genderRadios,
    interestCheckboxes,
    ratingRadios,
    viewTabs,
    navLinks,
    dismissBtns,
  };
}

describe('Cognifyz Tasks 1–4 Web Application', () => {
  before(async () => {
    await new Promise((resolve) => {
      // Ephemeral port (0) avoids colliding with a running dev server on port 3000
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('GET / renders both Registration and Feedback forms with Task 3 & Task 4 UI', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('action="/register"'));
    assert.ok(html.includes('action="/feedback"'));
    assert.ok(html.includes('/style.css'));
    assert.ok(html.includes('id="password-strength-meter"'));
    assert.ok(html.includes('id="password-match-status"'));
    assert.ok(html.includes('id="select-all-interests"'));
    assert.ok(html.includes('id="navToggle"'));
    assert.ok(html.includes('<script>'));
  });

  it('GET /style.css includes Task 3 responsive breakpoints, transitions, and animations', async () => {
    const res = await fetch(`${baseUrl}/style.css`);
    assert.equal(res.status, 200);
    const css = await res.text();
    assert.ok(css.includes('.forms-grid'));
    assert.ok(css.includes('@media (max-width: 1024px)'));
    assert.ok(css.includes('@media (max-width: 900px)'));
    assert.ok(css.includes('@media (max-width: 640px)'));
    assert.ok(css.includes('@keyframes fadeSlideUp'));
    assert.ok(css.includes('@keyframes slideDownFade'));
    assert.ok(css.includes('prefers-reduced-motion'));
    assert.ok(css.includes('.strength-bar-fill.is-strong'));
  });

  it('Task 3 & 4: Responsive nav toggle and client-side form view switcher work dynamically', async () => {
    const res = await fetch(`${baseUrl}/`);
    const html = await res.text();
    const { elements, documentMock, windowMock, viewTabs, navLinks } =
      createMockDomEnvironment(html);

    // Responsive mobile nav toggle
    elements.navToggle.dispatchEvent({ type: 'click' });
    assert.equal(elements.navToggle.getAttribute('aria-expanded'), 'true');
    assert.equal(elements.primaryNav.classList.contains('is-open'), true);

    documentMock.dispatchEvent({ type: 'keydown', key: 'Escape' });
    assert.equal(elements.navToggle.getAttribute('aria-expanded'), 'false');
    assert.equal(elements.primaryNav.classList.contains('is-open'), false);

    // Client-side form view tabs
    viewTabs[1].dispatchEvent({ type: 'click' }); // registration
    assert.equal(elements['feedback-section'].classList.contains('is-hidden-panel'), true);
    assert.equal(elements['registration-section'].classList.contains('is-hidden-panel'), false);
    assert.equal(elements.formsGrid.classList.contains('single-focus'), true);
    assert.equal(elements['active-view-hint'].textContent, 'Focused on Registration Form');
    assert.equal(windowMock.history.lastHash, '#registration-section');

    // Header nav shortcut switches to feedback view without reload
    let defaultPrevented = false;
    navLinks[1].dispatchEvent({
      type: 'click',
      preventDefault() {
        defaultPrevented = true;
      },
    });
    assert.equal(defaultPrevented, true);
    assert.equal(elements['registration-section'].classList.contains('is-hidden-panel'), true);
    assert.equal(elements['feedback-section'].classList.contains('is-hidden-panel'), false);
  });

  it('Task 4: Live password strength indicator, real-time matching, and visibility toggle', async () => {
    const res = await fetch(`${baseUrl}/`);
    const html = await res.text();
    const { elements } = createMockDomEnvironment(html);

    const pwd = elements['reg-password'];
    const confirmPwd = elements['reg-confirmPassword'];
    const label = elements['password-strength-label'];
    const bar = elements['password-strength-bar'];
    const matchStatus = elements['password-match-status'];

    // Weak (only lowercase short)
    pwd.value = 'abc';
    pwd.dispatchEvent({ type: 'input' });
    assert.equal(label.textContent, 'Weak');
    assert.equal(bar.classList.contains('is-weak'), true);

    // Fair (8+ chars + letter)
    pwd.value = 'abcdefgh';
    pwd.dispatchEvent({ type: 'input' });
    assert.equal(label.textContent, 'Fair');
    assert.equal(bar.classList.contains('is-fair'), true);

    // Good (8+ chars + lowercase letter + number)
    pwd.value = 'abcdefgh1';
    pwd.dispatchEvent({ type: 'input' });
    assert.equal(label.textContent, 'Good');
    assert.equal(bar.classList.contains('is-good'), true);

    // Strong (8+ chars + upper/lower + number)
    pwd.value = 'Abcdefgh1!';
    pwd.dispatchEvent({ type: 'input' });
    assert.equal(label.textContent, 'Strong');
    assert.equal(bar.classList.contains('is-strong'), true);
    assert.equal(elements['pw-check-length'].classList.contains('is-met'), true);
    assert.equal(elements['pw-check-letter'].classList.contains('is-met'), true);
    assert.equal(elements['pw-check-number'].classList.contains('is-met'), true);
    assert.equal(elements['pw-check-bonus'].classList.contains('is-met'), true);

    // Real-time password matching
    confirmPwd.value = 'Abcdefgh1';
    confirmPwd.dispatchEvent({ type: 'input' });
    assert.equal(matchStatus.textContent, 'Passwords do not match');
    assert.equal(matchStatus.classList.contains('is-mismatch'), true);

    confirmPwd.value = 'Abcdefgh1!';
    confirmPwd.dispatchEvent({ type: 'input' });
    assert.equal(matchStatus.textContent, 'Passwords match');
    assert.equal(matchStatus.classList.contains('is-match'), true);

    // Password visibility toggle
    elements['toggle-reg-password'].dispatchEvent({ type: 'click' });
    assert.equal(pwd.type, 'text');
    assert.equal(elements['toggle-reg-password'].textContent, 'Hide');
    elements['toggle-reg-password'].dispatchEvent({ type: 'click' });
    assert.equal(pwd.type, 'password');
    assert.equal(elements['toggle-reg-password'].textContent, 'Show');
  });

  it('Task 4: Interactive interest selection, message counter, and dynamic notifications', async () => {
    const res = await fetch(`${baseUrl}/`);
    const html = await res.text();
    const { elements, interestCheckboxes } = createMockDomEnvironment(html);

    // Select single interest
    interestCheckboxes[0].checked = true;
    interestCheckboxes[0].dispatchEvent({ type: 'change' });
    assert.equal(elements['interests-count'].textContent, '1');
    assert.equal(elements['interests-summary'].textContent, 'Selected: Frontend');
    assert.equal(interestCheckboxes[0]._chip.classList.contains('is-selected'), true);

    // Select All button
    elements['select-all-interests'].dispatchEvent({ type: 'click' });
    assert.equal(elements['interests-count'].textContent, '3');
    assert.equal(
      elements['interests-summary'].textContent,
      'Selected: Frontend, Backend, Databases'
    );
    assert.equal(elements['toast-container'].children.length, 1);

    // Clear button
    elements['clear-interests'].dispatchEvent({ type: 'click' });
    assert.equal(elements['interests-count'].textContent, '0');
    assert.equal(elements['interests-summary'].textContent, 'No interests selected yet');
    assert.equal(elements['toast-container'].children.length, 2);

    // Feedback live message counter
    elements['fb-message'].value = 'Helpful exercises!';
    elements['fb-message'].dispatchEvent({ type: 'input' });
    assert.equal(elements['fb-message-count'].textContent, '18 / 1000');
    assert.equal(elements['fb-message-count'].classList.contains('is-valid'), true);
  });

  it('Client-side inline JS validates fields on blur, updates alerts/toasts, and blocks invalid submit', async () => {
    const res = await fetch(`${baseUrl}/`);
    const html = await res.text();
    const { elements, regForm, fbForm, genderRadios, ratingRadios, dismissBtns } =
      createMockDomEnvironment(html);

    // Invalid registration submit should be blocked and show dynamic alert + toast
    let regPrevented = false;
    regForm.dispatchEvent({
      type: 'submit',
      preventDefault() {
        regPrevented = true;
      },
    });
    assert.equal(regPrevented, true);
    assert.match(elements['err-reg-fullName'].textContent, /required/i);
    assert.match(elements['err-reg-terms'].textContent, /accept/i);
    assert.equal(elements['reg-dynamic-alert'].classList.contains('is-hidden-panel'), false);
    assert.equal(elements['reg-dynamic-alert'].classList.contains('alert-error'), true);
    assert.ok(elements['toast-container'].children.length >= 1);

    // Dismiss alert button hides banner
    dismissBtns[0].dispatchEvent({ type: 'click' });
    assert.equal(elements['reg-dynamic-alert'].classList.contains('is-hidden-panel'), true);

    // Blur validation checks phone, age, password, and confirmPassword
    elements['reg-phone'].value = '12345';
    elements['reg-phone'].dispatchEvent({ type: 'blur' });
    assert.match(elements['err-reg-phone'].textContent, /10 digits/i);

    elements['reg-age'].value = '12';
    elements['reg-age'].dispatchEvent({ type: 'blur' });
    assert.match(elements['err-reg-age'].textContent, /16 and 100/i);

    elements['reg-password'].value = 'Pass1234';
    elements['reg-confirmPassword'].value = 'Mismatch1';
    elements['reg-confirmPassword'].dispatchEvent({ type: 'blur' });
    assert.match(elements['err-reg-confirmPassword'].textContent, /do not match/i);

    // Valid registration submit should proceed
    elements['reg-fullName'].value = 'Test Student';
    elements['reg-email'].value = 'student@example.com';
    elements['reg-phone'].value = '9876543210';
    elements['reg-age'].value = '21';
    elements['reg-password'].value = 'Pass1234';
    elements['reg-confirmPassword'].value = 'Pass1234';
    elements['reg-course'].value = 'Full Stack Web Development';
    elements['reg-terms'].checked = true;
    genderRadios[0].checked = true;

    let regValidPrevented = false;
    regForm.dispatchEvent({
      type: 'submit',
      preventDefault() {
        regValidPrevented = true;
      },
    });
    assert.equal(regValidPrevented, false);
    assert.equal(elements['reg-dynamic-alert'].classList.contains('alert-success'), true);

    // Invalid feedback submit should be blocked
    let fbPrevented = false;
    fbForm.dispatchEvent({
      type: 'submit',
      preventDefault() {
        fbPrevented = true;
      },
    });
    assert.equal(fbPrevented, true);
    assert.match(elements['err-fb-rating'].textContent, /rating/i);

    // Valid feedback submit should proceed
    elements['fb-name'].value = 'Reviewer';
    elements['fb-email'].value = 'reviewer@example.com';
    ratingRadios[1].checked = true;
    elements['fb-message'].value = 'Clear and practical curriculum!';

    let fbValidPrevented = false;
    fbForm.dispatchEvent({
      type: 'submit',
      preventDefault() {
        fbValidPrevented = true;
      },
    });
    assert.equal(fbValidPrevented, false);
  });

  it('POST /register rejects invalid inputs with HTTP 400 and preserves entered values', async () => {
    const { status, html } = await postForm('/register', {
      fullName: '  Riya Verma  ',
      email: 'not-an-email',
      phone: '12345',
      age: '15',
      password: 'weak',
      confirmPassword: 'different',
      gender: '',
      course: '',
      interests: ['Frontend'],
    });

    assert.equal(status, 400);
    assert.ok(html.includes('value="Riya Verma"'));
    assert.ok(html.includes('value="not-an-email"'));
    assert.ok(html.includes('value="12345"'));
    assert.ok(html.includes('Please enter a valid email address.'));
    assert.ok(html.includes('Phone number must be exactly 10 digits.'));
    assert.ok(html.includes('Age must be a whole number between 16 and 100.'));
    assert.ok(html.includes('Password must be at least 8 characters'));
    assert.ok(html.includes('Passwords do not match.'));
    assert.ok(html.includes('You must accept the terms and conditions.'));
  });

  it('POST /register stores valid registration, escapes XSS, and masks password', async () => {
    const { status, html } = await postForm('/register', {
      fullName: 'Alice <script>alert(1)</script>',
      email: 'alice@example.com',
      phone: '9876543210',
      age: '24',
      password: 'MyPassword123',
      confirmPassword: 'MyPassword123',
      gender: 'Female',
      course: 'Full Stack Web Development',
      interests: ['Frontend', 'Backend'],
      terms: 'on',
    });

    assert.equal(status, 201);
    assert.ok(html.includes('Registration Successful'));
    assert.ok(html.includes('Alice &lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.equal(html.includes('MyPassword123'), false);
    assert.ok(html.includes('*************'));
  });

  it('POST /register rejects duplicate email (case-insensitive) with HTTP 400', async () => {
    const { status, html } = await postForm('/register', {
      fullName: 'Alice Clone',
      email: 'ALICE@example.com',
      phone: '9123456780',
      age: '25',
      password: 'Password99',
      confirmPassword: 'Password99',
      gender: 'Female',
      course: 'UI/UX Design',
      terms: 'on',
    });

    assert.equal(status, 400);
    assert.match(html, /already registered/i);
  });

  it('POST /feedback rejects invalid inputs with HTTP 400 and preserves values', async () => {
    const { status, html } = await postForm('/feedback', {
      name: 'Sam',
      email: 'bad-email',
      rating: '7',
      message: 'Hi',
    });

    assert.equal(status, 400);
    assert.ok(html.includes('value="Sam"'));
    assert.ok(html.includes('Please enter a valid email address.'));
    assert.ok(html.includes('Rating must be a whole number from 1 to 5.'));
    assert.ok(html.includes('Message must be between 5 and 1000 characters.'));
  });

  it('POST /feedback stores valid feedback and escapes XSS payloads', async () => {
    const { status, html } = await postForm('/feedback', {
      name: 'Bob',
      email: 'bob@example.com',
      rating: '5',
      message: 'Great course! <img src=x onerror=alert(1)>',
    });

    assert.equal(status, 201);
    assert.ok(html.includes('Feedback Submitted'));
    assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  });

  it('GET /submissions lists stored records, masks passwords, and filters dynamically', async () => {
    const res = await fetch(`${baseUrl}/submissions`);
    assert.equal(res.status, 200);
    const html = await res.text();

    assert.ok(html.includes('alice@example.com'));
    assert.ok(html.includes('bob@example.com'));
    assert.equal(html.includes('MyPassword123'), false);
    assert.ok(html.includes('*************'));
    assert.ok(html.includes('id="submissions-search"'));
    assert.ok(html.includes('data-sub-filter="users"'));
    assert.ok(html.includes('data-sub-filter="feedback"'));

    // Execute submissions.ejs inline filter/search script in a lightweight DOM
    const subScripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    assert.ok(subScripts.length >= 2);

    const makeSimpleEl = (text = '') => {
      const listeners = {};
      const cls = new Set();
      const attrs = {};
      return {
        value: '',
        textContent: text,
        classList: {
          toggle(n, f) {
            if (f) cls.add(n);
            else cls.delete(n);
          },
          contains(n) {
            return cls.has(n);
          },
        },
        setAttribute(k, v) {
          attrs[k] = String(v);
        },
        getAttribute(k) {
          return attrs[k] ?? null;
        },
        addEventListener(e, fn) {
          listeners[e] = listeners[e] || [];
          listeners[e].push(fn);
        },
        dispatchEvent(e) {
          (listeners[e.type] || []).forEach((fn) => fn(e));
        },
      };
    };

    const subEls = {
      'users-section': makeSimpleEl(),
      'feedback-list-section': makeSimpleEl(),
      'submissions-search': makeSimpleEl(),
      'users-visible-count': makeSimpleEl('1'),
      'feedback-visible-count': makeSimpleEl('1'),
      'users-no-match': makeSimpleEl(),
      'feedback-no-match': makeSimpleEl(),
    };
    const filterBtns = ['all', 'users', 'feedback'].map((f) => {
      const b = makeSimpleEl();
      b.setAttribute('data-sub-filter', f);
      return b;
    });
    const userRows = [makeSimpleEl('alice@example.com Full Stack')];
    const fbItems = [makeSimpleEl('bob@example.com Great course!')];

    vm.runInNewContext(subScripts[0], {
      document: {
        getElementById: (id) => subEls[id] || null,
        querySelectorAll: (sel) => {
          if (sel === '[data-sub-filter]') return filterBtns;
          if (sel === '.filterable-user-row') return userRows;
          if (sel === '.filterable-feedback-item') return fbItems;
          return [];
        },
      },
    });

    // Tab switching hides non-selected section
    filterBtns[1].dispatchEvent({ type: 'click' }); // users
    assert.equal(subEls['users-section'].classList.contains('is-hidden-panel'), false);
    assert.equal(subEls['feedback-list-section'].classList.contains('is-hidden-panel'), true);

    filterBtns[0].dispatchEvent({ type: 'click' }); // all
    assert.equal(subEls['feedback-list-section'].classList.contains('is-hidden-panel'), false);

    // Search filtering updates visible rows & counts
    subEls['submissions-search'].value = 'alice';
    subEls['submissions-search'].dispatchEvent({ type: 'input' });
    assert.equal(userRows[0].classList.contains('is-hidden-panel'), false);
    assert.equal(fbItems[0].classList.contains('is-hidden-panel'), true);
    assert.equal(subEls['users-visible-count'].textContent, '1');
    assert.equal(subEls['feedback-visible-count'].textContent, '0');
    assert.equal(subEls['feedback-no-match'].classList.contains('is-hidden-panel'), false);
  });

  it('GET /unknown-route returns HTTP 404 page', async () => {
    const res = await fetch(`${baseUrl}/unknown-route`);
    assert.equal(res.status, 404);
    const html = await res.text();
    assert.ok(html.includes('Page Not Found'));
  });
});
