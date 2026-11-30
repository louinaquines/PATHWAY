# IntegTestCase-06.py
"""IntegTestCase-06: Test integration when a student's uploads are checked by AI
Expected: Verify the files and their AI flags appear in the coordinator review
Pre-condition: Student uploaded requirement files
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Requirements")
click("Ramos")
check(expect("Green", "Yellow", "Red"), "Files and AI flags shown to coordinator")

finish("Verify the files and their AI flags appear in the coordinator review")
