// 💾 STRIPE SETUP INTENT SERVER
//
// Ye customer ka naya card "save" karne ke liye hai - BINA kisi payment
// ke (koi paisa nahi katega). "Payment" wala blue button jab customer
// naya card add karega, tab ye use hoga.
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Sirf POST method allowed hai' });
  }

  try {
    const { customerId } = req.body;
    if (!customerId) {
      return res.status(400).json({ error: 'customerId zaroori hai' });
    }

    const setupIntent = await stripe.setupIntents.create({
      customer: customerId,
      automatic_payment_methods: { enabled: true },
    });

    return res.status(200).json({ clientSecret: setupIntent.client_secret });
  } catch (error) {
    console.error('Stripe setup-intent error:', error);
    return res.status(500).json({ error: error.message });
  }
};
