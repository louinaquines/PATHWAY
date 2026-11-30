# Case-046.py
"""Case-046: Coordinator opens a section's students
Expected: The students of the section will be listed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Sections & Students")
click("BSIT - 4A")
check(expect("Student ID", "Abad"), "Section students listed")

finish("The students of the section will be listed")
