# Case-022.py
"""Case-022: Student checks a requirement that was already uploaded
Expected: The status In review will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.REVIEW_STUDENT)
click("Requirements", "Document submission", "Required documents", "Continue")
check(expect("In review"), "In review status displayed")

finish("The status In review will be displayed")
