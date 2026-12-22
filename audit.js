const fs = require('fs');
const path = require('path');

function walk(d) {
  let files = [];
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) {
      if (e.name !== 'node_modules') files = files.concat(walk(p));
    } else if (/\\.(ts|tsx|js|mjs|cjs|svg|json|md|css)$/.test(e.name)) {
      files.push(p);
    }
  }
  return files;
}

// Get all relevant files
const allFiles = walk('C:\\\\Users\\\\SEADE SAMUEL\\\\Eduverse\\\\src');
console.log('Total files to audit:', allFiles.length);

// Categories of issues to check
const results = {
  aiWords: {},
  emDashes: 0,
  enDashes: 0,
  doubleSpaces: 0,
  allCaps: 0,
  emojis: 0,
  loremIpsum: 0,
  placeholderText: 0,
};

// AI words to check
const aiWords = [
  'elevate', 'unlock', 'empower', 'seamlessly', 'leverage', 'revolutionize',
  'game-changer', 'cutting-edge', 'state-of-the-art', 'next-generation',
  'supercharge', 'streamline', 'delve', 'tapestry', 'journey', 'robust',
  'holistic', 'transformative', 'effortless', 'world-class', 'innovative',
  'revolutionary', 'synergy', 'dive in', 'look no further',
  'in todays fast', 'take it to the next', 'all-in-one solution'
];

// Read each file and check
for (const f of allFiles) {
  try {
    const relative = f.replace('C:\\\\Users\\\\SEADE SAMUEL\\\\Eduverse\\\\src', '');
    let s = fs.readFileSync(f, 'utf8');
    const lower = s.toLowerCase();
    
    // Check AI words
    for (const w of aiWords) {
      if (lower.includes(w)) {
        results.aiWords[f] = (results.aiWords[f] || 0) + 1;
      }
    }
    
    // Check em dashes
    if (s.includes('—')) results.emDashes++;
    
    // Check en dashes
    if (s.includes('–')) results.enDashes++;
    
    // Check double spaces
    if (/\s{2}/.test(s)) results.doubleSpaces++;
    
    // Check ALL CAPS sentences (10+ caps)
    if (/[A-Z]{10,}/.test(s)) results.allCaps++;
    
    // Check emojis
    if (/\u00a9|\u00ae|\u2000-\u200F|\u219[0-9]|\u2600-\u26FF|\u2700-\u27BF/.test(s)) results.emojis++;
    
    // Check lorem ipsum
    if (/\blorem\b|\bisipsum\b/.test(lower)) results.loremIpsum++;
    
    // Check placeholder text
    if (/\bAcme\b|\bJohn Doe\b|\bexample@email\.com\b|\bCompany Name\b/.test(s)) results.placeholderText++;
    
  } catch(e) {}
}

console.log('\n=== AUDIT RESULTS ===');
console.log('AI words found:', Object.keys(results.aiWords).length, 'files');
for (const [f, count] of Object.entries(results.aiWords)) {
  console.log('  ' + path.basename(f), ':', count, 'occurrences');
}
console.log('Em dashes:', results.emDashes);
console.log('En dashes:', results.enDashes);
console.log('Double spaces:', results.doubleSpaces);
console.log('ALL CAPS:', results.allCaps);
console.log('Emojis:', results.emojis);
console.log('Lorem ipsum:', results.loremIpsum);
console.log('Placeholder text:', results.placeholderText);