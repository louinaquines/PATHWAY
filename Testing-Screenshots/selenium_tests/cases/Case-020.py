# Case-020.py
"""Case-020: Student opens the Requirements screen
Expected: The list of required documents and their status will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.PREDEPLOY_STUDENT)
click("Requirements", "Document submission", "Required documents", "Continue")
check(expect("Required documents", "Not submitted", "Under review", "documents"), "Required documents listed")

finish("The list of required documents and their status will be displayed")
