import cron from 'node-cron';

// 同步线下门店数据
async function syncOfflineStores() {
  try {
    console.log('[Cron] 开始同步线下门店数据...');
    const response = await fetch('http://localhost:5000/api/offline-stores', {
      method: 'POST',
    });
    const data = await response.json();
    console.log(`[Cron] 同步完成: ${data.syncCount} 个门店`);
  } catch (error) {
    console.error('[Cron] 同步失败:', error);
  }
}

// 初始化定时任务
export function initCronJobs() {
  // 每天早上8点同步线下门店数据
  cron.schedule('0 8 * * *', () => {
    console.log('[Cron] 执行每日8点定时任务');
    syncOfflineStores();
  }, {
    timezone: 'Asia/Shanghai'
  });

  console.log('[Cron] 定时任务已初始化: 每天8:00同步线下门店数据');
}
