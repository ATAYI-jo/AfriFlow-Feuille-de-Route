import LiveKit

// ReplayKit hands the user's explicitly approved screen samples to LiveKit.
// This extension stores no frames, credentials or recording on disk.
final class SampleHandler: LKSampleHandler, @unchecked Sendable {}
