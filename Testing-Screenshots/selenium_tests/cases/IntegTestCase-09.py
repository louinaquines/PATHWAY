# IntegTestCase-09.py
"""IntegTestCase-09: Test integration when all requirements are approved
Expected: Verify the student moves to the next pre-deployment step
Pre-condition: All requirements of the student are approved
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.FINAL_REVIEW_STUDENT)
check(expect("Final review", "Company", "placement"), "Next pre-deployment step shown")

finish("Verify the student moves to the next pre-deployment step")
