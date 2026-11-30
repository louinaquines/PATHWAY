# IntegTestCase-12.py
"""IntegTestCase-12: Test integration when evaluation links are sent
Expected: Verify the request is shown as waiting for the supervisor
Pre-condition: Coordinator sent an evaluation request
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Supervisor Evaluations")
set_section(config.MAIN_SECTION)
click("Waiting for supervisor")
check(expect("Waiting"), "Request waiting for supervisor")

finish("Verify the request is shown as waiting for the supervisor")
