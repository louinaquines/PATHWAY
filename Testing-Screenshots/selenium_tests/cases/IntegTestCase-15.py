# IntegTestCase-15.py
"""IntegTestCase-15: Test integration when a student is placed in a partner company
Expected: Verify the student sees the official placement
Pre-condition: Coordinator assigned the student to a company
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.PLACED_STUDENT)
check(expect("Lapu-Lapu", "Official placement", "placement", "Company"), "Student sees the placement")

finish("Verify the student sees the official placement")
