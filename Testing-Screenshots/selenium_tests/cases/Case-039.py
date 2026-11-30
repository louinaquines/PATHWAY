# Case-039.py
"""Case-039: Coordinator opens a student's journals
Expected: The student's logbook entries will be displayed for review
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Attendance & Journals")
click("Estrada")
check(expect("Journal", "Attendance", "Estrada"), "Student journals displayed")

finish("The student's logbook entries will be displayed for review")
