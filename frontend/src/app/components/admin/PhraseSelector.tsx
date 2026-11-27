import { useRef, useState } from "react";
import { cn } from "../ui/utils";

interface Props {
  lineText: string;
  selectedPhrase: string;
  onPhraseSelect: (phrase: string) => void;
  disabled?: boolean;
}

/**
 * Renders a line of lyrics as selectable text.
 * The user highlights a substring to set the confirmed phrase.
 */
export function PhraseSelector({ lineText, selectedPhrase, onPhraseSelect, disabled }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [localHighlight, setLocalHighlight] = useState(selectedPhrase);

  const handleMouseUp = () => {
    if (disabled) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const phrase = sel.toString().trim();
    if (!phrase) return;
    // Only accept if the phrase is a substring of the line
    if (lineText.includes(phrase)) {
      setLocalHighlight(phrase);
      onPhraseSelect(phrase);
    }
    sel.removeAllRanges();
  };

  // Render line with highlight
  const renderWithHighlight = () => {
    const phrase = localHighlight || selectedPhrase;
    if (!phrase || !lineText.includes(phrase)) {
      return <span>{lineText}</span>;
    }
    const idx = lineText.indexOf(phrase);
    return (
      <>
        <span>{lineText.slice(0, idx)}</span>
        <mark className="rounded bg-gold/30 text-gold px-0.5">{phrase}</mark>
        <span>{lineText.slice(idx + phrase.length)}</span>
      </>
    );
  };

  return (
    <div className="space-y-1.5">
      <p className="font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60">
        {disabled ? "Line" : "Select the exact phrase ↓"}
      </p>
      <div
        ref={ref}
        onMouseUp={handleMouseUp}
        className={cn(
          "rounded-md border px-3 py-2.5 font-display text-sm leading-relaxed select-text",
          disabled
            ? "border-white/8 bg-black/20 text-smoke/60 cursor-not-allowed"
            : "border-gold/30 bg-gold/5 text-offwhite cursor-text hover:border-gold/50"
        )}
      >
        {renderWithHighlight()}
      </div>
      {!disabled && (
        <p className="font-mono-meta text-[10px] text-smoke/50">
          Click and drag to highlight the exact phrase
          {localHighlight && (
            <> · Selected: <span className="text-gold">"{localHighlight}"</span></>
          )}
        </p>
      )}
    </div>
  );
}
