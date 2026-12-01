# Accessible visualization

**Use:** A real task needs a chart. **Boundary:** No sample dashboard, Python dependency, or shared interpretation of feature data.

## Procedure

1. Put reusable Recharts/shadcn chart primitives in `packages/visualization`, using shared UI tokens and compatible React peers. Feature code owns data, units, format and interpretation.
2. Provide an accessible title, summary and equivalent access to the data (e.g. a table). Don't rely only on color. Verify narrow layouts, keyboard behavior, and relevant empty and error states. Localize labels and display formats.
3. Write the charts card with actual primitive and feature paths, focused tests and root gates.

**Failure and verification:** If the chart library can't express required keyboard or non-visual access, provide an equivalent semantic view rather than hiding information. Test a real primitive with deterministic data; don't ship validation charts.

**Official sources:** [Recharts](https://recharts.github.io/), [shadcn chart](https://ui.shadcn.com/docs/components/chart), [WAI complex images](https://www.w3.org/WAI/tutorials/images/complex/).
