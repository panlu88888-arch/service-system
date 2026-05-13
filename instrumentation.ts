export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // 只在 Node.js 运行时执行
    console.log('[App] 应用启动，初始化定时备份...');
    
    try {
      // 动态导入避免在边缘运行时执行
      const { initBackupScheduler } = await import('./src/lib/backup-scheduler');
      await initBackupScheduler();
      
      console.log('[App] 定时备份初始化完成');
    } catch (error) {
      console.error('[App] 定时备份初始化失败:', error);
    }
  }
}
