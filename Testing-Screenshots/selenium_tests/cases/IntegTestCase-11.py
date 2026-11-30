# IntegTestCase-11.py
"""IntegTestCase-11: Test integration when a coordinator rejects a journal
Expected: Verify the student sees the rejection and reason
Pre-condition: Coordinator rejected the entry with a reason
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.REJECTED_JOURNAL_STUDENT)
click("Logs")
click("Open all logbook entries")
check(expect("Rejected", "reason", "feedback", "Revision"), "Student sees rejection")

finish("Verify the student sees the rejection and reason")
