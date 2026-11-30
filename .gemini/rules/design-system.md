# Permanent Design System Lock — SPV V3

This workspace follows the **Creative Marketing SPV v3 Design System** as the absolute Single Source of Truth.
See `AGENTS.md` and `docs/design-system/spv-v3.md` for complete token specifications and component registry.

## Strict Rules for Antigravity:
1. **No Redesign**: The visual exploration phase is officially completed and approved by the owner. Do not create new visual concepts, alternative layouts, or reinvent components.
2. **Component Reuse**: Always reuse components from `@/components/spv3/*` and `@/components/ui/*`.
3. **Visual Identity**: Use the owner-selected Turkish Blue (`#13C4E9`, Phase 08B pending final visual approval), centralized tokens in `src/components/spv3/theme.css`, Recharts, Motion, and Lucide Icons.
4. **Theme & Responsiveness**: Support both light mode (`data-spv3="light"`) and dark mode (`data-spv3="dark"`). Maintain responsiveness across desktop (1920px, 1440px, 1280px) and mobile viewports (360px, 390px, 430px).
5. **No Dangerous Git Operations**: Never run `git reset --hard` and never merge into `main` without explicit owner approval.
6. **Business Logic Preservation**: Never alter KPI formulas, database schemas, or RLS policies when working on UI tasks.
