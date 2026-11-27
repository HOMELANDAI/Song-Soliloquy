export const song: any = {
  id: 'drake-test-song',
  canonicalSlug: 'drake-test-song',
  metadata: { artist: 'Drake', song: 'Test Song' },
  lyrics: [
    { section: 'Verse 1', lines: [
      { id: 'l1', text: "I'm on the road, I can't see the signs" },
      { id: 'l2', text: 'Ice on my wrist like the winter in time' },
      { id: 'l3', text: 'Money talk, I let it speak for me' },
      { id: 'l4', text: 'They watch the throne, I just keep the key' },
    ] },
    { section: 'Hook', lines: ['Plain string line, the rain'] },
  ],
  bar_analysis: [{ id: 'b1', bar: 'Ice on my wrist like the winter in time', tags: ['wordplay'], references: ['Watch the Throne (2011)'] }],
  key_bars: [{ id: 'k1', bar: 'Money talk, I let it speak for me', why_important: 'x', theme: 'money', classification: [] }],
  hottest_bar: { bar: 'They watch the throne, I just keep the key', score: 90 },
  figurative_language: [
    { type: 'simile', phrase: 'like the winter', line: 'Ice on my wrist like the winter in time', section: 'Verse 1', meaning: 'Cold jewelry' },
    { type: 'metaphor', phrase: 'like THE winter', line: 'Ice on my wrist like the winter in time', section: 'Verse 1', meaning: 'bad case' },
    { type: 'personification', phrase: 'Money talk', line: 'Money talk, I let it speak for me', section: 'Verse 1', meaning: 'Money speaks' },
  ],
  entendres: [
    { type: 'double_entendre', phrase: 'watch the throne', line: 'They watch the throne, I just keep the key', confidence: 'high',
      meanings: [{ label: 'a', meaning: 'Observe the seat of power', evidence: '' }, { label: 'b', meaning: 'The album', evidence: 'Jay-Z & Kanye 2011' }] },
    { type: 'triple_entendre', phrase: 'keep the key', line: 'They watch the throne, I just keep the key', confidence: 'medium',
      meanings: ['Hold access', 'Musical key'] },
  ],
};
