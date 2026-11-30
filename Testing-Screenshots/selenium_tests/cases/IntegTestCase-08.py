# IntegTestCase-08.py
"""IntegTestCase-08: Test integration when an announcement is posted
Expected: Verify students in the section receive the announcement
Pre-condition: Coordinator posted an announcement to the section
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student()
click("Notifications")
check(expect("Orientation", "Announcement", "deadline"), "Announcement received by student")

finish("Verify students in the section receive the announcement")
