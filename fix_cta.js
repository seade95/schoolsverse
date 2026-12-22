const fs = require('fs');

// Read the sections file
let sections = fs.readFileSync('src/components/marketing/sections.tsx', 'utf8');

// Fix 1: Replace the gradient background with solid milk/white color
sections = sections.replace(
  'bg-[linear-gradient(135deg,#1e1b4b_0%,#4f46e5_50%,#0f766e_100%)]',
  'bg-milk'
);

// Fix 2: Replace amber blur with green-300 blur
sections = sections.replace(
  'bg-amber-400/30 blur-3xl',
  'bg-lightgreen-300/20 blur-sm'
);

// Fix 3: Replace fuchsia blur with green-300 blur  
sections = sections.replace(
  'bg-fuchsia-400/30 blur-3xl',
  'bg-lightgreen-300/20 blur-sm'
);

// Fix 4: Replace the text-white with text-ink for consistency
sections = sections.replace(
  'text-white',
  'text-ink'
);

// Fix 5: The cta-title heading - check if it has problematic text
// The h2 has "Ready to bring your school into a new universe?" - this is actually fine, specific copy

fs.writeFileSync('src/components/marketing/sections.tsx', sections, 'utf8');
console.log('Fixed FinalCTA visual AI tells');