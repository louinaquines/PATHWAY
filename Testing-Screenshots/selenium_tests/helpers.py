# helpers.py — shared Selenium helpers for the PATHWAY test cases
import os
import sys
import time

from selenium import webdriver
from selenium.common.exceptions import WebDriverException
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import Select

import config

HERE = os.path.dirname(os.path.abspath(__file__))
SHOTS = os.path.join(os.path.dirname(HERE), "screenshots")
CASE = os.path.splitext(os.path.basename(sys.argv[0]))[0]
driver = None
_checks = []


# ---------- browser ----------
def start(app="staff"):
    """Open Chrome on the staff portal or the student app (phone-sized)."""
    global driver
    opts = webdriver.ChromeOptions()
    opts.add_argument("--disable-notifications")
    opts.add_experimental_option("excludeSwitches", ["enable-logging"])
    if app == "student":
        opts.add_experimental_option("mobileEmulation", {"deviceMetrics": {"width": 412, "height": 915, "pixelRatio": 2.0}})
    driver = webdriver.Chrome(options=opts)
    if app != "student":
        driver.set_window_size(1440, 900)
    driver.get(config.STUDENT_URL if app == "student" else config.STAFF_URL)
    time.sleep(4)
    if app == "student":
        skip = find("Skip introduction", timeout=5)
        if skip:
            skip.click()
            time.sleep(3)
    return driver


def _xpaths(target):
    q = target.replace('"', '\\"')
    low = 'translate(normalize-space(.),"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz")'
    return [
        f'//*[@aria-label="{q}"]', f'//*[@placeholder="{q}"]', f'//*[@id="{q}"]', f'//*[@name="{q}"]',
        f'//button[normalize-space(.)="{q}"]', f'//*[@role="button"][normalize-space(.)="{q}"]',
        f'//*[normalize-space(text())="{q}"]',
        f'//*[@aria-label and contains(translate(@aria-label,"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz"),"{q.lower()}")]',
        f'//button[contains({low},"{q.lower()}")]', f'//*[@role="button"][contains({low},"{q.lower()}")]',
        f'//*[contains(translate(text(),"ABCDEFGHIJKLMNOPQRSTUVWXYZ","abcdefghijklmnopqrstuvwxyz"),"{q.lower()}")]',
    ]


def find(target, timeout=None):
    """Find an element by aria-label, placeholder, id, name, or visible text."""
    end = time.time() + (timeout or config.WAIT)
    while time.time() < end:
        for xp in _xpaths(target):
            for el in driver.find_elements(By.XPATH, xp):
                try:
                    if el.is_displayed():
                        return el
                except WebDriverException:
                    pass
        time.sleep(0.4)
    return None


def assist(instruction, wait=20):
    """A step that may need a person. Waits up to 20 seconds, then continues by itself."""
    print(f">> OPTIONAL MANUAL STEP ({wait}s): {instruction}", flush=True)
    try:
        import msvcrt
        end = time.time() + wait
        while time.time() < end:
            if msvcrt.kbhit():
                msvcrt.getwch()
                break
            time.sleep(0.2)
    except ImportError:
        time.sleep(wait)


def click(*targets):
    for target in targets:
        el = find(target, timeout=4 if len(targets) > 1 else None)
        if el:
            driver.execute_script("arguments[0].scrollIntoView({block:'center'})", el)
            try:
                el.click()
            except WebDriverException:
                driver.execute_script("arguments[0].click()", el)
            print(f"Clicked: {target}", flush=True)
            time.sleep(config.SLOW)
            return True
    assist(f'Click "{targets[0]}"')
    return False


def find_input(target, timeout=None):
    """Find a text box (input/textarea), never its label."""
    q = target.replace('"', '\\"')
    xps = [f'//input[@aria-label="{q}"]', f'//textarea[@aria-label="{q}"]', f'//input[@placeholder="{q}"]',
           f'//textarea[@placeholder="{q}"]', f'//input[@id="{q}"]', f'//input[@name="{q}"]',
           f'//*[@aria-label="{q}"]//input', f'//label[normalize-space(.)="{q}"]/following::input[1]',
           f'//*[normalize-space(text())="{q}"]/following::input[1]', f'//*[normalize-space(text())="{q}"]/following::textarea[1]']
    end = time.time() + (timeout or config.WAIT)
    while time.time() < end:
        for xp in xps:
            found = []
            for el in driver.find_elements(By.XPATH, xp):
                try:
                    if el.is_displayed() and el.is_enabled():
                        found.append(el)
                except WebDriverException:
                    pass
            if found:
                return found[-1]
        time.sleep(0.4)
    return None


