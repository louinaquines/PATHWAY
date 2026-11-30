# IntegTestCase-01.py
"""IntegTestCase-01: Test integration when a provisioned student signs in for the first time
Expected: Verify the student signs in with uclm-StudentID and is redirected to Change Password
Pre-condition: Coordinator imported a class list containing the student
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.NEW_STUDENT_2)
check(expect("Create a new password", "Secure your account", "new password"), "Provisioned student redirected to Change Password")

finish("Verify the student signs in with uclm-StudentID and is redirected to Change Password")
