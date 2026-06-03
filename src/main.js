import {
  login,
  signup,
  logout,
  getUser,
  onAuthChange,
  handleAuthCallback,
  AuthError,
  MissingIdentityError,
} from "@netlify/identity";
import "./style.css";

const app = document.querySelector("#app");

const state = {
  me: null, // synced profile from /api/me
  people: [], // other users to chat with
  activeId: null, // id of the person currently open
  messages: [],
  pollTimer: null,
};

// ---------- helpers ----------

function escapeAttr(value) {
  return String(value ?? "").replace(/"/g, "&quot;");
}

function initials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

function timeLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

async function api(path, options) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  return res.status === 204 ? null : res.json();
}

// ---------- auth screen ----------

function renderAuth(mode = "login") {
  stopPolling();
  app.innerHTML = `
    <main class="auth">
      <section class="auth__panel">
        <div class="brand">
          <span class="brand__mark">🛍️</span>
          <span class="brand__name">Arikehub</span>
        </div>
        <h1 class="auth__title">${mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p class="auth__subtitle">
          ${
            mode === "login"
              ? "Log in to message buyers and sellers."
              : "Join the marketplace as a buyer or a seller."
          }
        </p>

        <form id="auth-form" class="form" novalidate>
          ${
            mode === "signup"
              ? `
            <label class="field">
              <span>Full name</span>
              <input name="name" type="text" autocomplete="name" required placeholder="Ada Obi" />
            </label>
            <fieldset class="roles">
              <legend>I am a…</legend>
              <label class="role">
                <input type="radio" name="role" value="buyer" checked />
                <span class="role__card"><strong>Buyer</strong><small>Browse &amp; message sellers</small></span>
              </label>
              <label class="role">
                <input type="radio" name="role" value="seller" />
                <span class="role__card"><strong>Seller</strong><small>Sell &amp; reply to buyers</small></span>
              </label>
            </fieldset>`
              : ""
          }
          <label class="field">
            <span>Email</span>
            <input name="email" type="email" autocomplete="email" required placeholder="you@example.com" />
          </label>
          <label class="field">
            <span>Password</span>
            <input name="password" type="password" autocomplete="${
              mode === "login" ? "current-password" : "new-password"
            }" required minlength="8" placeholder="At least 8 characters" />
          </label>

          <p id="auth-message" class="message" role="alert" hidden></p>

          <button type="submit" class="btn btn--primary" id="auth-submit">
            ${mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>

        <p class="auth__switch">
          ${
            mode === "login"
              ? `New here? <button type="button" class="link" data-mode="signup">Create an account</button>`
              : `Already have an account? <button type="button" class="link" data-mode="login">Log in</button>`
          }
        </p>
      </section>
      <aside class="auth__aside">
        <h2>Buy and sell with a conversation.</h2>
        <p>Arikehub connects buyers and sellers directly. Sign in and start chatting in seconds.</p>
      </aside>
    </main>
  `;

  app.querySelectorAll("[data-mode]").forEach((btn) =>
    btn.addEventListener("click", () => renderAuth(btn.dataset.mode)),
  );
  app.querySelector("#auth-form").addEventListener("submit", (e) =>
    handleAuthSubmit(e, mode),
  );
}

function showAuthMessage(text, kind = "error") {
  const el = app.querySelector("#auth-message");
  if (!el) return;
  el.textContent = text;
  el.className = `message message--${kind}`;
  el.hidden = false;
}

