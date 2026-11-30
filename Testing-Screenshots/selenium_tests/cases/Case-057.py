# Case-057.py
"""Case-057: Admin opens the Audit Logs
Expected: Recorded system actions will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("admin")
click("Audit Logs")
check(expect("Refresh Logs", "action", "Action"), "Audit logs displayed")

finish("Recorded system actions will be displayed")
