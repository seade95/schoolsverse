const fs = require('fs');

// Check more files
const files = [
  'src/components/marketing/navbar.tsx',
  'src/components/tenant/public-chrome.tsx',
  'src/components/portal/shell.tsx',
  'src/components/ui/button.tsx',
  'src/components/ui/fields.tsx',
  'src/components/ui/misc.tsx',
  'src/app/layout.tsx',
  'src/app/globals.css',
  'tailwind.config.ts',
  'src/lib/design-tokens.ts',
  'src/lib/color.ts',
  'src/lib/brand.ts',
];

for (const f of files) {
  try {
    const content = fs.readFileSync(f, 'utf8');
    const lower = content.toLowerCase();
    console.log('=== ' + f + ' ===');
    
    // Check for em dashes
    if (content.includes('—')) console.log('  EM DASH found');
    // Check for en dashes
    if (content.includes('–')) console.log('  EN DASH found');
    // Check for double spaces
    if (/\s{2}/.test(content)) console.log('  DOUBLE SPACE found');
    // Check for ALL CAPS
    if (/[A-Z]{10,}/.test(content)) console.log('  ALL CAPS found');
    // Check for AI words
    const aiWords = ['elevate', 'unlock', 'empower', 'seamlessly', 'leverage', 'revolutionize', 'game-changer', 'cutting-edge', 'state-of-the-art', 'next-generation', 'supercharge', 'streamline', 'delve', 'tapestry', 'journey', 'robust', 'holistic', 'transformative', 'effortless', 'world-class', 'innovative', 'revolutionary', 'synergy', 'dive in', 'look no further'];
    for (const w of aiWords) {
      if (lower.includes(w)) console.log('  AI word:', w);
    }
    // Check for lorem
    if (/\blorem\b|\bisipsum\b/.test(lower)) console.log('  LOREM found');
    // Check for placeholder
    if (/\bAcme\b|\bJohn Doe\b/.test(content)) console.log('  PLACEHOLDER found');
    // Check for emojis
    if (/[\u00a9\u00ae\u2000-\u200F\u219[0-9]\u2600-\u26FF\u2700-\u27BF]/.test(content)) console.log('  EMOJI found');
    console.log('  ---');
  } catch(e) {
    console.log(f + ':', e.message);
}