async function handleAuthSubmit(event, mode) {
  event.preventDefault();
  const form = event.target;
  const submit = form.querySelector("#auth-submit");
  const data = new FormData(form);
  const email = String(data.get("email") || "").trim();
  const password = String(data.get("password") || "");

  submit.disabled = true;
  submit.textContent = mode === "login" ? "Logging in…" : "Creating…";

  try {
    if (mode === "login") {
      await login(email, password);
      // onAuthChange handles the transition into the app.
    } else {
      const name = String(data.get("name") || "").trim();
      const role = String(data.get("role") || "buyer");
      const user = await signup(email, password, { full_name: name, role });
      if (user.emailVerified) {
        // Autoconfirm is on — the user is already signed in.
        showAuthMessage("Account created! Signing you in…", "success");
        await enterApp();
      } else {
        showAuthMessage(
          "Account created. Check your email to confirm, then log in.",
          "success",
        );
      }
    }
  } catch (error) {
    if (error instanceof MissingIdentityError) {
      showAuthMessage(
        "Identity is not enabled for this site yet. Please try again shortly.",
      );
    } else if (error instanceof AuthError) {
      showAuthMessage(authErrorMessage(error));
    } else {
      showAuthMessage(error.message || "Something went wrong. Please try again.");
    }
    submit.disabled = false;
    submit.textContent = mode === "login" ? "Log in" : "Create account";
  }
}

function authErrorMessage(error) {
  switch (error.status) {
    case 400:
    case 401:
      return "Invalid email or password.";
    case 403:
      return "Signups are not allowed for this site.";
    case 422:
      return "Please check your details — the password must be at least 8 characters.";
    case 404:
      return "No account found with that email.";
    default:
      return error.message || "Authentication failed.";
  }
}

// ---------- chat screen ----------

function renderApp() {
  app.innerHTML = `
    <div class="layout">
      <header class="topbar">
        <div class="brand">
          <span class="brand__mark">🛍️</span>
          <span class="brand__name">Arikehub</span>
        </div>
        <div class="me">
          <span class="avatar">${escapeAttr(initials(state.me.name))}</span>
          <span class="me__info">
            <strong>${escapeAttr(state.me.name)}</strong>
            <span class="badge badge--${escapeAttr(state.me.role)}">${escapeAttr(state.me.role)}</span>
          </span>
          <button id="logout" class="btn btn--ghost">Log out</button>
        </div>
      </header>

      <div class="chat">
        <aside class="people">
          <div class="people__head">
            <h2>Conversations</h2>
            <button id="refresh-people" class="icon-btn" title="Refresh list" aria-label="Refresh list">↻</button>
          </div>
          <ul id="people-list" class="people__list"></ul>
        </aside>

        <section class="conversation" id="conversation">
          <div class="conversation__empty" id="conversation-empty">
            <p>Select someone on the left to start chatting.</p>
          </div>
        </section>
      </div>
    </div>
  `;

  app.querySelector("#logout").addEventListener("click", () => logout());
  app.querySelector("#refresh-people").addEventListener("click", loadPeople);
  loadPeople();
}

function renderPeople() {
  const list = app.querySelector("#people-list");
  if (!list) return;
  if (state.people.length === 0) {
    list.innerHTML = `<li class="people__empty">No other members yet. Invite a ${
      state.me.role === "seller" ? "buyer" : "seller"
    } to join!</li>`;
    return;
  }
  list.innerHTML = state.people
    .map(
      (p) => `
      <li>
        <button class="person ${p.id === state.activeId ? "person--active" : ""}" data-id="${escapeAttr(
          p.id,
        )}">
          <span class="avatar">${escapeAttr(initials(p.name))}</span>
          <span class="person__info">
            <strong>${escapeAttr(p.name)}</strong>
            <span class="badge badge--${escapeAttr(p.role)}">${escapeAttr(p.role)}</span>
          </span>
        </button>
      </li>`,
    )
    .join("");

  list.querySelectorAll(".person").forEach((btn) =>
    btn.addEventListener("click", () => openConversation(btn.dataset.id)),
  );
}

