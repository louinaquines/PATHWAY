# Case-010.py
"""Case-010: Student enters a new password that does not match the confirmation
Expected: Password will not be changed and an error is displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.NEW_STUDENT)
expect("new password")
fill_password_fields(config.NEW_STUDENT["password"], "Mismatch@2026", "Different@2026")
click("Save new password")
check(still_present("Save new password"), "Mismatched password is not saved")

finish("Password will not be changed and an error is displayed")
