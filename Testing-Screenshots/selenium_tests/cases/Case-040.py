# Case-040.py
"""Case-040: Coordinator opens Edit the questions
Expected: The evaluation form questions will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Supervisor Evaluations")
click("Edit the questions")
check(expect("question", "Question", "rating"), "Evaluation questions displayed")

finish("The evaluation form questions will be displayed")
