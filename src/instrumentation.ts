export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { initLocalCronScheduler } = await import('./lib/cron-scheduler');
    initLocalCronScheduler();
  }
}
