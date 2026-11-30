# Case-027.py
"""Case-027: Coordinator opens a document with the wrong name or wrong form
Expected: AI check will flag the submission Red
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Requirements")
click("Ramos")
check(expect("Red"), "Red flag displayed")

finish("AI check will flag the submission Red")
