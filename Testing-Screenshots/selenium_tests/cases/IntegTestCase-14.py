# IntegTestCase-14.py
"""IntegTestCase-14: Test integration when an admin manages coordinators
Expected: Verify the coordinators are listed with their actions
Pre-condition: Coordinator accounts were created by the admin
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("admin")
click("Coordinators")
check(expect("Santos") and expect("Create Coordinator"), "Coordinators listed")

finish("Verify the coordinators are listed with their actions")
