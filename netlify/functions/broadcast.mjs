export const config = { schedule: '0 */4 * * *' }; // every 4 hours
export default async () => {
  const r = await fetch('https://bombclub.netlify.app/api/bot/broadcast-auto', {
    method: 'POST',
    headers: { 'x-bot-secret': process.env.SESSION_SECRET || '' },
  });
  console.log('broadcast', r.status, await r.text());
  return new Response('ok');
};
