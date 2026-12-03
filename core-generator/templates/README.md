# templates/

| Folder | Purpose |
|---|---|
| `base/template-contract.md` | **The contract for Member 2.** Read this first. |
| `fixtures/` | Tiny demonstration templates (base + eight modules) used by the tests and the example. |

The generator reads templates from `TEMPLATES_ROOT` (default `./templates/fixtures`).
Real MERN templates should live in a sibling folder such as `templates/mern/` with the same layout
(`base/` and `modules/<id>/`); then set `TEMPLATES_ROOT=./templates/mern` in `.env`.

The fixtures are deliberately small. They are **not** a MERN application.
