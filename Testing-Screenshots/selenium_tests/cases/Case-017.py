# Case-017.py
"""Case-017: Deployed student opens the Logs tab
Expected: Today's shift with the Time in option will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student()
click("Logs")
check(expect("TODAY'S SHIFT", "Time in") and find("Record time in") is not None, "Today's shift and Time in shown")

finish("Today's shift with the Time in option will be displayed")
