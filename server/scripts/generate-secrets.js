import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import readline from 'readline';

function readPasswordFromArgs() {
  const idx = process.argv.indexOf('--password');
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  if (process.env.TARGET_PASSWORD) {
    return process.env.TARGET_PASSWORD;
  }
  return null;
}

function promptPassword(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function main() {
  let password = readPasswordFromArgs();
  if (!password) {
    password = await promptPassword('Enter password to hash: ');
  }

  if (!password || password.length < 4) {
    console.error('Error: Please provide a non-empty password (at least 4 characters).');
    process.exit(1);
  }

  const saltRounds = 12;
  const adminPasswordHash = await bcrypt.hash(password, saltRounds);
  const sessionSecret = crypto.randomBytes(48).toString('hex');

  console.log('\nCopy these values into BroSis/server/.env:\n');
  console.log(`ADMIN_PASSWORD_HASH=${adminPasswordHash}`);
  console.log(`SESSION_SECRET=${sessionSecret}`);
  console.log('');
}

main().catch((err) => {
  console.error('Failed to generate secrets:', err);
  process.exit(1);
});
