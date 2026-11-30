# Case-031.py
"""Case-031: Coordinator posts a complete announcement to a section
Expected: Announcement will be posted to the students of the section
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Announcements")
click("New announcement")
choose_option("Section", "BSIT - 4A")
type_into("Title", "OJT Orientation Reminder")
type_into("Message", "Please attend the OJT orientation this Friday at 9 AM.")
click("Post to")
check(expect("OJT Orientation Reminder", timeout=20), "Announcement posted")

finish("Announcement will be posted to the students of the section")
