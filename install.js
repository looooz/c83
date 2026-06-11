const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

function runNpm(cwd, args = []) {
  const cmd = `E:\\dev\\nodejs\\npm.cmd ${args.join(' ')}`;
  console.log(`\n=== Running in ${cwd}:\n  npm ${args.join(' ')} ===`);
  try {
    execSync(cmd, { cwd, stdio: 'inherit', timeout: 10 * 60 * 1000, maxBuffer: 50 * 1024 * 1024 });
    console.log('=== OK ===');
  } catch (e) {
    console.error(`=== Failed: ${e.message} ===`);
    throw e;
  }
}

async function main() {
  try {
    const root = 'e:\\dev\\workSpace\\soloCoder\\c83';
    const client = path.join(root, 'client');

    const oldDB = path.join(root, 'server', 'health.db');
    [oldDB, oldDB + '-shm', oldDB + '-wal'].forEach(f => {
      if (fs.existsSync(f)) {
        try { fs.unlinkSync(f); console.log(`[清理] 删除旧数据库: ${f}`); } catch(e){}
      }
    });

    console.log('\n========================================');
    console.log('步骤1/3: 安装后端依赖 (better-sqlite3 + express...)');
    console.log('========================================');
    runNpm(root, ['install', '--no-audit', '--no-fund']);

    console.log('\n========================================');
    console.log('步骤2/3: 安装前端依赖 (Vue3 + Element Plus + ECharts...)');
    console.log('========================================');
    runNpm(client, ['install', '--no-audit', '--no-fund']);

    console.log('\n========================================');
    console.log('步骤3/3: 构建前端 (可选，开发模式可跳过)');
    console.log('========================================');
    try {
      runNpm(client, ['run', 'build']);
    } catch (e) {
      console.log('\n⚠️  前端构建失败，开发模式下不影响运行（使用 npm run dev 即可）');
    }

    console.log('\n\n🎉🎉🎉========================================🎉🎉🎉');
    console.log('            安装全部完成！');
    console.log('🎉🎉🎉========================================🎉🎉🎉');
    console.log('');
    console.log('▶️  【开发模式】运行:');
    console.log('   $ npm run dev');
    console.log('   → 前端: http://localhost:5173');
    console.log('   → 后端: http://localhost:3000');
    console.log('');
    console.log('▶️  【生产模式】运行:');
    console.log('   $ npm start');
    console.log('   → 访问: http://localhost:3000');
    console.log('');
  } catch (e) {
    console.error('\n\n❌❌❌========================================❌❌❌');
    console.error('安装失败:', e.message);
    console.error('❌❌❌========================================❌❌❌');
    process.exit(1);
  }
}

main();
