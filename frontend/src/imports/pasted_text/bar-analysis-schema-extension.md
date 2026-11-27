# 6. Extend Bar Analysis Schema

Add these fields to every `bar_analysis` item:

```json
{
  "bar": "",
  "breakdown": "",
  "deeper_read": "",
  "technical_notes": "",
  "why_it_hits": "",
  "figurative_devices": [
    {
      "device_type": "double_entendre",
      "phrase": "",
      "short_explanation": "",
      "confidence": "strong",
      "entendre_layers": [
        {
          "layer_number": 1,
          "label": "Surface meaning",
          "meaning": "",
          "evidence": "",
          "interpretation_type": "literal"
        },
        {
          "layer_number": 2,
          "label": "Hidden meaning",
          "meaning": "",
          "evidence": "",
          "interpretation_type": "street"
        }
      ],
      "evidence_text": "",
      "why_it_hits": "",
      "youtube_value": "high",
      "display_priority": 1,
      "tags": ["wordplay", "double entendre"]
    }
  ],
  "metaphor_score": 0,
  "entendre_score": 0,
  "wordplay_density": 0
}
```

Rules:

- `figurative_devices` may be an empty array.
- Do not break imports for older song files that do not include this field.
- Default missing fields safely.
- Keep existing `technical_notes` intact.
- This layer enriches technical notes; it does not replace them.

---

# 7. Markdown Upload Format Add-On

For future Song Soliloquy `.md` files, allow an optional section inside each bar:

```md
### FIGURATIVE LANGUAGE

**Device type:** Double entendre  
**Phrase:** "quoted phrase"  
**Confidence:** Strong

**Entendre Layer 1 — Surface Meaning:**  
Plain explanation of the first meaning.

**Entendre Layer 2 — Hidden Meaning:**  
Plain explanation of the second meaning.

**Why both meanings work:**  
Explain the linguistic or contextual bridge.

**Why it hits:**  
Explain why this makes the bar more replayable, quotable, funny, dangerous, emotional, or technically impressive.
```

For triple entendres:

```md
### FIGURATIVE LANGUAGE

**Device type:** Triple entendre  
**Phrase:** "quoted phrase"  
**Confidence:** Strong

**Entendre Layer 1 — Surface Meaning:**  
First meaning.

**Entendre Layer 2 — Second Meaning:**  
Second meaning.

**Entendre Layer 3 — Third Meaning:**  
Third meaning.

**Why all three meanings work:**  
Explain the bridge between all three readings.
```

For metaphors:

```md
### FIGURATIVE LANGUAGE

**Device type:** Metaphor  
**Phrase:** "quoted phrase"  
**Confidence:** Confirmed

**Subject:** What is actually being described.  
**Image / Vehicle:** The image used to describe it.  
**Shared Meaning:** What traits transfer from image to subject.  
**Emotional Function:** What feeling or tone the metaphor creates.  
**Why it works:** Why the metaphor strengthens the bar.
```

---

# 8. Engine Instruction Patch

Add this instruction to the Song Soliloquy breakdown engine:

```text
When analyzing bars, detect metaphors, similes, double entendres, triple entendres, puns, idiom flips, symbolic language, and other figurative devices only when they are text-supported and meaningful.

For metaphors, identify the subject, image/vehicle, shared meaning, emotional function, and why the metaphor works.

For double entendres, provide two separate meanings. Label them clearly as Layer 1 and Layer 2. Explain why both meanings are plausible and how the artist makes both meanings work.

For triple entendres, provide three separate meanings. Label them clearly as Layer 1, Layer 2, and Layer 3. Only call something a triple entendre when all three readings are strong, plausible, and supported by the text, artist context, or cultural reference.

Do not force figurative language. If a phrase is not metaphorical or layered, say there is no major metaphor or entendre detected for that bar.

Add a confidence label: possible, strong, or confirmed.

Add a YouTube value label: low, medium, or high.

Place this information inside a dedicated FIGURATIVE LANGUAGE section under the bar analysis when relevant.
```

---

# 9. Website UI Patch

Add a new collapsible panel inside each Bar Analysis Card:

```txt
FIGURATIVE LANGUAGE
```

Panel should show:

- Device badges: Metaphor, Double Entendre, Triple Entendre, Pun, Symbolism, Idiom Flip.
- Highlighted phrase.
- Confidence badge.
- Short explanation.
- Layer-by-layer breakdown.
- Why it hits.
- YouTube value.
- Add to Script button.
- Add to OBS Overlay button.
- Save to Research Vault button.

## UI Components

### Metaphor Card

Fields:

```txt
Phrase
Subject
Image / Vehicle
Shared Meaning
Emotional Function
Why It Works
Confidence
```

### Entendre Card

Fields:

```txt
Phrase
Layer 1: Surface Meaning
Layer 2: Hidden Meaning
Layer 3: Third Meaning, if present
Why The Meanings Work Together
Confidence
Why It Hits
```

### Visual treatment

Use existing Midnight Matte / Rose Chrome system:

- Metaphor badge: chrome outline.
- Double entendre badge: rose-gold accent.
- Triple entendre badge: rose-gold + chrome stacked badge.
- Possible confidence: muted chrome.
- Strong confidence: rose gold.
- Confirmed confidence: rose gold with chrome check.

Do not change layout.

---

# 10. Bar Explorer Filter Patch

Add filters:

```txt
Metaphor
Extended Metaphor
Double Entendre
Triple Entendre
Pun
Symbolism
Idiom Flip
High YouTube Value
Confirmed Only
Possible Interpretations
```

Add sorting:

```txt
Sort by Wordplay Density
Sort by Entendre Score
Sort by Metaphor Score
Sort by YouTube Value
Sort by Confidence
```

---

# 11. Hottest Bar Scoring Patch

Update Hottest Bar scoring to consider figurative craft:

```txt
Wordplay: existing score
Originality: existing score
Emotional weight: existing score
Quotability: existing score
Delivery potential: existing score
Layered meaning: increase if metaphors or entendres are strong
Entendre complexity: new sub-score
Metaphor strength: new sub-score
Replay factor: increase if a listener would rewind to catch the second or third meaning
```

Do not allow entendre complexity to automatically win. A simple emotional bar can still be the hottest bar if it carries more weight.

---

# 12. NotebookLM Pack Patch

Add optional NotebookLM section:

```md
## Figurative Language Index

### Metaphors
- Bar:
- Phrase:
- Subject:
- Image / Vehicle:
- Shared Meaning:
- Emotional Function:
- Why It Works:

### Double Entendres
- Bar:
- Phrase:
- Layer 1:
- Layer 2:
- Why Both Meanings Work:
- Confidence:

### Triple Entendres
- Bar:
- Phrase:
- Layer 1:
- Layer 2:
- Layer 3:
- Why All Three Meanings Work:
- Confidence:

### Questions For NotebookLM
- Which bars use the strongest metaphors?
- Which bars contain layered meanings?
- Where does the artist use double entendre or triple entendre?
- Which figurative device most changes how the song should be interpreted?
- Which layered bar has the highest YouTube discussion value?
```

---
