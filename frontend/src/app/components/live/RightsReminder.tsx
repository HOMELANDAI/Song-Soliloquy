import { LC } from "./LiveTheme";

export function RightsReminder() {
  return (
    <div style={{
      background: "rgba(212, 146, 122, 0.06)",
      border: `1px solid rgba(212, 146, 122, 0.2)`,
      borderRadius: 10, padding: "14px 18px",
      fontFamily: "system-ui, sans-serif", fontSize: 12, color: LC.muted, lineHeight: 1.7,
    }}>
      <span style={{ fontFamily: LC.mono, fontSize: 9, letterSpacing: "0.2em", textTransform: "uppercase", color: LC.rose, display: "block", marginBottom: 6 }}>
        Rights Reminder
      </span>
      Use short clips only when necessary for commentary. Avoid playing full songs or extended uninterrupted copyrighted audio.
      Keep your stream centered on <strong style={{ color: LC.text }}>criticism, commentary, education, and transformation</strong>.
      Song Soliloquy does not store stream keys, RTMP credentials, or platform account tokens.
    </div>
  );
}
