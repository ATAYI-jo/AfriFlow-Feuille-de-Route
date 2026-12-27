import SwiftUI
import LiveKit
import Combine
#if !targetEnvironment(simulator)
#if canImport(ScreenCaptureKit)
import ScreenCaptureKit
#else
#error("ScreenCaptureKit is required for the iOS 27 device pilot; no ReplayKit fallback.")
#endif
#endif

enum NativeScreenShareAvailability {
    @MainActor static var available: Bool {
        #if !targetEnvironment(simulator) && canImport(ScreenCaptureKit)
        return SCContentSharingPicker.shared.isAvailable
        #else
        return false
        #endif
    }

    static var supportedBuild: Bool {
        #if !targetEnvironment(simulator) && canImport(ScreenCaptureKit)
        return true
        #else
        return false
        #endif
    }
}

@main struct AfriMeetPilot27App: App {
    var body: some Scene { WindowGroup { PilotView() } }
}

@MainActor final class PilotModel: ObservableObject {
    @Published var url = ""
    @Published var token = ""
    @Published private(set) var connected = false
    @Published private(set) var waiting = false
    @Published private(set) var sharing = false
    @Published private(set) var busy = false
    @Published private(set) var status = NativeScreenShareAvailability.supportedBuild ? "Salle d’essai uniquement" : "Simulateur : capture système indisponible. Tests locaux uniquement."
    private var gate = SharingGate()
    private var room: Room?
    private var generation = UUID()
    private var timer: AnyCancellable?
    private var pendingRequest: UUID?
    private var stopping = false
    private var leaving = false

    init() {
        BroadcastManager.shared.shouldPublishTrack = false
        timer = Timer.publish(every: 0.5, on: .main, in: .common).autoconnect().sink { [weak self] now in
            Task { @MainActor in await self?.tick(now) }
        }
    }

    func join() async {
        guard NativeScreenShareAvailability.supportedBuild else { status = "Capture système indisponible sur le simulateur. Aucune connexion ouverte."; return }
        guard !busy, !connected, let credentials = PilotCredentials(url: url, token: token) else {
            status = "Utiliser un jeton temporaire de salle afri-ios-test, dédié au partage."; return
        }
        busy = true; status = "Connexion…"; token = ""
        let r = Room(); room = r
        do {
            try await r.connect(url: credentials.url, token: credentials.token,
                roomOptions: RoomOptions(defaultScreenShareCaptureOptions:
                    ScreenShareCaptureOptions(appAudio: false, useBroadcastExtension: false, useScreenCaptureKit: true)))
            connected = true; status = "Connecté à la salle d’essai. Aucun écran partagé."
        } catch {
            await r.disconnect(); room = nil; status = "Connexion refusée ou indisponible."
        }
        busy = false
    }

    func requestShare() async {
        // Disallow LiveKit's fallback to an in-app ReplayKit share when the native picker is unavailable.
        guard NativeScreenShareAvailability.available else {
            status = "Sélecteur de partage système indisponible sur cet appareil."; return
        }
        guard !busy, !stopping, !leaving, let r = room, r.connectionState == .connected,
              gate.arm(now: Date(), connected: connected, alreadyBroadcasting: r.localParticipant.isScreenShareEnabled()) else { return }
        generation = UUID(); let attempt = generation; pendingRequest = attempt
        waiting = true; busy = true; status = "Confirmer dans le sélecteur système iOS."
        defer {
            if pendingRequest == attempt { pendingRequest = nil }
            if room === r && !stopping && !leaving { busy = false }
        }
        do {
            let publication = try await r.localParticipant.setScreenShare(enabled: true)
            guard room === r, generation == attempt, !stopping, !leaving, publication != nil,
                  gate.confirm(now: Date(), connected: connected && r.connectionState == .connected) else {
                try? await r.localParticipant.setScreenShare(enabled: false)
                if room === r && generation == attempt { gate.cancel(); waiting = false; sharing = false; status = "Partage annulé." }
                return
            }
            waiting = false; sharing = true; status = "Écran partagé · aucun contrôle distant"
        } catch {
            if room === r && generation == attempt {
                gate.cancel(); waiting = false; sharing = false; status = "Partage annulé ou indisponible."
            }
        }
    }

