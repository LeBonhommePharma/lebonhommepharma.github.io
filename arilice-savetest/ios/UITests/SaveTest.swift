import XCTest
// Safari on an iPhone simulator, driven with a finger: win a star, hang it, close Safari for good, open the same link.
final class SaveTest: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  var frame = CGRect.zero
  func shot(_ name: String) {
    let im = XCUIScreen.main.screenshot().image, s = CGSize(width: 300, height: 300 * im.size.height / im.size.width), f = UIGraphicsImageRendererFormat(); f.scale = 1
    let small = UIGraphicsImageRenderer(size: s, format: f).image { _ in im.draw(in: CGRect(origin: .zero, size: s)) }, t = small.jpegData(compressionQuality: 0.6)!.base64EncodedString(); var i = t.startIndex, n = 0
    while i < t.endIndex { let j = t.index(i, offsetBy: 3000, limitedBy: t.endIndex) ?? t.endIndex; print("IMG \(name) \(n) \(t[i..<j])"); i = j; n += 1 }
  }
  func spot(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate { safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: frame.minX + x, dy: frame.minY + y)) }
  func visit(_ link: String, _ label: String) {
    safari.launch(); sleep(3); for b in ["Continue", "Not Now", "Skip"] where safari.buttons[b].exists { safari.buttons[b].tap(); sleep(1) }
    safari.open(URL(string: link)!); let c = safari.webViews.images.firstMatch; let seen = c.waitForExistence(timeout: 25); sleep(5); frame = seen ? c.frame : safari.webViews.firstMatch.frame
    print("NOTE \(label) canvas \(seen) frame \(frame) window \(safari.frame)")
  }
  func measures() -> (w: CGFloat, h: CGFloat, u: CGFloat, x: CGFloat, water: CGFloat, th: CGFloat, half: CGFloat, off: CGFloat) {
    let h = frame.height, w = min(frame.width, h * 0.68), u = min(w / 390, h / 640), water = h * 0.53, th = min(water - 96 * u, w * 0.7); return (w, h, u, frame.width / 2, water, th, th * 0.45, (frame.width - w) / 2)
  }
  func testStar() {
    visit("https://thebonhomme.com/arilice/", "first"); shot("ios1-first"); var m = measures()
    spot(m.off + m.w * 0.84, m.water + 82 * m.u).tap(); sleep(2); shot("ios2-songs")
    let gap = 11 * m.u, card = min(132 * m.u, m.h * 0.215), y0 = m.h - 14 * m.u - 2 * card - gap; spot(m.off + m.w * 0.75, y0 + card * 0.7).tap(); sleep(12); shot("ios3-carol")
    sleep(43); shot("ios4-end"); sleep(4); spot(m.x, m.h / 2).tap(); sleep(3); shot("ios5-star-won")
    let from = spot(m.x, m.h * 0.46 - 60 * m.u), to = spot(m.x - m.half * 0.55, m.water + m.th * 0.3 + 26 * m.u); from.press(forDuration: 0.3, thenDragTo: to, withVelocity: 260, thenHoldForDuration: 0.3); usleep(900_000); shot("ios6-hung")
    sleep(1); safari.terminate(); print("NOTE Safari closed, state \(safari.state.rawValue)"); sleep(2)
    visit("https://thebonhomme.com/arilice/", "again"); shot("ios7-again"); m = measures()
    // now in the middle of a carol
    spot(m.off + m.w * 0.155, m.water - 62 * m.u).tap(); sleep(2); spot(m.off + m.w * 0.25, y0 + card * 0.7).tap(); sleep(14); shot("ios8-carol-before"); safari.terminate(); sleep(2); visit("https://thebonhomme.com/arilice/", "carol"); shot("ios9-carol-after")
  }
  func testFramed() {                                       // the cause: the same page inside another site
    visit("http://localhost:8099/", "framed"); let m = measures(); shot("fr1-first"); spot(m.off + m.w - 32 * m.u, 32 * m.u).tap(); sleep(3); shot("fr2-sound-off"); sleep(2)
    safari.terminate(); sleep(2); visit("http://localhost:8099/", "framed again"); shot("fr3-again")
  }
}
