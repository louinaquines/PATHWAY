# Case-014.py
"""Case-014: Student taps Back to sign in on the recovery screen
Expected: The login screen will be displayed again
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

start("student")
click("Forgot password")
click("Back to sign in")
check(expect("Sign in", "Enter your username"), "Login screen displayed again")

finish("The login screen will be displayed again")
