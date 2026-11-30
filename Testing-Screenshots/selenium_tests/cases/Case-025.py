# Case-025.py
"""Case-025: Coordinator opens a complete, signed form checked by AI
Expected: AI check will flag the submission Green
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Requirements")
click("Ramos")
check(expect("Green"), "Green flag displayed")

finish("AI check will flag the submission Green")
