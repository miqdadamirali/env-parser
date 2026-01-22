### `env-parser`

Tiny, strict environment variable parsing for Node.js.

- **Fail fast** with clear, copy/pasteable error messages
- **Strict runtime types** (int/float/bool/enum/json)
- **Zero framework coupling**
- **Loads `.env` once** (via `dotenv`) when you opt in

---

### Install

```bash
npm i env-parser
```

Node **18+** required. This package is **ESM-only**.

---

### Quick start

```ts
import { env } from "env-parser";

env.load(); // optional: loads .env once

const PORT = env.int("PORT", 3000);
const NODE_ENV = env.enum("NODE_ENV", ["dev", "prod"] as const, "dev");
const JWT_SECRET = env.required("JWT_SECRET");
const FEATURE_FLAGS = env.json<Record<string, boolean>>("FEATURE_FLAGS", {});
```

---

### Why this package

- **Runtime correctness**: `process.env` is always `string | undefined`; `env-parser` turns it into real runtime types.
- **Strict coercion**: avoids foot-guns like accepting `"123abc"` as a number.
- **Minimal API**: no schemas, no adapters, no async.

---

### Error format

All errors are thrown as a single `Error` (internally `EnvError`) with this format:

```text
ENV ERROR:
- PORT must be an integer
- JWT_SECRET is required
- NODE_ENV must be one of: dev, prod
```

Notes:
- Each accessor (like `env.int(...)`) throws immediately when it encounters an invalid value.
- If you want **one error that lists multiple problems**, see **“Validate everything at once”** below.

---

### API

Import:

```ts
import { env } from "env-parser";
```

#### `env.load(options?)`

Loads `.env` exactly **once** using `dotenv`.

```ts
env.load(); // uses default dotenv behavior
env.load({ path: ".env.local" }); // forwarded to dotenv.config(...)
```

- Missing `.env` is ignored (common in production).
- Non-ENOENT file errors throw an `ENV ERROR`.

#### `env.required(name: string): string`

Returns the raw string. Throws if missing.

```ts
const JWT_SECRET = env.required("JWT_SECRET");
```

#### `env.string(name: string, defaultValue?): string`

```ts
const HOST = env.string("HOST", "localhost");
```

#### `env.int(name: string, defaultValue?): number`

Strict base-10 integers only.

Accepted:
- `"3000"`, `"-12"`, `"0"`

Rejected:
- `"3.14"`, `"1e3"`, `"0x10"`, `"123abc"`

```ts
const PORT = env.int("PORT", 3000);
```

#### `env.float(name: string, defaultValue?): number`

Strict, finite numbers (supports scientific notation).

Accepted:
- `"1"`, `"1.25"`, `".5"`, `"1e3"`, `"-1.2E-3"`

Rejected:
- `"Infinity"`, `"NaN"`, `"0x10"`, `"123abc"`

```ts
const RATE = env.float("RATE", 0.5);
```

#### `env.bool(name: string, defaultValue?): boolean`

Case-insensitive:
- `true | false | 1 | 0 | yes | no`

```ts
const DEBUG = env.bool("DEBUG", false);
```

#### `env.enum(name, values, defaultValue?)`

Enforces membership in a fixed allowed list.

```ts
const NODE_ENV = env.enum("NODE_ENV", ["dev", "prod"] as const);
// typed as: "dev" | "prod"
```

If the value is not allowed:

```text
ENV ERROR:
- NODE_ENV must be one of: dev, prod
```

#### `env.json<T = unknown>(name: string, defaultValue?): T`

Parses JSON with `JSON.parse`. Errors include the underlying parse error message.

```ts
type Flags = { newCheckout: boolean };
const FLAGS = env.json<Flags>("FLAGS", { newCheckout: false });
```

---

### Patterns

#### Validate everything at once (aggregate errors)

Because each call throws immediately, a small helper can collect multiple issues and throw one combined error in the standard format:

```ts
import { env } from "env-parser";

function validate<T>(fn: () => T): T {
  const issues: string[] = [];

  const wrap = <R>(f: () => R): R | undefined => {
    try {
      return f();
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("ENV ERROR:\n- ")) {
        // Collect the bullet lines, drop the "ENV ERROR:" header.
        const lines = e.message.split("\n").slice(1);
        for (const line of lines) issues.push(line.replace(/^- /, ""));
      } else {
        issues.push(String(e));
      }
      return undefined;
    }
  };

  const value = wrap(fn);
  if (issues.length) {
    throw new Error(["ENV ERROR:", ...issues.map((m) => `- ${m}`)].join("\n"));
  }
  return value as T;
}

const config = validate(() => ({
  PORT: env.int("PORT"),
  JWT_SECRET: env.required("JWT_SECRET"),
  NODE_ENV: env.enum("NODE_ENV", ["dev", "prod"] as const)
}));
```

#### Centralized config module

```ts
// config.ts
import { env } from "env-parser";

env.load();

export const config = {
  port: env.int("PORT", 3000),
  nodeEnv: env.enum("NODE_ENV", ["dev", "prod"] as const, "dev"),
  jwtSecret: env.required("JWT_SECRET")
} as const;
```

---

### Notes / FAQ

#### Does this modify `process.env`?

No. Values are read from `process.env` only.

#### Will `env.load()` reload `.env` every time?

No. It’s idempotent and only loads once per process.

