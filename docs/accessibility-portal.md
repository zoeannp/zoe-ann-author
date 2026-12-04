# Admin portal accessibility sweep

Target: WCAG 2.2 Level AA as the working benchmark.

## Implemented
- Corrected the portal landmark structure so navigation is outside the main content landmark.
- Added a skip link and a focusable main content target.
- Promoted the active view title to the page-level heading and update the document title on route changes.
- Move keyboard focus to the newly selected view when navigation is activated from the portal navigation.
- Improved edit-button accessible names so repeated controls identify their book/release.
- Added dialog labelling/descriptions.
- Added visible focus styles, reduced-motion support and practical minimum control heights.
- Added table column-header scope to business and finance tables.
- Corrected New Zealand English language metadata on dashboard and login.
- Improved top-level heading hierarchy in the dashboard and analytics view.

## Manual checks still required
- Full keyboard-only pass through every sidebar route, modal and form.
- Screen-reader pass, especially dynamic report tables and Firestore status messages.
- 200% and 400% zoom/reflow checks.
- Colour contrast verification for sidebar text, muted text and all control states.
- Validation/error-state checks across inventory, orders, customers, finance and settings.
- Mobile portal navigation review; the current sidebar remains intentionally simple and may warrant a collapsible pattern later.
