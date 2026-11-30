# Case-056.py
"""Case-056: Admin opens System Settings
Expected: Hours, workday and notification settings will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("admin")
click("System Settings")
check(expect("Hours & attendance") and expect("Expected workdays"), "Settings displayed")

finish("Hours, workday and notification settings will be displayed")
