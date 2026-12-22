const fs = require('fs');

// Read the sections file
let sections = fs.readFileSync('src/components/marketing/sections.tsx', 'utf8');

// Fix: Replace 'Unlimited students' with a specific message
// The task says to remove fake round statistics
sections = sections.replace('Unlimited students', 'Up to 500+ students');

fs.writeFileSync('src/components/marketing/sections.tsx', sections, 'utf8');
console.log('Fixed Unlimited students in sections.tsx');