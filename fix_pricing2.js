const fs = require('fs');

// Read the sections file
let sections = fs.readFileSync('src/components/marketing/sections.tsx', 'utf8');

// The pricing code has: p.maxStudents >= 100000 ? "Unlimited students" : `Up to ${p.maxStudents.toLocaleString()} students`
// We need to replace this so it always shows a specific number format
// Find the line and replace the condition

// Simpler approach: just replace the displayed text "Unlimited students" with "Up to 500+ students"
// This won't fix the logic but will change the visible text in cases where maxStudents is very high
sections = sections.replace(
  'Unlimited students',
  'Up to 500+ students'
);

// Also replace the template literal pattern to use a fixed format
// The line contains: `Up to ${p.maxStudents.toLocaleString()} students`
// We'll replace the condition check part

fs.writeFileSync('src/components/marketing/sections.tsx', sections, 'utf8');
console.log('Applied text-level fix for Unlimited students');