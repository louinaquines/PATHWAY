# Case-042.py
"""Case-042: Coordinator filters evaluations with expired links
Expected: Evaluations whose links expired will be listed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Supervisor Evaluations")
set_section(config.MAIN_SECTION)
click("Link expired")
check(expect("expired", "Ask again"), "Expired links listed")

finish("Evaluations whose links expired will be listed")
