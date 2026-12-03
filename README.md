# GYMCORE

GYMCORE is a frontend-only gym management demonstration for a small gym in the Philippines. It includes a member directory, live membership periods, manual payments, attendance, expenses, reports, notifications, and local data management.

## Run locally

Requires Node.js 22.13 or newer and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. The gym website opens first. Use **Staff sign-in** in the footer to reach the admin workspace. The demo username is `admin` and the password is `admin123`. The sign-in and route gate are demonstration features. Anyone with browser access can inspect or edit the underlying records. Use fictional data and avoid entering real passwords, sensitive identity information, or payment credentials.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run test` | Run the Vitest workflow tests |
| `npm run lint` | Run ESLint |
| `npm run build` | Build the static application in `dist/` |
| `npm run preview` | Serve the production build locally |

The production build can be served by a static file server. Hash-based routes allow direct navigation to profiles without server rewrites. Fonts and UI assets are bundled locally. The application makes no external service requests for core workflows. Opening or reloading the site requires access to its static files.

## Gym website and member lookup

Visitors can open Home, About Us, Memberships, Contact, and My Membership. Staff can update the gym name, introduction, opening hours, address, email, and phone in **Settings → Gym information**. Active membership plans appear on the public Memberships page.

**My Membership** uses a member code and registered phone number to display access status, dates, payment balance, and the most recent check-in from the current browser. **Try demo member** opens a fictional sample when demo data is available. Lookup is for demonstrations. It provides no secure member authentication or syncing across devices. A public launch with actual member records would require authenticated accounts and a shared backend.

## Staff workflows

- Register members with or without a plan and use each profile to review payments, periods, visits, and notes. Archiving retains related records.
- Configure plan prices and durations. Create renewals as new periods, settle balances, correct or reverse recorded payments, and print payment acknowledgments.
- Check members in and out. An ineligible check-in requires a recorded override reason.
- Record, edit, and void expenses. Review date-filtered reports, print summaries, and export CSV files.
- Use in-app notices for expiring, expired, upcoming, and unpaid memberships. Notices are generated when the signed-in app is open, including missed expiration milestones after reopening.
- Change the gym profile, timezone, appearance, defaults, and warning threshold in Settings.

## Membership and payment rules

- Asia/Manila is the default timezone. The application uses the device clock, so its accuracy depends on the device time setting. The timestamp at the end of a period is exclusive.
- Monthly plans advance by calendar month and clamp dates such as January 31 to the last day of the target month. The gym’s configured timezone controls calendar arithmetic. Weekly, quarterly, and annual durations are also supported.
- Early renewals default to the end of the last non-cancelled period. Late renewals default to the current time. Overlapping non-cancelled periods are rejected.
- Active membership requires full payment. A fully paid future period is upcoming. A fully paid current period is expiring soon within the warning window. Unpaid and partially paid periods are pending payment until expiration. Cancelled periods retain their history.
- Fees, discounts, payments, and expenses use integer centavos. Changing a plan price preserves previously recorded fees. Settling a balance preserves the recorded start and end. An admin can explicitly reschedule an unpaid or partially paid period before settlement.
- Payments are manual records in PHP. Overpayments and duplicate payment references on the same period and method are rejected. Corrections create a reversal and a replacement entry in one save. Reversals affect the cash total on the date they are recorded.
- Net cash collections are recorded payments less reversals and operating expenses. The application does not calculate accounting profit or issue official tax invoices.

## Local data, backup, and restore

On first launch, the browser seeds 50 fictional members, three plans, and payments, expenses, and visits dated relative to that launch. The app saves a single schema-versioned snapshot in localStorage under `gymcore.state.v1`. The storage layer validates structure and record relationships before a single write. It checks for stale state before committing and listens for changes from other tabs.

1. In **Settings → Data management**, choose **Export all data as JSON** and keep the downloaded file.
2. To restore it, choose **Import data from JSON**, select the file, and confirm replacement. The app validates the backup first and downloads a copy of the existing records before replacing them.
3. **Reset demonstration data** reseeds fictional records. **Clear all application data** starts an empty workspace. Both prompt for confirmation and generate a backup first.
4. If the snapshot is unreadable, Settings offers a download of the raw stored data and a way to restore or reset it.

Records persist across refreshes and browser restarts on the same origin and profile. Different browsers, origins, or private sessions have independent storage. Clearing browser data removes that browser’s copy. Back up regularly. This version is intended for a single device and operator. The cross-tab check detects common stale edits, but localStorage provides no transactional lock between separate tabs.

Historical reports evaluate membership dates, cancellation timestamps, and payment/reversal activity at the report cutoff. Editing a record in place, including explicit membership date adjustments, updates the stored record used by historical reports. This version has no full audit log for those edits.

## Architecture and backend migration

- `src/domain.js` contains independent time, membership, payment, attendance, and cash calculations.
- `src/storage.js` defines the versioned schema, seed records, snapshot transactions, and backup/export helpers.
- `src/context.jsx` provides the snapshot, real-time clock, theme, and demo session.
- `src/forms.jsx` contains validated workflows. The route modules render persisted or derived data, and `src/ui.jsx` holds shared components.
- `tests/workflows.test.js` covers record creation and editing, calendar boundaries, renewals, payments, attendance, cash reporting, conflict detection, and JSON round trips.

A future backend can replace the snapshot adapter with API calls and move the same business rules into server-side validation. Use database transactions for renewals and corrections, database constraints for period overlap and record IDs, server-authoritative time, real authentication, role-based authorization, and an audit log. Migrate versioned JSON backups through a validated import.

## Image credit

The sign-in and overview pages use a locally bundled [gym interior photo from Unsplash](https://images.unsplash.com/photo-1534438327276-14e5300c3a48). The image illustrates the workspace design.

## Homepage and About Us content

In **Settings → Website content**, staff can add the actual equipment list, one featured event, an approved member quote, member milestones, and management information. Dated events stop appearing after their scheduled day in the gym's timezone. **Gym information** supplies the location and opening hours. These edits use the existing browser-local storage and travel with exported JSON backups.

The equipment showcase uses an [illustrative training photo from Unsplash](https://images.unsplash.com/photo-1517836357463-d25dfeac3438).

When staff have not entered an event or approved quote, Home shows clearly labeled sample events and fictional reviews with illustrative portraits. The equipment cards provide a sample guide alongside the actual inventory when it has been entered in Settings.

Additional illustrative photography from Unsplash: [cardio equipment](https://images.unsplash.com/photo-1571902943202-507ec2618e8f), [strength machines](https://images.unsplash.com/photo-1540497077202-7c8a3999166f), and [sample](https://images.unsplash.com/photo-1534528741775-53994a69daeb) [review](https://images.unsplash.com/photo-1500648767791-00dcc994a43e) [portraits](https://images.unsplash.com/photo-1531123897727-8f129e1688ce).
