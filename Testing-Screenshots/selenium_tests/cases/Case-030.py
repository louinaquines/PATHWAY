# Case-030.py
"""Case-030: Coordinator posts an announcement without a message
Expected: Announcement will not be posted
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Announcements")
click("New announcement")
type_into("Title", "Test announcement")
click("Post to")
check(still_present("Message"), "Announcement without message not posted")

finish("Announcement will not be posted")
