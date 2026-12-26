import XCTest
// what the sound does in Safari on an iPhone when the phone itself interrupts it
final class SoundTest: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari"); var frame = CGRect.zero
  func spot(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate { safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: frame.minX + x, dy: frame.minY + y)) }
  func read(_ label: String) { let t = safari.webViews.staticTexts.matching(NSPredicate(format: "label CONTAINS 'SND'")).firstMatch; print("NOTE \(label): \(t.waitForExistence(timeout: 8) ? t.label : "no text")") }
  func shot(_ name: String) {
    let im = XCUIScreen.main.screenshot().image, s = CGSize(width: 300, height: 300 * im.size.height / im.size.width), f = UIGraphicsImageRendererFormat(); f.scale = 1
    let small = UIGraphicsImageRenderer(size: s, format: f).image { _ in im.draw(in: CGRect(origin: .zero, size: s)) }, t = small.jpegData(compressionQuality: 0.6)!.base64EncodedString(); var i = t.startIndex, n = 0
    while i < t.endIndex { let j = t.index(i, offsetBy: 3000, limitedBy: t.endIndex) ?? t.endIndex; print("IMG \(name) \(n) \(t[i..<j])"); i = j; n += 1 }
  }
  func go(_ port: Int, _ who: String) {
    safari.open(URL(string: "http://localhost:\(port)/arilice/")!); sleep(8); let c = safari.webViews.firstMatch; frame = c.frame; print("NOTE \(who) frame \(frame)"); shot(who + "-1")
    let h = frame.height, w = min(frame.width, h * 0.68), u = min(w / 390, h / 640), water = h * 0.53, off = (frame.width - w) / 2, gap = 11 * u, card = min(132 * u, h * 0.215), y0 = h - 14 * u - 2 * card - gap
    spot(off + w * 0.155, water - 62 * u).tap(); sleep(2); shot(who + "-2"); spot(off + w * 0.25, y0 + card * 0.7).tap(); sleep(4); shot(who + "-3"); read(who + ", carol started")
    spot(off + w * 0.3, h * 0.8).press(forDuration: 22, thenDragTo: spot(off + w * 0.7, h * 0.8)); read(who + ", 22 s with the finger down")
    XCUIDevice.shared.press(.home); sleep(4); safari.activate(); sleep(3); read(who + ", back from the home screen, untouched"); spot(off + w / 2, h * 0.47).tap(); sleep(4); shot(who + "-4"); read(who + ", then tapped")
  }
  func testSound() {
    continueAfterFailure = true; safari.launch(); sleep(3); for b in ["Continue", "Not Now", "Skip"] where safari.buttons[b].exists { safari.buttons[b].tap(); sleep(1) }
    go(8099, "warmup"); go(8098, "live")
  }
}
