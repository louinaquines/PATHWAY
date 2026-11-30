# Case-004.py
"""Case-004: Student inputs valid provisioned credentials (uclm-StudentID) on first login
Expected: Student will be redirected to the Change Password screen
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.NEW_STUDENT)
check(expect("Create a new password", "Secure your account", "new password"), "Redirected to Change Password")

finish("Student will be redirected to the Change Password screen")
