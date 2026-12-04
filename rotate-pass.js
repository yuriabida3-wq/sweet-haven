const fs = require('fs');
const readline = require('readline');

const html = fs.readFileSync('sweethaven.html', 'utf8');
const match = html.match(/const\s+OWNER_VAULT\s*=\s*(\{[^;]+\});/);
if (!match) {
  console.error('Could not find OWNER_VAULT in sweethaven.html');
  process.exit(1);
}

const vault = JSON.parse(match[1]);
const saltKey = vault.salt !== undefined ? 'salt' : 's';
const ivKey = vault.iv !== undefined ? 'iv' : 'i';
const dataKey = ['data', 'ciphertext', 'ct', 'cipher', 'payload'].find((k) => vault[k] !== undefined);
if (!vault[saltKey] || !vault[ivKey] || !dataKey) {
  console.error('Unexpected OWNER_VAULT keys:', Object.keys(vault));
  process.exit(1);
}

const iterMatch = html.match(/iterations\s*:\s*(\d+)/);
const iterations = Number(vault.iterations || (iterMatch ? iterMatch[1] : 310000));

const enc = new TextEncoder();
const dec = new TextDecoder();
const fromB64 = (s) => new Uint8Array(Buffer.from(s, 'base64'));
const toB64 = (u8) => Buffer.from(u8).toString('base64');

async function derive(pass, saltBytes) {
  const mat = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
    mat,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function decryptVault(v, pass) {
  const key = await derive(pass, fromB64(v[saltKey]));
  const buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(v[ivKey]) }, key, fromB64(v[dataKey]));
  return dec.decode(buf);
}

async function encryptVault(plaintext, pass) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(pass, salt);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plaintext));
  const out = Object.assign({}, vault);
  out[saltKey] = toB64(salt);
  out[ivKey] = toB64(iv);
  out[dataKey] = toB64(new Uint8Array(ct));
  return out;
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(q, res));

(async () => {
  try {
    const oldPass = (await ask('Enter CURRENT Owner Passphrase: ')).trim();
    let plaintext;
    try {
      plaintext = await decryptVault(vault, oldPass);
    } catch (_) {
      console.error('Wrong current passphrase. Nothing changed.');
      process.exit(1);
    }
    console.log('Vault unlocked successfully.');

    const newKey = (await ask('New JSONBin Master Key (or press Enter to keep current): ')).trim();
    if (newKey) {
      try {
        const parsed = JSON.parse(plaintext);
        if (parsed && typeof parsed === 'object') {
          if ('masterKey' in parsed) parsed.masterKey = newKey;
          else if ('key' in parsed) parsed.key = newKey;
          else if ('apiKey' in parsed) parsed.apiKey = newKey;
          plaintext = JSON.stringify(parsed);
          console.log('Updated JSONBin Master Key.');
        }
      } catch (_) {
        console.log('Kept existing payload structure.');
      }
    }

    const newPass = (await ask('Enter NEW Owner Passphrase (10+ chars): ')).trim();
    if (newPass.length < 10) {
      console.error('Passphrase must be at least 10 characters.');
      process.exit(1);
    }
    const confirmPass = (await ask('Confirm NEW Owner Passphrase: ')).trim();
    if (newPass !== confirmPass) {
      console.error('Passphrases do not match. Nothing changed.');
      process.exit(1);
    }

    const newVault = await encryptVault(plaintext, newPass);
    const check = await decryptVault(newVault, newPass);
    if (check !== plaintext) {
      throw new Error('Self-test verification failed');
    }

    const updated = html.replace(match[0], 'const OWNER_VAULT = ' + JSON.stringify(newVault) + ';');
    fs.writeFileSync('sweethaven.html', updated, 'utf8');
    console.log('\nSuccess! sweethaven.html updated and self-test passed.');
  } finally {
    rl.close();
  }
})();
