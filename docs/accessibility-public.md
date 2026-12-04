# Public site accessibility and privacy sweep

Target: WCAG 2.2 Level AA as a voluntary benchmark for this private author website.

## Implemented
- Skip link to the main content on public pages.
- Consistent main landmarks and New Zealand English language metadata.
- Strong visible keyboard focus states.
- Reduced-motion support.
- Minimum practical control sizing for primary interactive controls.
- More descriptive accessible names for cart quantity, remove and add-to-cart controls.
- Localised live regions so dynamic updates do not cause entire page regions to be re-announced.
- Privacy statement and accessibility statement added to the public footer and production build.
- Aotearoa New Zealand wording used where it naturally describes the author/business, without decorative or unsupported cultural claims.

## Manual checks still required before claiming conformance
- Full keyboard-only pass in a browser at desktop and mobile widths.
- Screen-reader pass with at least one commonly used screen reader/browser combination.
- 200% and 400% zoom/reflow checks.
- Colour-contrast verification against rendered states, including hover/focus/disabled states.
- Test all validation and error states when live checkout is introduced.
- Re-audit third-party payment UI when Stripe is connected.

## Privacy release gate
Before live checkout collects customer information:
- publish a working privacy contact channel and the required collecting/holding agency contact details;
- update the privacy statement with the exact customer information collected, purposes, recipients, retention and payment provider details;
- confirm any overseas processing/disclosure obligations;
- add the collection notice at or before the point information is collected;
- review breach-response and access/correction procedures.
