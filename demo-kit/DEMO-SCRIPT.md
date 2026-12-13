# PATHWAY demo script (10–15 min)

## Logins
| Who | Where | Login | Password |
|---|---|---|---|
| Admin | pathway-demo4.web.app | your admin account | — |
| Coordinator | pathway-demo4.web.app | coordinator.demo@pathway-demo.app | Demo@2026 |
| Student (uploads) | phone / Expo web | uclm-26200002 (Garcia, Angela) | Demo@2026 |
| Student (time in + journal) | phone | uclm-26200011 (Sorio, Erica) — weekly | Demo@2026 |
| Student (daily journal) | laptop | uclm-26200009 (Manalo, Alyssa) — daily | Demo@2026 |

## Night before / morning of
1. Admin → System Settings → Demo data → type `RESET DEMO` → reset (makes dates fresh).
2. Companies → Lapu-Lapu Tech Solutions → set **Supervisor email to your own Gmail** (for the evaluation email).
3. Render: set `DEMO_SEED_ENABLED=0` after resetting.
4. 5 min before: open the portal and the app once so the backend wakes up (~50 s).
5. Copy the files in this folder to the phone (Downloads) for uploading.

## Flow
1. **Dashboard** (coordinator) — totals, companies, "Needs attention". *(1 min)*
2. **Requirements** — open Ramos, Miguel: Green / Yellow / Red AI checks. Open Torres, Christian: Deficient with reason. *(1 min)*
3. **LIVE — AI check** *(3 min)*
   - Phone as Angela Garcia → Requirements → upload:
     - COR → `1-GREEN-Angela-Garcia-COR.pdf`
     - Medical Certificate → `2-YELLOW-Angela-Garcia-MedicalCert-blurry.pdf`
     - Good Moral → `3-RED-GoodMoral-WRONG-NAME.pdf`
     - (extra) Parental Consent → `4-GREEN-Angela-Garcia-ParentalConsent.pdf`
   - Tick the AI consent box when uploading.
   - Coordinator → Requirements → Garcia, Angela: wait ~30 s, results appear. Click **Approve all green**, **Reject all red**, review yellow by hand.
   - Student only sees "Under review" / reason after rejection.
4. **LIVE — Time in** *(1 min)* — Phone as Erica Sorio → Attendance → Time in. Coordinator → Attendance & Journals → Sorio shows **Present today**.
5. **LIVE — Journal** *(2 min)* — Erica → Logbook → write 150+ words (weekly) → submit. Coordinator → Attendance & Journals → Sorio → Journals → **Reject** with a reason → student sees reason, must edit before resubmitting. Then approve.
6. **At-risk student** — Progress / Attendance: Estrada, Daniel (absences, late). Company email from Mactan about him.
7. **LIVE — Placement + evaluation** *(2 min)*
   - Placements → Assign placement → company Cebu Creative Labs → pick Fernandez, Andrea (+ others) → dates → Confirm.
   - Evaluations → choose Padilla, Adrian (Lapu-Lapu) → send. Open your Gmail → copy the 6-digit code → fill the form.
8. **LIVE — New section from CSV** *(1 min)* — Sections → New Section → type `BSIT - 4C` (year/letter fill in) → Create → Class list & accounts → paste/import `class-list-BSIT-4C.csv` → accounts created (`uclm-26300001` … password `UC@<id>`).
9. **Clearance** — Abad, Joanna ready; Salazar, Gabriel cleared. *(30 s)*
10. **Messages / Announcements / Company email** — unread messages, AI summary of company emails. *(1 min)*

## Who is where (seeded)
- 26200001 Bautista — new, must change password
- 26200002 Garcia — new (LIVE uploads)
- 26200003 Ramos — documents pending (Green/Yellow/Red)
- 26200004 Torres — Deficient document
- 26200005 Rivera — almost complete
- 26200006 Fernandez — placement request pending (LIVE assign)
- 26200007 Ocampo — final review pending
- 26200008 Padilla — deployed, weekly, Lapu-Lapu (LIVE evaluation)
- 26200009 Manalo — deployed, daily journals
- 26200010 Estrada — deployed, AT RISK, rejected journal
- 26200011 Sorio — deployed, weekly (LIVE time in + journal)
- 26200012 Cruz — deployed, daily, evaluation sent
- 26200013 Abad — hours done, evaluation submitted
- 26200014 Salazar — cleared
- 26200015 Pascual — account awaiting approval (Accounts page)
