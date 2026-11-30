# Case-049.py
"""Case-049: Coordinator filters companies with open slots
Expected: Only companies with available slots will be listed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Partner Companies")
click("Has open slots")
check(expect("slot", "Has open slots"), "Companies with open slots listed")

finish("Only companies with available slots will be listed")
