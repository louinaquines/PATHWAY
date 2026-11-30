# Case-043.py
"""Case-043: Coordinator opens the answers of a submitted evaluation
Expected: The supervisor's ratings and comments will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Supervisor Evaluations")
click("Answered")
click("See answers")
check(expect("answer", "rating", "score", "comment", "Abad"), "Evaluation answers displayed")

finish("The supervisor's ratings and comments will be displayed")
