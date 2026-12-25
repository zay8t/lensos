/**
 * Live checks for accounts and store separation. Needs a running app and a migrated,
 * THROWAWAY database: it creates accounts and does not remove them.
 *
 *   npm run test:db                          (app on http://localhost:3000)
 *   APP_URL=http://localhost:4000 npm run test:db
 */
import assert from "node:assert/strict";

const APP = process.env.APP_URL ?? "http://localhost:3000";
const run = Date.now().toString(36);
let passed = 0;

class Client {
  cookie = "";
  async call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await fetch(APP + path, {
      method,
      redirect: "manual",
      headers: {
        origin: APP,
        // Separate rate-limit bucket per run, so repeated runs are not blocked.
        "x-forwarded-for": `test-${run}`,
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.getSetCookie().find((c) => c.startsWith("lensos_session="));
    if (set) this.cookie = set.split(";")[0]!;
    const text = await res.text();
    let json: any = null;
    try {
      json = JSON.parse(text);
    } catch {
      // Not every response is JSON.
    }
    return { status: res.status, json, text, headers: res.headers };
  }
}

async function check(name: string, fn: () => Promise<void>) {
  await fn();
  passed++;
  console.log(`  ok  ${name}`);
}

const account = (id: string) => ({
  name: `Owner ${id}`,
  email: `${id}-${run}@example.com`,
  password: "Password123",
  storeName: `Store ${id} ${run}`,
  currency: id === "a" ? "PKR" : "USD",
});

async function main() {
  const a = new Client();
  const b = new Client();
  const guest = new Client();
  let tenantA = "";
  let tenantB = "";
  let keyA = "";

  await check("database is connected and migrated", async () => {
    const r = await guest.call("GET", "/api/health");
    assert.deepEqual([r.status, r.json], [200, { ok: true, database: "connected" }]);
  });

  await check("two stores can register", async () => {
    const ra = await a.call("POST", "/api/auth/register", account("a"));
    const rb = await b.call("POST", "/api/auth/register", account("b"));
    assert.equal(ra.status, 201, ra.text);
    assert.equal(rb.status, 201, rb.text);
    tenantA = ra.json.tenant.id;
    tenantB = rb.json.tenant.id;
    keyA = ra.json.tenant.publicKey;
  });

  await check("one email cannot register twice, even at the same moment", async () => {
    assert.equal((await guest.call("POST", "/api/auth/register", account("a"))).status, 409);
    const both = await Promise.all(
      [1, 2].map(() => new Client().call("POST", "/api/auth/register", account("race"))),
    );
    assert.deepEqual(both.map((r) => r.status).sort(), [201, 409]);
  });

  await check("sign out ends the session; sign in needs the right password", async () => {
    const old = new Client();
    old.cookie = a.cookie;
    assert.equal((await a.call("POST", "/api/auth/logout")).status, 200);
    assert.equal((await old.call("GET", "/api/auth/me")).status, 401);
    const { email, password } = account("a");
    assert.equal((await a.call("POST", "/api/auth/login", { email, password: "wrong" })).status, 401);
    assert.equal((await a.call("POST", "/api/auth/login", { email, password })).status, 200);
    const me = await a.call("GET", "/api/auth/me");
    assert.deepEqual(me.json.stores.map((s: any) => s.id), [tenantA]);
  });

  await check("dashboard opens when signed in and redirects guests", async () => {
    for (const page of ["", "/pricing", "/packages", "/domains", "/widget", "/settings"]) {
      assert.equal((await a.call("GET", `/dashboard${page}`)).status, 200, page);
    }
    assert.equal((await guest.call("GET", "/dashboard")).status, 307);
  });

  await check("no private route lets one store, or a guest, reach another store", async () => {
    const pkgs = (await b.call("GET", `/api/tenants/${tenantB}/packages`)).json.packages;
    const widgets = (await b.call("GET", `/api/tenants/${tenantB}/widgets`)).json.widgets;
    const sheet = (await b.call("GET", `/api/tenants/${tenantB}/rate-sheet`)).json;
    const domain = (
      await b.call("POST", `/api/tenants/${tenantB}/domains`, { domain: "https://b.example.com" })
    ).json.domain;
    const before = JSON.stringify([pkgs, widgets, sheet]);

    for (const who of [a, guest]) {
      for (const route of ["profile", "branding", "settings", "packages", "rate-sheet", "rate-sheet/export", "domains", "widgets"]) {
        const r = await who.call("GET", `/api/tenants/${tenantB}/${route}`);
        assert.equal(r.status, 403, `GET ${route}`);
      }
      for (const [method, route] of [
        ["PATCH", "profile"], ["PATCH", "branding"], ["PATCH", "settings"], ["POST", "packages"],
        ["PUT", "rate-sheet"], ["POST", "rate-sheet/import/preview"], ["POST", "rate-sheet/import/apply"],
        ["POST", "rate-sheet/rollback"], ["POST", "domains"], ["POST", "widgets"],
        ["PATCH", `packages/${pkgs[0].id}`], ["DELETE", `packages/${pkgs[0].id}`],
        ["POST", `domains/${domain.id}`], ["DELETE", `domains/${domain.id}`],
        ["POST", `widgets/${widgets[0].id}/revoke`], ["POST", `widgets/${widgets[0].id}/regenerate`],
      ] as const) {
        const r = await who.call(method, `/api/tenants/${tenantB}/${route}`, {});
        assert.equal(r.status, 403, `${method} ${route}`);
      }
    }

    // B's record IDs under A's own store.
    for (const [method, route, body] of [
      ["PATCH", `packages/${pkgs[0].id}`, { name: "Hijacked" }],
      ["DELETE", `packages/${pkgs[0].id}`, undefined],
      ["POST", `domains/${domain.id}`, undefined],
      ["DELETE", `domains/${domain.id}`, undefined],
      ["POST", `widgets/${widgets[0].id}/revoke`, undefined],
      ["POST", `widgets/${widgets[0].id}/regenerate`, undefined],
      ["POST", "rate-sheet/rollback", { versionId: sheet.rateSheet.id }],
    ] as const) {
      const r = await a.call(method, `/api/tenants/${tenantA}/${route}`, body);
      assert.equal(r.status, 404, `${method} ${route}`);
    }

    const after = JSON.stringify([
      (await b.call("GET", `/api/tenants/${tenantB}/packages`)).json.packages,
      (await b.call("GET", `/api/tenants/${tenantB}/widgets`)).json.widgets,
      (await b.call("GET", `/api/tenants/${tenantB}/rate-sheet`)).json,
    ]);
    assert.equal(after, before);
  });

  await check("requests from another website are refused", async () => {
    const r = await a.call("PATCH", "/api/auth/account", { name: "Evil" }, { origin: "https://evil.example" });
    assert.equal(r.status, 403);
  });

  await check("a price change reaches the store's own widget only, and can be undone", async () => {
    const base = `/api/tenants/${tenantA}/rate-sheet`;
    const { rateSheet } = (await a.call("GET", base)).json;
    const { id, ...sheet } = rateSheet;
    const table = Object.keys(sheet.tables)[0]!;
    const original = sheet.tables[table].minus[0][0];
    const beforeB = JSON.stringify((await b.call("GET", `/api/tenants/${tenantB}/rate-sheet`)).json);
    const edited = structuredClone(sheet);
    edited.tables[table].minus[0][0] = 12345;
    const put = await a.call("PUT", base, { ...edited, version: "test-edit" });
    assert.equal(put.status, 200, put.text);
    const price = async () =>
      (await guest.call("GET", `/api/public/widget/${keyA}`)).json.config.rateSheet.tables[table].minus[0][0];
    assert.equal(await price(), 12345);
    assert.equal(JSON.stringify((await b.call("GET", `/api/tenants/${tenantB}/rate-sheet`)).json), beforeB);
    assert.equal((await a.call("POST", `${base}/rollback`, { versionId: id })).status, 200);
    assert.equal(await price(), original);
  });

  await check("exported CSV imports back; a broken CSV changes nothing", async () => {
    const base = `/api/tenants/${tenantA}/rate-sheet`;
    const csv = (await a.call("GET", `${base}/export`)).text;
    const tables = (await a.call("GET", base)).json.rateSheet.tables;
    const bad = await a.call("POST", `${base}/import/apply`, { csv: csv + "\nnonsense,row" });
    assert.equal(bad.status, 400);
    const good = await a.call("POST", `${base}/import/apply`, { csv });
    assert.equal(good.status, 200, good.text);
    assert.deepEqual((await a.call("GET", base)).json.rateSheet.tables, tables);
  });

  await check("widget framing is limited, unverified domains excluded, revoked keys dead", async () => {
    await a.call("POST", `/api/tenants/${tenantA}/domains`, { domain: "https://a.example.com" });
    const page = await guest.call("GET", `/embed?key=${keyA}&origin=https://a.example.com`);
    assert.equal(page.status, 200);
    assert.equal(page.headers.get("content-security-policy"), "frame-ancestors 'self';");
    const w = (await a.call("GET", `/api/tenants/${tenantA}/widgets`)).json.widgets[0];
    const next = await a.call("POST", `/api/tenants/${tenantA}/widgets/${w.id}/regenerate`);
    assert.equal((await guest.call("GET", `/api/public/widget/${keyA}`)).status, 404);
    assert.equal((await guest.call("GET", `/api/public/widget/${next.json.widget.publicKey}`)).status, 200);
  });

  await check("changing the password signs out other devices", async () => {
    const other = new Client();
    const { email, password } = account("a");
    await other.call("POST", "/api/auth/login", { email, password });
    const r = await a.call("POST", "/api/auth/password", {
      currentPassword: password,
      newPassword: "NewPassword456",
    });
    assert.equal(r.status, 200, r.text);
    assert.equal((await a.call("GET", "/api/auth/me")).status, 200);
    assert.equal((await other.call("GET", "/api/auth/me")).status, 401);
  });

  await check("repeated wrong passwords are blocked, even when sent at once", async () => {
    const from = { "x-forwarded-for": `brute-${run}` };
    const body = { email: `nobody-${run}@example.com`, password: "wrong" };
    const tries = await Promise.all(
      Array.from({ length: 25 }, () => new Client().call("POST", "/api/auth/login", body, from)),
    );
    assert.equal(tries.filter((r) => r.status === 401).length, 20);
    assert.equal(tries.filter((r) => r.status === 429).length, 5);
  });

  console.log(`PASS: ${passed} live database checks passed.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
