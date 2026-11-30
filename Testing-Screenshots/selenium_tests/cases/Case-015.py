# Case-015.py
"""Case-015: Student who is not yet deployed logs in
Expected: Pre-deployment steps and current status will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student(config.PREDEPLOY_STUDENT)
check(expect("Requirements", "Document", "documents", "Company placement", "Final review"), "Pre-deployment steps displayed")

finish("Pre-deployment steps and current status will be displayed")
