// 🗑️ STRIPE DELETE SAVED CARD SERVER
//
// Ek saved card ko customer ke profile se hata (detach) deta hai -
// "Payment" screen mein delete button ke liye.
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
    const { paymentMethodId } = req.body;
    if (!paymentMethodId) {
      return res.status(400).json({ error: 'paymentMethodId zaroori hai' });
    }

    await stripe.paymentMethods.detach(paymentMethodId);

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Stripe delete-payment-method error:', error);
    return res.status(500).json({ error: error.message });
  }
};
