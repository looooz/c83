const { exec } = require('child_process');
const path = require('path');

const client = path.join(__dirname, 'client');

console.log('📦 启动前端开发服务器 Vite (端口 5173)...');

const child = exec('E:\\dev\\nodejs\\npx.cmd vite --host 0.0.0.0 --port 5173', {
  cwd: client,
  maxBuffer: 1024 * 1024 * 10,
  windowsHide: false
});

child.stdout.on('data', (d) => process.stdout.write(d.toString()));
child.stderr.on('data', (d) => process.stderr.write(d.toString()));

child.on('error', (err) => {
  console.error('❌ 启动失败:', err.message);
});

child.on('exit', (code) => {
  console.log(`Vite 进程退出，代码: ${code}`);
});
