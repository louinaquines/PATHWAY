# Case-006.py
"""Case-006: Admin inputs valid credentials on the web portal
Expected: Admin will be logged in to the System Overview
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("admin")
check(expect_url("/admin") and expect("Pending approvals", "Export students CSV", "Student hours"), "Admin System Overview opened")

finish("Admin will be logged in to the System Overview")
