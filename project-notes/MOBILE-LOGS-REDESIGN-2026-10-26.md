# Approved student Logs redesign

Reference: PATHWAY-master/New UI/file_000000009524821189170d3b7ce17a48.png. Local browser UI only; no deployment, APK, paid Claude call or official manuscript change.

Changes: supplied writing-pose header; shared soft blue/white vector washes; larger hours and precise progress fill; calendar/shift styling; blue punch buttons with white text; attendance/journal icon blocks; existing read destinations for progress, attendance history and logbook. History/date filtering, punch endpoints, placement eligibility, refresh and save/disable state logic retained. Shared dashboard navigation remains unchanged. Below370px the character shrinks; bottom88px clears the message button.

Home's existing vector artwork was extracted without redesign into components/StudentSurface.js for both screens. Home remains covered by its existing component checks.

## Character preparation

The original eight-pose sheet has an opaque baked checkerboard. Built-in image_gen was used to prepare the owner's bottom-left writing pose as a transparent cutout, saved to PATHWAY-master/assets/pathway-guide-writing.png. This is an image edit, not a byte-identical crop; the output was visually inspected for the supplied identity, navy hoodie, glasses, pen, notebook and PATHWAY emblem. No additional mascot was introduced. Original sheet retained.

Prompt: “Edit target is the supplied character sheet. Extract ONLY the bottom-left character, the boy with glasses in navy PATHWAY hoodie writing with a pen in a notebook. Keep that existing character's identity, face, hair, glasses, exact pose, clothes, PATHWAY emblem, pen and notebook. Remove every other pose and all baked gray/white checkerboard background. Single isolated transparent cutout, tightly framed with a little transparent margin. No new character, no redesign, no added elements, no background, no text. This is asset preparation for the owner's existing app, not a new illustration.”

## Verification

Seven checks pass (3Home,4Logs) against compiled real JSX with synthetic state/view/service stubs. Logs checks cover unchanged time-in/time-out routes, eligibility/saving disabled states, no punches for completed/past days, calendar callbacks, three read destinations and exact progress fraction. No actual attendance was submitted. The first check run exposed a missing formatter stub in the harness; fixed the stub without changing app behavior.

Browser tool remains disabled, so live rendering, pixel fidelity, keyboard/screen-reader operation and device behavior are not verified by these checks. Review the running local app at localhost:8083 → Logs. Previous APK results do not certify these changed source bytes. Backups: output/release/logs-ui-before. Results: output/release/logs-ui-component-results.log; web build log: output/release/logs-ui-export.log.

Reference-spacing correction: reduced header height and increased card overlap slightly to raise the hours card; tightened card padding/gaps; switched the Logs hours value to the reference's bold body font and aligned it with the hours label. Meter/remaining text now sit alongside a circular progress arrow with goal below. Calendar uses a gentler wash without waves behind shift values. Added a code-native decorative calendar above the date grid at widths400px+; hidden on narrower layouts to preserve seven usable date columns. No additional character or raster generation. These are styling corrections; punch/date logic unchanged.
