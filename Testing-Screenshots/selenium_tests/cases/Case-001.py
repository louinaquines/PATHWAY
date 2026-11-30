# Case-001.py
"""Case-001: User leaves the username and password fields empty
Expected: Account will not be successfully logged in
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

start("student")
click("Sign In")
check(still_present("Username"), "Student stays on the login screen")

finish("Account will not be successfully logged in")
