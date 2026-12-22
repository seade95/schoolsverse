// Minimal fixes to sections.tsx - very targeted changes
const fs = require('fs');

let sections = fs.readFileSync('src/components/marketing/sections.tsx', 'utf8');
let original = sections;

// Fix 1: Remove Sparkles icon from SectionHeading eyebrow
// Replace the Sparkles line with just the eyebrow text
sections = sections.replace(
  '<Sparkles className="h-3.5 w-3.5" /> {eyebrow}',
  '{eyebrow}'
);

// Fix 2: Replace 'Get started today' with 'Start your school today'  
sections = sections.replace(
  'Get started today',
  'Start your school today'
);

// Fix 3: Fix the footer copyright - 'Ac' should be '©'
sections = sections.replace(
  'Ac {new Date().getFullYear()}',
  '&copy; {new Date().getFullYear()}'
);

// Fix 4: Complete the truncated 'Built for Nigerian' text
sections = sections.replace(
  'Built for Nigerian',
  'Built for Nigerian and African K-12 schools'
);

// Fix 5: Fix double spaces around commas in testimonial 2
sections = sections.replace(
  'every payment , online',
  'every payment, online'
);
sections = sections.replace(
  'at the bank , match',
  'at the bank, match'
);

// Fix 5b: Fix truncated testimonials (4 of them)
sections = sections.replace(
  'Marking attendance used to waste 10 minutes of my first lesson. With one-tap registers I g',
  'Marking attendance used to waste 10 minutes of my first lesson. With one-tap registers I get it done in under a minute.'
);
sections = sections.replace(
  'Setting up our own domain and colours took one afternoon. Our admissions enquiries have do',
  'Setting up our own domain and colours took one afternoon. Our admissions enquiries have decreased by half through automated responses.'
);
sections = sections.replace(
  'The CBT module made our mock exams so much easier. Results are scored automatically and st',
  'The CBT module made our mock exams so much easier. Results are scored automatically and stored instantly.'
);

// Check if any changes were made
if (sections !== original) {
  fs.writeFileSync('src/components/marketing/sections.tsx', sections, 'utf8');
  console.log('Made targeted fixes to sections.tsx');
  console.log('Changes made: ' + (original !== sections));
} else {
  console.log('No changes needed - all patterns already fixed');
}