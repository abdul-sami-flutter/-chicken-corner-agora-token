// 🔑 STRIPE EPHEMERAL KEY SERVER
//
// Ye ek "temporary, thodi der ke liye valid" key banata hai jo app ko
// (safely) customer ke saved cards dekhne/manage karne ki ijazat deti
// hai. Secret key ki tarah permanent/khatarnak nahi hai - thodi der mein
// khud expire ho jaati hai, isi liye app se seedha maangi ja sakti hai.
//
// App 'Stripe-Version' header mein apna SDK version bhejegi - hum wahi
// version yahan use karte hain taake dono taraf match ho.
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Stripe-Version');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Sirf POST method allowed hai' });
  }

  try {
    const { customerId } = req.body;
    const apiVersion = req.headers['stripe-version'] || '2024-06-20';

    if (!customerId) {
      return res.status(400).json({ error: 'customerId zaroori hai' });
    }

    const ephemeralKey = await stripe.ephemeralKeys.create(
      { customer: customerId },
      { apiVersion: apiVersion },
    );

    return res.status(200).json({ ephemeralKey: ephemeralKey.secret });
  } catch (error) {
    console.error('Stripe ephemeral-key error:', error);
    return res.status(500).json({ error: error.message });
  }
};
