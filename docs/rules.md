# Rules — Coding Conventions & AI Boundaries

## AI Agents Used
- Cursor / Antigravity / Blackbox for implementation
- Claude for planning, prompts, architecture decisions, debugging strategy

## What AI agents SHOULD do

- Follow the folder structure in `architecture.md` exactly — do not restructure without updating that file first
-Read plan.md and and prd.md so you know what we are going to do.
- Write TypeScript, not plain JS, for all `src/` files
- Use Tailwind utility classes only — no separate CSS files per component
- Reference `supabase/schema.sql` as the single source of truth for DB shape — never invent columns
- Update `memory.md` after completing a task (what was done, which file)

## What AI agents should AVOID
- Do NOT install Redux, MobX, or other heavy state libraries — Context/Zustand only
- Do NOT create a custom Express/Node backend — all data access goes through Supabase SDK directly from the renderer
- Do NOT store raw/uncompressed images — always run through `lib/imageCompress.ts` before upload
- Do NOT hardcode Supabase keys in committed files — use `.env` (already gitignored)
- Do NOT use `localStorage`/`sessionStorage` for anything beyond UI preferences (theme, last tab) — student data must live in Supabase, not local browser storage
- Do NOT skip error handling on Supabase calls — every `.from().select()/insert()/update()` needs a try/catch with a user-visible error state, not a silent console.log

## Error Handling Pattern (use consistently)
```ts
try {
  const { data, error } = await supabase.from('students').insert(payload);
  if (error) throw error;
  // success path
} catch (err) {
  // show toast/inline error to user — never fail silently
  console.error('[NewAdmission]', err);
  setError('Could not save student. Check connection and try again.');
}
```

## Naming Conventions
- Components: PascalCase (`StudentList.tsx`)
- Hooks: camelCase prefixed `use` (`useStudents.ts`)
- DB columns: snake_case (matches Postgres convention)
- TS types mirror DB schema names in PascalCase (`Student`, `Payment`, `Batch`)

## Commit/Task Discipline
- One feature per commit/task where possible
- After finishing a page or feature, update `plan.md` (mark done) and `memory.md` (log entry)
- If an agent gets stuck or makes an assumption not covered in these docs, flag it in `memory.md` under an "Open Questions" section rather than guessing silently
 