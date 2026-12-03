# Architecture

## Data flow

```
 configuration (JSON)
        │
        ▼
 validators/configurationValidator ──► normalized configuration         (shape + option values only)
        │
        ▼
 resolver/dependencyResolver ◄── catalogue/moduleRegistry               (transitive deps, order, explanations)
        │        └── resolver/cycleDetector                             (cycles reachable from the selection)
        ▼
 resolver/conflictValidator.validateCombination                         (conflicts, options for unused modules)
        │
        ▼
 renderer/contextBuilder ──► template context (EJS variables)
        │
        ▼
 zip/workspaceManager.createWorkspace ──► <tmp>/ws-XXXX/project
        │
        ▼
 assembler/fileAssembler
   1. plan + conflict detection (nothing written on conflict)
   2. renderer/templateEngine: base + resolved modules only
   3. assembler/routeMerger  → server/routes/index.js, client/src/config/routes.js
   4. assembler/navMerger    → client/src/config/navigation.js
   5. .env.example
   6. assembler/dependencyMerger → package.json
        │
        ▼
 { projectDir, workspaceDir, metadata }  ──►  zip/zipGenerator (generateZip | streamZip) ──► cleanup
```

## Modules

| Module | Responsibility | Depends on |
|---|---|---|
| `catalogue/moduleRegistry` | **only** place with module metadata; frozen at load; validated by the schema | `moduleSchema` |
| `catalogue/moduleSchema` | validates one module definition | utils |
| `resolver/cycleDetector` | DFS with visiting/done states; works on any registry | utils |
| `resolver/dependencyResolver` | validates IDs, DFS post-order (dependency-first), BFS for explanations | registry, cycleDetector |
| `resolver/conflictValidator` | registry checks, option checks, combination checks | schema, cycleDetector |
| `validators/configurationValidator` | configuration shape; **no** dependency logic | conflictValidator (option checks only) |
| `renderer/contextBuilder` | one shared context for all templates | registry |
| `renderer/templateEngine` | list/render/copy files, traversal and overwrite protection | EJS, pathSafety |
| `assembler/*` | build the project, merge routes/navigation/dependencies | templateEngine |
| `zip/workspaceManager` | unique temp workspaces and safe cleanup | config |
| `zip/zipGenerator` | Archiver, file + stream output | workspaceManager (cleanup only) |
| `index.js` | public API and orchestration | everything above |

Nothing in the generator imports Express or Mongoose. Generated code may use them; the generator never does.

## Key design decisions

**Registry = single source of truth.** Templates carry no metadata files, so routes, navigation,
dependencies and env keys cannot drift apart. Adding a module means one registry entry plus one template folder.

**Resolution is separate from validation.** `validateConfiguration` checks the user's input only.
`resolveDependencies` adds modules. `validateCombination` checks the *result* (for example options given
for a module that is not in the project). This keeps each step testable alone.

**Dependency ordering and explanations.**
The order is a depth-first post-order traversal, so a module is always emitted after its dependencies and
in a stable order. Explanations use a separate breadth-first pass starting at the selected modules: the module
that first reaches a dependency is its `requiredBy`, so each auto-added module is explained exactly once and
`chain` shows the full path (`payments -> orders -> cart -> products`). `alsoRequiredBy` lists other users.

**Cycle detection** is a depth-first search that colours nodes *visiting* / *done*. Reaching a *visiting*
node means a cycle; the path comes from the current stack. Each module is expanded once, so it terminates
for self-references and large graphs. The resolver checks only the part of the graph reachable from the
selection, so a broken module elsewhere cannot block unrelated selections. (The DFS reports one cycle per back
edge, which is enough to fix the registry; it does not enumerate every possible cycle.)

**Plan first, write second.** `fileAssembler.planProject` lists all output files and reports conflicts
(same path, same path in different letter case, module shipping a generated file) before the first byte
is written.

**Failures are values.** Public functions return `{ success, errors }`. Only the ZIP functions reject.
`generateProject` removes its workspace automatically when it fails.

## Safety rules

| Risk | Protection |
|---|---|
| Path traversal | every output path goes through `safeJoin` (rejects `..`, absolute paths, null bytes); registry paths are validated by the schema |
| Overwriting files | files are opened with exclusive flags (`wx` / `COPYFILE_EXCL`) unless `overwrite: true` |
| Symlinks in templates | skipped, never followed |
| Deleting the wrong folder | `WorkspaceManager.cleanup` only deletes folders inside its root that it tracks or that contain its marker file; never the root |
| Workspace collisions | `fs.mkdtemp` generates unique names; the marker file lives outside `project/` so it is not zipped |
| Corrupt ZIP | the ZIP is written to a `.partial` file and renamed after the output stream **closed**; failures remove it |
| ZIP inside its own source | rejected |
| Prototype pollution | registries are null-prototype maps; IDs are checked with `hasOwnProperty` |
| Registry mutation | the registry is deep-frozen; `getModules()` returns copies |

## Extending

* **New module**: add an entry to `moduleRegistry.js`, add `templates/<root>/modules/<id>/`.
* **Different template set**: set `TEMPLATES_ROOT` or pass `templatesRoot` to `generateProject`.
* **Custom registry (tests/experiments)**: pass `{ registry }` to `resolveDependencies` / `generateProject`.
* **Module-specific rules**: `conflictsWith: ["id"]` and `conflictingOptions: [{ when: { provider: "x" }, forbids: { mode: ["live"] }, message }]`.

## Known limits

* One root `package.json` per generated project (no separate client/server packages yet).
* Output file names cannot contain EJS expressions; only file contents are rendered.
* The generated route/navigation files use CommonJS for the server and ES modules for the client.
