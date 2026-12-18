"""Local Chrome test against the development server on 8916."""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(reduced_motion="reduce")
    page.set_default_timeout(16000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("http://127.0.0.1:8916")
    page.click("#heroDuplex")
    page.wait_for_selector("#usePrinted")
    page.fill("#distance", "-4")
    page.click("#spanX")
    expect(page.locator("#calibration")).to_contain_text("positive distance")
    page.click("#usePrinted")
    page.wait_for_selector("#rooms input")
    page.check("#confirmPlan")
    # Simulate losing connectivity on just the upper drawing.
    page.route("**/api/blueprints/analyze*", lambda route: route.abort(), times=1)
    page.click("#gen")
    expect(page.locator("#levelStatus")).to_contain_text("Retry this floor", timeout=12000)
    assert page.is_disabled("#gen")
    page.click("#retryLevel")
    page.wait_for_selector("#usePrinted")
    assert page.input_value("#planName") == "First"
    page.click("#usePrinted")
    page.wait_for_selector("#rooms input")
    page.check("#confirmPlan")
    page.click("#gen")
    page.wait_for_selector("#alignment")
    page.click("#backLevels")
    page.click("#cancelLevels")
    assert page.is_disabled("#gen")
    expect(page.locator("#gen")).to_have_text("Choose a drawing")
    page.click("#buildingSetup summary")
    page.set_input_files("#floorFiles", dict(name="broken.pdf",mimeType="application/pdf",buffer=b"%PDF-1.5\ninvalid"))
    expect(page.locator("#levelStatus")).to_contain_text("PDF", timeout=12000)
    expect(page.locator("#addLevels")).to_be_enabled()
    assert page.is_hidden("#startLevels") and page.is_disabled("#gen")
    assert not errors, errors
    print("Invalid width, failed upper floor, retry, alignment cancel and malformed PDF passed")
    browser.close()