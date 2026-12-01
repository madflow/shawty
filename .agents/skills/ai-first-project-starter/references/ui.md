# UI and shared components

**Use:** Every web project. **Boundary:** Shared primitives and tokens belong in `@repo/ui`; product features and app-specific styling belong in `apps/web`. Do not invent branding, dark mode, or sample pages.

## Procedure

1. Configure stable Tailwind and selective shadcn/ui primitives. Put tokens, shared CSS and primitives in `packages/ui`; export the CSS and reusable component paths. Use compatible React peers. Configure shadcn destinations/aliases and Tailwind source scanning for shared code; import the public CSS in web.
2. Respect an existing design system. Establish hierarchy with size, weight and contrast before using color; use a constrained spacing/type scale and neutral colors with semantic accents. These principles are paraphrased from the reviewed [Refactoring UI skill](https://raw.githubusercontent.com/wondelai/skills/refs/heads/main/refactoring-ui/SKILL.md); do not install it. If attribution cannot be reverified, disclose it and don't attribute unsupported guidance.
3. Design for small screens and relevant states, use semantic controls, localized accessible labels, visible focus, sufficient contrast, and keyboard operability. Keep product-specific state and composition in web. Document component paths and focused tests in the component card.

**Failure and verification:** Check compiled shared styles in production, semantic roles/names, tab order, focus, contrast and narrow layouts. If shared classes are absent, check CSS import and source scanning, not broad safelists or app-to-package deep imports. Verify meaningful states rather than only the happy path.

**Official sources:** [Tailwind source detection](https://tailwindcss.com/docs/detecting-classes-in-source-files), [shadcn/ui monorepo](https://ui.shadcn.com/docs/monorepo), [WCAG](https://www.w3.org/TR/WCAG22/).
