import { readFileSync, renameSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { unregisterCommand } from "../src/commands/unregister.js";
import type { Env, Io } from "../src/core/env.js";

import { testEnv } from "./helpers/env.js";
import { createFakeHome, type FakeHome } from "./helpers/fake-home.js";

describe("unregisterCommand", () => {
  let fake: FakeHome;
  let env: Env;
  let stdout: string[];
  let stderr: string[];

  const io = (): Io => ({ out: (line) => stdout.push(line), err: (line) => stderr.push(line) });
  const run = (argv: readonly string[]) => unregisterCommand(argv, env, io());
  const registry = (): string => readFileSync(join(fake.home, "config/projects.yaml"), "utf8");

  beforeEach(() => {
    fake = createFakeHome();
    env = testEnv(fake);
    stdout = [];
    stderr = [];
    fake.makeDir("ws/labs/here");
    fake.writeFile(
      "config/projects.yaml",
      ["# registre", "projects:", "  - { name: here, path: labs/here, profile: base }", "  - { name: gone, path: labs/gone, profile: base } # supprimé", ""].join("\n")
    );
  });

  afterEach(() => {
    fake.cleanup();
  });

  test("removes a project whose folder is gone, keeps the rest and backs the registry up", () => {
    expect(run(["gone"])).toBe(0);

    expect(registry()).toBe("# registre\nprojects:\n  - { name: here, path: labs/here, profile: base }\n");
    expect(stdout.join("\n")).toContain("retiré du registre");
  });

  test("--dry-run writes nothing", () => {
    const before = registry();

    expect(run(["gone", "--dry-run"])).toBe(0);

    expect(registry()).toBe(before);
    expect(stdout.join("\n")).toContain("serait retiré");
  });

  test("refuses a project whose folder still exists, and points to ch move", () => {
    const before = registry();

    expect(run(["here"])).toBe(3);

    expect(registry()).toBe(before);
    expect(stderr.join("\n")).toContain("ch move here");
  });

  test("refuses a registry that is a symbolic link, with a readable message", () => {
    renameSync(join(fake.home, "config/projects.yaml"), join(fake.home, "real.yaml"));
    fake.symlink("config/projects.yaml", join(fake.home, "real.yaml"));

    expect(run(["gone"])).toBe(3);

    expect(stderr.join("\n")).toContain("lien symbolique");
    expect(stderr.join("\n")).not.toContain("REGISTRY_UNUSABLE");
    expect(readFileSync(join(fake.home, "real.yaml"), "utf8")).toContain("gone");
  });

  test("refuses an unknown project and a prefix", () => {
    expect(run(["ghost"])).toBe(2);
    expect(run(["go"])).toBe(2);
  });
});
