// 🗑️ Vercel function: Stripe customer (aur uske saved cards) delete karta hai.
// Account delete hone par app (account_deletion_service.dart) isay bulati hai.
//
// ZAROORI: ye file Stripe ki SECRET key env variable se parhti hai. Neeche
// STRIPE_KEY_ENV mein wahi naam likho jo tumhari baqi Stripe files (jaise
// create-setup-intent.js) Vercel mein use karti hain. Secret key kabhi kisi ko
// (mujhe bhi) mat bhejna - wo sirf Vercel ke Environment Variables mein rehti hai.
const STRIPE_KEY_ENV = 'STRIPE_SECRET_KEY';

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Sirf POST allowed hai' });
  }

  try {
    const secretKey = process.env[STRIPE_KEY_ENV];
    if (!secretKey) {
      return res
        .status(500)
        .json({ ok: false, error: STRIPE_KEY_ENV + ' Vercel mein nahi mili' });
    }

    let body = req.body || {};
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch (e) {
        body = {};
      }
    }
    const customerId = String(body.customerId || '').trim();
    if (!/^cus_[A-Za-z0-9]+$/.test(customerId)) {
      return res.status(400).json({ ok: false, error: 'customerId galat hai' });
    }

    const response = await fetch(
      'https://api.stripe.com/v1/customers/' + customerId,
      {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + secretKey },
      }
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      // Customer pehle se delete ho chuka ho to bhi theek hai.
      if (data && data.error && data.error.code === 'resource_missing') {
        return res.status(200).json({ ok: true, alreadyDeleted: true });
      }
      return res.status(response.status).json({
        ok: false,
        error: (data && data.error && data.error.message) || 'Stripe error',
      });
    }
    return res.status(200).json({ ok: true, deleted: data.deleted === true });
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e && e.message) });
  }
};
