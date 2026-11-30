# Case-053.py
"""Case-053: Admin creates a coordinator with an invalid email
Expected: Coordinator account will not be created
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("admin")
click("Coordinators")
click("Create Coordinator")
type_into("coordinator@uclm.edu.ph", "not-an-email")
click("Create coordinator account")
check(still_present("Create coordinator account"), "Coordinator with invalid email not created")

finish("Coordinator account will not be created")
