# IntegTestCase-18.py
"""IntegTestCase-18: Test integration when a student completes the requirements and hours
Expected: Verify the student is listed as ready to clear or cleared
Pre-condition: Student completed the requirements and hours
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Student Clearance")
check(expect("Ready to clear") and expect("Cleared"), "Clearance statuses shown")

finish("Verify the student is listed as ready to clear or cleared")
