# IntegTestCase-19.py
"""IntegTestCase-19: Test integration when admin actions are performed
Expected: Verify the actions are recorded in the Audit Logs
Pre-condition: Admin performed system actions
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("admin")
click("Audit Logs")
check(expect("Refresh Logs", "action", "Action"), "Admin actions recorded")

finish("Verify the actions are recorded in the Audit Logs")
