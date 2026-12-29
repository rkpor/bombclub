export const config = { schedule: '30 16 * * *' }; // 20:00 Tehran
export default async () => {
  const r = await fetch('https://bombclub.netlify.app/api/bot/notify-daily', {
    method: 'POST',
    headers: { 'x-bot-secret': process.env.SESSION_SECRET || '' },
  });
  console.log('daily notify', r.status, await r.text());
  return new Response('ok');
};
