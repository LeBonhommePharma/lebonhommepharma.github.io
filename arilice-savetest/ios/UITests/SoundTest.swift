import XCTest
// what the sound does in Safari on an iPhone when the phone itself interrupts it
final class SoundTest: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); var frame = CGRect.zero
  func spot(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate { safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: frame.minX + x, dy: frame.minY + y)) }
  func read(_ label: String) { let t = safari.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS 'SND'")).firstMatch; print("NOTE \(label): \(t.waitForExistence(timeout: 8) ? t.label : "no text")") }
  func testSound() {
    continueAfterFailure = true; safari.launch(); sleep(3); for b in ["Continue", "Not Now", "Skip"] where safari.buttons[b].exists { safari.buttons[b].tap(); sleep(1) }
    safari.open(URL(string: "http://localhost:8098/arilice/")!); let c = safari.webViews.images.firstMatch; _ = c.waitForExistence(timeout: 25); sleep(4); frame = c.exists ? c.frame : safari.webViews.firstMatch.frame
    let h = frame.height, w = min(frame.width, h * 0.68), u = min(w / 390, h / 640), water = h * 0.53, off = (frame.width - w) / 2, gap = 11 * u, card = min(132 * u, h * 0.215), y0 = h - 14 * u - 2 * card - gap
    spot(off + w * 0.155, water - 62 * u).tap(); sleep(2); spot(off + w * 0.25, y0 + card * 0.7).tap(); sleep(3); read("carol started")
    spot(off + w * 0.3, h * 0.8).press(forDuration: 14, thenDragTo: spot(off + w * 0.7, h * 0.8)); read("14 s with the finger down")
    XCUIDevice.shared.press(.home); sleep(4); safari.activate(); sleep(3); read("back from the home screen, untouched")
    spot(off + w / 2, h * 0.47).tap(); sleep(4); read("carol resumed by a tap")
    XCUIDevice.shared.siriService.activate(voiceRecognitionText: "what time is it"); sleep(6); XCUIDevice.shared.press(.home); sleep(2); safari.activate(); sleep(3); read("after Siri, untouched"); spot(off + w / 2, h * 0.47).tap(); sleep(4); read("after Siri, tapped")
  }
}
