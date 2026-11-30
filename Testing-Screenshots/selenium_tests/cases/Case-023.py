# Case-023.py
"""Case-023: Student views the Google Drive folder option
Expected: The Google Drive folder link field will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.PREDEPLOY_STUDENT)
click("Requirements", "Document submission", "Required documents", "Continue")
check(expect("Google Drive", "Drive folder", "Your documents"), "Drive folder option displayed")

finish("The Google Drive folder link field will be displayed")
