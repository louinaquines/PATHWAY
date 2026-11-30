# Case-005.py
"""Case-005: Coordinator inputs valid credentials on the web portal
Expected: Coordinator will be logged in to the Coordinator Dashboard
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
check(expect_url("/coordinator") and expect("Needs attention", "Dashboard"), "Coordinator dashboard opened")

finish("Coordinator will be logged in to the Coordinator Dashboard")
