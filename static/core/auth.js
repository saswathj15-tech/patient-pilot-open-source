// Authentication UI is intentionally isolated in JavaScript.
// Django/Python remains responsible for password hashing, users, sessions, and authorization.
export function setupAuthentication({ getElement, apiRequest, loadSession }) {
  const byId = getElement;
  let busy = false;

  function message(text = "") {
    const node = byId("authMsg");
    if (node) node.textContent = text;
  }

  function credentials() {
    return {
      email: (byId("email")?.value || "").trim().toLowerCase(),
      password: byId("password")?.value || ""
    };
  }

  function validate({ email, password }) {
    if (!email || !email.includes("@")) throw new Error("Enter a valid email address.");
    if (!password) throw new Error("Enter your password.");
  }

  async function run(label, operation) {
    if (busy) return;
    busy = true;
    const buttons = [byId("create"), byId("signin")].filter(Boolean);
    buttons.forEach(button => { button.disabled = true; });
    message(label);
    try {
      await operation();
      message("");
    } catch (error) {
      message(error?.message || "Sign-in could not be completed.");
    } finally {
      buttons.forEach(button => { button.disabled = false; });
      busy = false;
    }
  }

  byId("create")?.addEventListener("click", () => run("Creating your account…", async () => {
    const data = credentials();
    validate(data);
    if (data.password.length < 6) throw new Error("Password must contain at least 6 characters.");
    await apiRequest("/api/register", { method: "POST", data });
    await loadSession();
  }));

  byId("signin")?.addEventListener("click", () => run("Signing in securely…", async () => {
    const data = credentials();
    validate(data);
    await apiRequest("/api/login", { method: "POST", data });
    await loadSession();
  }));

  byId("password")?.addEventListener("keydown", event => {
    if (event.key === "Enter") byId("signin")?.click();
  });
}
