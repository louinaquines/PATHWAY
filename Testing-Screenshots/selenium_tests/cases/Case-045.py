# Case-045.py
"""Case-045: Coordinator creates a section without required details
Expected: Section will not be created
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Sections & Students")
click("New Section")
click("Create Section")
check(still_present("Create Section"), "Section not created")

finish("Section will not be created")
