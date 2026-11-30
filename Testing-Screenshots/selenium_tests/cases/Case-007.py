# Case-007.py
"""Case-007: Coordinator tries to add a student without a Student ID and name
Expected: Create student account stays disabled and no account is created
"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from helpers import *

login_staff("coordinator")
click("Sections & Students")
click("Add students")
click_tab("Add students")
choose_option("Assigned section", config.IMPORT_SECTION)
btn = find_xpath_el('//button[normalize-space(.)="Create student account"]')
check(btn is not None and not btn.is_enabled(), "Create student account is disabled for empty fields")

finish("Create student account stays disabled and no account is created")
