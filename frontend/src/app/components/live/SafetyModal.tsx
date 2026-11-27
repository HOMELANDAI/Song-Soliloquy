import { LC, btn } from "./LiveTheme";

interface Props {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function SafetyModal({ open, onConfirm, onCancel }: Props) {
  if (!open) return null;
  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 9999,
      background: "rgba(6,12,26,0.85)", backdropFilter: "blur(8px)",
      display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      <div style={{
        maxWidth: 480, width: "90%",
        background: "#0c1428", border: `1px solid ${LC.border}`,
        borderRadius: 16, padding: "40px 36px",
        boxShadow: `0 0 60px rgba(6,12,26,0.9), 0 0 0 1px ${LC.border}`,
      }}>
        <div style={{ fontFamily: LC.mono, fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase", color: LC.live, marginBottom: 16 }}>
          ⚠ Start Live Stream
        </div>
        <h2 style={{ fontFamily: LC.serif, fontSize: 22, fontWeight: 400, color: LC.text, marginBottom: 14, lineHeight: 1.3 }}>
          Confirm before going live.
        </h2>
        <ul style={{ fontFamily: "system-ui, sans-serif", fontSize: 13, color: LC.muted, lineHeight: 1.8, marginBottom: 28, paddingLeft: 18 }}>
          <li>OBS is connected and your scene is set.</li>
          <li>Stream destination is configured inside OBS — not stored here.</li>
          <li>Your microphone and audio routing are correct.</li>
          <li>No stream key or account credential is stored in Song Soliloquy.</li>
        </ul>
        <div style={{ display: "flex", gap: 12 }}>
          <button style={btn("danger")} onClick={onConfirm}>Go Live Now</button>
          <button style={btn("ghost")} onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}
