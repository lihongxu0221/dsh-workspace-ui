// lib/types/index.js
import { readFileSync } from "node:fs";
import { mkdir, readFile as readFile2, realpath, rename, stat, writeFile } from "node:fs/promises";
import { homedir as homedir2 } from "node:os";
import { join as join2 } from "node:path";

// lib/types/client/sections/model.js
var PINNED_SECTION_ID = "pinned";
var DEFAULT_SECTION_ID = "default";
function normalizeSections(state, knownIds) {
  const known = knownIds === void 0 ? void 0 : new Set(knownIds);
  const seenIds = /* @__PURE__ */ new Set();
  const seenSections = /* @__PURE__ */ new Set();
  const sections = [];
  for (const section of state.sections) {
    if (seenSections.has(section.id))
      continue;
    seenSections.add(section.id);
    const ids = [];
    for (const id of section.ids) {
      if (seenIds.has(id))
        continue;
      if (known !== void 0 && !known.has(id))
        continue;
      seenIds.add(id);
      ids.push(id);
    }
    const canonical = defaultNameFor(section.id);
    const name = canonical !== "" ? canonical : section.name.trim();
    sections.push({ id: section.id, name, ids });
  }
  if (!seenSections.has(PINNED_SECTION_ID)) {
    sections.unshift({ id: PINNED_SECTION_ID, name: defaultNameFor(PINNED_SECTION_ID), ids: [] });
  } else {
    const pinnedIndex = sections.findIndex((section) => section.id === PINNED_SECTION_ID);
    if (pinnedIndex > 0) {
      const [pinned] = sections.splice(pinnedIndex, 1);
      sections.unshift(pinned);
    }
  }
  if (!seenSections.has(DEFAULT_SECTION_ID)) {
    sections.push({ id: DEFAULT_SECTION_ID, name: defaultNameFor(DEFAULT_SECTION_ID), ids: [] });
  }
  return { sections };
}
function defaultNameFor(id) {
  if (id === PINNED_SECTION_ID)
    return "\u7F6E\u9876";
  if (id === DEFAULT_SECTION_ID)
    return "\u9879\u76EE";
  return "";
}

// lib/types/folder-layer.js
function emptyFolderLayer() {
  return { extraFoldersByWorkspace: {}, primaryByWorkspace: {} };
}
function isStringList(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item !== "");
}
function stringListMap(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return {};
  const out = {};
  for (const [key, folders] of Object.entries(value)) {
    if (key === "" || !isStringList(folders))
      continue;
    out[key] = [...folders];
  }
  return out;
}
function stringMap(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return {};
  const out = {};
  for (const [key, path] of Object.entries(value)) {
    if (key === "" || typeof path !== "string" || path === "")
      continue;
    out[key] = path;
  }
  return out;
}
function parseSectionsField(value) {
  if (typeof value !== "object" || value === null)
    return void 0;
  try {
    return normalizeSections(value);
  } catch {
    return void 0;
  }
}
function parseFolderLayer(raw) {
  try {
    const value = JSON.parse(raw);
    if (typeof value !== "object" || value === null)
      return emptyFolderLayer();
    const record = value;
    const sections = parseSectionsField(record.sections);
    return {
      extraFoldersByWorkspace: stringListMap(record.extraFoldersByWorkspace),
      primaryByWorkspace: stringMap(record.primaryByWorkspace),
      ...typeof record.sectionsEnabled === "boolean" ? { sectionsEnabled: record.sectionsEnabled } : {},
      ...sections === void 0 ? {} : { sections }
    };
  } catch {
    return emptyFolderLayer();
  }
}
function normalizeDirectory(path) {
  const trimmed = path.replace(/[\\/]+$/, "").replace(/\\/g, "/");
  return /^[a-z]:\//i.test(trimmed) ? trimmed.toLowerCase() : trimmed;
}
function sameDirectory(a, b) {
  return normalizeDirectory(a) === normalizeDirectory(b);
}

// lib/types/session-folders.js
function containsDirectory(parent, child) {
  const outer = normalizeDirectory(parent);
  const inner = normalizeDirectory(child);
  if (outer === "" || inner === "")
    return false;
  return inner === outer || inner.startsWith(`${outer}/`);
}
function effectivePrimary(layer, workspace) {
  const promoted = layer.primaryByWorkspace[workspace.id];
  return promoted !== void 0 && promoted !== "" ? promoted : workspace.path;
}
function workspaceSourceFolders(layer, workspace) {
  const out = [effectivePrimary(layer, workspace)];
  for (const folder of [...workspace.folders ?? [], ...layer.extraFoldersByWorkspace[workspace.id] ?? []]) {
    if (!out.some((item) => sameDirectory(item, folder)))
      out.push(folder);
  }
  return out;
}
function selectWorkspace(layer, workspaces, session) {
  const id = session.id;
  if (id !== void 0 && id !== "") {
    const member = workspaces.find((workspace) => workspace.sessionIds.includes(id));
    if (member !== void 0)
      return member;
  }
  const cwd = session.header?.cwd;
  if (cwd === void 0 || cwd === "")
    return void 0;
  const exact = workspaces.find((workspace) => sameDirectory(effectivePrimary(layer, workspace), cwd) || sameDirectory(workspace.path, cwd));
  if (exact !== void 0)
    return exact;
  let match;
  let depth = -1;
  let tied = false;
  for (const workspace of workspaces) {
    for (const folder of workspaceSourceFolders(layer, workspace)) {
      if (!containsDirectory(folder, cwd))
        continue;
      const length = normalizeDirectory(folder).length;
      if (length > depth) {
        match = workspace;
        depth = length;
        tied = false;
      } else if (length === depth && match !== void 0 && match !== workspace) {
        tied = true;
      }
    }
  }
  return tied ? void 0 : match;
}
function sourceFoldersContext(layer, workspaces, session) {
  const workspace = selectWorkspace(layer, workspaces, session);
  if (workspace === void 0)
    return "";
  const [primary, ...extras] = workspaceSourceFolders(layer, workspace);
  if (primary === void 0 || extras.length === 0)
    return "";
  const listed = extras.map((folder) => JSON.stringify(folder)).join(", ");
  return `The session workspace ${JSON.stringify(primary)} also includes these source folders: ${listed}. Reads may use all of them; writes stay inside the primary folder unless the file policy above allows more.`;
}

