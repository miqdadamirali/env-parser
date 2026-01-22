import { afterEach, describe, expect, it, vi } from "vitest";

function envErrorMessage(lines: string[]): string {
  return ["ENV ERROR:", ...lines.map((l) => `- ${l}`)].join("\n");
}

function withCleanEnv<T>(fn: () => T): T {
  const prev = process.env;
  process.env = { ...prev };
  try {
    return fn();
  } finally {
    process.env = prev;
  }
}

async function freshEnv() {
  vi.resetModules();
  const mod = await import("../src/env.ts");
  return mod.env;
}

async function freshEnvWithDotenvMock(configImpl: any) {
  vi.resetModules();
  vi.doMock("dotenv", () => ({ config: configImpl }));
  const mod = await import("../src/env.ts");
  return mod.env;
}

afterEach(() => {
  vi.doUnmock("dotenv");
});

describe("env-parser", () => {
  describe("env.string", () => {
    it("returns the raw string when present", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.NAME = "alice";
        expect(env.string("NAME")).toBe("alice");
      });
    });

    it("returns defaultValue when missing", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        delete process.env.NAME;
        expect(env.string("NAME", "bob")).toBe("bob");
      });
    });

    it("throws when missing and no defaultValue", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        delete process.env.NAME;
        expect(() => env.string("NAME")).toThrowError(
          envErrorMessage(["NAME is required"])
        );
      });
    });
  });

  describe("env.required", () => {
    it("returns the raw string when present (including empty)", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.JWT_SECRET = "";
        expect(env.required("JWT_SECRET")).toBe("");
      });
    });

    it("throws when missing", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        delete process.env.JWT_SECRET;
        expect(() => env.required("JWT_SECRET")).toThrowError(
          envErrorMessage(["JWT_SECRET is required"])
        );
      });
    });
  });

  describe("env.int", () => {
    it("parses base-10 integers strictly", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.PORT = "3000";
        expect(env.int("PORT")).toBe(3000);
      });
    });

    it("accepts a leading sign", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.DELTA = "-12";
        expect(env.int("DELTA")).toBe(-12);
      });
    });

    it("returns defaultValue when missing", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        delete process.env.PORT;
        expect(env.int("PORT", 8080)).toBe(8080);
      });
    });

    it("throws for non-integers (including floats)", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.PORT = "3.14";
        expect(() => env.int("PORT")).toThrowError(
          envErrorMessage(["PORT must be an integer"])
        );
      });
    });

    it("throws for scientific notation", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.PORT = "1e3";
        expect(() => env.int("PORT")).toThrowError(
          envErrorMessage(["PORT must be an integer"])
        );
      });
    });
  });

  describe("env.float", () => {
    it("parses strict numeric formats (including scientific notation)", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.RATE = "1.25";
        expect(env.float("RATE")).toBe(1.25);
        process.env.RATE = "1e2";
        expect(env.float("RATE")).toBe(100);
        process.env.RATE = ".5";
        expect(env.float("RATE")).toBe(0.5);
      });
    });

    it("returns defaultValue when missing", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        delete process.env.RATE;
        expect(env.float("RATE", 0.1)).toBe(0.1);
      });
    });

    it("throws for invalid numbers", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.RATE = "Infinity";
        expect(() => env.float("RATE")).toThrowError(
          envErrorMessage(["RATE must be a number"])
        );
      });
    });
  });

  describe("env.bool", () => {
    it("accepts true|false|1|0|yes|no (case-insensitive)", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.FEATURE = "true";
        expect(env.bool("FEATURE")).toBe(true);
        process.env.FEATURE = "FALSE";
        expect(env.bool("FEATURE")).toBe(false);
        process.env.FEATURE = "1";
        expect(env.bool("FEATURE")).toBe(true);
        process.env.FEATURE = "0";
        expect(env.bool("FEATURE")).toBe(false);
        process.env.FEATURE = "yes";
        expect(env.bool("FEATURE")).toBe(true);
        process.env.FEATURE = "No";
        expect(env.bool("FEATURE")).toBe(false);
      });
    });

    it("returns defaultValue when missing", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        delete process.env.FEATURE;
        expect(env.bool("FEATURE", true)).toBe(true);
      });
    });

    it("throws for invalid values", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.FEATURE = "on";
        expect(() => env.bool("FEATURE")).toThrowError(
          envErrorMessage(["FEATURE must be a boolean"])
        );
      });
    });
  });

  describe("env.enum", () => {
    it("returns a value when it is in the allowed list", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.NODE_ENV = "dev";
        const v = env.enum("NODE_ENV", ["dev", "prod"] as const);
        expect(v).toBe("dev");
      });
    });

    it("throws when not in the allowed list", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.NODE_ENV = "staging";
        expect(() => env.enum("NODE_ENV", ["dev", "prod"] as const)).toThrowError(
          envErrorMessage(["NODE_ENV must be one of: dev, prod"])
        );
      });
    });

    it("returns defaultValue when missing", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        delete process.env.NODE_ENV;
        const v = env.enum("NODE_ENV", ["dev", "prod"] as const, "dev");
        expect(v).toBe("dev");
      });
    });
  });

  describe("env.json", () => {
    it("JSON.parse's the value when present", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.OBJ = '{"a":1}';
        expect(env.json<{ a: number }>("OBJ")).toEqual({ a: 1 });
      });
    });

    it("returns defaultValue when missing", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        delete process.env.OBJ;
        expect(env.json("OBJ", { ok: true })).toEqual({ ok: true });
      });
    });

    it("throws a helpful error when JSON is invalid", async () => {
      const env = await freshEnv();
      withCleanEnv(() => {
        process.env.OBJ = "{";
        expect(() => env.json("OBJ")).toThrowError(/^ENV ERROR:\n- OBJ must be valid JSON \(/);
      });
    });
  });

  describe("env.load", () => {
    it("calls dotenv.config only once", async () => {
      const config = vi.fn(() => ({ parsed: {} }));
      const env = await freshEnvWithDotenvMock(config);

      env.load();
      env.load();

      expect(config).toHaveBeenCalledTimes(1);
    });

    it("forwards options to dotenv.config on first call", async () => {
      const config = vi.fn(() => ({ parsed: {} }));
      const env = await freshEnvWithDotenvMock(config);

      env.load({ path: "/tmp/.env" });
      expect(config).toHaveBeenCalledWith({ path: "/tmp/.env" });
    });

    it("ignores missing .env (ENOENT)", async () => {
      const config = vi.fn(() => ({
        error: Object.assign(new Error("missing"), { code: "ENOENT" })
      }));
      const env = await freshEnvWithDotenvMock(config);

      expect(() => env.load()).not.toThrow();
    });

    it("throws for non-ENOENT dotenv errors", async () => {
      const config = vi.fn(() => ({
        error: Object.assign(new Error("permission"), { code: "EACCES" })
      }));
      const env = await freshEnvWithDotenvMock(config);

      expect(() => env.load()).toThrowError(/^ENV ERROR:\n- Failed to load \.env/);
    });
  });
});

