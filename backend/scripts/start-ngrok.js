const { execSync } = require('child_process');
const path = require('path');

const root = path.join(__dirname, '..');
execSync('node scripts/update-ngrok-env.js', { stdio: 'inherit', cwd: root });
execSync('npm run start:dev', { stdio: 'inherit', cwd: root });
