const { execSync } = require('child_process');

const formats = [
  // Format 1: Just env_vars
  '{"env_vars":{"AUTH_SECRET":"9ebc48404990321609b2aae3c6391d5dd1c5ec067d966823d25df9fe2f86d329","CRON_SECRET":"adcd8a030616bd63dc8c16a2573b8705965005144f016928eddf509c4837b971","NEXT_PUBLIC_TURNSTILE_SITE_KEY":"placeholder","TURNSTILE_SECRET_KEY":"placeholder"}}',
  // Format 2: deployment_configs with just env_vars
  '{"deployment_configs":{"production":{"env_vars":{"AUTH_SECRET":"9ebc48404990321609b2aae3c6391d5dd1c5ec067d966823d25df9fe2f86d329","CRON_SECRET":"adcd8a030616bd63dc8c16a2573b8705965005144f016928eddf509c4837b971","NEXT_PUBLIC_TURNSTILE_SITE_KEY":"placeholder","TURNSTILE_SECRET_KEY":"placeholder"}}}}',
  // Format 3: Full deployment config
  JSON.stringify({ deployment_configs: { production: { env_vars: { AUTH_SECRET: '9ebc48404990321609b2aae3c6391d5dd1c5ec067d966823d25df9fe2f86d329', CRON_SECRET: 'adcd8a030616bd63dc8c16a2573b8705965005144f016928eddf509c4837b971', NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'placeholder', TURNSTILE_SECRET_KEY: 'placeholder', fail_open: true, always_use_latest_compatibility_date: false, compatibility_date: '2026-12-21', compatibility_flags: [], build_image_major_version: 3, usage_model: 'standard' } } } }),
];

for (let i = 0; i < formats.length; i++) {
  console.log(`\n--- Trying format ${i + 1} ---`);
  try {
    execSync(`cf pages projects edit schoolsverse --body "${formats[i]}"`, { stdio: 'pipe' });
    console.log('SUCCESS with format', i + 1);
    process.exit(0);
  } catch (e) {
    const errMsg = e.message.substring(0, 100);
    console.log('FAILED:', errMsg);
  }
}
console.log('All formats failed');