# Case-008.py
"""Case-008: Coordinator uploads a valid class list to an assigned section
Expected: Student accounts will be created with uclm-StudentID usernames
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Sections & Students")
click("Add students")
click_tab("Add students")
choose_option("Assigned section", config.IMPORT_SECTION)
upload("classlist_valid.csv")
create_accounts()
check(expect("created", "26100131", "ready", timeout=20), "Student accounts created from the class list")

finish("Student accounts will be created with uclm-StudentID usernames")