// lib/types/business-api.js
var WORKSPACE_UI_API_BASE = "/api/workspace-ui/extensions";
var WORKSPACE_UI_API_ENDPOINTS = Object.freeze({
  dependencies: `${WORKSPACE_UI_API_BASE}/dependencies`,
  settingsSkin: `${WORKSPACE_UI_API_BASE}/settings-skin`,
  composer: `${WORKSPACE_UI_API_BASE}/composer`,
  composerModels: `${WORKSPACE_UI_API_BASE}/composer/models`,
  composerPrediction: `${WORKSPACE_UI_API_BASE}/composer/prediction`,
  composerPredictionStream: `${WORKSPACE_UI_API_BASE}/composer/prediction/stream`,
  sidebar: `${WORKSPACE_UI_API_BASE}/sidebar`,
  sections: `${WORKSPACE_UI_API_BASE}/sections`,
  theme: `${WORKSPACE_UI_API_BASE}/theme`,
  desktopMenu: `${WORKSPACE_UI_API_BASE}/desktop-menu`
});

// lib/types/dependency-manager.js
import { existsSync } from "node:fs";
import process2 from "node:process";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, isAbsolute, join, resolve } from "node:path";

// lib/types/npm-downloads.js
var cache = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
var QUERY_LIMIT = 4;
var activeQueries = 0;
var queryWaiters = [];
function acquireQuery() {
  if (activeQueries < QUERY_LIMIT) {
    activeQueries += 1;
    return Promise.resolve();
  }
  return new Promise((resolve2) => {
    queryWaiters.push(resolve2);
  });
}
function releaseQuery() {
  const next = queryWaiters.shift();
  if (next !== void 0)
    next();
  else
    activeQueries -= 1;
}
function npmTotalDownloads(packageName) {
  const hit = cache.get(packageName);
  if (hit !== void 0 && hit.expires > Date.now())
    return Promise.resolve(hit.value);
  const active = pending.get(packageName);
  if (active !== void 0)
    return active;
  const request = (async () => {
    await acquireQuery();
    try {
      return await query(packageName);
    } finally {
      releaseQuery();
    }
  })().then((value) => {
    cache.set(packageName, { value, expires: Date.now() + (value === void 0 ? 5 * 6e4 : 6 * 60 * 6e4) });
    return value;
  }).finally(() => {
    pending.delete(packageName);
  });
  pending.set(packageName, request);
  return request;
}
async function query(packageName) {
  try {
    const encoded = encodeURIComponent(packageName);
    const metadata = await fetch(`https://registry.npmjs.org/${encoded}`, { signal: AbortSignal.timeout(5e3) });
    if (!metadata.ok)
      return void 0;
    const manifest = await metadata.json();
    const created = manifest?.time?.created;
    if (typeof created !== "string")
      return void 0;
    const createdAt = Date.parse(created);
    if (!Number.isFinite(createdAt) || createdAt < Date.parse("2015-01-10T00:00:00Z") || createdAt > Date.now())
      return void 0;
    const day = 864e5;
    const start = Math.floor(createdAt / day) * day;
    const end = Math.floor(Date.now() / day) * day - day;
    if (start > end)
      return 0;
    const ranges = [];
    for (let from = start; from <= end; from += 365 * day) {
      ranges.push({ start: new Date(from).toISOString().slice(0, 10), end: new Date(Math.min(from + 364 * day, end)).toISOString().slice(0, 10) });
    }
    const values = await Promise.all(ranges.map(async (range) => {
      const response = await fetch(`https://api.npmjs.org/downloads/point/${range.start}:${range.end}/${encoded}`, { signal: AbortSignal.timeout(5e3) });
      if (!response.ok)
        return void 0;
      const data = await response.json();
      if (data === null || typeof data !== "object")
        return void 0;
      const { package: name, downloads, start: start2, end: end2 } = data;
      return name === packageName && start2 === range.start && end2 === range.end && typeof downloads === "number" && Number.isSafeInteger(downloads) && downloads >= 0 ? downloads : void 0;
    }));
    if (values.some((value) => value === void 0))
      return void 0;
    const total = values.reduce((sum, value) => sum + value, 0);
    return Number.isSafeInteger(total) ? total : void 0;
  } catch {
    return void 0;
  }
}

// lib/types/dependencies.js
var SUITE_PACKAGE = "@michengai/dsh-codex-suite";
var SUITE_MEMBER_PACKAGES = [
  "@michengai/dsh-archive-manager",
  "@michengai/dsh-codex-ui",
  "@michengai/dsh-skills-manager",
  "@michengai/dsh-agency-agents",
  "@michengai/dsh-im-connect",
  "@michengai/dsh-automation"
];
var MANAGED_DEPENDENCIES = [
  // The reference UI itself is intentionally absent: it replaces the same
  // sidebar/settings/theme surfaces this package now owns, so installing it
  // from the About page would create a second owner for those slots.
  { id: "experts", packageName: "@michengai/dsh-agency-agents" },
  { id: "skills", packageName: "@michengai/dsh-skills-manager" },
  { id: "archive", packageName: "@michengai/dsh-archive-manager" },
  { id: "im", packageName: "@michengai/dsh-im-connect" },
  { id: "schedule", packageName: "@michengai/dsh-automation" },
  { id: "btw", packageName: "@michengai/dsh-btw" },
  { id: "simplify", packageName: "@michengai/dsh-simplify" },
  { id: "pua", packageName: "@michengai/dsh-pua" },
  { id: "review", packageName: "@michengai/dsh-code-review" },
  { id: "pet", packageName: "@michengai/dsh-codex-pet" },
  { id: "market", packageName: "dshmarket" }
];
function managedDependency(id) {
  return MANAGED_DEPENDENCIES.find((dependency) => dependency.id === id);
}

