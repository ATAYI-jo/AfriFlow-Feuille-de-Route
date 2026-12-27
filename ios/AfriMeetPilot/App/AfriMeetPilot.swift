import SwiftUI
import LiveKit
import Combine

@main struct AfriMeetPilotApp: App {
    var body: some Scene { WindowGroup { PilotView() } }
}

@MainActor final class PilotModel: ObservableObject {
    @Published var url = ""
    @Published var token = ""
    @Published private(set) var connected = false
    @Published private(set) var waiting = false
    @Published private(set) var sharing = false
    @Published private(set) var busy = false
    @Published private(set) var status = "Salle d’essai uniquement"
    private var gate = SharingGate()
    private var room: Room?
    private var generation = UUID()
    private var observation: AnyCancellable?
    private var timer: AnyCancellable?

    init() {
        BroadcastManager.shared.shouldPublishTrack = false
        observation = BroadcastManager.shared.isBroadcastingPublisher.receive(on: DispatchQueue.main).dropFirst().sink { [weak self] active in
            Task { @MainActor in await self?.broadcastChanged(active) }
        }
        timer = Timer.publish(every: 0.5, on: .main, in: .common).autoconnect().sink { [weak self] now in
            Task { @MainActor in await self?.tick(now) }
        }
    }

    func join() async {
        guard !busy, !connected, let credentials = PilotCredentials(url: url, token: token) else {
            status = "Utiliser un jeton temporaire de salle afri-ios-test, dédié au partage."; return
        }
        guard !BroadcastManager.shared.isBroadcasting else {
            status = "Arrêter la diffusion iOS précédente avant de rejoindre."; return
        }
        busy = true; status = "Connexion…"; token = ""
        let r = Room(); room = r
        do {
            try await r.connect(url: credentials.url, token: credentials.token,
                roomOptions: RoomOptions(defaultScreenShareCaptureOptions:
                    ScreenShareCaptureOptions(fps: 20, appAudio: false, useBroadcastExtension: true)))
            connected = true; status = "Connecté à la salle d’essai. Aucun écran partagé."
        } catch {
            await r.disconnect(); room = nil; status = "Connexion refusée ou indisponible."
        }
        busy = false
    }

    func requestShare() {
        guard !busy, room?.connectionState == .connected,
              gate.arm(now: Date(), connected: connected, alreadyBroadcasting: BroadcastManager.shared.isBroadcasting) else { return }
        generation = UUID(); waiting = true; status = "Confirmer dans le sélecteur système iOS.";
        BroadcastManager.shared.requestActivation()
    }

    private func broadcastChanged(_ active: Bool) async {
        if !active {
            if waiting || sharing || gate.publishing { await stopShare("Partage arrêté.") }
            return
        }
        guard let r = room, gate.confirm(now: Date(), connected: r.connectionState == .connected && connected) else {
            BroadcastManager.shared.requestStop(); waiting = false; sharing = false; status = "Diffusion non autorisée dans cette salle."; return
        }
        waiting = false; busy = true; let attempt = generation
        do {
            let publication = try await r.localParticipant.setScreenShare(enabled: true)
            guard publication != nil, generation == attempt, gate.publishing, r.connectionState == .connected, BroadcastManager.shared.isBroadcasting else {
                try? await r.localParticipant.setScreenShare(enabled: false)
                BroadcastManager.shared.requestStop(); busy = false; return
            }
            sharing = true; status = "Écran partagé · aucun contrôle distant"
        } catch {
            await stopShare("Impossible de publier l’écran. Réessayer.")
        }
        busy = false
    }

    func stopShare(_ message: String = "Partage arrêté.") async {
        let hadShare = waiting || sharing || gate.publishing
        generation = UUID(); gate.cancel(); waiting = false; sharing = false
        if hadShare || BroadcastManager.shared.isBroadcasting { BroadcastManager.shared.requestStop() }
        if let room { try? await room.localParticipant.setScreenShare(enabled: false) }
        status = message
    }

    private func tick(_ now: Date) async {
        if gate.expire(now: now) { waiting = false; status = "Partage annulé. Réessayer si nécessaire." }
        if connected, room?.connectionState != .connected {
            // Never keep a broadcast running after loss of the media connection.
            if waiting || sharing || gate.publishing { await stopShare("Connexion interrompue ; partage arrêté.") }
            if room?.connectionState == .disconnected { connected = false; room = nil; status = "Salle déconnectée." }
        }
    }

    func leave() async {
        guard !busy || sharing else { return }
        busy = true; await stopShare(); await room?.disconnect(); room = nil; connected = false
        busy = false; status = "Salle quittée."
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
                HStack { Image(systemName: "video.circle.fill").font(.system(size: 36)); VStack(alignment: .leading) { Text("AfriMeet").font(.title.bold()); Text("by AfriFlow · Pilote iOS").font(.caption) }; Spacer() }.foregroundStyle(green)
                Text("Partage d’écran natif").font(.title2.bold())
                Text("Cette version d’essai ne rejoint aucune réunion réelle. Elle ne capte ni le microphone ni le son des applications.").font(.subheadline).foregroundStyle(.secondary)
                if !model.connected {
                    TextField("wss://…livekit.cloud", text: $model.url).textContentType(.URL).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled().textFieldStyle(.roundedBorder)
                    SecureField("Jeton temporaire d’essai", text: $model.token).textInputAutocapitalization(.never).autocorrectionDisabled().textFieldStyle(.roundedBorder)
                    Button("Rejoindre la salle d’essai") { Task { await model.join() } }.buttonStyle(.borderedProminent).tint(green).disabled(model.busy)
                } else {
                    if model.waiting || model.sharing {
                        Button(model.sharing ? "Arrêter le partage" : "Annuler") { Task { await model.stopShare() } }.buttonStyle(.borderedProminent).tint(.red)
                    } else {
                        Button("Partager mon écran") { model.requestShare() }.buttonStyle(.borderedProminent).tint(green).disabled(model.busy)
                    }
                    Button("Quitter la salle") { Task { await model.leave() } }.buttonStyle(.bordered).disabled(model.busy && !model.sharing)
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
