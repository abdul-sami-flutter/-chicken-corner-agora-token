// 👤 STRIPE CUSTOMER SERVER
//
// Har app-customer (jo Home Delivery order karta hai) ke liye Stripe mein
// ek "Customer" record banata hai - taake uska card(s) is Customer ke
// sath "attach"/save ho sake, aur baad mein dobara use ho sake (bina
// baar baar card number type kiye).
//
// App is function ko SIRF PEHLI DAFA call karti hai (jab customer ka
// Firestore doc mein 'stripeCustomerId' field abhi khaali ho) - phir
// wo id Firestore mein save kar leti hai taake dobara naya customer na
// bane.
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
    const { username, name } = req.body;
    if (!username) {
      return res.status(400).json({ error: 'username zaroori hai' });
    }

    const customer = await stripe.customers.create({
      name: name || username,
      metadata: { app_username: username },
    });

    return res.status(200).json({ customerId: customer.id });
  } catch (error) {
    console.error('Stripe create-customer error:', error);
    return res.status(500).json({ error: error.message });
  }
};
