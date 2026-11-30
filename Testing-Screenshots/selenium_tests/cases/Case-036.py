# Case-036.py
"""Case-036: Student opens the logbook entry form
Expected: The optional AI refinement option will be available
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student()
click("Add logbook entry")
check(expect("AI", "Refine", "suggestion"), "AI refinement option available")

finish("The optional AI refinement option will be available")
