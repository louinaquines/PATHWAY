# Case-035.py
"""Case-035: Student taps Add logbook entry
Expected: The logbook entry form will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student()
click("Add logbook entry")
check(expect("Logbook", "entry", "notes", "Journal", "week"), "Logbook form displayed")

finish("The logbook entry form will be displayed")