// lib/types/dependency-manager.js
var nodeProcess = process2;
function optionalService(ctx, name) {
  if (ctx === void 0)
    return void 0;
  return typeof ctx.get === "function" ? ctx.get(name) : ctx[name];
}
function validProfileName(value) {
  return typeof value === "string" && value !== "" && value !== "." && value !== ".." && value !== "node_modules" && !value.includes("/") && !value.includes("\\") && !/[\0-\x1f\x7f]/.test(value);
}
function profileNameFromArgv(argv) {
  for (let index = 2; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--profile")
      return argv[index + 1];
    if (argument?.startsWith("--profile="))
      return argument.slice("--profile=".length);
  }
  return argv[2] === "web" ? "web" : void 0;
}
function detectHostRuntimeRoot(env) {
  if (typeof env.DSH_RUNTIME_DIR === "string" && isAbsolute(env.DSH_RUNTIME_DIR)) {
    return resolve(env.DSH_RUNTIME_DIR);
  }
  return void 0;
}
function resolveDependencyRuntime(ctx, options = {}) {
  const env = options.env ?? nodeProcess.env;
  const argv = options.argv ?? nodeProcess.argv;
  const home = options.homeDir ?? homedir();
  const profileContext = optionalService(ctx, "profileContext");
  const pluginManager = optionalService(ctx, "pluginManager");
  if (profileContext !== void 0) {
    if (typeof profileContext.dir !== "string" || !isAbsolute(profileContext.dir)) {
      throw new Error("DSH \u5F53\u524D Profile \u8DEF\u5F84\u65E0\u6548\uFF0C\u8BF7\u91CD\u542F DSH \u540E\u91CD\u8BD5\u3002");
    }
    const profileDir2 = resolve(profileContext.dir);
    const profileName2 = validProfileName(profileContext.name) ? profileContext.name : validProfileName(basename(profileDir2)) ? basename(profileDir2) : "web";
    const detectedRoot2 = detectHostRuntimeRoot(env);
    const runtimeRoots2 = detectedRoot2 !== void 0 ? [detectedRoot2] : [];
    return {
      environmentKind: profileName2 === "desktop" ? "desktop" : "cli",
      profileName: profileName2,
      profileDir: profileDir2,
      runtimeRoots: runtimeRoots2,
      ...pluginManager === void 0 ? {} : { pluginManager }
    };
  }
  const profiles = optionalService(ctx, "desktopProfiles");
  if (profiles !== void 0) {
    const current = profiles.current;
    if (!validProfileName(current?.name) || typeof current.dir !== "string" || !isAbsolute(current.dir)) {
      throw new Error("DSH Desktop \u5F53\u524D Profile \u4FE1\u606F\u65E0\u6548\uFF0C\u8BF7\u91CD\u542F Desktop \u540E\u91CD\u8BD5\u3002");
    }
    const profileDir2 = resolve(current.dir);
    const detectedRoot2 = detectHostRuntimeRoot(env);
    const runtimeRoots2 = detectedRoot2 !== void 0 ? [detectedRoot2] : [];
    return {
      environmentKind: "desktop",
      profileName: current.name,
      profileDir: profileDir2,
      runtimeRoots: runtimeRoots2,
      ...pluginManager === void 0 ? {} : { pluginManager }
    };
  }
  const profileDir = resolve(env.DSH_PROFILE_DIR ?? resolve(home, ".dsh", "profiles", "web"));
  const selected = profileNameFromArgv(argv);
  const profileName = validProfileName(selected) ? selected : validProfileName(basename(profileDir)) ? basename(profileDir) : "web";
  const detectedRoot = detectHostRuntimeRoot(env);
  const runtimeRoots = detectedRoot !== void 0 ? [detectedRoot] : [];
  return {
    environmentKind: "cli",
    profileName,
    profileDir,
    runtimeRoots,
    ...pluginManager === void 0 ? {} : { pluginManager }
  };
}
function profileDirectory(runtime) {
  return runtime.profileDir;
}
function isManagedPackageInstalled(input) {
  return input.declared && input.installedVersion !== void 0;
}
function isManagedPackageDeclared(packageName, declared) {
  return declared.includes(packageName) || declared.includes(SUITE_PACKAGE) && SUITE_MEMBER_PACKAGES.includes(packageName);
}
function directPackagesForInstall(requested, declared) {
  const migrateSuite = declared.includes(SUITE_PACKAGE) && requested.some((packageName) => SUITE_MEMBER_PACKAGES.includes(packageName));
  return [...new Set(migrateSuite ? [...SUITE_MEMBER_PACKAGES, ...requested] : requested)];
}
function parseSemver(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(version.trim());
  if (!match)
    return void 0;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? ""
  };
}
function comparePrerelease(a, b) {
  if (a === "" && b === "")
    return 0;
  if (a === "")
    return 1;
  if (b === "")
    return -1;
  const partsA = a.split(".");
  const partsB = b.split(".");
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i += 1) {
    const itemA = partsA[i];
    const itemB = partsB[i];
    if (itemA === void 0)
      return -1;
    if (itemB === void 0)
      return 1;
    const isNumA = /^\d+$/.test(itemA);
    const isNumB = /^\d+$/.test(itemB);
    if (isNumA && isNumB) {
      const numA = Number(itemA);
      const numB = Number(itemB);
      if (numA !== numB)
        return numA > numB ? 1 : -1;
      continue;
    }
    if (isNumA && !isNumB)
      return -1;
    if (!isNumA && isNumB)
      return 1;
    if (itemA !== itemB)
      return itemA > itemB ? 1 : -1;
  }
  return 0;
}
function newerVersion(installed, latest) {
  const parsedInstalled = parseSemver(installed);
  const parsedLatest = parseSemver(latest);
  if (!parsedInstalled || !parsedLatest)
    return false;
  if (parsedLatest.major !== parsedInstalled.major)
    return parsedLatest.major > parsedInstalled.major;
  if (parsedLatest.minor !== parsedInstalled.minor)
    return parsedLatest.minor > parsedInstalled.minor;
  if (parsedLatest.patch !== parsedInstalled.patch)
    return parsedLatest.patch > parsedInstalled.patch;
  return comparePrerelease(parsedLatest.prerelease, parsedInstalled.prerelease) > 0;
}
async function npmLatestVersion(packageName) {
  const url = `https://registry.npmjs.org/${encodeURIComponent(packageName)}/latest`;
  try {
    const response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(5e3)
    });
    if (!response.ok)
      return void 0;
    const data = await response.json();
    return typeof data.version === "string" && data.version !== "" ? data.version : void 0;
  } catch {
    return void 0;
  }
}
async function profileBundleNames(runtime) {
  const directory = profileDirectory(runtime);
  const manifestPath = join(directory, "package.json");
  if (!existsSync(manifestPath))
    return [];
  try {
    const content = JSON.parse(await readFile(manifestPath, "utf8"));
    const bundles = content.dsh?.profile?.bundles;
    return Array.isArray(bundles) && bundles.every((b) => typeof b === "string") ? bundles : [];
  } catch {
    return [];
  }
}
async function declaredPluginNames(runtime) {
  const bundles = await profileBundleNames(runtime);
  const directory = profileDirectory(runtime);
  const manifestPath = join(directory, "package.json");
  if (!existsSync(manifestPath))
    return bundles;
  try {
    const content = JSON.parse(await readFile(manifestPath, "utf8"));
    const deps = content.dependencies;
    const names = deps !== null && typeof deps === "object" ? Object.keys(deps) : [];
    return [.../* @__PURE__ */ new Set([...bundles, ...names])];
  } catch {
    return bundles;
  }
}
async function installedPackageVersion(packageName, runtime) {
  const directory = profileDirectory(runtime);
  const candidate = join(directory, "node_modules", ...packageName.split("/"), "package.json");
  if (existsSync(candidate)) {
    try {
      const manifest = JSON.parse(await readFile(candidate, "utf8"));
      if (typeof manifest.version === "string" && manifest.version !== "")
        return manifest.version;
    } catch {
    }
  }
  return void 0;
}
async function dependencyStatuses(runtime = resolveDependencyRuntime()) {
  const bundles = await profileBundleNames(runtime);
  return Promise.all(MANAGED_DEPENDENCIES.map(async (item) => {
    const [installedVersion, latestVersion, totalDownloads] = await Promise.all([
      installedPackageVersion(item.packageName, runtime),
      npmLatestVersion(item.packageName),
      npmTotalDownloads(item.packageName)
    ]);
    const declared = isManagedPackageDeclared(item.packageName, bundles);
    const installed = isManagedPackageInstalled({ installedVersion, declared });
    const updateAvailable = installed && installedVersion !== void 0 && latestVersion !== void 0 ? newerVersion(installedVersion, latestVersion) : false;
    return {
      id: item.id,
      packageName: item.packageName,
      installed,
      version: installed ? installedVersion : void 0,
      latestVersion,
      totalDownloads,
      updateAvailable
    };
  }));
}
var progressState = {
  active: false,
  target: "",
  startedAt: 0,
  seconds: 0,
  lastLine: "",
  phase: null,
  done: 0,
  total: null,
  percent: null,
  currentPackage: null
};
function beginInstallProgress(target) {
  progressState.active = true;
  progressState.target = target;
  progressState.startedAt = Date.now();
  progressState.seconds = 0;
  progressState.lastLine = "";
  progressState.phase = "resolving";
  progressState.done = 0;
  progressState.total = null;
  progressState.percent = null;
  progressState.currentPackage = null;
}
function endInstallProgress() {
  progressState.active = false;
}
function installProgressSnapshot() {
  return {
    active: progressState.active,
    target: progressState.target,
    seconds: progressState.active && progressState.startedAt > 0 ? Math.max(0, Math.round((Date.now() - progressState.startedAt) / 1e3)) : 0,
    lastLine: progressState.lastLine,
    phase: progressState.phase,
    done: progressState.done,
    total: progressState.total,
    percent: progressState.percent,
    currentPackage: progressState.currentPackage
  };
}
function noteHostInstallState(event) {
  if (event === null || typeof event !== "object")
    return;
  const data = event;
  if (typeof data.phase === "string") {
    if (data.phase === "resolving" || data.phase === "downloading" || data.phase === "linking" || data.phase === "building") {
      progressState.phase = data.phase;
    }
  }
}
function noteInstallOutput(chunk) {
  if (chunk === "")
    return;
  const trimmed = chunk.trim();
  if (trimmed !== "")
    progressState.lastLine = trimmed.slice(0, 200);
}
var installing = false;
async function installDependency(id, runtime = resolveDependencyRuntime()) {
  if (installing)
    throw new Error("\u5DF2\u6709\u4F9D\u8D56\u5B89\u88C5\u6B63\u5728\u8FDB\u884C\uFF0C\u8BF7\u7B49\u5F85\u5B8C\u6210\u540E\u518D\u8BD5\u3002");
  installing = true;
  try {
    return await installDependenciesLocked([id], runtime);
  } finally {
    installing = false;
  }
}
function updatableDependencyIds(statuses) {
  return statuses.filter((status) => !status.installed || status.updateAvailable).map((status) => status.id);
}
async function updateAllDependencies(runtime = resolveDependencyRuntime()) {
  if (installing)
    throw new Error("\u5DF2\u6709\u4F9D\u8D56\u5B89\u88C5\u6B63\u5728\u8FDB\u884C\uFF0C\u8BF7\u7B49\u5F85\u5B8C\u6210\u540E\u518D\u8BD5\u3002");
  installing = true;
  try {
    const current = await dependencyStatuses(runtime);
    const ids = updatableDependencyIds(current);
    if (ids.length === 0)
      return { dependencies: current, application: "applied", updatedCount: 0, results: [] };
    return await installDependenciesLocked(ids, runtime);
  } finally {
    installing = false;
  }
}
async function installDependenciesLocked(ids, runtime) {
  if (typeof runtime.pluginManager?.installBundle !== "function") {
    throw new Error("DSH \u5BBF\u4E3B\u63D2\u4EF6\u7BA1\u7406\u670D\u52A1\u5C1A\u672A\u5C31\u7EEA\uFF0C\u8BF7\u91CD\u542F DSH \u540E\u91CD\u8BD5\u3002");
  }
  const dependencies = [...new Set(ids)].map((id) => {
    const dependency = managedDependency(id);
    if (dependency === void 0)
      throw new Error("\u4E0D\u652F\u6301\u5B89\u88C5\u8BE5\u4F9D\u8D56\u3002");
    return dependency;
  });
  const declared = await declaredPluginNames(runtime);
  if (declared.includes(SUITE_PACKAGE) && dependencies.some((dependency) => SUITE_MEMBER_PACKAGES.includes(dependency.packageName))) {
    throw new Error("\u65E7\u5957\u4EF6\u6210\u5458\u6682\u4E0D\u652F\u6301\u81EA\u52A8\u8FC1\u79FB\uFF0C\u8BF7\u901A\u8FC7\u5BBF\u4E3B\u63D2\u4EF6\u7BA1\u7406\u5668\u5904\u7406\u3002");
  }
  const requestedTargets = await Promise.all(dependencies.map(async (dependency) => {
    const latestVersion = await npmLatestVersion(dependency.packageName);
    if (latestVersion === void 0)
      throw new Error("\u65E0\u6CD5\u83B7\u53D6 npm \u6700\u65B0\u7248\u672C\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u6216 npm registry \u540E\u91CD\u8BD5\u3002");
    return { packageName: dependency.packageName, version: latestVersion };
  }));
  const requestedVersions = new Map(requestedTargets.map((target) => [target.packageName, target.version]));
  const targetPackages = directPackagesForInstall(requestedTargets.map((target) => target.packageName), declared);
  const targets = await Promise.all(targetPackages.map(async (packageName) => {
    const requestedVersion = requestedVersions.get(packageName);
    if (requestedVersion !== void 0)
      return { packageName, version: requestedVersion };
    const version = await installedPackageVersion(packageName, runtime) ?? await npmLatestVersion(packageName);
    if (version === void 0)
      throw new Error("\u65E0\u6CD5\u8BFB\u53D6\u6210\u5458\u7248\u672C\uFF0C\u8BF7\u68C0\u67E5 npm \u5B89\u88C5\u540E\u91CD\u8BD5\u3002");
    return { packageName, version };
  }));
  beginInstallProgress(targets.map((target) => `${target.packageName}@${target.version}`).join(", "));
  const results = [];
  try {
    for (const target of targets) {
      noteInstallOutput(`dsh: delegating ${target.packageName}@${target.version} to host pluginManager`);
      let raw;
      let restore;
      try {
        const installed = await installedPackageVersion(target.packageName, runtime);
        if (installed !== void 0 && declared.includes(target.packageName) && typeof runtime.pluginManager.updateBundle === "function") {
          const update = await runtime.pluginManager.updateBundle(target.packageName, target.version);
          raw = update !== null && typeof update === "object" ? update.result : void 0;
          restore = update !== null && typeof update === "object" ? update.restore : void 0;
        } else {
          raw = await runtime.pluginManager.installBundle(`${target.packageName}@${target.version}`);
        }
      } catch (caught) {
        results.push({
          packageName: target.packageName,
          application: "failed",
          changed: null,
          error: { message: caught instanceof Error ? caught.message : String(caught) }
        });
        break;
      }
      const change = raw !== null && typeof raw === "object" ? raw : void 0;
      const valid = change && typeof change.changed === "boolean" && ["applied", "restart-required", "overridden", "failed", "cancelled"].includes(String(change.application));
      const application2 = valid ? change.application : "failed";
      const restored = restore !== null && typeof restore === "object" ? restore : void 0;
      const validRestore = restored && typeof restored.changed === "boolean" && ["applied", "restart-required", "overridden", "failed", "cancelled"].includes(String(restored.application));
      let errorInfo;
      if (change !== void 0) {
        const errObj = change.error && typeof change.error === "object" ? change.error : void 0;
        const pkgResult = change.packageResult && typeof change.packageResult === "object" ? change.packageResult : void 0;
        const code = typeof errObj?.code === "string" ? errObj.code : typeof change.code === "string" ? change.code : void 0;
        const diagnostic = typeof errObj?.diagnostic === "string" ? errObj.diagnostic : typeof change.diagnostic === "string" ? change.diagnostic : void 0;
        const message = typeof errObj?.message === "string" ? errObj.message : typeof change.error === "string" ? change.error : void 0;
        const kind = typeof pkgResult?.kind === "string" ? pkgResult.kind : void 0;
        if (code !== void 0 || diagnostic !== void 0 || message !== void 0 || kind !== void 0) {
          errorInfo = {
            ...code !== void 0 ? { code } : {},
            ...diagnostic !== void 0 ? { diagnostic } : {},
            ...message !== void 0 ? { message } : {},
            ...kind !== void 0 ? { kind } : {}
          };
        }
      }
      results.push({
        packageName: target.packageName,
        application: application2,
        changed: valid ? change.changed : null,
        ...validRestore ? { restore: { application: restored.application, changed: restored.changed } } : {},
        ...application2 === "restart-required" && typeof change?.restartReason === "string" && ["no-hmr", "package-moved", "host-module", "unmanaged-plugin", "module-comparison"].includes(change.restartReason) ? { restartReason: change.restartReason } : {},
        ...errorInfo !== void 0 ? { error: errorInfo } : {}
      });
      if (application2 === "failed" || application2 === "cancelled")
        break;
    }
    const application = results.find((r) => r.application === "failed" || r.application === "cancelled")?.application ?? (results.some((r) => r.application === "overridden") ? "overridden" : results.some((r) => r.application === "restart-required") ? "restart-required" : "applied");
    return { dependencies: await dependencyStatuses(runtime), application, updatedCount: results.filter((r) => r.changed && r.application !== "failed" && r.application !== "cancelled").length, results };
  } finally {
    endInstallProgress();
  }
}

