import { isMap, isSeq, parseDocument, YAMLParseError } from "yaml";

/**
 * Change le chemin d'un projet (et son nom, si `newName` est donné) dans le texte du registre en conservant
 * commentaires, ordre et style du fichier. Lève une erreur si le YAML est invalide (sans en citer d'extrait)
 * ou si le projet est absent.
 */
export function setProjectPath(yamlText: string, name: string, newPath: string, newName?: string): string {
  const document = parseDocument(yamlText, { logLevel: "error" });
  const [firstError] = document.errors;
  if (firstError !== undefined) {
    const line = firstError instanceof YAMLParseError ? firstError.linePos?.[0]?.line : undefined;
    throw new Error(`YAML invalide${line === undefined ? "" : ` (ligne ${line})`}`);
  }
  const projects = document.get("projects", true);
  const entry = isSeq(projects) ? projects.items.find((item) => isMap(item) && item.get("name") === name) : undefined;
  if (!isMap(entry)) {
    throw new Error(`Projet introuvable dans le registre : ${name}`);
  }
  entry.set("path", newPath);
  if (newName !== undefined && newName !== name) {
    entry.set("name", newName);
  }
  return document.toString({ lineWidth: 0 });
}

/**
 * Ajoute un projet à la fin du registre en conservant commentaires, ordre et style du fichier. Lève une erreur
 * si le YAML est invalide, si la liste `projects` est absente, ou si le nom ou le chemin est déjà pris.
 */
export function addProject(yamlText: string, entry: { readonly name: string; readonly path: string; readonly profile: string }): string {
  const document = parseDocument(yamlText, { logLevel: "error" });
  const [firstError] = document.errors;
  if (firstError !== undefined) {
    const line = firstError instanceof YAMLParseError ? firstError.linePos?.[0]?.line : undefined;
    throw new Error(`YAML invalide${line === undefined ? "" : ` (ligne ${line})`}`);
  }
  const projects = document.get("projects", true);
  if (!isSeq(projects)) {
    throw new Error("Le registre n'a pas de liste « projects »");
  }
  const taken = projects.items.some((item) => isMap(item) && (item.get("name") === entry.name || item.get("path") === entry.path));
  if (taken) {
    throw new Error(`Le nom ou le chemin est déjà dans le registre : ${entry.name}`);
  }
  const node = document.createNode(entry);
  if (isMap(node)) {
    node.flow = true;
  }
  projects.add(node);
  return document.toString({ lineWidth: 0 });
}

/** Retire un projet du registre en conservant commentaires, ordre et style du reste. Lève une erreur si le YAML est invalide ou le projet absent. */
export function removeProject(yamlText: string, name: string): string {
  const document = parseDocument(yamlText, { logLevel: "error" });
  const [firstError] = document.errors;
  if (firstError !== undefined) {
    const line = firstError instanceof YAMLParseError ? firstError.linePos?.[0]?.line : undefined;
    throw new Error(`YAML invalide${line === undefined ? "" : ` (ligne ${line})`}`);
  }
  const projects = document.get("projects", true);
  const index = isSeq(projects) ? projects.items.findIndex((item) => isMap(item) && item.get("name") === name) : -1;
  if (!isSeq(projects) || index < 0) {
    throw new Error(`Projet introuvable dans le registre : ${name}`);
  }
  projects.items.splice(index, 1);
  return document.toString({ lineWidth: 0 });
}
