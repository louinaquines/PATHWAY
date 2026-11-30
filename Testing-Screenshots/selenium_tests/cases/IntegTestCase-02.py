# IntegTestCase-02.py
"""IntegTestCase-02: Test integration when the student replaces the initial password
Expected: Verify the dashboard opens after the password is changed
Pre-condition: Student is signed in with the initial password
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.NEW_STUDENT_2)
expect("new password")
fill_password_fields(config.NEW_STUDENT_2["password"], config.NEW_STUDENT_NEW_PASSWORD, config.NEW_STUDENT_NEW_PASSWORD)
click("Save new password")
check(expect("Password updated", "Home", "Requirements", "Settings", timeout=25), "Dashboard opened")

finish("Verify the dashboard opens after the password is changed")
