import type { SongAnalysis } from "./types";

// NOTE: All lyrics and analysis text below are ORIGINAL placeholder writing created
// for this demo. They intentionally do not reproduce any real copyrighted songs.

const primary: SongAnalysis = {
  id: "the-long-way-home",
  uploaded_at: "2026-06-28",
  metadata: {
    artist: "Ransom Vale",
    song: "The Long Way Home",
    producer: "Midnight Archive",
    project: "Evidence, Vol. II",
    release_date: "2025-11-14",
    featured_artists: ["Sister Ono"],
    track_number: "07",
    overall_mood: "grim, reflective, cinematic, spiritually burdened, defiant",
    main_themes: [
      "Survival",
      "Memory",
      "Betrayal",
      "Moral Conflict",
      "Pain Into Wisdom",
    ],
    narrative_perspective:
      "First person, past tense — an older narrator recounting the night everything changed.",
  },
  lyrics: [
    {
      section: "Verse 1",
      lines: [
        { id: "l1", text: "I kept the receipts of every promise that they burned,", barId: "b1" },
        { id: "l2", text: "counted lessons like a ledger, that's the interest that I earned.", barId: "b1" },
        { id: "l3", text: "Mama prayed in a language that the landlord couldn't read,", barId: "b2" },
        { id: "l4", text: "so I learned to translate hunger into hustle and a creed.", barId: "b2" },
        { id: "l5", text: "They said the block was a classroom with no bell and no recess,", barId: "b3" },
        { id: "l6", text: "graduated on a Tuesday, valedictorian of the mess.", barId: "b3" },
      ],
    },
    {
      section: "Hook",
      lines: [
        { id: "l7", text: "Took the long way home, every shortcut had a toll,", barId: "b4" },
        { id: "l8", text: "paid it down in pieces of a soul I can't console.", barId: "b4" },
        { id: "l9", text: "Took the long way home." },
      ],
    },
    {
      section: "Verse 2",
      lines: [
        { id: "l10", text: "My brother was a mirror till the glass began to lie,", barId: "b5" },
        { id: "l11", text: "now I flinch at my reflection when a stranger walks by.", barId: "b5" },
        { id: "l12", text: "Loyalty's a loaded word in a room full of blanks,", barId: "b6" },
        { id: "l13", text: "I salute the ones who left before they emptied out the tank.", barId: "b6" },
        { id: "l14", text: "God don't answer collect calls, but He listens to the pain,", barId: "b7" },
        { id: "l15", text: "I've been dialing since the funeral, still waiting on the rain.", barId: "b7" },
      ],
    },
  ],
  bar_analysis: [
    {
      id: "b1",
      bar: "I kept the receipts of every promise that they burned, / counted lessons like a ledger, that's the interest that I earned.",
      breakdown:
        "The narrator treats broken promises as documented transactions — nothing forgotten, everything itemized.",
      deeper_read:
        "'Receipts' doubles as proof and as the ashes of what was destroyed. Turning betrayal into 'interest earned' reframes trauma as compounding wisdom rather than pure loss.",
      technical_notes:
        "Extended financial conceit (receipts / ledger / interest / earned). Internal rhyme on burned/earned closes the couplet; soft alliteration on 'lessons like a ledger.'",
      why_it_hits:
        "It sets the song's thesis in two lines: memory is an accounting practice, and survival has a price you keep paying.",
      tags: ["thesis", "wordplay", "memory"],
      themes: ["Memory", "Betrayal"],
      references: ["accounting / bookkeeping imagery"],
      bar_type: ["Philosophical", "Technical"],
      youtube_potential: 88,
      quotability: 92,
      metaphor_score: 82,
      entendre_score: 40,
      wordplay_density: 78,
      figurative_devices: [
        {
          id: "fd-b1-1",
          bar_id: "b1",
          device_type: "extended_metaphor",
          phrase: "receipts / ledger / interest / earned",
          short_explanation: "The narrator's entire relationship with betrayal is reframed as an accounting ledger — every broken promise is a documented debit that eventually compounds into earned wisdom.",
          metaphor: {
            subject: "Personal memory of betrayal and loss",
            image_or_vehicle: "A financial ledger tracking debts and interest",
            shared_meaning: "Both ledgers and memories record what is owed. Both accrue value (or pain) over time without resolving.",
            emotional_function: "Replaces raw grief with controlled precision — the narrator is not overwhelmed; he is auditing.",
            cultural_context: "In communities excluded from formal banking, the ledger metaphor carries additional weight — personal accounting was survival.",
            why_it_works: "The conceit extends across the full couplet without strain. 'Interest earned' perfectly inverts the wound into a return, suggesting wisdom costs something but also pays something back.",
          },
          confidence: "confirmed",
          evidence_text: "Receipts, ledger, interest, and earned all belong to the same semantic domain. The extension is complete and unforced.",
          why_it_hits: "The metaphor reframes the whole song before the chorus — pain is now a tracked investment, not a loss. That shift changes the narrator's relationship to suffering.",
          youtube_value: "high",
          display_priority: 1,
          tags: ["extended metaphor", "accounting", "memory", "survival"],
        },
      ],
    },
    {
      id: "b2",
      bar: "Mama prayed in a language that the landlord couldn't read, / so I learned to translate hunger into hustle and a creed.",
      breakdown:
        "Faith and poverty collide: the mother's prayer can't pay rent, so the narrator converts need into a personal code.",
      deeper_read:
        "The 'language the landlord couldn't read' is faith itself — powerful but illegible to a system that only reads money. 'Creed' suggests hustle became a belief system.",
      technical_notes:
        "Translation motif carried across the couplet; consonance on hunger/hustle. Rhyme read/creed.",
      why_it_hits:
        "Ties the spiritual and the material together in one image, establishing the narrator's moral origin story.",
      tags: ["faith", "poverty", "origin"],
      themes: ["Survival", "Moral Conflict"],
      references: ["prayer", "tenancy / eviction"],
      bar_type: ["Personal Confession", "Religious Reference", "Street Wisdom"],
      youtube_potential: 79,
      quotability: 81,
    },
    {
      id: "b3",
      bar: "They said the block was a classroom with no bell and no recess, / graduated on a Tuesday, valedictorian of the mess.",
      breakdown:
        "The neighborhood is framed as a brutal school with no breaks; the narrator claims top honors in survival.",
      deeper_read:
        "'No bell and no recess' means the lessons never stop and there's no safe pause. Being 'valedictorian of the mess' is dark pride — excelling at something no one should have to learn.",
      technical_notes:
        "Sustained education metaphor; multi-syllable rhyme recess/mess. 'Graduated on a Tuesday' grounds the abstraction in a mundane specific.",
      why_it_hits:
        "Turns pain into a wry flex — the classic tension of pride and grief that fuels the whole record.",
      tags: ["metaphor", "pride", "survival"],
      themes: ["Survival", "Pain Into Wisdom"],
      references: ["school / graduation"],
      bar_type: ["Street Wisdom", "Punchline"],
      youtube_potential: 84,
      quotability: 90,
    },
    {
      id: "b4",
      bar: "Took the long way home, every shortcut had a toll, / paid it down in pieces of a soul I can't console.",
      breakdown:
        "The hook: avoiding easy paths still cost him; the price was paid in fragments of himself.",
      deeper_read:
        "'The long way home' is the moral route — slower, harder, but his. The 'toll' on shortcuts implies compromises he refused; yet even the honest road bankrupts the soul.",
      technical_notes:
        "Toll/soul/console triple rhyme; the payment metaphor rhymes back to Verse 1's ledger imagery.",
      why_it_hits:
        "It's the emotional refrain — a thesis about integrity's exhausting cost that listeners rewind.",
      tags: ["hook", "thesis", "integrity"],
      themes: ["Moral Conflict", "Pain Into Wisdom"],
      references: ["tollbooth / travel"],
      bar_type: ["Philosophical", "Emotional"],
      youtube_potential: 91,
      quotability: 95,
    },
    {
      id: "b5",
      bar: "My brother was a mirror till the glass began to lie, / now I flinch at my reflection when a stranger walks by.",
      breakdown:
        "A brother who once reflected him becomes distorted; now the narrator distrusts even his own image.",
      deeper_read:
        "Betrayal fractures identity, not just the relationship. If the mirror 'lies,' the self it showed was never trustworthy — paranoia bleeds into self-perception.",
      technical_notes:
        "Mirror/glass/reflection semantic cluster; rhyme lie/by. The turn from 'brother' to 'stranger' compresses a whole estrangement into one line.",
      why_it_hits:
        "Betrayal rendered as a cracked mirror is instantly visual and emotionally exact.",
      tags: ["betrayal", "identity", "imagery"],
      themes: ["Betrayal", "Memory"],
      references: ["mirror symbolism"],
      bar_type: ["Emotional", "Narrative"],
      youtube_potential: 86,
      quotability: 89,
    },
    {
      id: "b6",
      bar: "Loyalty's a loaded word in a room full of blanks, / I salute the ones who left before they emptied out the tank.",
      breakdown:
        "In a crowd of empty people, loyalty is dangerous; he respects those who walked away before running him dry.",
      deeper_read:
        "'Loaded' and 'blanks' pun on firearms — loyalty could go off, but the room is full of people with nothing real to give. Gratitude for those who left inverts the usual betrayal narrative.",
      technical_notes:
        "Double entendre on loaded/blanks; military 'salute' + 'emptied out the tank' extend the ammunition/vehicle imagery. Rhyme blanks/tank.",
      why_it_hits:
        "The gun wordplay is a genuine double meaning that reveals a mature, forgiving read on abandonment.",
      tags: ["double meaning", "loyalty", "wordplay"],
      themes: ["Betrayal", "Street Wisdom"],
      references: ["firearms", "military salute"],
      bar_type: ["Punchline", "Technical", "Street Wisdom"],
      youtube_potential: 90,
      quotability: 93,
      metaphor_score: 45,
      entendre_score: 96,
      wordplay_density: 92,
      figurative_devices: [
        {
          id: "fd-b6-1",
          bar_id: "b6",
          device_type: "double_entendre",
          phrase: "loaded word in a room full of blanks",
          short_explanation: "'Loaded' means both emotionally charged and a loaded firearm. 'Blanks' means both empty/useless people and ammunition cartridges with no projectile.",
          entendre_layers: [
            {
              layer_number: 1,
              label: "Surface — Empty people",
              meaning: "Loyalty is a dangerous thing to talk about when surrounded by people who are hollow, fake, and incapable of delivering on anything real.",
              evidence: "The word 'blanks' reads naturally as 'empty people' — people with no substance behind their words.",
              interpretation_type: "literal",
            },
            {
              layer_number: 2,
              label: "Hidden — Firearms",
              meaning: "Loyalty is a loaded weapon in a room full of people who are firing blanks — all noise, no damage. The narrator is the only one with something real to lose.",
              evidence: "'Loaded' is a standard firearms term. 'Blanks' are cartridges with powder but no bullet — they make the sound without delivering the impact. Both meanings hold simultaneously.",
              interpretation_type: "street",
            },
          ],
          confidence: "confirmed",
          evidence_text: "Both readings are independently coherent and grammatically supported. The firearms reading is strengthened by 'salute' and 'emptied out the tank' in the same couplet, extending the military/weapon semantic field.",
          why_it_hits: "The double meaning is perfectly constructed — neither reading requires the other to work, yet both work simultaneously. That's the technical ceiling of the bar.",
          youtube_value: "high",
          display_priority: 1,
          tags: ["double entendre", "firearms", "loyalty", "wordplay", "confirmed"],
        },
        {
          id: "fd-b6-2",
          bar_id: "b6",
          device_type: "idiom_flip",
          phrase: "I salute the ones who left",
          short_explanation: "Military 'salute' is repurposed to honor abandonment rather than service — inverting the conventional betrayal narrative.",
          confidence: "confirmed",
          evidence_text: "Saluting someone for leaving is contextually unusual. The narrator performs a loyalty ritual toward people who withdrew loyalty, suggesting the withdrawal itself was an act of protection.",
          why_it_hits: "The inversion reframes desertion as grace — a rare emotional maturity that makes this bar more memorable than a standard betrayal line.",
          youtube_value: "medium",
          display_priority: 2,
          tags: ["idiom flip", "loyalty", "military"],
        },
      ],
    },
    {
      id: "b7",
      bar: "God don't answer collect calls, but He listens to the pain, / I've been dialing since the funeral, still waiting on the rain.",
      breakdown:
        "The narrator can't reach God on demand, but believes his suffering is heard; he's been praying since a death.",
      deeper_read:
        "'Collect calls' — you can't make God pay the charge, faith isn't transactional. 'Waiting on the rain' is waiting for relief, cleansing, or an answer that may never fall.",
      technical_notes:
        "Telephone conceit (collect calls / dialing) meets weather imagery (rain); rhyme pain/rain. Enjambment stretches the plea across the couplet.",
      why_it_hits:
        "A devastating close: doubt and faith in the same breath, grief unresolved.",
      tags: ["faith", "grief", "imagery"],
      themes: ["Moral Conflict", "Pain Into Wisdom"],
      references: ["prayer", "telephone", "rain as relief"],
      bar_type: ["Religious Reference", "Emotional", "Philosophical"],
      youtube_potential: 87,
      quotability: 88,
      metaphor_score: 90,
      entendre_score: 30,
      wordplay_density: 65,
      figurative_devices: [
        {
          id: "fd-b7-1",
          bar_id: "b7",
          device_type: "extended_metaphor",
          phrase: "God don't answer collect calls / I've been dialing since the funeral",
          short_explanation: "Prayer is reframed as a collect phone call — a call the receiver has to accept and pay for. God doesn't accept the charges. The metaphor extends through 'dialing' in the next line.",
          metaphor: {
            subject: "Prayer — the act of asking God for an answer or relief",
            image_or_vehicle: "A collect phone call where the receiver must agree to pay",
            shared_meaning: "Both require the other party to accept before the communication can happen. Faith, like a collect call, cannot be forced through.",
            emotional_function: "Positions God not as absent but as unresponsive on the narrator's terms — creating a more nuanced, less bitter form of spiritual doubt.",
            cultural_context: "Collect calls were the primary method for incarcerated people to reach family in the 1990s–2000s. The image carries associations of desperation, distance, and waiting.",
            why_it_works: "The metaphor is precise: a collect call asks the other person to take on the cost of the connection. The narrator can't make God bear the cost of answering — that's the exact theological tension in the bar.",
          },
          confidence: "confirmed",
          evidence_text: "The telephone conceit extends naturally into 'dialing since the funeral' — the narrator has been making the same unanswered call since a specific loss.",
          why_it_hits: "The collect-call metaphor turns a theological statement into something immediate and material. Every listener who has ever made a collect call feels the exact weight of the bar.",
          youtube_value: "high",
          display_priority: 1,
          tags: ["extended metaphor", "prayer", "telephone", "faith", "grief"],
        },
        {
          id: "fd-b7-2",
          bar_id: "b7",
          device_type: "symbolism",
          phrase: "waiting on the rain",
          short_explanation: "Rain symbolizes simultaneous relief, cleansing, grief (tears), and divine response — all four readings are active.",
          confidence: "strong",
          evidence_text: "Rain appears across religious and cultural traditions as both punishment and blessing. In the context of grief and unanswered prayer, it functions as the answer that hasn't arrived yet.",
          why_it_hits: "The ambiguity of rain — is it relief or more suffering? — perfectly mirrors the narrator's unresolved spiritual state. The song ends without resolution, and the rain never falls.",
          youtube_value: "medium",
          display_priority: 2,
          tags: ["symbolism", "rain", "faith", "ambiguity"],
        },
      ],
    },
  ],
  raw_notes: {
    first_impressions: [
      "Feels like a eulogy disguised as a flex.",
      "The accounting/ledger imagery is the spine — track it across every verse.",
    ],
    major_themes: ["Survival as accounting", "Betrayal as a cracked mirror", "Transactional vs. unconditional faith"],
    possible_title_ideas: [
      "RANSOM WAS WARNING US",
      "The Line Everyone Missed in 'The Long Way Home'",
      "Pain, Pride & Pen Game",
    ],
    recurring_motifs: ["Money/ledger", "Mirrors", "Prayer & telephones", "Weather as relief"],
    best_discussion_points: [
      "How the financial metaphor reframes trauma",
      "The loaded/blanks double entendre",
      "Faith rendered as an unanswered phone call",
    ],
    strongest_quotables: [
      "Valedictorian of the mess.",
      "Loyalty's a loaded word in a room full of blanks.",
      "God don't answer collect calls, but He listens to the pain.",
    ],
    questions_the_song_raises: [
      "Is the narrator forgiving his brother or mourning him?",
      "Does taking 'the long way' redeem him or just exhaust him?",
    ],
    possible_visual_ideas: ["Ledger pages turning to ash", "A cracked mirror reassembling", "A rotary phone in the rain"],
    possible_b_roll_ideas: ["Rain on a window at night", "Empty classroom", "Payphone under a streetlight"],
    related_songs_artists_themes: ["Grim-reflection storytelling", "Same producer: Midnight Archive", "Survival-narrative canon"],
  },
  key_bars: [
    {
      id: "b4",
      bar: "Took the long way home, every shortcut had a toll, paid it down in pieces of a soul I can't console.",
      why_important: "It's the emotional thesis of the record — integrity has a body count.",
      theme: "Moral Conflict",
      classification: ["Philosophical", "Emotional"],
      discussion_value: 91,
      emotional_weight: 94,
      technical_craft: 86,
    },
    {
      id: "b6",
      bar: "Loyalty's a loaded word in a room full of blanks.",
      why_important: "Peak wordplay and the song's clearest statement on betrayal.",
      theme: "Betrayal",
      classification: ["Punchline", "Technical"],
      discussion_value: 90,
      emotional_weight: 78,
      technical_craft: 95,
    },
    {
      id: "b7",
      bar: "God don't answer collect calls, but He listens to the pain.",
      why_important: "Crystallizes the song's spiritual conflict in one image.",
      theme: "Pain Into Wisdom",
      classification: ["Religious Reference", "Philosophical"],
      discussion_value: 88,
      emotional_weight: 92,
      technical_craft: 84,
    },
    {
      id: "b1",
      bar: "I kept the receipts of every promise that they burned.",
      why_important: "Opens the ledger motif that structures the entire song.",
      theme: "Memory",
      classification: ["Philosophical", "Technical"],
      discussion_value: 85,
      emotional_weight: 80,
      technical_craft: 89,
    },
    {
      id: "b3",
      bar: "Graduated on a Tuesday, valedictorian of the mess.",
      why_important: "The dark-pride flex that defines the narrator's voice.",
      theme: "Survival",
      classification: ["Street Wisdom", "Punchline"],
      discussion_value: 83,
      emotional_weight: 74,
      technical_craft: 82,
    },
  ],
  hottest_bar: {
    bar: "Loyalty's a loaded word in a room full of blanks.",
    score: 96,
    why_it_wins:
      "It packs a firearm double entendre, an emotional thesis on betrayal, and a quotable cadence into a single line — the rare bar that works as wordplay and as wisdom at once.",
    surface_meaning:
      "Loyalty is risky to talk about when you're surrounded by people who are empty and unreliable.",
    hidden_meaning:
      "'Loaded' / 'blanks' pun on ammunition: loyalty is a weapon that could go off, but everyone around him is firing blanks — all noise, no substance.",
    technical_craft:
      "Double entendre, consonance (loaded/loyalty), and a clean internal setup that pays off on 'blanks.'",
    viewer_reaction_potential:
      "The kind of line that makes reactors pause and rewind — instant 'wait, run that back.'",
    youtube_discussion_value:
      "Perfect anchor for a whole segment on double meanings and how betrayal reframes loyalty.",
  },
  notebook_pack: {
    character_narrator_profile:
      "The narrator is an older survivor looking back on a formative loss — likely the death or betrayal of a brother figure. He is proud, guarded, and spiritually restless: he believes in God but resents divine silence. He wants the listener to understand that the 'right' path did not spare him; it simply cost him differently.",
    vocabulary_glossary: [
      { term: "collect call", definition: "A phone call the receiver pays for — used here to argue faith isn't transactional." },
      { term: "valedictorian", definition: "Top-ranked graduate; used ironically for mastering hardship." },
      { term: "blanks", definition: "Cartridges with no projectile — puns on empty, unreliable people." },
    ],
    cultural_references: [
      "Financial / bookkeeping culture (receipts, ledgers, interest)",
      "Church and prayer traditions",
      "American graduation rituals",
    ],
    similar_songs_or_comparison_points: [
      "Grim-reflection survival narratives",
      "Records built on a single sustained metaphor",
      "Other Midnight Archive productions",
    ],
    questions: [
      { category: "Meaning", question: "What is the central message of the song?" },
      { category: "Meaning", question: "Which bars best reveal the artist's worldview?" },
      { category: "Meaning", question: "What emotional conflict drives the narrator?" },
      { category: "Craft", question: "Where does the artist use double meaning or layered language?" },
      { category: "Craft", question: "Which rhyme patterns create the strongest performance impact?" },
      { category: "Craft", question: "How does cadence shape the listener's experience?" },
      { category: "Culture", question: "What cultural references deepen the song?" },
      { category: "Culture", question: "How does the artist balance survival, morality, ambition, and regret?" },
      { category: "Creator Use", question: "What is the strongest YouTube thesis?" },
      { category: "Creator Use", question: "Which bars should open the video?" },
    ],
    podcast_discussion_prompts: [
      "Trace the accounting metaphor from the first line to the hook — does it resolve?",
      "Is the narrator's faith growing or breaking by the final bar?",
      "How does the brother's betrayal reshape the narrator's sense of self?",
    ],
  },
  youtube_angle: {
    best_youtube_title: "The Bar Everyone Missed in Ransom Vale's 'The Long Way Home'",
    alternate_titles: [
      "RANSOM WAS WARNING US THE WHOLE TIME",
      "Why 'The Long Way Home' Hits Different",
      "Pain, Pride & Pen Game: Decoding Ransom Vale",
    ],
    hook_opening_line:
      "There's one line in this song that reframes the entire record — and almost everyone scrolls right past it.",
    main_thesis:
      "'The Long Way Home' argues that integrity doesn't save you from pain; it just changes the currency you pay in — and the whole song is built like a ledger to prove it.",
    three_strongest_talking_points: [
      { kind: "Theme / Meaning", text: "The accounting metaphor turns trauma into a balance sheet you never stop paying." },
      { kind: "Technical Craft", text: "The 'loaded / blanks' double entendre is the technical peak of the verse." },
      { kind: "Cultural / Emotional", text: "Faith as an unanswered collect call captures a generational spiritual conflict." },
    ],
    best_quote_to_open_with: "I kept the receipts of every promise that they burned.",
    best_quote_to_end_with: "God don't answer collect calls, but He listens to the pain.",
    suggested_thumbnail_text: [
      "THIS BAR EXPLAINS EVERYTHING",
      "THE LINE EVERYONE MISSED",
      "RANSOM WAS WARNING US",
      "PAIN, PRIDE & PEN GAME",
      "WHY THIS VERSE HITS DIFFERENT",
    ],
  },
  meters: {
    emotional_weight: 92,
    technical_density: 88,
    cultural_reference_density: 74,
    storytelling_clarity: 85,
    rewind_factor: 96,
  },
  entertainment_layers: {
    context_cards: [
      {
        card_id: "context-001",
        title: "The Accounting Metaphor's Roots",
        category: "Cultural Reference",
        related_bar_id: "b1",
        summary: "The 'receipts / ledger / interest' extended metaphor echoes a tradition in Black American vernacular of treating social debts as literal financial obligations — a language born of communities excluded from formal credit systems.",
        why_it_matters: "It reframes personal betrayal as a systemic pattern, not just a private wound.",
        viewer_value: "Opens a discussion about vernacular as resistance and community memory.",
        verification_status: "interpretive",
        source_notes: "Derived from the lyrics and cultural context; interpretive reading.",
        public_display: true,
      },
      {
        card_id: "context-002",
        title: "Collect Calls as a Generational Motif",
        category: "Historical Reference",
        related_bar_id: "b7",
        summary: "Collect calls — where the receiver pays — were a defining feature of incarceration communication in the 1990s–2000s. The image carries the weight of separation, dependency, and unanswered need.",
        why_it_matters: "Grounds the prayer metaphor in a specific material reality that older listeners will feel viscerally.",
        viewer_value: "Creates a rewind moment and a strong visual for B-roll or thumbnail.",
        verification_status: "verified",
        source_notes: "Historical fact. Prison phone systems widely documented.",
        public_display: true,
      },
      {
        card_id: "context-003",
        title: "The Blanks Pun — A Technical Surprise",
        category: "Technical Craft Surprise",
        related_bar_id: "b6",
        summary: "'Blanks' simultaneously means ammunition with no projectile (people who make noise but cause no damage) and people who are empty inside. The double meaning is constructed so precisely it works on both readings without strain.",
        why_it_matters: "Demonstrates the technical ceiling of the record — this bar is architecturally rare.",
        viewer_value: "Perfect clip for a 'run this back' Shorts segment.",
        verification_status: "interpretive",
        source_notes: "Close reading of the lyric; interpretive but strongly supported by context.",
        public_display: true,
      },
    ],
    what_you_might_have_missed: [
      "The accounting metaphor doesn't resolve — the ledger stays open at the end, suggesting the debt is still being carried.",
      "The narrator salutes people who LEFT before draining him — this is gratitude, not bitterness, which inverts the usual betrayal narrative.",
      "The rain in the final bar is simultaneously relief, tears, and divine response — all three readings are valid and intentional.",
      "'Graduated on a Tuesday' grounds an abstract metaphor in a throwaway specific. The mundane day makes the achievement sadder.",
    ],
    production_lens: {
      producer_notes: "Midnight Archive is known for pitched-down organ loops, ambient room tone, and minimal percussion — production that creates emotional space rather than filling it.",
      beat_mood: "Noir, late-night, cathedral-like weight. The instrumentation feels like an empty room at 3 AM.",
      tempo_feel: "Slow and deliberate — the BPM matches the ledger metaphor. Every bar lands like a line item.",
      sample_or_loop_notes: "A dusty organ loop sits under the verses; the sound suggests both church and a closing business.",
      drum_texture: "Minimal kick and snare. The silence between hits is part of the production argument.",
      sonic_space: "Wide and sparse. The reverb makes the narrator sound like he's speaking into an empty hall.",
      how_production_supports_lyrics: "The church-like organ under survival bars creates a tension between sacred aspiration and street reality — the same tension the narrator lives in.",
      best_production_moment: "The bass drop on 'Loyalty's a loaded word' — it arrives exactly as the punchline does.",
      confidence: "interpretive",
    },
    emotional_arc: {
      opening_state: "Methodical, controlled grief — the narrator is documenting pain like a bookkeeper.",
      middle_shift: "The mirror breaks: betrayal moves from documented fact to something that distorts identity.",
      closing_state: "A sustained unanswered plea — not resolution, but endurance without closure.",
      emotional_turning_points: [
        "The hook — 'took the long way home' — introduces exhaustion alongside pride.",
        "The brother / mirror bars — betrayal becomes an identity wound, not just a relational one.",
        "The collect call to God — the financial metaphor becomes spiritual and irreversibly personal.",
      ],
      arc_summary: "The song moves from a controlled accounting of wounds to an open question about divine attention — never resolving, never collapsing.",
    },
    performance_notes: {
      delivery_style: "Measured and deliberate. The narrator performs like someone giving sworn testimony — every word placed, not rushed.",
      cadence_summary: "The cadence slows at emotionally loaded lines and accelerates through setup bars, creating a call-and-response rhythm with the hook.",
      pocket: "Laid back on the beat — often landing a half-beat late, which creates the sense of weight and reflection.",
      emphasis_points: [
        "'Valedictorian' — held longer than necessary, performing pride and pain simultaneously.",
        "'Loaded' — the emphasis here tells you the punch is coming.",
        "'Collect calls' — quieter than expected, making the line land harder.",
      ],
      breath_pause_moments: [
        "The pause before 'graduated on a Tuesday' lets the mundane specificity breathe.",
        "A brief silence after 'the glass began to lie' — the beat and the breath both stop.",
      ],
      performance_impact: "The restraint is the performance. He never yells. That choice makes the heaviest bars unbearably heavy.",
    },
    reference_ledger: [
      {
        ref_id: "ref-001",
        reference_type: "cultural",
        label: "Collect call phone system",
        explanation: "A phone call the receiver pays for — standard prison communication method 1990s–2010s.",
        related_bar_quote: "God don't answer collect calls, but He listens to the pain.",
        verification_status: "verified",
        source_label: "Public record",
      },
      {
        ref_id: "ref-002",
        reference_type: "literary",
        label: "Financial ledger as life record",
        explanation: "A ledger is an accounting book tracking debts and credits. Used here metaphorically to suggest that life experience is a running tally of what's owed and unpaid.",
        related_bar_quote: "I kept the receipts of every promise that they burned.",
        verification_status: "interpretive",
        source_label: "Derived from lyric close reading",
      },
      {
        ref_id: "ref-003",
        reference_type: "cultural",
        label: "Saluting those who left",
        explanation: "Military 'salute' repurposed to honor people who abandoned the narrator before they could do damage — an unusual inversion of loyalty expectation.",
        related_bar_quote: "I salute the ones who left before they emptied out the tank.",
        verification_status: "interpretive",
        source_label: "Derived from lyric + genre conventions",
      },
    ],
    rewind_moments: [
      {
        bar_id: "b6",
        bar_quote: "Loyalty's a loaded word in a room full of blanks.",
        reason: "The double meaning registers on first listen, then expands on the second. Few bars deliver two simultaneous images this cleanly.",
        video_use: "Chapter marker / Shorts hook / Quote card",
      },
      {
        bar_id: "b7",
        bar_quote: "God don't answer collect calls, but He listens to the pain.",
        reason: "The collect call metaphor pays off the whole spiritual thread of the record. Takes a moment to land — then you can't unhear it.",
        video_use: "Ending clip / outro quote / thumbnail text",
      },
      {
        bar_id: "b3",
        bar_quote: "Graduated on a Tuesday, valedictorian of the mess.",
        reason: "The specific mundane detail ('Tuesday') and the oxymoronic honorific ('valedictorian of the mess') are both rewindable on their own.",
        video_use: "Intro hook / B-roll moment / community post prompt",
      },
    ],
    first_listen_vs_deep_listen: {
      first_listen_impression: "A grief record with strong bars. The accounting metaphor lands immediately. 'Loyalty's a loaded word' stops most listeners on the first pass.",
      deep_listen_reveal: "The whole song is constructed as a running ledger that never closes. The narrator is still paying. The financial metaphor isn't just wordplay — it's the thesis.",
      changed_interpretation: "The salute to the people who LEFT is easy to misread as bitterness. On deeper listening, it's gratitude — they preserved him by walking away. That shift changes the emotional temperature of the whole verse.",
      best_example_bar_id: "b6",
    },
    artist_continuity: {
      recurring_artist_themes: [
        "Moral ledgers and unpayable debts",
        "Institutional betrayal vs. personal loyalty",
        "Faith tested by silence",
        "Pride worn as armor over grief",
      ],
      related_previous_songs: [
        "Ash & Ledger (same producer, same money-as-memory motif)",
      ],
      related_later_songs: [
        "Collect Call (features Sister Ono — the phone imagery continues)",
      ],
      persona_or_worldview_notes: "The narrator consistently positions himself as a witness and archivist of his own survival — never a victim, but never fully free from the cost of integrity.",
      catalog_position_note: "Sits at the center of the Evidence, Vol. II arc — the record where the accounting closes on nothing settled.",
    },
    viewer_engagement: {
      comment_prompt: "What line in 'The Long Way Home' hits you differently every time you hear it?",
      poll_question: "Is the narrator's 'salute' to the people who left him an act of gratitude or detachment?",
      poll_options: ["Pure gratitude — they protected him by leaving", "Detachment — he's closed off from everyone", "Both — it's complicated", "Something else entirely"],
      quiz_question: "What double meaning is hidden in 'Loyalty's a loaded word in a room full of blanks'?",
      quiz_answer: "Both a firearm reference (loaded weapon, blanks = no real projectile) and a comment on empty people who can't deliver on loyalty.",
      community_post_prompt: "Name a song that deals with the cost of taking the moral path instead of the easy one. Why does it hit?",
    },
  },
  connections: [
    { id: "artist-ransom", label: "Ransom Vale", type: "artist", relation: "Same artist era — Evidence saga" },
    { id: "prod-midnight", label: "Midnight Archive", type: "producer", relation: "Same producer" },
    { id: "song-ash", label: "Ash & Ledger", type: "song", relation: "Shared motif: money as memory" },
    { id: "song-collect", label: "Collect Call", type: "song", relation: "Comparable religious imagery" },
    { id: "theme-betrayal", label: "Betrayal", type: "theme", relation: "Shared theme: betrayal" },
    { id: "theme-survival", label: "Survival", type: "theme", relation: "Comparable survival narrative" },
    { id: "mood-grim", label: "Grim reflection", type: "mood", relation: "Similar mood: grim reflection" },
    { id: "ref-prayer", label: "Prayer imagery", type: "reference", relation: "Shared religious imagery" },
    { id: "sample-organ", label: "Dusty organ loop", type: "sample", relation: "Shared sample palette" },
  ],
};

