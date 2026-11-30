# Case-028.py
"""Case-028: Coordinator filters submissions by the Green AI flag
Expected: Only students with Green-flagged submissions will be listed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Requirements")
click("Green")
check(expect("Green"), "Green filter applied")

finish("Only students with Green-flagged submissions will be listed")
