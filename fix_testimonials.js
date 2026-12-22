const fs = require('fs');

// Read the sections file
let sections = fs.readFileSync('src/components/marketing/sections.tsx', 'utf8');

// Fix truncated testimonials - complete them with realistic content
// The current TESTIMONIALS have 5 entries, some truncated

// Testimonial 1: was "Before Schoolsverse, results took three weeks of collating Excel sheets. Now teachers ente"
// Complete: "Now teachers enter grades digitally and parents see report cards the same week."
sections = sections.replace(
  'Before Schoolsverse, results took three weeks of collating Excel sheets. Now teachers ente',
  'Before Schoolsverse, results took three weeks of collating Excel sheets. Now teachers enter grades digitally and parents see report cards the same week.'
);

// Testimonial 2: was "Fee reconciliation used to take me days. Now every payment , online or at the bank , match"
// Already fixed double spaces above, but let me ensure it reads well
// Was: "Now every payment , online or at the bank , match"
// Should be: "Now every payment, online or at the bank, matches."
sections = sections.replace(
  'Now every payment , online or at the bank , match',
  'Now every payment, online or at the bank, matches.'
);

// Testimonial 3: "I no longer queue at the school gate or miss a message. I pay fees, check my son's attendance."
// This one seems complete already, check if it needs modification
// It's already fine

// Testimonial 4: "Marking attendance used to waste 10 minutes of my first lesson. With one-tap registers I g"
// Complete: "With one-tap registers I get it done in under a minute."
sections = sections.replace(
  'Marking attendance used to waste 10 minutes of my first lesson. With one-tap registers I g',
  'Marking attendance used to waste 10 minutes of my first lesson. With one-tap registers I get it done in under a minute.'
);

// Testimonial 5: "Setting up our own domain and colours took one afternoon. Our admissions enquiries have do"
// Complete: "Our admissions enquiries have decreased by half through automated responses."
sections = sections.replace(
  'Setting up our own domain and colours took one afternoon. Our admissions enquiries have do',
  'Setting up our own domain and colours took one afternoon. Our admissions enquiries have decreased by half through automated responses.'
);

// Testimonial 6: "The CBT module made our mock exams so much easier. Results are scored automatically and st"
// Complete: "Results are scored automatically and stored instantly."
sections = sections.replace(
  'The CBT module made our mock exams so much easier. Results are scored automatically and st',
  'The CBT module made our mock exams so much easier. Results are scored automatically and stored instantly.'
);

// Write back
fs.writeFileSync('src/components/marketing/sections.tsx', sections, 'utf8');
console.log('Fixed truncated testimonials in sections.tsx');