const fs = require('fs');
const path = require('path');

const errorPattern = /"ok":false,"error":"School not found\."/;

function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) {
      if (e.name !== 'node_modules') walk(p);
    } else if (/\\.(ts|tsx|js|mjs|cjs)$/.test(e.name)) {
      try {
        const s = fs.readFileSync(p, 'utf8');
        if (errorPattern.test(s)) {
          console.log(p);
        }
      } catch (err) {}
    }
  }
}

walk('src');
walk('public');