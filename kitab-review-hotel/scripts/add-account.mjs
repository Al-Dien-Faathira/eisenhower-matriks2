#!/usr/bin/env node
// Membuat akun baru untuk env var ACCOUNTS_JSON di Netlify.
// Pakai: npm run add-account                     (interaktif)
//        npm run add-account -- --username budi --name "Budi" --role pengguna
// Tambahkan --merge '<isi ACCOUNTS_JSON lama>' untuk langsung mendapat array lengkap yang siap ditempel.
import bcrypt from 'bcryptjs';
import readline from 'node:readline';
import { Writable } from 'node:stream';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, arr) => {
    if (cur.startsWith('--')) acc.push([cur.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : 'true']);
    return acc;
  }, []),
);

let muted = false;
const out = new Writable({ write(chunk, enc, cb) { if (!muted) process.stdout.write(chunk, enc); cb(); } });
const rl = readline.createInterface({ input: process.stdin, output: out, terminal: true });
const ask = (q, hidden = false) =>
  new Promise((res) => {
    process.stdout.write(q);
    muted = hidden;
    rl.question('', (a) => { muted = false; if (hidden) process.stdout.write('\n'); res(a.trim()); });
  });

const username = args.username || (await ask('Username: '));
if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) { console.error('Username 3-40 karakter: huruf, angka, titik, _ atau -'); process.exit(1); }
const name = args.name || (await ask('Nama tampilan: ')) || username;
let role = args.role || (await ask('Role (pengguna/developer) [pengguna]: ')) || 'pengguna';
if (!['pengguna', 'developer'].includes(role)) { console.error('Role harus "pengguna" atau "developer"'); process.exit(1); }
const password = args.password || (await ask('Password (min. 8 karakter): ', true));
if (password.length < 8) { console.error('Password minimal 8 karakter'); process.exit(1); }
if (!args.password) {
  const again = await ask('Ulangi password: ', true);
  if (again !== password) { console.error('Password tidak sama'); process.exit(1); }
}
rl.close();

const account = { username, passwordHash: bcrypt.hashSync(password, 10), role, name };
console.log('\nObjek akun baru:\n');
console.log(JSON.stringify(account));
if (args.merge) {
  const list = JSON.parse(args.merge).filter((a) => a.username.toLowerCase() !== username.toLowerCase());
  list.push(account);
  console.log('\nIsi ACCOUNTS_JSON lengkap (tempel ke Netlify):\n');
  console.log(JSON.stringify(list));
} else {
  console.log('\nTambahkan objek di atas ke dalam array ACCOUNTS_JSON di Netlify, mis.:');
  console.log(`[ ...akun lama..., ${JSON.stringify(account)} ]`);
}
