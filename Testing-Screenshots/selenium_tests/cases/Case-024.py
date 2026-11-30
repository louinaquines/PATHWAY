# Case-024.py
"""Case-024: Coordinator opens a student's submitted documents
Expected: The documents with their review status will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Requirements")
click("Ramos")
check(expect("Green", "Yellow", "Red", "Approved", "review"), "Submitted documents displayed")

finish("The documents with their review status will be displayed")
