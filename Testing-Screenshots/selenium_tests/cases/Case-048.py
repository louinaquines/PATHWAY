# Case-048.py
"""Case-048: Coordinator searches for a company
Expected: Matching companies will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Partner Companies")
type_into("Search companies", "Mactan")
check(expect("Mactan Data Hub"), "Matching company displayed")

finish("Matching companies will be displayed")
