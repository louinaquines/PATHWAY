# Approved student Home redesign

Approved scope: follow New UI/file_0000000059b88211922e9a79f9edd322.png with the owner's supplied character only. Browser preview; no APK, deployment, paid AI or official manuscript edits.

Keep existing data and destinations. Present hours with an accurately sized progress bar; verified shifts with count and percent; pending journals; live official placement; private coordinator support; recent real activity. Use existing fonts, icons, press/entrance motion and reduced-motion handling. Render the original transparent character sheet through a clipped view, without generating artwork. Preserve shared dashboard header, navigation and other tabs.

QA: Expo browser bundle; real synthetic Avery dashboard; progress/attendance/logbook/support/activity links; narrow viewport wrapping and long names; empty and zero-progress display; reduced motion; bottom content clearance. Browser access currently reported disabled; owner received settings instructions. Record verification limits explicitly.

Baseline: output/release/home-ui-before/StudentDashboard.js preserves the pre-change working file (already included earlier local changes). This UI change invalidates the prior selected-file freeze for StudentDashboard.js; no existing artifact is reclassified as tested for new source.

Implemented: components/ApprovedStudentHome.js now owns Home presentation; StudentDashboard passes the same existing data plus verified/total shift counts. Existing header, bottom navigation, other tabs, data loading and refresh/error handling remain in StudentDashboard. The support card uses an unchanged transparent source-sheet copy at assets/pathway-guide-poses.png; both SHA256 hashes match. No asset generation or new dependencies.

Verification: local Expo web export succeeded. Three executable component checks pass: exact/zero/full/clamped progress, five existing action destinations and private support wording, narrow-width/empty data structure and original image binding. These use actual compiled JSX with service/view stubs, not browser layout or Firebase-listener verification. Fresh read-only review identified bottom/FAB clearance, omitted screen-reader metrics and narrow sprite clipping; corrected with88px bottom padding, descriptive metric labels and wider first-pose viewport. The accessibility check failed before the label fix, then passed.

Browser connection remains unavailable: the tool reports local browser access disabled although the owner's screenshot shows the Browser switch on. Preview endpoint localhost:8083 is already running with the existing restored synthetic demo. No alternate browser-control method was used to bypass that restriction. Visual reference matching, actual320px rendering and mounted navigation remain unverified until browser access or owner screenshots are available. No APK or deployment.

## October 26 reference correction

Owner supplied actual/reference screenshots highlighting flat backgrounds. Replaced the single rounded hero blob with layered SVG wave paths and soft linear/radial washes using the existing react-native-svg dependency. Home's scroll area now fades white to pale blue. Verified/pending cards use mint/peach gradient washes, tinted square icon blocks, horizontal metric groups and faint decorative glyphs; compact layouts stack within each card below370px. Support retains the exact supplied character with matching blue waves. Progress action uses a circular arrow above its label. Values, progress fraction, metric accessibility labels and five destinations are unchanged.

Final corrected revision: Expo web export exit0 and component checks3/3. These checks do not establish visual fidelity; browser tool remains disabled. No pixel-perfect claim. Await owner browser review of the hot-reloaded localhost:8083 screen.
