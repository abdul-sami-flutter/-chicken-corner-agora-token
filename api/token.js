// 🎙️ Chicken Corner - Agora RTC Voice Call Token (Vercel Serverless Function)
//
// Har call shuru hone par app is endpoint ko POST request bhejti hai
// (channel name ke sath), aur ye Agora ki official "agora-access-token"
// library se ek fresh, sahi tareeqe se signed token bana kar wapas
// bhejta hai. Token 1 ghante tak valid rehta hai (jo kisi bhi normal call
// ke liye kaafi zyada hai) - system permanently kaam karta rahega kyunke
// har call apna NAYA token khud maangti hai.
//
// Environment Variables (Vercel Project Settings mein set karni hain):
//   AGORA_APP_ID          - Agora Console se App ID
//   AGORA_APP_CERTIFICATE - Agora Console se Primary Certificate

const { RtcTokenBuilder, RtcRole } = require('agora-access-token');

module.exports = (req, res) => {
  // 🌐 CORS - taake Flutter app kahin se bhi is endpoint ko call kar sake
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const APP_ID = process.env.AGORA_APP_ID;
    const APP_CERTIFICATE = process.env.AGORA_APP_CERTIFICATE;

    if (!APP_ID || !APP_CERTIFICATE) {
      res.status(500).json({
        error:
          'Server configure nahi hua - AGORA_APP_ID / AGORA_APP_CERTIFICATE environment variables missing hain.',
      });
      return;
    }

    const body = req.body || {};
    const channelName = body.channelName;
    if (!channelName) {
      res.status(400).json({ error: 'channelName is required' });
      return;
    }

    const uid = body.uid || 0;
    const role = RtcRole.PUBLISHER;

    // ⏰ Token 1 ghante ke liye valid hoga - ek call itni der nahi
    // chalti, isliye ye kaafi hai. Har naye call ke liye naya token
    // banega, isliye ye "permanent" system hai.
    const expirationTimeInSeconds = 3600;
    const currentTimestamp = Math.floor(Date.now() / 1000);
    const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

    const token = RtcTokenBuilder.buildTokenWithUid(
      APP_ID,
      APP_CERTIFICATE,
      channelName,
      uid,
      role,
      privilegeExpiredTs
    );

    res.status(200).json({ token, channelName, uid });
  } catch (err) {
    console.error('Token generation error:', err);
    res.status(500).json({ error: err.message });
  }
};
