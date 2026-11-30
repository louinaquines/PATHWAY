# Case-016.py
"""Case-016: Deployed student logs in
Expected: Rendered hours, required hours and quick actions will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student()
check(expect("hrs", "OJT HOURS", "hours"), "Hours and quick actions displayed")

finish("Rendered hours, required hours and quick actions will be displayed")
