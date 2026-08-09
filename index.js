// 🎙️ Chicken Corner - Agora RTC Voice Call Token Server
//
// Har call shuru hone par app is server se ek POST request bhejti hai
// (channel name ke sath), aur ye server Agora ki official
// "agora-access-token" library se ek fresh, sahi tareeqe se signed token
// bana kar wapas bhejta hai. Ye token 1 ghante tak valid rehta hai (jo
// kisi bhi normal call ke liye kaafi zyada hai) - system permanently kaam
// karta rahega kyunke har call apna NAYA token khud maangti hai.
//
// Environment Variables (Render.com Dashboard mein set karni hain):
//   AGORA_APP_ID          - Agora Console se App ID
//   AGORA_APP_CERTIFICATE - Agora Console se Primary Certificate

const express = require('express');
const cors = require('cors');
const { RtcTokenBuilder, RtcRole } = require('agora-access-token');

const app = express();
app.use(cors());
app.use(express.json());

const APP_ID = process.env.AGORA_APP_ID;
const APP_CERTIFICATE = process.env.AGORA_APP_CERTIFICATE;

// 🏓 Health check - browser mein URL khol kar confirm karne ke liye ke
// server zinda hai.
app.get('/', (req, res) => {
  res.send('Chicken Corner Agora Token Server is running ✅');
});

// 🎫 Asal token banane wala endpoint. Flutter app yahan POST request
// bhejegi: { "channelName": "someCallId", "uid": 0 }
app.post('/token', (req, res) => {
  try {
    if (!APP_ID || !APP_CERTIFICATE) {
      return res.status(500).json({
        error:
          'Server configure nahi hua - AGORA_APP_ID / AGORA_APP_CERTIFICATE environment variables missing hain.',
      });
    }

    const channelName = req.body.channelName;
    if (!channelName) {
      return res.status(400).json({ error: 'channelName is required' });
    }

    const uid = req.body.uid || 0;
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

    return res.json({ token, channelName, uid });
  } catch (err) {
    console.error('Token generation error:', err);
    return res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Agora token server running on port ${PORT}`);
});
