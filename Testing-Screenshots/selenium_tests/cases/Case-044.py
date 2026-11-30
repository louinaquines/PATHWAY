# Case-044.py
"""Case-044: Coordinator opens the Dashboard
Expected: Metrics, charts and Needs attention items will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
check(expect("Needs attention") and expect("Students in section"), "Dashboard metrics displayed")

finish("Metrics, charts and Needs attention items will be displayed")
