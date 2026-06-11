const path = require('path');
const fs = require('fs');

const root = __dirname;
const backendModules = path.join(root, 'node_modules');
const clientModules = path.join(root, 'client', 'node_modules');

function checkDep(name, dir) {
  const p = path.join(dir, name);
  return fs.existsSync(p) && fs.statSync(p).isDirectory();
}

console.log('\n📋 依赖检查报告');
console.log('========================================');

const needed = ['express', 'sql.js', 'cors', 'body-parser', 'multer'];
let backendOk = true;
console.log('\n后端依赖:');
needed.forEach(d => {
  const ok = checkDep(d, backendModules);
  console.log(`  ${ok ? '✅' : '❌'} ${d.padEnd(20)} ${ok ? '已安装' : '缺失'}`);
  if (!ok) backendOk = false;
});

const clientNeeded = ['vue', 'element-plus', 'echarts', 'axios', 'pinia', 'vue-router', 'dayjs'];
let clientOk = true;
console.log('\n前端依赖:');
clientNeeded.forEach(d => {
  const ok = checkDep(d, clientModules);
  console.log(`  ${ok ? '✅' : '❌'} ${d.padEnd(20)} ${ok ? '已安装' : '缺失'}`);
  if (!ok) clientOk = false;
});

console.log('\n========================================');
console.log(`\n后端状态: ${backendOk ? '✅ 就绪' : '❌ 需要安装'}`);
console.log(`前端状态: ${clientOk ? '✅ 就绪' : '❌ 需要安装'}`);

if (backendOk) {
  console.log('\n🚀 启动后端服务 (端口 3000)...');
  require(path.join(root, 'server', 'index.js'));
} else {
  console.log('\n请先执行依赖安装命令：');
  console.log('  cd e:\\dev\\workSpace\\soloCoder\\c83');
  console.log('  E:\\dev\\nodejs\\npm.cmd install');
  console.log('  cd client');
  console.log('  E:\\dev\\nodejs\\npm.cmd install');
  process.exit(1);
}
