const fs = require('fs');

// Read the full sections file
let sections = fs.readFileSync('src/components/marketing/sections.tsx', 'utf8');

// Fix 1: Remove Sparkles icon from SectionHeading
sections = sections.replace('<Sparkles className="h-3.5 w-3.5" /> {eyebrow}', '{eyebrow}');

// Fix 2: Replace 'Get started today' with 'Start your school today'
sections = sections.replace('Get started today', 'Start your school today');

// Fix 2b: Fix the footer copyright - 'Ac' should be '©'
sections = sections.replace('Ac {new Date().getFullYear()}', '&copy; {new Date().getFullYear()}');

// Fix 2c: Fix the footer text - complete the truncated 'Built for Nigerian'
sections = sections.replace('Built for Nigerian', 'Built for Nigerian and African K-12 schools');

// Fix 3: Fix double spaces around commas in testimonials
sections = sections.replace('every payment , online', 'every payment, online');
sections = sections.replace('at the bank , match', 'at the bank, match');

fs.writeFileSync('src/components/marketing/sections.tsx', sections, 'utf8');
console.log('Fixed sections.tsx issues');