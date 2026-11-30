# Case-037.py
"""Case-037: Student with a reviewed entry opens the logbook
Expected: The coordinator's feedback on the entry will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.REJECTED_JOURNAL_STUDENT)
click("Logs")
click("Open all logbook entries")
check(expect("Rejected", "feedback", "reason", "Revision"), "Coordinator feedback displayed")

finish("The coordinator's feedback on the entry will be displayed")
