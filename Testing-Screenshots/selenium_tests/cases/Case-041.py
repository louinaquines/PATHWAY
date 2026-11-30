# Case-041.py
"""Case-041: Coordinator clicks Next without selecting a company
Expected: The evaluation request will not be sent
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Supervisor Evaluations")
click("Ask for an evaluation")
click("Next")
check(still_present("Supervisor email address"), "Request not sent without a company")

finish("The evaluation request will not be sent")
