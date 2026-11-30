# IntegTestCase-04.py
"""IntegTestCase-04: Test integration when recorded shifts update the OJT progress
Expected: Verify the rendered hours are shown in the student's progress
Pre-condition: Student has recorded shifts
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student()
click("View OJT progress", "Progress")
check(expect("Rendered", "hrs", "hours"), "Rendered hours shown in progress")

finish("Verify the rendered hours are shown in the student's progress")