def type_into(target, text):
    el = find_input(target)
    if not el:
        assist(f'Type "{text}" into "{target}"')
        return False
    try:
        el.click()
        el.send_keys(Keys.CONTROL, "a")
        el.send_keys(Keys.DELETE)
        if text:
            el.send_keys(text)
    except WebDriverException:
        driver.execute_script("arguments[0].focus()", el)
        el.send_keys(text)
    print(f'Typed into {target}: "{text}"' if "password" not in target.lower() else f"Typed into {target}: ********", flush=True)
    time.sleep(0.4)
    return True


def press_enter(target):
    el = find_input(target) or find(target)
    if el:
        el.send_keys(Keys.ENTER)
    time.sleep(config.SLOW)


def fill_password_fields(*values):
    """Fill visible password inputs in order (current, new, confirm)."""
    fields = [f for f in driver.find_elements(By.CSS_SELECTOR, 'input[type="password"]') if f.is_displayed()]
    if len(fields) < len(values):
        assist("Fill in the password fields: " + ", ".join(values))
        return
    for f, v in zip(fields, values):
        f.click(); f.send_keys(Keys.CONTROL, "a"); f.send_keys(Keys.DELETE); f.send_keys(v)
    print(f"Filled {len(values)} password field(s)", flush=True)


def upload(file_name):
    path = os.path.join(HERE, "test_files", file_name)
    inputs = driver.find_elements(By.CSS_SELECTOR, 'input[type="file"]')
    if inputs:
        inputs[-1].send_keys(path)
        print(f"Uploaded: {file_name}", flush=True)
        time.sleep(config.SLOW * 2)
        return True
    assist(f"Choose the file test_files\\{file_name} in the file dialog")
    return False


def choose_option(target, text):
    """Pick the option whose label contains `text` in a dropdown found by aria-label/label."""
    el = find(target, timeout=6)
    if el is None or el.tag_name != "select":
        sels = [s for s in driver.find_elements(By.TAG_NAME, "select") if s.is_displayed()]
        el = next((s for s in sels if any(text.lower() in o.text.lower() for o in Select(s).options)), None)
    if el is None:
        assist(f'Choose "{text}" in "{target}"')
        return False
    time.sleep(1)
    try:
        s = Select(el); _ = s.options
    except WebDriverException:
        el = find(target, timeout=6); s = Select(el)
    for o in s.options:
        if text.lower() in o.text.lower():
            s.select_by_visible_text(o.text)
            print(f'Selected in {target}: "{o.text.strip()}"', flush=True)
            time.sleep(config.SLOW)
            return True
    return False


def click_tab(label):
    """Click the last visible element with this exact text (e.g. a tab inside a dialog)."""
    els = [e for e in driver.find_elements(By.XPATH, f'//*[normalize-space(.)="{label}"]') if e.is_displayed()]
    if els:
        driver.execute_script("arguments[0].click()", els[-1])
        print(f"Opened tab: {label}", flush=True)
        time.sleep(config.SLOW)
        return True
    return False


def click_xpath(xpath, label):
    for el in driver.find_elements(By.XPATH, xpath):
        if el.is_displayed() and el.is_enabled():
            driver.execute_script("arguments[0].scrollIntoView({block:'center'})", el)
            driver.execute_script("arguments[0].click()", el)
            print(f"Clicked: {el.text.strip() or label}", flush=True)
            time.sleep(config.SLOW * 2)
            return True
    assist(f'Click "{label}"')
    return False


def create_accounts():
    """Click the 'Create N accounts' button that appears after a class list is loaded."""
    return click_xpath('//button[starts-with(normalize-space(.),"Create") and contains(normalize-space(.),"accounts")]', "Create accounts")


def find_xpath_el(xpath, timeout=8):
    end = time.time() + timeout
    while time.time() < end:
        els = [e for e in driver.find_elements(By.XPATH, xpath) if e.is_displayed()]
        if els:
            return els[-1]
        time.sleep(0.4)
    return None


def page_text():
    try:
        return driver.find_element(By.TAG_NAME, "body").text.lower()
    except WebDriverException:
        return ""


def expect(*texts, timeout=None):
    """True if any of the texts appears on the page."""
    end = time.time() + (timeout or config.WAIT)
    while time.time() < end:
        body = page_text()
        for t in texts:
            if t.lower() in body:
                print(f'Found on page: "{t}"', flush=True)
                return True
        time.sleep(0.5)
    print(f"Not found on page: {texts}", flush=True)
    return False


def expect_url(part, timeout=None):
    end = time.time() + (timeout or config.WAIT)
    while time.time() < end:
        if part in driver.current_url:
            print(f"Current URL contains: {part}", flush=True)
            return True
        time.sleep(0.5)
    return False


def still_present(target, wait=3):
    time.sleep(wait)
    ok = find(target, timeout=2) is not None
    print(f'Still on the same screen ("{target}" visible): {ok}', flush=True)
    return ok


