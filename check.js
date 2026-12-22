const fs = require('fs');

// Check hero.tsx
const hero = fs.readFileSync('src/components/marketing/hero.tsx', 'utf8');
console.log('=== hero.tsx ===');
console.log('Has em dash (—):', hero.includes('—'));
console.log('Has en dash (–):', hero.includes('–'));
const lower = hero.toLowerCase();
const aiWords = [
  'elevate', 'unlock', 'empower', 'seamlessly', 'leverage', 'revolutionize',
  'game-changer', 'cutting-edge', 'state-of-the-art', 'next-generation',
  'supercharge', 'streamline', 'delve', 'tapestry', 'journey', 'robust',
  'holistic', 'transformative', 'effortless', 'world-class', 'innovative',
  'revolutionary', 'synergy', 'dive in', 'look no further',
  'in todays fast', 'take it to the next', 'all-in-one solution'
];
for (const w of aiWords) {
  if (lower.includes(w)) console.log('AI word found:', w);
}
console.log('Has double space:', /\s{2}/.test(hero));
// Check ALL CAPS
const hasAllCaps = /[A-Z]{10,}/.test(hero);
console.log('Has ALL CAPS:', hasAllCaps);
// Check emojis
const hasEmoji = /[\u00a9\u00ae\u2000-\u200F\u219[0-9]\u2600-\u26FF\u2700-\u27BF]/.test(hero);
console.log('Has emoji:', hasEmoji);
// Check lorem
console.log('Has lorem:', /\blorem\b|\bisipsum\b/.test(lower));
// Check placeholder
console.log('Has Acme/John Doe:', /\bAcme\b|\bJohn Doe\b/.test(hero));

console.log();

// Check sections.tsx
const sections = fs.readFileSync('src/components/marketing/sections.tsx', 'utf8');
console.log('=== sections.tsx ===');
console.log('Has em dash:', sections.includes('—'));
console.log('Has en dash:', sections.includes('–'));
const sl = sections.toLowerCase();
for (const w of aiWords) {
  if (sl.includes(w)) console.log('AI word found:', w);
}
console.log('Has double space:', /\s{2}/.test(sections));
// Check ALL CAPS
const hasAllCaps2 = /[A-Z]{10,}/.test(sections);
console.log('Has ALL CAPS:', hasAllCaps2);
// Check emojis
const hasEmoji2 = /[\u00a9\u00ae\u2000-\u200F\u219[0-9]\u2600-\u26FF\u2700-\u27BF]/.test(sections);
console.log('Has emoji:', hasEmoji2);
console.log('Has lorem:', /\blorem\b|\bisipsum\b/.test(sl));
console.log('Has Acme/John Doe:', /\bAcme\b|\bJohn Doe\b/.test(sections));