# Case-021.py
"""Case-021: Student opens the requirements after a document was returned
Expected: The returned document will be shown as Required so it can be uploaded again
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.DEFICIENT_STUDENT)
click("Requirements", "Document submission", "Required documents", "Continue")
check(expect("Required") and expect("to submit"), "Returned document shown as Required")

finish("The returned document will be shown as Required so it can be uploaded again")
