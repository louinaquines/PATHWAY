# Case-047.py
"""Case-047: Coordinator opens a section's required documents
Expected: The section's requirements and deadlines will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Sections & Students")
click("REQUIRED DOCUMENTS")
check(expect("required", "document", "deadline"), "Section requirements displayed")

finish("The section's requirements and deadlines will be displayed")
