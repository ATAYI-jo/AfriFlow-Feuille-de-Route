import XCTest
@testable import AfriMeetPilot27
final class SharingGateTests: XCTestCase {
    @MainActor func testSimulatorCannotCaptureOrConnect() async {
        #if targetEnvironment(simulator)
        XCTAssertFalse(NativeScreenShareAvailability.supportedBuild)
        XCTAssertFalse(NativeScreenShareAvailability.available)
        let model = PilotModel()
        await model.join()
        XCTAssertFalse(model.connected)
        await model.requestShare()
        XCTAssertFalse(model.sharing)
        XCTAssertFalse(model.waiting)
        #endif
    }
    func testFreshExplicitConsent() {
        var g = SharingGate(); let now = Date()
        XCTAssertFalse(g.confirm(now: now, connected: true))
        XCTAssertFalse(g.arm(now: now, connected: false, alreadyBroadcasting: false))
        XCTAssertFalse(g.arm(now: now, connected: true, alreadyBroadcasting: true))
        XCTAssertTrue(g.arm(now: now, connected: true, alreadyBroadcasting: false))
        XCTAssertFalse(g.arm(now: now, connected: true, alreadyBroadcasting: false))
        XCTAssertTrue(g.confirm(now: now.addingTimeInterval(1), connected: true))
        XCTAssertTrue(g.publishing)
        g.cancel(); XCTAssertFalse(g.publishing)
        XCTAssertFalse(g.confirm(now: now, connected: true))
    }
    func testExpiryAndLossOfConnection() {
        var g = SharingGate(); let now = Date()
        XCTAssertTrue(g.arm(now: now, connected: true, alreadyBroadcasting: false))
        XCTAssertTrue(g.expire(now: now.addingTimeInterval(31)))
        XCTAssertFalse(g.confirm(now: now.addingTimeInterval(32), connected: true))
        XCTAssertTrue(g.arm(now: now, connected: true, alreadyBroadcasting: false))
        XCTAssertFalse(g.confirm(now: now, connected: false))
        XCTAssertFalse(g.publishing)
    }
    func testNoRealRoomsOrUnrestrictedGrants() throws {
        let now = Date(); let exp = now.timeIntervalSince1970 + 500
        func token(_ room: String, _ sources: [String]) throws -> String {
            let obj: [String: Any] = ["sub":"pilot-a", "exp":exp, "video":["room":room,"roomJoin":true,"canPublish":true,"canPublishSources":sources]]
            let data = try JSONSerialization.data(withJSONObject: obj)
            let b64 = data.base64EncodedString().replacingOccurrences(of:"+",with:"-").replacingOccurrences(of:"/",with:"_").replacingOccurrences(of:"=",with:"")
            return "header.\(b64).signature"
        }
        let url = "wss://demo.livekit.cloud"
        XCTAssertNotNil(PilotCredentials(url:url,token:try token("afri-ios-test-01",["screen_share"]),now:now))
        XCTAssertNil(PilotCredentials(url:url,token:try token("real-meeting",["screen_share"]),now:now))
        XCTAssertNil(PilotCredentials(url:url,token:try token("afri-ios-test-01",["camera","screen_share"]),now:now))
        XCTAssertNil(PilotCredentials(url:"https://demo.livekit.cloud",token:try token("afri-ios-test-01",["screen_share"]),now:now))
    }
}
