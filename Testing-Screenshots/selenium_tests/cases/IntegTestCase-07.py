# IntegTestCase-07.py
"""IntegTestCase-07: Test integration when a coordinator marks a document deficient
Expected: Verify the student sees the returned document as Required
Pre-condition: Coordinator marked a document deficient with a reason
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.DEFICIENT_STUDENT)
click("Requirements", "Document submission", "Required documents", "Continue")
check(expect("Required") and expect("to submit"), "Student sees the returned document")

finish("Verify the student sees the returned document as Required")
