# config.py — demo accounts on pathway-demo4
STAFF_URL = "https://pathway-demo4.web.app/login"   # coordinator/admin web portal (demo)
STUDENT_URL = "http://localhost:8082"               # student app: node node_modules\\expo\\bin\\cli start --web --port 8082

ADMIN = {"email": "admin@gmail.com", "password": "admin123"}
COORDINATOR = {"email": "coordinator.demo@pathway-demo.app", "password": "Demo@2026"}
IMPORT_SECTION = "BSIT - 2B"
MAIN_SECTION = "BSIT - 4A"
MAIN_SECTION_ID = "MbTgSo8ac3Q1DzVaoEHy"   # id of BSIT - 4A (the portal remembers the section by this id)       # section with the demo students     # section used for the class-list import cases

D = "Demo@2026"
STUDENT = {"username": "uclm-26200011", "password": D}                   # Sorio, Erica - deployed
PREDEPLOY_STUDENT = {"username": "uclm-26200002", "password": D}         # Garcia, Angela - new, uploads
REVIEW_STUDENT = {"username": "uclm-26200003", "password": D}            # Ramos, Miguel - documents pending
DEFICIENT_STUDENT = {"username": "uclm-26200004", "password": D}         # Torres, Christian - deficient document
FINAL_REVIEW_STUDENT = {"username": "uclm-26200007", "password": D}      # Ocampo, Danica - final review
PLACED_STUDENT = {"username": "uclm-26200008", "password": D}            # Padilla, Adrian - deployed at Lapu-Lapu
REJECTED_JOURNAL_STUDENT = {"username": "uclm-26200010", "password": D}  # Estrada, Daniel - rejected journal

# New students created by the class-list import (Case-008)
NEW_STUDENT = {"username": "uclm-26100131", "password": "UC@26100131"}
NEW_STUDENT_2 = {"username": "uclm-26100132", "password": "UC@26100132"}
NEW_STUDENT_NEW_PASSWORD = "Pathway@2026!"

WAIT = 12
SLOW = 1.2
