// 💳 STRIPE PAYMENT INTENT SERVER (v2 - ab customer ka saved card bhi
// dikhata/use karta hai)
//
// App ise POST request bhejti hai (order ka total amount + currency +
// customer ki Stripe id), aur ye Stripe se ek "PaymentIntent" bana kar
// uska "clientSecret" wapis bhej deta hai. App phir isi clientSecret se
// Stripe ka Payment Sheet dikhati hai - agar customer ka pehle se koi
// saved card hai, wo yahan dikh jayega (ek tap mein pay ho sakta hai).
//
// ⚠️ ZAROORI: STRIPE_SECRET_KEY is file mein KABHI direct nahi likhni -
// Vercel Environment Variables mein separately add karni hai.
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Sirf POST method allowed hai' });
  }

  try {
    const { amount, currency, customerId } = req.body;

    // 🩹 amount hamesha "smallest currency unit" mein hona chahiye -
    // Euro ke liye ye CENTS hain (jaise €25.00 = 2500). App side se ye
    // pehle se cents mein convert kar ke bheja jayega.
    if (!amount || !currency) {
      return res
        .status(400)
        .json({ error: 'amount aur currency dono zaroori hain' });
    }

    const paymentIntentParams = {
      amount: amount,
      currency: currency, // e.g. "eur"
      automatic_payment_methods: { enabled: true },
    };

    // 👤 Agar customerId diya gaya hai (matlab is customer ka Stripe
    // profile pehle se bana hua hai), to Payment Sheet mein uska saved
    // card bhi dikhega/reuse ho sakega.
    if (customerId) {
      paymentIntentParams.customer = customerId;
    }

    const paymentIntent = await stripe.paymentIntents.create(
      paymentIntentParams,
    );

    return res.status(200).json({
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    console.error('Stripe PaymentIntent error:', error);
    return res.status(500).json({ error: error.message });
  }
};
