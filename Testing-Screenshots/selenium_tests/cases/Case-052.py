# Case-052.py
"""Case-052: Coordinator filters cleared students
Expected: Students already cleared will be listed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Student Clearance")
click("Cleared")
check(expect("Salazar", "Cleared"), "Cleared students listed")

finish("Students already cleared will be listed")
