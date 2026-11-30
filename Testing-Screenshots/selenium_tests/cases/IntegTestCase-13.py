# IntegTestCase-13.py
"""IntegTestCase-13: Test integration when a supervisor submits the evaluation
Expected: Verify the answered evaluation appears for the coordinator
Pre-condition: Supervisor completed the evaluation form
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Supervisor Evaluations")
set_section(config.MAIN_SECTION)
click("Answered")
check(expect("See answers"), "Answered evaluation shown")

finish("Verify the answered evaluation appears for the coordinator")
