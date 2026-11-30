# Case-034.py
"""Case-034: Student opens all logbook entries
Expected: Submitted logbook entries and their status will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student()
click("Logs")
click("Open all logbook entries")
check(expect("Logbook", "Journal", "Entries", "Pending", "Approved"), "Logbook entries displayed")

finish("Submitted logbook entries and their status will be displayed")
