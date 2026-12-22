const { execSync } = require('child_process');
const fs = require('fs');

// Read the JSON body from edit-project.json
const jsonBody = fs.readFileSync('edit-project.json', 'utf8');

try {
  execSync(`cf pages projects edit schoolsverse --body "${jsonBody}"`, { stdio: 'inherit' });
  console.log('Success!');
} catch (e) {
  console.error('Error:', e.message);
  process.exit(1);
}