// lib/types/dependencies-route.js
var JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
function publicDependencyError(error) {
  const message = error instanceof Error ? error.message : "\u4F9D\u8D56\u7BA1\u7406\u6682\u4E0D\u53EF\u7528\u3002";
  if (/[A-Za-z]:[\\/]|\/(?:home|root|Users|var|tmp)\//.test(message))
    return "\u4F9D\u8D56\u7BA1\u7406\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u67E5\u770B\u670D\u52A1\u7AEF\u65E5\u5FD7\u3002";
  return message;
}
function authenticate(ctx, request, response) {
  const reject = (status, message) => {
    response.writeHead(status, JSON_HEADERS);
    response.end(JSON.stringify({ error: message }));
    return false;
  };
  try {
    const connection = ctx.get("connection");
    if (typeof connection?.requestRejection !== "function") {
      ctx.logger.warn("workspace-ui dependency REST authentication unavailable: no connection.requestRejection");
      return reject(503, "\u5BBF\u4E3B\u8BA4\u8BC1\u670D\u52A1\u6682\u4E0D\u53EF\u7528\u3002");
    }
    const rejection = connection.requestRejection(request);
    if (rejection !== void 0) {
      return reject(rejection, rejection === 401 ? "\u8BF7\u5148\u767B\u5F55 DSH\u3002" : "\u5DF2\u62D2\u7EDD\u4E0D\u53EF\u4FE1\u6216\u8DE8\u7AD9\u8BF7\u6C42\u3002");
    }
    return true;
  } catch (error) {
    const reason = error instanceof Error ? `${error.name}: ${error.message}` : typeof error;
    ctx.logger.warn("workspace-ui dependency REST authentication failed: %s", reason);
    return reject(503, "\u5BBF\u4E3B\u8BA4\u8BC1\u670D\u52A1\u6682\u4E0D\u53EF\u7528\u3002");
  }
}
function registerDependencyRoutes(ctx) {
  if (ctx.get("pluginManager") === void 0)
    return;
  const install = (host) => {
    const webServer = host.get("webServer");
    if (webServer === void 0 || typeof webServer.register !== "function")
      return;
    host.effect(() => {
      const dispose = webServer.register({
        kind: "exact",
        path: WORKSPACE_UI_API_ENDPOINTS.dependencies,
        handler: async (request, response) => {
          if (!authenticate(host, request, response))
            return;
          const url = new URL(request.url ?? "/", "http://localhost");
          try {
            if (request.method === "GET") {
              if (url.searchParams.get("action") === "progress") {
                response.writeHead(200, JSON_HEADERS);
                response.end(JSON.stringify({ progress: installProgressSnapshot() }));
                return;
              }
              const dependencies = await dependencyStatuses(resolveDependencyRuntime(host));
              response.writeHead(200, JSON_HEADERS);
              response.end(JSON.stringify({ dependencies }));
              return;
            }
            if (request.method === "POST") {
              const runtime = resolveDependencyRuntime(host);
              const result = url.searchParams.get("action") === "update-all" ? await updateAllDependencies(runtime) : await installDependency(url.searchParams.get("dependency"), runtime);
              const failed = result.application === "failed" || result.application === "cancelled";
              let failureMessage;
              if (failed) {
                if (result.application === "cancelled") {
                  failureMessage = "\u4F9D\u8D56\u5B89\u88C5\u5DF2\u53D6\u6D88\u3002";
                } else {
                  const failedItem = result.results.find((item) => item.application === "failed" || item.application === "cancelled");
                  const errKind = failedItem?.error?.kind;
                  const errCode = failedItem?.error?.code;
                  const errMsg = failedItem?.error?.message ?? failedItem?.error?.diagnostic;
                  if (errKind === "timeout" || errCode === "timeout" || /timeout|timed out/i.test(errMsg ?? "")) {
                    failureMessage = "\u63D2\u4EF6\u5B89\u88C5\u8D85\u65F6\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u91CD\u8BD5\u3002";
                  } else {
                    failureMessage = "\u4ECE npm \u5B89\u88C5\u6216\u66F4\u65B0\u4F9D\u8D56\u5931\u8D25\u3002\u8BF7\u68C0\u67E5\u7F51\u7EDC\u6216 npm registry \u540E\u91CD\u8BD5\u3002";
                  }
                }
              }
              const sanitizedResults = result.results.map((item) => ({
                ...item,
                ...item.error !== void 0 ? {
                  error: {
                    ...item.error,
                    ...item.error.message !== void 0 ? { message: publicDependencyError(new Error(item.error.message)) } : {},
                    ...item.error.diagnostic !== void 0 ? { diagnostic: publicDependencyError(new Error(item.error.diagnostic)) } : {}
                  }
                } : {}
              }));
              response.writeHead(failed ? 503 : 200, JSON_HEADERS);
              response.end(JSON.stringify({
                ...result,
                results: sanitizedResults,
                restartRequired: result.results.some((item) => item.application === "restart-required" || item.restore?.application === "restart-required"),
                autoReload: false,
                ...failed && failureMessage !== void 0 ? { error: publicDependencyError(new Error(failureMessage)) } : {}
              }));
              return;
            }
            response.writeHead(405);
            response.end();
          } catch (error) {
            host.logger.warn("workspace-ui dependencies endpoint failed: %s", error);
            response.writeHead(503, JSON_HEADERS);
            response.end(JSON.stringify({ error: publicDependencyError(error) }));
          }
        }
      });
      return () => {
        dispose?.();
      };
    }, "workspace-ui: dependency catalog");
    host.effect(() => {
      if (typeof host.on !== "function")
        return () => {
        };
      return host.on("plugin-manager/install-state", (event) => {
        noteHostInstallState(event);
      });
    }, "workspace-ui: plugin-manager install state");
  };
  if (ctx.get("webServer") !== void 0)
    install(ctx);
  else
    ctx.inject(["webServer"], install);
}

// lib/types/index.js
var ROUTE = "/api/workspace-ui/folders";
var PRIMARY_ROUTE = "/api/workspace-ui/primary";
var DIRECTORY_ROUTE = "/api/workspace-ui/directory";
var REROOT_ROUTE = "/api/workspace-ui/reroot";
var CONTEXT_NAME = "workspace-ui:folders";
var inject = ["connection"];
function dshHome() {
  const env = process.env.DSH_HOME;
  return env !== void 0 && env !== "" ? env : join2(homedir2(), ".dsh");
}
function layerPath() {
  return join2(dshHome(), "storages", "workspace-ui-folders.json");
}
async function readLayer() {
  try {
    return parseFolderLayer(await readFile2(layerPath(), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT")
      return emptyFolderLayer();
    throw error;
  }
}
function readLayerSync() {
  try {
    return parseFolderLayer(readFileSync(layerPath(), "utf8"));
  } catch {
    return emptyFolderLayer();
  }
}
async function writeLayer(layer) {
  const path = layerPath();
  await mkdir(join2(dshHome(), "storages"), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(layer)}
`, "utf8");
  await rename(temporary, path);
}
function registeredWorkspaces(ctx) {
  try {
    const registry = ctx.get("workspaceRegistry");
    return registry === void 0 ? [] : registry.list();
  } catch {
    return [];
  }
}
function errorCode(error) {
  const code = error?.code;
  return typeof code === "string" ? code : "";
}
function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}
function jsonResponse(body, status) {
  const headers = { "cache-control": "no-store" };
  return status === void 0 ? Response.json(body, { headers }) : Response.json(body, { status, headers });
}
async function directoryUsable(path) {
  try {
    return (await stat(path)).isDirectory();
  } catch (error) {
    const code = errorCode(error);
    return code !== "ENOENT" && code !== "ENOTDIR";
  }
}
async function promotePrimary(ctx, request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return { ok: false, error: "the request body is not JSON" };
    }
    if (typeof body !== "object" || body === null)
      return { ok: false, error: "the request body is not an object" };
    const { workspaceId, path } = body;
    if (typeof workspaceId !== "string" || workspaceId === "")
      return { ok: false, error: "a workspace id is required" };
    if (typeof path !== "string" || path === "")
      return { ok: false, error: "a directory is required" };
    let canonical;
    try {
      canonical = await realpath(path);
      if (!(await stat(canonical)).isDirectory())
        return { ok: false, error: `${path} is not a directory` };
    } catch (error) {
      return { ok: false, error: `the directory ${path} could not be used: ${messageOf(error)}` };
    }
    const registry = ctx.get("workspaceRegistry");
    if (registry === void 0)
      return { ok: false, error: "the host exposes no workspace registry" };
    if (typeof registry.get !== "function")
      return { ok: false, error: "the host exposes no workspace lookup" };
    const entity = registry.get(workspaceId);
    if (entity === void 0)
      return { ok: false, error: `unknown workspace ${workspaceId}` };
    if (typeof entity.path !== "string")
      return { ok: false, error: `the workspace ${workspaceId} reports no path` };
    let records;
    try {
      records = registry.list();
    } catch (error) {
      return { ok: false, error: `the workspace registry could not be listed: ${messageOf(error)}` };
    }
    const owned = records.find((record) => record.id === workspaceId);
    const sessionIds = owned?.sessionIds ?? [];
    if (sameDirectory(entity.path, canonical)) {
      const rerooted2 = await rerootMissingSessions(ctx, sessionIds, canonical);
      return {
        ok: true,
        path: canonical,
        changed: false,
        ...rerooted2 === void 0 ? {} : { rerooted: rerooted2 }
      };
    }
    const owner = records.find((record) => record.id !== workspaceId && typeof record.path === "string" && sameDirectory(record.path, canonical));
    if (owner !== void 0)
      return { ok: false, error: `${canonical} already belongs to workspace ${owner.id}` };
    if (typeof entity.mutate !== "function")
      return { ok: false, error: "the host workspace cannot be repathed" };
    await entity.mutate((record) => ({ ...record, path: canonical }));
    const rerooted = await rerootMissingSessions(ctx, sessionIds, canonical);
    return {
      ok: true,
      path: canonical,
      changed: true,
      ...rerooted === void 0 ? {} : { rerooted }
    };
  } catch (error) {
    return { ok: false, error: messageOf(error) };
  }
}
async function rerootMissingSessions(ctx, sessionIds, target) {
  try {
    const agents = ctx.get("agents");
    if (agents === void 0 || typeof agents.get !== "function")
      return void 0;
    const directories = ctx.get("workingDirectory");
    if (directories === void 0 || typeof directories.get !== "function" || typeof directories.set !== "function")
      return void 0;
    const rerooted = [];
    for (const sessionId of sessionIds) {
      try {
        const agent = agents.get(sessionId);
        if (agent === void 0 || agent.session === void 0)
          continue;
        const current = directories.get(agent.session);
        if (current === void 0 || current === "" || await directoryUsable(current))
          continue;
        await directories.set(agent, target);
        rerooted.push({ sessionId, ok: true });
      } catch (error) {
        rerooted.push({ sessionId, ok: false, error: messageOf(error) });
      }
    }
    return rerooted;
  } catch {
    return void 0;
  }
}
async function checkDirectory(request) {
  try {
    const path = new URL(request.url).searchParams.get("path");
    if (path === null || path === "")
      return { ok: false, error: "a directory is required" };
    return { ok: true, exists: await directoryUsable(path) };
  } catch (error) {
    return { ok: false, error: messageOf(error) };
  }
}
async function rerootSession(ctx, request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return { ok: false, reason: "the request body is not JSON" };
    }
    if (typeof body !== "object" || body === null) {
      return { ok: false, reason: "the request body is not an object" };
    }
    const sessionId = body.sessionId;
    if (typeof sessionId !== "string" || sessionId === "") {
      return { ok: false, reason: "a session id is required" };
    }
    const controllers = ctx.get("sessionController");
    if (controllers === void 0 || typeof controllers.resolveAgent !== "function") {
      return { ok: false, reason: "the host exposes no session resolution" };
    }
    const directories = ctx.get("workingDirectory");
    if (directories === void 0 || typeof directories.get !== "function" || typeof directories.set !== "function") {
      return { ok: false, reason: "the host exposes no working directory" };
    }
    const resolved = await controllers.resolveAgent(sessionId);
    const agent = resolved?.agent;
    if (agent === void 0) {
      const failure = resolved?.error?.message;
      return failure === void 0 || failure === "" ? { ok: false, reason: "session-not-resolvable" } : { ok: false, reason: "session-not-resolvable", error: failure };
    }
    const session = agent.session ?? { id: sessionId };
    const current = directories.get(session);
    if (current !== void 0 && current !== "" && await directoryUsable(current)) {
      return { ok: true, changed: false };
    }
    const layer = readLayerSync();
    const workspace = selectWorkspace(layer, registeredWorkspaces(ctx), session);
    if (workspace === void 0)
      return { ok: false, reason: "unknown-workspace" };
    const primary = effectivePrimary(layer, workspace);
    if (primary === "" || !await directoryUsable(primary)) {
      return { ok: false, reason: "primary-missing", path: primary };
    }
    await directories.set(agent, primary);
    return { ok: true, changed: true, path: primary };
  } catch (error) {
    return { ok: false, reason: "reroot-failed", error: messageOf(error) };
  }
}
function apply(ctx) {
  registerDependencyRoutes(ctx);
  ctx.connection.fetch.register({
    path: ROUTE,
    methods: ["GET", "POST"],
    requestBody: "buffered",
    fetch: async (request) => {
      try {
        if (request.method === "GET")
          return Response.json(await readLayer(), { headers: { "cache-control": "no-store" } });
        const layer = parseFolderLayer(await request.text());
        await writeLayer(layer);
        return Response.json(layer, { headers: { "cache-control": "no-store" } });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return Response.json({ error: message }, { status: 500, headers: { "cache-control": "no-store" } });
      }
    }
  });
  ctx.connection.fetch.register({
    path: PRIMARY_ROUTE,
    methods: ["POST"],
    requestBody: "buffered",
    fetch: async (request) => {
      const result = await promotePrimary(ctx, request);
      return result.ok ? jsonResponse(result) : jsonResponse(result, 500);
    }
  });
  ctx.connection.fetch.register({
    path: DIRECTORY_ROUTE,
    methods: ["GET"],
    requestBody: "buffered",
    fetch: async (request) => {
      const result = await checkDirectory(request);
      return result.ok ? jsonResponse(result) : jsonResponse(result, 500);
    }
  });
  ctx.connection.fetch.register({
    path: REROOT_ROUTE,
    methods: ["POST"],
    requestBody: "buffered",
    fetch: async (request) => {
      const result = await rerootSession(ctx, request);
      return result.ok ? jsonResponse(result) : jsonResponse(result, 500);
    }
  });
  ctx.inject(["systemPrompt"], (scope) => {
    scope.systemPrompt.context({
      name: CONTEXT_NAME,
      order: scope.systemPrompt.getContextOrder("SANDBOX_POLICY") + 1,
      text: (context) => sourceFoldersContext(readLayerSync(), registeredWorkspaces(ctx), context.agent?.session ?? {}),
      // Folder paths are literal text: a `{{` inside one must not read as a prompt variable.
      interpolate: false
    });
  });
}
export {
  apply,
  inject
};
//# sourceMappingURL=index.js.map
