# Case-018.py
"""Case-018: Student has no time-in record for today
Expected: Time out will not be available until a time-in is recorded
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student()
click("Logs")
check(expect("TIME OUT") and find("Record time out", timeout=3) is None, "No Time out button before Time in")

finish("Time out will not be available until a time-in is recorded")
