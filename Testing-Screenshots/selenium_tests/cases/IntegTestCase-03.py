# IntegTestCase-03.py
"""IntegTestCase-03: Test integration when imported students are listed in the class list
Expected: Verify the imported student account appears in Class list & accounts
Pre-condition: Coordinator imported a class list
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Sections & Students")
click("Manage accounts")
choose_option("Assigned section", config.IMPORT_SECTION)
type_into("Find a student", "26100131")
check(expect("uclm-26100131"), "Imported account listed")

finish("Verify the imported student account appears in Class list & accounts")
