# Case-038.py
"""Case-038: Coordinator opens Journals to read
Expected: Students with logbook entries waiting for review will be listed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Attendance & Journals")
click("Journals to read")
check(expect("to read"), "Journals to read listed")

finish("Students with logbook entries waiting for review will be listed")
