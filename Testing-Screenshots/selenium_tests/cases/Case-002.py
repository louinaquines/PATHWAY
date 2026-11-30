# Case-002.py
"""Case-002: User inputs a username that does not exist
Expected: Account will not be successfully logged in
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

start("student")
type_into("Username", "uclm-00000000")
type_into("Password", "Wrong@12345")
click("Sign In")
check(still_present("Username"), "Unknown username is not logged in")

finish("Account will not be successfully logged in")
