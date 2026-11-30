# IntegTestCase-16.py
"""IntegTestCase-16: Test integration when the coordinator signs in
Expected: Verify the dashboard shows the coordinator's section
Pre-condition: Coordinator has assigned sections
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
check(expect("BSIT"), "Assigned section shown")

finish("Verify the dashboard shows the coordinator's section")
