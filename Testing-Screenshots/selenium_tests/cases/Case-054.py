# Case-054.py
"""Case-054: Admin searches the coordinator accounts
Expected: Matching coordinator accounts will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("admin")
click("Coordinators")
type_into("Search coordinators…", "Santos")
check(expect("Santos"), "Matching coordinator displayed")

finish("Matching coordinator accounts will be displayed")
