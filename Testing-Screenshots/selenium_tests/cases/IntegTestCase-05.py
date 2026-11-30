# IntegTestCase-05.py
"""IntegTestCase-05: Test integration when a section has required documents
Expected: Verify the section's required documents appear in the student app
Pre-condition: Student belongs to the section
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.PREDEPLOY_STUDENT)
click("Requirements", "Document submission", "Required documents", "Continue")
check(expect("Required documents", "documents"), "Section requirements shown to student")

finish("Verify the section's required documents appear in the student app")
