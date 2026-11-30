# Case-058.py
"""Case-058: Coordinator exports the clearance list
Expected: Report file will be downloaded
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Student Clearance")
check(click("Export Excel"), "Export started")
time.sleep(3)

finish("Report file will be downloaded")
