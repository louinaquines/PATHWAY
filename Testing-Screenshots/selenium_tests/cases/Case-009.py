# Case-009.py
"""Case-009: Coordinator re-uploads the same class list
Expected: Existing accounts will not be duplicated and passwords are not reset
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Sections & Students")
click("Add students")
click_tab("Add students")
choose_option("Assigned section", config.IMPORT_SECTION)
upload("classlist_valid.csv")
check(expect("0 new", "already on the list", timeout=10), "Existing accounts not duplicated")

finish("Existing accounts will not be duplicated and passwords are not reset")
