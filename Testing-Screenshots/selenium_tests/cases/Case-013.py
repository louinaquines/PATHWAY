# Case-013.py
"""Case-013: Coordinator searches a student in Class list & accounts
Expected: The student's username and account will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Sections & Students")
click("Manage accounts")
choose_option("Assigned section", config.MAIN_SECTION)
type_into("Find a student", "26200013")
check(expect("uclm-26200013"), "Student account found")

finish("The student's username and account will be displayed")
