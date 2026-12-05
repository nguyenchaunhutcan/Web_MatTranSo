const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');

if (path.dirname(dist) !== root || path.basename(dist) !== 'dist') {
  throw new Error('Thư mục xuất Cloudflare không hợp lệ.');
}

fs.rmSync(dist, {recursive:true, force:true});
fs.mkdirSync(dist, {recursive:true});
fs.copyFileSync(path.join(root, 'index.html'), path.join(dist, 'index.html'));
fs.copyFileSync(path.join(root, 'admin.html'), path.join(dist, 'admin.html'));
fs.cpSync(path.join(root, 'assets'), path.join(dist, 'assets'), {recursive:true});

console.log('Đã chuẩn bị giao diện trong dist/.');
