# Case-011.py
"""Case-011: Student enters a valid new password
Expected: Password will be changed and the student is redirected to the dashboard
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.NEW_STUDENT)
expect("new password")
fill_password_fields(config.NEW_STUDENT["password"], config.NEW_STUDENT_NEW_PASSWORD, config.NEW_STUDENT_NEW_PASSWORD)
click("Save new password")
check(expect("Password updated", "Home", "Requirements", "Settings", timeout=25), "Password changed and dashboard opened")

finish("Password will be changed and the student is redirected to the dashboard")
