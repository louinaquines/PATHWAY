# Case-055.py
"""Case-055: Admin filters student accounts by status
Expected: Student accounts with the chosen status will be listed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("admin")
click("Students")
choose_option("Filter by account status", "Active")
check(expect("Active", "Approved"), "Filtered student accounts listed")

finish("Student accounts with the chosen status will be listed")
