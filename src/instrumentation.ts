export async function register() {
  // 仅在Node.js环境（服务端）运行
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.DISABLE_BACKGROUND_JOBS !== '1') {
    // 动态导入cron模块
    const { initCronJobs } = await import('./lib/cron');
    initCronJobs();

    // 动态导入备份调度器
    const { initBackupScheduler } = await import('./lib/backup-scheduler');
    initBackupScheduler();
  }
}
