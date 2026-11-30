# Case-059.py
"""Case-059: Admin exports student accounts
Expected: Report file will be downloaded
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("admin")
check(click("Export students CSV", "Export student accounts CSV"), "Export started")
time.sleep(3)

finish("Report file will be downloaded")