    func stopShare(_ message: String = "Partage arrêté.") async {
        guard !stopping else { return }
        stopping = true; generation = UUID(); gate.cancel(); waiting = false; sharing = false
        if let room { try? await room.localParticipant.setScreenShare(enabled: false) }
        status = message; stopping = false
        if !leaving { busy = pendingRequest != nil }
    }

    private func tick(_ now: Date) async {
        guard !stopping, !leaving else { return }
        if gate.expire(now: now) { await stopShare("Partage annulé. Réessayer si nécessaire.") }
        if connected, room?.connectionState != .connected {
            if waiting || sharing || gate.publishing { await stopShare("Connexion interrompue ; partage arrêté.") }
            if room?.connectionState == .disconnected { connected = false; room = nil; status = "Salle déconnectée." }
        } else if sharing, room?.localParticipant.isScreenShareEnabled() != true {
            // The system can stop the share without using the app button.
            await stopShare("Partage arrêté depuis iOS.")
        }
    }

    func leave() async {
        guard !leaving, !stopping, connected else { return }
        leaving = true; busy = true; await stopShare(); await room?.disconnect(); room = nil; connected = false
        pendingRequest = nil; leaving = false; busy = false; status = "Salle quittée."
    }
}

struct PilotView: View {
    @StateObject private var model = PilotModel()
    @Environment(\.accessibilityReduceMotion) var reduceMotion
    @Environment(\.colorScheme) var theme
    private let green = Color(red: 0.05, green: 0.53, blue: 0.37)
    private let ice = Color(red: 0.32, green: 0.86, blue: 0.72)
    @State private var pulse = false
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                HStack { Image(systemName: "video.circle.fill").font(.system(size: 36)); VStack(alignment: .leading) { Text("AfriMeet").font(.title.bold()); Text("by AfriFlow · Pilote iOS 27").font(.caption) }; Spacer() }.foregroundStyle(green)
                Text("Partage d’écran natif").font(.title2.bold())
                Text("Cette version d’essai ne rejoint aucune réunion réelle. Elle ne capte ni le microphone ni le son des applications.").font(.subheadline).foregroundStyle(.secondary)
                if !model.connected {
                    TextField("wss://…livekit.cloud", text: $model.url).textContentType(.URL).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled().textFieldStyle(.roundedBorder)
                    SecureField("Jeton temporaire d’essai", text: $model.token).textInputAutocapitalization(.never).autocorrectionDisabled().textFieldStyle(.roundedBorder)
                    Button("Rejoindre la salle d’essai") { Task { await model.join() } }.buttonStyle(.borderedProminent).tint(green).disabled(model.busy || !NativeScreenShareAvailability.supportedBuild)
                } else {
                    if model.waiting || model.sharing {
                        Button(model.sharing ? "Arrêter le partage" : "Annuler") { Task { await model.stopShare() } }.buttonStyle(.borderedProminent).tint(.red)
                    } else {
                        Button("Partager mon écran") { Task { await model.requestShare() } }.buttonStyle(.borderedProminent).tint(green).disabled(model.busy)
                    }
                    Button("Quitter la salle") { Task { await model.leave() } }.buttonStyle(.bordered).disabled(model.busy && !model.waiting && !model.sharing)
                }
                Text(model.status).font(.footnote.weight(.medium))
                Spacer(minLength: 24)
                if model.sharing { Label("AfriMeet · Écran partagé", systemImage: "waveform").font(.subheadline.bold()).frame(maxWidth: .infinity).padding(10).background(.ultraThinMaterial, in: Capsule()).foregroundStyle(green) }
            }.padding(24)
        }
        .overlay {
            if model.sharing { RoundedRectangle(cornerRadius: 22).stroke(ice.opacity(pulse ? 0.95 : 0.65), lineWidth: 3).padding(2).allowsHitTesting(false).accessibilityHidden(true) }
        }
        .onChange(of: model.sharing) { active in
            pulse = false
            if active && !reduceMotion { withAnimation(.easeInOut(duration: 1.2).repeatForever(autoreverses: true)) { pulse = true } }
        }
    }
}
