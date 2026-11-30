PATHWAY AUTOMATIC TESTING (Appendix D & E)
==========================================

ONE-TIME SETUP
1. Install Google Chrome (if not yet installed).
2. Open this folder in File Explorer, click the address bar, type  cmd  and press Enter.
3. Run:   pip install selenium pillow python-docx
4. Open config.py in Notepad and replace every CHANGE_ME with your real demo accounts.

BEFORE EACH TESTING SESSION
- Coordinator/admin cases use the live demo portal (no setup needed).
- Student cases need the student app running in the browser. In a SECOND cmd window:
      cd C:\Users\Lenovo\PATHWAY-main\PATHWAY-master
      npx expo start --web --port 8082
  Leave that window open.

RUN THE TESTS
      python run_all.py                       (all 78 cases, in order)
      python run_all.py Case-001 Case-005     (only some cases)
      python run_all.py --images-only         (just put existing screenshots into the appendix)

WHAT HAPPENS
- Chrome opens by itself and does each test.
- If a step needs a human (choosing a file, opening an email, a confirm dialog),
  the black window shows  >> MANUAL STEP: ...  Do it, then press Enter.
- For every case two images are saved in ..\screenshots :
      Case-001_1.png  = the test code + terminal result   (Figure 1 of the case)
      Case-001_2.png  = the app screen after the test      (Figure 2 of the case)
- At the end, all images are inserted into
      ..\PATHWAY-Appendix-D-E-Testing-FILLED.docx

IF A CASE FAILS
- The window prints FAILED. Check the screen, fix the data (e.g. the account), and run that case again:
      python run_all.py Case-0XX
- Cases that use a brand-new student (Case-004, 010, 011, IntegTestCase-01, 02) only work once per account.
  Upload test_files\classlist_valid.csv first (Case-008 does this), or change the account in config.py.
