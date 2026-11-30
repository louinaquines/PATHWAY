# Case-051.py
"""Case-051: Coordinator opens Internship Progress
Expected: Rendered hours and progress of the students will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Internship Progress")
check(expect("hours", "hrs", "progress"), "Hours and progress displayed")

finish("Rendered hours and progress of the students will be displayed")
