# IntegTestCase-17.py
"""IntegTestCase-17: Test integration when required hours are set
Expected: Verify progress is computed against the required hours
Pre-condition: Required OJT hours are configured
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Internship Progress")
check(expect("hrs", "hours"), "Progress uses required hours")

finish("Verify progress is computed against the required hours")
