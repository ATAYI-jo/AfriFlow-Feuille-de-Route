import Foundation

/// The test client never connects to a real meeting. LiveKit still authenticates
/// the token server-side; this unverified JWT payload is an additional local fence.
struct PilotCredentials {
    let url: String
    let token: String

    init?(url: String, token: String, now: Date = Date()) {
        guard let endpoint = URLComponents(string: url), endpoint.scheme == "wss",
              let host = endpoint.host?.lowercased(), host.hasSuffix(".livekit.cloud"),
              endpoint.user == nil, endpoint.password == nil, endpoint.port == nil,
              endpoint.query == nil, endpoint.fragment == nil,
              endpoint.path.isEmpty || endpoint.path == "/" else { return nil }
        let fields = token.split(separator: ".", omittingEmptySubsequences: false)
        guard fields.count == 3, fields.allSatisfy({ !$0.isEmpty }), token.count < 8192 else { return nil }
        var payload = String(fields[1]).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        payload += String(repeating: "=", count: (4-payload.count%4)%4)
        guard let data = Data(base64Encoded: payload),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let video = json["video"] as? [String: Any],
              let room = video["room"] as? String, room.hasPrefix("afri-ios-test-"),
              let identity = json["sub"] as? String, identity.hasPrefix("pilot-"),
              video["roomJoin"] as? Bool == true,
              let exp = json["exp"] as? Double, exp > now.timeIntervalSince1970,
              exp - now.timeIntervalSince1970 <= 3600,
              video["canPublish"] as? Bool == true,
              let sources = video["canPublishSources"] as? [String], sources == ["screen_share"] else { return nil }
        self.url = url; self.token = token
    }
}

/// Every capture requires one fresh share click followed by Apple's picker.
struct SharingGate {
    private(set) var deadline: Date?
    private(set) var publishing = false
    mutating func arm(now: Date, connected: Bool, alreadyBroadcasting: Bool) -> Bool {
        guard connected, !alreadyBroadcasting, deadline == nil, !publishing else { return false }
        deadline = now.addingTimeInterval(30); return true
    }
    mutating func confirm(now: Date, connected: Bool) -> Bool {
        guard connected, let deadline, now <= deadline, !publishing else { cancel(); return false }
        self.deadline = nil; publishing = true; return true
    }
    mutating func cancel() { deadline = nil; publishing = false }
    mutating func expire(now: Date) -> Bool {
        guard let deadline, now > deadline else { return false }
        self.deadline = nil; return true
    }
}
