# MOE Angular starter

A standalone Angular CLI application with an empty home page inside a navigation
layout, plus the reusable MOE UI, validation, theme, and HTTP core. There is
no Nx workspace, remote application, sample business feature, or authentication.

## Start a new project

1. Copy this folder without `node_modules`, `.angular`, `dist`, or `.git`.
   A new copy is independent; changes do not propagate between projects.
2. Use Node.js `^22.22.3`, `^24.15.0`, or `^26.0.0` and npm. The versions are
   also recorded in `package.json`.
3. Run `npm ci`, then `npm start` and open `http://localhost:4200/`.
4. Rename `moe-angular-starter` in `package.json` and `angular.json` (including
   the serve build targets), then run `npm install --package-lock-only` to update
   the lockfile for the new project.
5. Set the development and production `apiBaseUrl` in `src/app/environments/`.
   The initial `/api` is a relative placeholder; the starter sends no requests.
   Configure a development proxy if your backend is on a different origin.
6. Replace `src/app/pages/home-page/home-page.ts` and add routes in
   `src/app/app.routes.ts`. The browser title is in `src/index.html`.

Use `npm run build` for a production build and `npm test -- --watch=false` for
the unit suite. `npm start -- --host 127.0.0.1` limits the dev server to localhost.
The lockfile is provided for reproducible installs; do not copy installed
dependencies, caches, build output, or credentials into a new project.

## Reusable code

These are TypeScript path aliases to source code included in this project, not
published npm packages. They work with Angular CLI and do not require Nx.

| Import | Contents |
| --- | --- |
| `@moe/shared/ui` | All public UI controls, directives, the money pipe, and toast APIs |
| `@moe/shared/ui/actions` | Button and action menu |
| `@moe/shared/ui/forms` | Form controls and select types |
| `@moe/shared/ui/overlays` | Dialog and tooltip |
| `@moe/shared/ui/navigation` | Breadcrumb |
| `@moe/shared/ui/motion` | Reveal and count-up directives |
| `@moe/shared/ui/feedback` | Toast APIs |
| `@moe/shared/validation` | `AppValidators`, messages, error service, and field error |
| `@moe/shared/theme` | `ThemeService` and theme types |
| `@moe/core` | HTTP client, base token, interceptor, and error state |

For example, a standalone component can import the controls it needs:

```ts
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MoeInput, MoeDropdown, type MoeDropdownItem } from '@moe/shared/ui/forms';
import { AppValidators, ValidationErrorMessageService } from '@moe/shared/validation';

const name = new FormControl('', [Validators.required, AppValidators.notBlank()]);
const choices: readonly MoeDropdownItem[] = [
  { id: 'one', label: 'خيار', value: 'one' },
];
```

Add the standalone components and `ReactiveFormsModule` to the consuming
component's `imports`; bind validation errors using the shared error service or
the control's supported error inputs. See `ENTERPRISE_UI_UX_GUIDE.md` and the
component sources for their actual APIs.

The dropdown uses `[items]` for flat or nested choices and `[groups]` for
groups. Every item has a unique `id`; leaves have `value`, while parents have
nonempty `children`. Its `selectionChange` emits `{ value, item }`. This differs
from the older `[options]`/`MoeDropdownOption` API. Groups use `{ label, items }`.
The dropdown supports keyboard navigation, search, and RTL/LTR direction.

```ts
const nestedChoices: readonly MoeDropdownItem[] = [
  { id: 'group', label: 'مجموعة', children: [
    { id: 'choice', label: 'خيار', value: 'choice' },
  ] },
];
```

The action menu is available through `MoeActionMenu` and `MoeActionMenuItem`;
the existing money-format pipe is named `moneyFormat`.

## Navigation layout

The home route uses `LayoutComponent` in `src/app/app.routes.ts`, so the
header, sidebar, and footer appear around an initially empty content area. Add
new page routes to the layout's `children` to display them in that area.

Add real destinations and their registered icons to `sidebarItems` and
`provideIcons` in `src/app/layout/sidebar/sidebar.ts`. The layout supports a
collapsed desktop rail and a mobile drawer. The ministry logos and footer are
provided as defaults and can be replaced for a new application.

## Theme and guidance

The root starts the theme service. Light is the initial default; `setMode()`
supports `light`, `dark`, and `system` and remembers a selection in local
storage under `moe-starter-theme-mode`. Change the storage key for a new
application if it shares an origin with another copy. The document defaults to
Arabic and RTL; no translation system is installed.

Global styling and source discovery are configured in `angular.json` and
`public/assets/styles.css`. The theme CSS and Qomra fonts live in
`public/assets/`.