def check(condition, label):
    _checks.append(bool(condition))
    print(f"[{'OK' if condition else 'X '}] {label}", flush=True)


# ---------- logins ----------
def login_staff(role="coordinator"):
    acct = config.ADMIN if role == "admin" else config.COORDINATOR
    start("staff")
    if role != "admin" and CASE not in ("Case-007", "Case-008", "Case-009", "IntegTestCase-03"):
        driver.execute_script("localStorage.setItem('pathway.coordinator.sectionId', arguments[0])", config.MAIN_SECTION_ID)
    type_into("staff-email", acct["email"])
    type_into("staff-password", acct["password"])
    press_enter("staff-password")
    expect_url("/admin" if role == "admin" else "/coordinator", timeout=20)
    time.sleep(2)
    if role != "admin" and CASE not in ("Case-007", "Case-008", "Case-009", "IntegTestCase-03"):
        set_section(config.MAIN_SECTION)


def set_section(name):
    """Switch the coordinator's 'Current section' dropdown to the demo section."""
    btn = None
    end = time.time() + 8
    while time.time() < end and btn is None:
        els = [e for e in driver.find_elements(By.XPATH, '//button[@aria-label="Current section" or @aria-haspopup="listbox"]') if e.is_displayed()]
        btn = next((e for e in els if "BSIT" in (e.text or "")), None)
        time.sleep(0.4)
    if btn is None:
        print("Section dropdown not found on this page", flush=True)
        return
    if name.lower() in (btn.text or "").lower():
        print(f"Section already: {name}", flush=True)
        return
    print(f"Current section is {btn.text.strip()!r}; switching to {name}", flush=True)
    try:
        btn.click()
    except WebDriverException:
        driver.execute_script("arguments[0].click()", btn)
    time.sleep(1.2)
    xp = (f'//*[@role="option"][contains(normalize-space(.),"{name}")] | '
          f'//li[contains(normalize-space(.),"{name}")]//button | //li[normalize-space(.)="{name}"]')
    opts = [e for e in driver.find_elements(By.XPATH, xp) if e.is_displayed()]
    if not opts:
        opts = [e for e in driver.find_elements(By.XPATH, f'//*[normalize-space(text())="{name}"]') if e.is_displayed() and e != btn]
    if opts:
        try:
            opts[-1].click()
        except WebDriverException:
            driver.execute_script("arguments[0].click()", opts[-1])
        print(f"Section set to: {name}", flush=True)
        time.sleep(3)
    else:
        print("Section option not found", flush=True)


def login_student(acct=None, password=None):
    """Log in; if the account still has its initial password, set the shared test password automatically."""
    acct = acct or config.STUDENT
    start("student")
    for pw in ([password] if password else [acct["password"], config.NEW_STUDENT_NEW_PASSWORD]):
        type_into("Username", acct["username"])
        type_into("Password", pw)
        click("Sign In")
        time.sleep(4)
        if find("Username", timeout=2) is None:
            break
    first_login_cases = ("Case-004", "Case-010", "Case-011", "IntegTestCase-01", "IntegTestCase-02")
    if CASE not in first_login_cases and find("Save new password", timeout=3):
        fill_password_fields(acct["password"], config.NEW_STUDENT_NEW_PASSWORD, config.NEW_STUDENT_NEW_PASSWORD)
        click("Save new password")
        time.sleep(4)


def open_tab(label):
    click(label)
    time.sleep(2)


# ---------- finish ----------
def finish(expected):
    os.makedirs(SHOTS, exist_ok=True)
    time.sleep(1)
    path = os.path.join(SHOTS, f"{CASE}_2.png")
    try:
        driver.save_screenshot(path)
    except Exception:
        pass
    passed = bool(_checks) and all(_checks)
    print("-" * 60)
    print(f"{CASE} {'PASSED' if passed else 'FAILED'}: {expected}", flush=True)
    try:
        driver.quit()
    except Exception:
        pass
    sys.exit(0 if passed else 1)


def open_url(url):
    driver.get(url.strip())
    time.sleep(3)


def ask(prompt, wait=45):
    print(f">> {prompt} (type it and press Enter, or wait {wait}s to skip)", flush=True)
    try:
        import msvcrt
        typed, end = "", time.time() + wait
        while time.time() < end:
            if msvcrt.kbhit():
                ch = msvcrt.getwch()
                if ch in "\r\n":
                    return typed
                typed += ch
                end = time.time() + wait
            time.sleep(0.05)
        return typed
    except ImportError:
        return ""


def _crash_hook(exc_type, exc, tb):
    print(f"Error: {exc_type.__name__}: {str(exc).splitlines()[0] if str(exc) else ''}", flush=True)
    _checks.append(False)
    try:
        finish("(stopped because of an error)")
    except SystemExit:
        raise
    except Exception:
        pass


sys.excepthook = _crash_hook
