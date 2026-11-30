# Case-050.py
"""Case-050: Coordinator opens a partner company record
Expected: The company details will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Partner Companies")
click("Mactan Data Hub")
check(expect("Mactan"), "Company details displayed")

finish("The company details will be displayed")
