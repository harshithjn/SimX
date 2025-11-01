const functions = require("firebase-functions");
const admin = require("firebase-admin");
admin.initializeApp();

const db = admin.firestore();
// 🎲 Roll Dice (1–6)
exports.rollDice = functions.https.onCall(async (_, context) => {
  const outcome = Math.floor(Math.random() * 6) + 1;
  return { outcome };
});

// 💰 Buy Shares
exports.buyShares = functions.https.onCall(async (data, context) => {
  const { buyerId, sellerId, shares } = data;

  if (!buyerId || !sellerId || !shares)
    throw new functions.https.HttpsError("invalid-argument", "Missing fields");

  const buyerRef = db.collection("companies").doc(buyerId);
  const sellerRef = db.collection("companies").doc(sellerId);

  const buyerSnap = await buyerRef.get();
  const sellerSnap = await sellerRef.get();

  if (!buyerSnap.exists || !sellerSnap.exists)
    throw new functions.https.HttpsError("not-found", "Company not found");

  const buyer = buyerSnap.data();
  const seller = sellerSnap.data();

  if (seller.sharesAvailable < shares)
    throw new functions.https.HttpsError("failed-precondition", "Not enough shares");

  const dice = Math.floor(Math.random() * 6) + 1;
  const totalCost = shares * 100; // simple share price
  if (buyer.funds < totalCost)
    throw new functions.https.HttpsError("failed-precondition", "Insufficient funds");

  // Update balances and shares
  await buyerRef.update({
    funds: buyer.funds - totalCost,
    [`sharesOwned.${sellerId}`]: (buyer.sharesOwned?.[sellerId] || 0) + shares,
  });

  await sellerRef.update({
    funds: seller.funds + totalCost,
    sharesAvailable: seller.sharesAvailable - shares,
  });

  // Record transaction
  await db.collection("transactions").add({
    buyerId,
    sellerId,
    shares,
    diceOutcome: dice,
    totalCost,
    status: "completed",
    timestamp: admin.firestore.FieldValue.serverTimestamp(),
  });

  // Trigger valuation update
  const newValuation = seller.valuation * ((1 + dice * 0.3) + (1 + shares * 0.002));
  await sellerRef.update({ valuation: Math.round(newValuation) });

  return { success: true, dice, newValuation };
});
