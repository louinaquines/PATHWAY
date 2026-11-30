# Case-029.py
"""Case-029: Coordinator opens a document marked deficient
Expected: The deficiency reason sent to the student will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Requirements")
set_section(config.MAIN_SECTION)
click("Torres")
check(expect("fix", "Deficient", "Rejected", "reason", "Needs"), "Deficiency reason displayed")

finish("The deficiency reason sent to the student will be displayed")
