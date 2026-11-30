# Case-026.py
"""Case-026: Coordinator opens a form with unclear or incomplete content
Expected: AI check will flag the submission Yellow
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Requirements")
click("Ramos")
check(expect("Yellow"), "Yellow flag displayed")

finish("AI check will flag the submission Yellow")
