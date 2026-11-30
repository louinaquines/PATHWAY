# Case-033.py
"""Case-033: Student opens an announcement
Expected: The full announcement will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student()
click("Notifications")
click("Orientation", "Announcement", "Requirement deadline")
check(expect("Orientation", "Announcement", "deadline"), "Announcement opened")

finish("The full announcement will be displayed")