// ── Lighter secondary songs for the library + connection web ────────────────────

function lighten(
  id: string,
  song: string,
  artist: string,
  producer: string,
  project: string,
  date: string,
  mood: string,
  themes: string[],
  hottest: string,
  meters: SongAnalysis["meters"]
): SongAnalysis {
  return {
    id,
    uploaded_at: date,
    metadata: {
      artist,
      song,
      producer,
      project,
      release_date: date,
      featured_artists: [],
      track_number: "04",
      overall_mood: mood,
      main_themes: themes,
      narrative_perspective: "First person, present tense.",
    },
    lyrics: [
      {
        section: "Verse 1",
        lines: [
          { id: `${id}-l1`, text: "Every dollar tells a story that the mirror won't repeat,", barId: `${id}-b1` },
          { id: `${id}-l2`, text: "I fold the pain in origami till it fits inside a beat.", barId: `${id}-b1` },
          { id: `${id}-l3`, text: "They want the crown but not the weight it puts around the neck," },
          { id: `${id}-l4`, text: "I wear it like a scar that learned to talk instead of wreck." },
        ],
      },
    ],
    bar_analysis: [
      {
        id: `${id}-b1`,
        bar: "Every dollar tells a story that the mirror won't repeat, I fold the pain in origami till it fits inside a beat.",
        breakdown: "Money carries history the self won't confront; pain gets shaped down until it becomes music.",
        deeper_read: "'Origami' turns suffering into deliberate craft — folded, precise, portable.",
        technical_notes: "Extended folding/craft metaphor; internal rhyme repeat/beat.",
        why_it_hits: "It reframes songwriting itself as a coping mechanism.",
        tags: ["craft", "money", "coping"],
        themes,
        references: ["origami", "currency"],
        bar_type: ["Philosophical", "Technical"],
        youtube_potential: 80,
        quotability: 84,
      },
    ],
    raw_notes: {
      first_impressions: ["Tighter, more confident than the last drop."],
      major_themes: themes,
      possible_title_ideas: [`Decoding ${artist}'s '${song}'`],
      recurring_motifs: ["Money", "Mirrors"],
      best_discussion_points: ["The origami metaphor"],
      strongest_quotables: [hottest],
      questions_the_song_raises: ["What is the crown really costing?"],
      possible_visual_ideas: ["Folding paper money"],
      possible_b_roll_ideas: ["Neon city at night"],
      related_songs_artists_themes: ["The Long Way Home", producer],
    },
    key_bars: [
      {
        id: `${id}-b1`,
        bar: hottest,
        why_important: "Central image of the song.",
        theme: themes[0],
        classification: ["Philosophical"],
        discussion_value: 82,
        emotional_weight: 80,
        technical_craft: 85,
      },
    ],
    hottest_bar: {
      bar: hottest,
      score: meters.rewind_factor,
      why_it_wins: "Cleanest blend of image and cadence on the track.",
      surface_meaning: "A vivid picture of turning hardship into art.",
      hidden_meaning: "The craft is the survival — shaping pain is how he endures it.",
      technical_craft: "Sustained metaphor with a crisp internal rhyme.",
      viewer_reaction_potential: "Strong rewind moment.",
      youtube_discussion_value: "Good anchor for a craft-focused segment.",
    },
    notebook_pack: {
      character_narrator_profile: "A composed, self-aware narrator treating artistry as armor.",
      vocabulary_glossary: [{ term: "origami", definition: "The art of paper folding — used as a metaphor for shaping pain." }],
      cultural_references: ["Currency", "Craft traditions"],
      similar_songs_or_comparison_points: ["The Long Way Home"],
      questions: [
        { category: "Craft", question: "How does the central metaphor sustain across the verse?" },
        { category: "Creator Use", question: "Which bar opens the video?" },
      ],
      podcast_discussion_prompts: ["Is the narrator hiding or healing?"],
    },
    youtube_angle: {
      best_youtube_title: `The Hidden Craft in ${artist}'s '${song}'`,
      alternate_titles: [`Why '${song}' Is Underrated`],
      hook_opening_line: "This one has a metaphor that quietly runs the whole song.",
      main_thesis: "The track argues that making the song is itself the act of survival.",
      three_strongest_talking_points: [
        { kind: "Theme / Meaning", text: "Art as armor." },
        { kind: "Technical Craft", text: "The origami metaphor." },
        { kind: "Cultural / Emotional", text: "The cost of the crown." },
      ],
      best_quote_to_open_with: hottest,
      best_quote_to_end_with: "I wear it like a scar that learned to talk instead of wreck.",
      suggested_thumbnail_text: ["THE METAPHOR YOU MISSED", "UNDERRATED BARS", "CRAFT OVER CLOUT"],
    },
    meters,
    connections: [
      { id: "prod-midnight", label: "Midnight Archive", type: "producer", relation: "Same producer" },
      { id: "song-the-long-way-home", label: "The Long Way Home", type: "song", relation: "Shared motif: money as memory" },
      { id: `theme-${themes[0].toLowerCase()}`, label: themes[0], type: "theme", relation: `Shared theme: ${themes[0].toLowerCase()}` },
      { id: "mood-grim", label: "Grim reflection", type: "mood", relation: "Similar mood" },
    ],
  };
}

const ash = lighten(
  "ash-and-ledger",
  "Ash & Ledger",
  "Ransom Vale",
  "Midnight Archive",
  "Evidence, Vol. II",
  "2025-09-02",
  "cold, precise, vengeful",
  ["Memory", "Betrayal", "Ambition"],
  "Every dollar tells a story that the mirror won't repeat.",
  { emotional_weight: 79, technical_density: 90, cultural_reference_density: 62, storytelling_clarity: 81, rewind_factor: 87 }
);

const collect = lighten(
  "collect-call",
  "Collect Call",
  "Sister Ono",
  "Blue Hour",
  "Static Hymns",
  "2024-04-19",
  "aching, hymnal, hopeful",
  ["Faith", "Memory", "Pain Into Wisdom"],
  "I fold the pain in origami till it fits inside a beat.",
  { emotional_weight: 95, technical_density: 71, cultural_reference_density: 80, storytelling_clarity: 88, rewind_factor: 83 }
);

export const DEMO_ANALYSES: SongAnalysis[] = [primary, ash, collect];

export const DEMO_PRIMARY_ID = primary.id;
