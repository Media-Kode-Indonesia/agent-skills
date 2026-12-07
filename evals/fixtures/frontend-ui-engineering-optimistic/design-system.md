# Design system: Tasks web app

- React 18 with TypeScript. Styling uses the BEM classes and CSS variables in
  `src/styles.css`. Don't add a styling dependency, inline styles, or new colors.
- Reuse these components before writing new ones:
  - `Checkbox` (`src/components/Checkbox.tsx`): a native checkbox with a
    required `label`. `hideLabel` keeps the label for screen readers only.
  - `Button` (`src/components/Button.tsx`): `variant` is `primary` or `secondary`.
  - `Skeleton` (`src/components/Skeleton.tsx`): placeholder rows while content loads.
  - `useToast()` (`src/components/Toast.tsx`): `toast.error(message)` and
    `toast.success(message)`. Toasts render in the app-level live region, so
    screen readers announce them.
- Server data is held in component state with `useState` and `useEffect`. There
  is no data-fetching library.
- Copy is sentence case and names the thing it refers to, for example
  `Couldn't mark "Draft brief" as done`. No exclamation marks.
