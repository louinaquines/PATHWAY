# Case-019.py
"""Case-019: Student opens the attendance history
Expected: Previous shifts with their hours will be displayed
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_student()
click("Logs")
click("View all attendance records")
check(expect("Previous shifts", "records", "8h"), "Attendance history displayed")

finish("Previous shifts with their hours will be displayed")