function renderConversation() {
  const person = state.people.find((p) => p.id === state.activeId);
  const pane = app.querySelector("#conversation");
  if (!pane || !person) return;

  pane.innerHTML = `
    <header class="conversation__head">
      <span class="avatar">${escapeAttr(initials(person.name))}</span>
      <span class="person__info">
        <strong>${escapeAttr(person.name)}</strong>
        <span class="badge badge--${escapeAttr(person.role)}">${escapeAttr(person.role)}</span>
      </span>
    </header>
    <div class="messages" id="messages"></div>
    <form class="composer" id="composer">
      <input id="composer-input" type="text" autocomplete="off" placeholder="Write a message…" required />
      <button type="submit" class="btn btn--primary">Send</button>
    </form>
  `;

  pane
    .querySelector("#composer")
    .addEventListener("submit", handleSendMessage);
  renderMessages();
}

function renderMessages() {
  const wrap = app.querySelector("#messages");
  if (!wrap) return;
  wrap.replaceChildren();

  if (state.messages.length === 0) {
    const empty = document.createElement("p");
    empty.className = "messages__empty";
    empty.textContent = "No messages yet. Say hello! 👋";
    wrap.appendChild(empty);
    return;
  }

  for (const m of state.messages) {
    const mine = m.fromId === state.me.id;
    const bubble = document.createElement("div");
    bubble.className = `bubble ${mine ? "bubble--mine" : "bubble--theirs"}`;

    const text = document.createElement("p");
    text.className = "bubble__text";
    text.textContent = m.content; // textContent prevents HTML injection
    bubble.appendChild(text);

    const time = document.createElement("span");
    time.className = "bubble__time";
    time.textContent = timeLabel(m.createdAt);
    bubble.appendChild(time);

    wrap.appendChild(bubble);
  }
  wrap.scrollTop = wrap.scrollHeight;
}

// ---------- data + actions ----------

async function loadPeople() {
  try {
    state.people = await api("/api/users");
    renderPeople();
    if (state.activeId) renderConversation();
  } catch (error) {
    console.error("Failed to load people", error);
  }
}

async function openConversation(id) {
  state.activeId = id;
  state.messages = [];
  renderPeople();
  renderConversation();
  await refreshMessages();
  startPolling();
}

async function refreshMessages() {
  if (!state.activeId) return;
  try {
    const next = await api(
      `/api/messages?with=${encodeURIComponent(state.activeId)}`,
    );
    // Only re-render when something changed to avoid flicker / scroll jumps.
    const changed = next.length !== state.messages.length;
    state.messages = next;
    if (changed) renderMessages();
  } catch (error) {
    console.error("Failed to load messages", error);
  }
}

async function handleSendMessage(event) {
  event.preventDefault();
  const input = app.querySelector("#composer-input");
  const content = input.value.trim();
  if (!content) return;
  input.value = "";

  try {
    await api("/api/messages", {
      method: "POST",
      body: JSON.stringify({ to: state.activeId, content }),
    });
    await refreshMessages();
  } catch (error) {
    input.value = content; // restore so the user doesn't lose their text
    alert(error.message || "Could not send your message.");
  }
}

function startPolling() {
  stopPolling();
  state.pollTimer = setInterval(refreshMessages, 3000);
}

function stopPolling() {
  if (state.pollTimer) clearInterval(state.pollTimer);
  state.pollTimer = null;
}

// ---------- bootstrap ----------

async function enterApp() {
  try {
    state.me = await api("/api/me");
    renderApp();
  } catch (error) {
    console.error("Could not load profile", error);
    // Token may be present but the API failed; fall back to the auth screen.
    renderAuth("login");
  }
}

onAuthChange((event) => {
  if (event === "logout") {
    state.me = null;
    state.activeId = null;
    state.messages = [];
    stopPolling();
    renderAuth("login");
  } else if (event === "login") {
    enterApp();
  }
});

async function bootstrap() {
  // Process confirmation / recovery links that arrive in the URL hash.
  try {
    await handleAuthCallback();
  } catch (error) {
    console.warn("Auth callback failed", error);
  }

  const user = await getUser();
  if (user) {
    await enterApp();
  } else {
    renderAuth("login");
  }
}

bootstrap();
