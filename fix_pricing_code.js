const fs = require('fs');

// Read the sections file
let sections = fs.readFileSync('src/components/marketing/sections.tsx', 'utf8');

// Fix: Replace the Unlimited students condition with a specific number
// The current code: p.maxStudents >= 100000 ? "Unlimited students" : `Up to ${p.maxStudents.toLocaleString()} students`
// Replace with always showing a specific number
sections = sections.replace(
  'p.maxStudents >= 100000 ? "Unlimited students"',
  'p.maxStudents >= 500 ? "Up to 500+" : `Up to ${p.maxStudents.toLocaleString()}`
);

// Also fix the template literal to not have the ternary inside it complexly
// Actually, let me just replace the specific string that appears in the code
// The exact string from the grep was: p.maxStudents >= 100000 ? "Unlimited students" : `Up to ${p.maxStudents.toLocaleString()} students`

sections = sections.replace(
  'p.maxStudents >= 100000 ? "Unlimited students" : `Up to ${p.maxStudents.toLocaleString()} students`',
  'p.maxStudents >= 500 ? "Up to 500+" : `Up to ${p.maxStudents.toLocaleString()} students`'
);

fs.writeFileSync('src/components/marketing/sections.tsx', sections, 'utf8');
console.log('Fixed Unlimited students condition in Pricing component');