import { describe, expect, test } from "vitest";

import { parseRegistry } from "../src/core/registry.js";
import { addProject, setProjectPath } from "../src/core/registry-edit.js";

const SAMPLE = [
  "# Registre des projets",
  "projects:",
  "  # le portfolio",
  "  - { name: site, path: /old/site, profile: web, remote: git@example.com:o/site.git }",
  "  - { name: tool, path: tool, profile: web } # un outil",
  "",
].join("\n");

describe("setProjectPath", () => {
  test("changes only the path of the named project and keeps comments and style", () => {
    const result = setProjectPath(SAMPLE, "site", "perso/site");

    expect(result).toBe(SAMPLE.replace("/old/site", "perso/site"));
  });

  test("renames the project too when a new name is given, keeping the rest of the line", () => {
    const result = setProjectPath(SAMPLE, "site", "perso/vitrine", "vitrine");

    expect(result).toBe(SAMPLE.replace("name: site, path: /old/site", "name: vitrine, path: perso/vitrine"));
  });

  test("leaves every other project untouched", () => {
    const projects = parseRegistry(setProjectPath(SAMPLE, "tool", "labs/tool"), "/ws");

    expect(projects.map((project) => [project.name, project.path])).toEqual([
      ["site", "/old/site"],
      ["tool", "/ws/labs/tool"],
    ]);
  });

  test("quotes a path that needs it, so the file stays valid YAML", () => {
    const result = setProjectPath(SAMPLE, "site", "/odd: path #1");

    expect(parseRegistry(result, "/ws").find((project) => project.name === "site")?.path).toBe("/odd: path #1");
  });

  test("reports an unknown project", () => {
    expect(() => setProjectPath(SAMPLE, "ghost", "x")).toThrow(/ghost/);
  });

  test("refuses a document that is not a registry, without echoing content", () => {
    expect(() => setProjectPath("projects: [SECRET", "site", "x")).toThrow(/YAML invalide/);
    expect(() => setProjectPath("a: 1\n", "site", "x")).toThrow(/site/);
  });
});

describe("addProject", () => {
  test("appends an entry in the file's flow style and keeps comments", () => {
    const result = addProject(SAMPLE, { name: "carousel", path: "labs/carousel", profile: "base" });

    expect(result).toBe(`${SAMPLE}  - { name: carousel, path: labs/carousel, profile: base }\n`);
    expect(parseRegistry(result, "/ws").map((project) => project.name)).toEqual(["site", "tool", "carousel"]);
  });

  test("refuses a name or a path already in the registry", () => {
    expect(() => addProject(SAMPLE, { name: "tool", path: "other/tool", profile: "base" })).toThrow("déjà");
    expect(() => addProject(SAMPLE, { name: "other", path: "tool", profile: "base" })).toThrow("déjà");
  });

  test("refuses invalid YAML or a registry without a projects list", () => {
    expect(() => addProject("projects: [", { name: "a", path: "a", profile: "base" })).toThrow("YAML invalide");
    expect(() => addProject("other: 1\n", { name: "a", path: "a", profile: "base" })).toThrow("projects");
  });
});
