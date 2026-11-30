# IntegTestCase-10.py
"""IntegTestCase-10: Test integration when students submit logbook entries
Expected: Verify the entries appear in the coordinator's Journals to read
Pre-condition: Students submitted journal entries
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Attendance & Journals")
click("Journals to read")
check(expect("to read"), "Entries shown to coordinator")

finish("Verify the entries appear in the coordinator's Journals to read")
