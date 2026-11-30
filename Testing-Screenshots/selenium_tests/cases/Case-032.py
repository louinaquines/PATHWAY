# Case-032.py
"""Case-032: Student opens Notifications
Expected: The list of notifications and announcements will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student()
click("Notifications")
check(expect("Notifications", "Announcement", "Inbox"), "Notification list displayed")

finish("The list of notifications and announcements will be displayed")
