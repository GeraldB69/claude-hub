import { existsSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { EXIT_ERROR, EXIT_OK, EXIT_USAGE, type Env, type Io } from "../core/env.js";
import { updateRegistryFile } from "../core/fs-safe.js";
import { loadRegistry, REGISTRY_FILE_NAME, resolveProject } from "../core/registry.js";
import { removeProject } from "../core/registry-edit.js";

const reason = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * `ch unregister <projet> [--dry-run]` : retire du registre un projet dont le dossier n'existe plus (supprimé
 * ou déplacé hors de ch). Ne touche jamais au disque et refuse si le dossier est encore là : un projet
 * déplacé se rattrape avec `ch move`, pas en l'oubliant. Le registre est sauvegardé avant l'écriture.
 */
export function unregisterCommand(argv: readonly string[], env: Env, io: Io): number {
  let dryRun: boolean;
  let positionals: readonly string[];
  try {
    const parsed = parseArgs({ args: [...argv], options: { "dry-run": { type: "boolean" } }, allowPositionals: true, strict: true });
    dryRun = parsed.values["dry-run"] === true;
    positionals = parsed.positionals;
  } catch (error) {
    io.err(`ch unregister : ${reason(error)}`);
    return EXIT_USAGE;
  }
  const [query, ...extra] = positionals;
  if (query === undefined || extra.length > 0) {
    io.err("ch unregister : un seul projet attendu. Usage : ch unregister <projet> [--dry-run]");
    return EXIT_USAGE;
  }

  try {
    const resolution = resolveProject(loadRegistry(env.configDir, env.workspaceRoot), query, { exactOnly: true });
    if (resolution.kind !== "found") {
      io.err(`ch unregister : projet inconnu du registre : ${query} (nom exact attendu).`);
      return EXIT_USAGE;
    }
    const { project } = resolution;
    if (lstatSyncOrUndefined(project.path)) {
      io.err(
        `ch unregister : le dossier existe encore (${project.path}). Un projet présent sur le disque ne se retire pas du registre ; s'il a été déplacé, utiliser « ch move ${project.name} <nouvel emplacement> --yes ».`
      );
      return EXIT_ERROR;
    }
    if (dryRun) {
      io.out(`[simulation] Rien ne sera écrit. « ${project.name} » (${project.path}) serait retiré du registre.`);
      return EXIT_OK;
    }
    const registryPath = join(env.configDir, REGISTRY_FILE_NAME);
    if (!existsSync(registryPath)) {
      io.err(`ch unregister : ${registryPath} n'existe pas.`);
      return EXIT_ERROR;
    }
    const backup = updateRegistryFile(registryPath, join(env.stateDir, "backups"), (text) => removeProject(text, project.name));
    io.out(`« ${project.name} » retiré du registre (sauvegarde : ${backup}).`);
    io.out("L'historique Claude du projet (~/.claude/projects) n'est pas modifié.");
    return EXIT_OK;
  } catch (error) {
    io.err(`ch unregister : ${reason(error)}`);
    return EXIT_ERROR;
  }
}

function lstatSyncOrUndefined(path: string): boolean {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
}
