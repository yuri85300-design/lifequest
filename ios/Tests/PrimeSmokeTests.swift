import XCTest

final class PrimeSmokeTests: XCTestCase {
    func testRealWebKitRuntime() {
        let app = XCUIApplication()
        app.launchArguments = ["--prime-smoke"]
        app.launch()
        let status = app.staticTexts["primeStatus"]
        XCTAssertTrue(status.waitForExistence(timeout: 20))
        let ready = NSPredicate(format: "label == %@", "PRIME_IOS_SMOKE_PASS")
        let expectation = XCTNSPredicateExpectation(predicate: ready, object: status)
        XCTAssertEqual(XCTWaiter.wait(for: [expectation], timeout: 180), .completed, "Runtime probe: \(status.label)")
    }
}
