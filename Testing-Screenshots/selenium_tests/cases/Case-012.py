# Case-012.py
"""Case-012: Student taps Forgot password on the login screen
Expected: Instructions to contact the assigned coordinator will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

start("student")
click("Forgot password")
check(expect("Recover your account", "coordinator"), "Coordinator recovery instructions shown")

finish("Instructions to contact the assigned coordinator will be displayed")
