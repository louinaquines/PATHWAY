# Case-003.py
"""Case-003: User inputs a registered username with a wrong password
Expected: Account will not be successfully logged in
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

start("student")
type_into("Username", config.STUDENT["username"])
type_into("Password", "WrongPass@123")
click("Sign In")
check(still_present("Username"), "Wrong password is not logged in")

finish("Account will not be successfully logged in")
