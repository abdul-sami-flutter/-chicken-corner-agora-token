// 📞 iPhone VoIP push (PushKit) bhejne wala endpoint.
//
// App (call_service.dart / fcm_service.dart) is ko call karti hai:
//   POST /api/voip   { voipToken, uuid, callId, callerName, sandbox? }
// Ye Apple ke push server (APNs) ko VoIP push bhejta hai taake band/lock
// iPhone par bhi CallKit ki call screen aa jaye.
//
// Zaroori Environment Variables (Vercel > Settings > Environment Variables):
//   APNS_KEY_ID    -> APNs key ka Key ID (10 akshar)
//   APNS_TEAM_ID   -> Apple Developer Team ID (10 akshar)
//   APNS_KEY_P8    -> AuthKey_XXXX.p8 file ka POORA text (BEGIN/END lines samet)
//   APNS_BUNDLE_ID -> (optional) default "fr.chickencorner.app"
//
// Koi nayi library nahi chahiye - sirf Node ke apne http2 aur crypto.

const http2 = require('http2');
const crypto = require('crypto');

let cachedJwt = null;
let cachedJwtAt = 0;

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

// .p8 ka text kabhi kabhi Vercel me single line ya "\n" ke saath paste ho
// jata hai - yahan usay hamesha sahi PEM shakal me kar dete hain.
function normalizePem(raw) {
  const s = String(raw).replace(/\\n/g, '\n').replace(/\r/g, '').trim();
  const m = s.match(/-----BEGIN PRIVATE KEY-----([\s\S]*?)-----END PRIVATE KEY-----/);
  if (!m) {
    throw new Error('APNS_KEY_P8 ka format galat hai (BEGIN/END PRIVATE KEY lines nahi mili)');
  }
  const body = m[1].replace(/\s+/g, '');
  const lines = body.match(/.{1,64}/g).join('\n');
  return `-----BEGIN PRIVATE KEY-----\n${lines}\n-----END PRIVATE KEY-----\n`;
}

// Apple ka token 20 minute se pehle dobara banana mana hai aur 60 minute
// baad purana ho jata hai - isliye 40 minute tak wahi token istemal karte hain.
function getProviderToken() {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedJwt && nowSec - cachedJwtAt < 40 * 60) return cachedJwt;

  const keyId = process.env.APNS_KEY_ID;
  const teamId = process.env.APNS_TEAM_ID;
  const rawKey = process.env.APNS_KEY_P8;
  if (!keyId || !teamId || !rawKey) {
    throw new Error('APNS_KEY_ID / APNS_TEAM_ID / APNS_KEY_P8 environment variables set nahi hain');
  }

  const header = base64url(JSON.stringify({ alg: 'ES256', kid: keyId }));
  const claims = base64url(JSON.stringify({ iss: teamId, iat: nowSec }));
  const signingInput = `${header}.${claims}`;
  const signature = crypto.sign('sha256', Buffer.from(signingInput), {
    key: normalizePem(rawKey),
    dsaEncoding: 'ieee-p1363',
  });

  cachedJwt = `${signingInput}.${base64url(signature)}`;
  cachedJwtAt = nowSec;
  return cachedJwt;
}

function sendToApns({ host, deviceToken, jwt, topic, payload }) {
  return new Promise((resolve, reject) => {
    const client = http2.connect(`https://${host}`);
    let settled = false;
    let timer = null;

    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      try {
        client.close();
      } catch (_) {}
      fn(value);
    };

    timer = setTimeout(() => finish(reject, new Error('APNs se jawab nahi aaya (timeout)')), 8000);
    client.on('error', (err) => finish(reject, err));

    const req = client.request({
      ':method': 'POST',
      ':path': `/3/device/${deviceToken}`,
      authorization: `bearer ${jwt}`,
      'apns-topic': topic,
      'apns-push-type': 'voip',
      'apns-priority': '10',
      'apns-expiration': '0',
    });

    let status = 0;
    let apnsId = '';
    let data = '';
    req.setEncoding('utf8');
    req.on('response', (headers) => {
      status = Number(headers[':status']);
      apnsId = headers['apns-id'] || '';
    });
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => finish(resolve, { status, apnsId, body: data }));
    req.on('error', (err) => finish(reject, err));
    req.end(JSON.stringify(payload));
  });
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Sirf POST allowed hai' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const voipToken = String(body.voipToken || '').trim();
    const uuid = String(body.uuid || '').trim();
    const callId = String(body.callId || '').trim();
    const callerName = String(body.callerName || 'Chicken Corner').trim().slice(0, 80);
    const sandbox = body.sandbox === true;

    if (!/^[0-9a-fA-F]{32,200}$/.test(voipToken)) {
      return res.status(400).json({ ok: false, error: 'voipToken galat hai' });
    }
    if (!/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(uuid)) {
      return res.status(400).json({ ok: false, error: 'uuid galat hai (asli UUID chahiye)' });
    }
    if (!callId || callId.length > 100) {
      return res.status(400).json({ ok: false, error: 'callId galat hai' });
    }

    const jwt = getProviderToken();
    const host = sandbox ? 'api.sandbox.push.apple.com' : 'api.push.apple.com';
    const topic = `${process.env.APNS_BUNDLE_ID || 'fr.chickencorner.app'}.voip`;

    // Ye keys AppDelegate.swift ki pushRegistry(...) function padhta hai.
    const payload = {
      id: uuid,
      nameCaller: callerName,
      handle: 'Chicken Corner',
      isVideo: false,
      callId,
    };

    const result = await sendToApns({ host, deviceToken: voipToken, jwt, topic, payload });

    if (result.status === 200) {
      return res.status(200).json({ ok: true, apnsId: result.apnsId });
    }

    // Apple ne mana kiya (jaise BadDeviceToken, Unregistered, TopicDisallowed)
    let reason = '';
    try {
      reason = JSON.parse(result.body || '{}').reason || '';
    } catch (_) {}
    console.error('APNs error', result.status, reason);
    return res.status(502).json({ ok: false, status: result.status, reason });
  } catch (err) {
    console.error('voip.js error', err && err.message);
    return res.status(500).json({ ok: false, error: String((err && err.message) || err) });
  }
};
