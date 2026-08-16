// 📋 STRIPE LIST SAVED CARDS SERVER
//
// Customer ke saare saved cards (jo pehle attach kiye the) ki list
// wapis karta hai - "Payment" screen mein dikhane ke liye.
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

    const paymentMethods = await stripe.paymentMethods.list({
      customer: customerId,
      type: 'card',
    });

    const cards = paymentMethods.data.map((pm) => ({
      id: pm.id,
      brand: pm.card.brand,
      last4: pm.card.last4,
      expMonth: pm.card.exp_month,
      expYear: pm.card.exp_year,
    }));

    return res.status(200).json({ cards });
  } catch (error) {
    console.error('Stripe list-payment-methods error:', error);
    return res.status(500).json({ error: error.message });
  }
};
