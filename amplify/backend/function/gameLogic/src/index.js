// gameLogic/index.js
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  UpdateCommand,
  PutCommand,
} from "@aws-sdk/lib-dynamodb";
import { v4 as uuidv4 } from "uuid";

const REGION = process.env.AWS_REGION || "us-east-1";
const ddbClient = new DynamoDBClient({ region: REGION });
const ddb = DynamoDBDocumentClient.from(ddbClient);

const COMPANIES_TABLE = process.env.COMPANIES_TABLE || "Companies";
const TRANSACTIONS_TABLE = process.env.TRANSACTIONS_TABLE || "Transactions";

function roll12() {
  return Math.floor(Math.random() * 12) + 1;
}

function nowIso() {
  return new Date().toISOString();
}

export const handler = async (event) => {
  try {
    const body = event.body ? JSON.parse(event.body) : event;
    const { action, investor, target, requestedShares } = body;

    if (!action || !investor) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Missing action or investor" }),
      };
    }

    if (action === "loan") {
      // Grant loan if allowed
      const { amount } = body;
      if (!amount) {
        return { statusCode: 400, body: JSON.stringify({ error: "Missing amount" }) };
      }

      const getRes = await ddb.send(new GetCommand({
        TableName: COMPANIES_TABLE,
        Key: { companyId: investor },
      }));

      if (!getRes.Item) return { statusCode: 404, body: "Investor not found" };
      const company = getRes.Item;
      if (company.loan?.taken) {
        return { statusCode: 400, body: JSON.stringify({ error: "Loan already taken" }) };
      }

      const interest = Math.round(amount * 0.15);
      const total = amount + interest;

      // Update company funds and loan info
      await ddb.send(new UpdateCommand({
        TableName: COMPANIES_TABLE,
        Key: { companyId: investor },
        UpdateExpression: "SET funds = funds + :amt, loan = :loan",
        ExpressionAttributeValues: {
          ":amt": amount,
          ":loan": { amount, interest, taken: true, takenAt: nowIso() },
        },
      }));

      return {
        statusCode: 200,
        body: JSON.stringify({ message: "Loan granted", amount, interest, total }),
      };
    }

    if (action === "buy") {
      if (!target || !requestedShares) {
        return { statusCode: 400, body: JSON.stringify({ error: "Missing target or requestedShares" }) };
      }

      const [buyerRes, sellerRes] = await Promise.all([
        ddb.send(new GetCommand({ TableName: COMPANIES_TABLE, Key: { companyId: investor } })),
        ddb.send(new GetCommand({ TableName: COMPANIES_TABLE, Key: { companyId: target } })),
      ]);

      if (!buyerRes.Item || !sellerRes.Item) {
        return { statusCode: 404, body: JSON.stringify({ error: "Buyer or seller not found" }) };
      }

      const buyer = buyerRes.Item;
      const seller = sellerRes.Item;

      // Check buying lock / timeout
      if (buyer.buyLockUntil && new Date(buyer.buyLockUntil) > new Date()) {
        return {
          statusCode: 403,
          body: JSON.stringify({ error: "Buyer in timeout. Cannot buy until " + buyer.buyLockUntil }),
        };
      }

      // Enforce "a company can buy from only one company at a time"
      if (buyer.activeBuyTarget && buyer.activeBuyTarget !== target) {
        return {
          statusCode: 403,
          body: JSON.stringify({ error: `Already buying from ${buyer.activeBuyTarget}. Finish or wait.` }),
        };
      }

      // Check seller shares
      const available = Number(seller.sharesAvailable || 0);
      if (available <= 0) {
        return { statusCode: 400, body: JSON.stringify({ error: "Seller has no shares available" }) };
      }

      // Cap requestedShares to available
      const request = Math.min(requestedShares, available);

      // Roll 12-outcome die
      const roll = roll12();
      // Map to outcome group
      // 1 -> full (1/12)
      // 2-3 -> 50% (2/12)
      // 4-6 -> 35% (3/12)
      // 7-9 -> -5k +10min timeout (3/12)
      // 10-11 -> -25k +20min timeout (2/12)
      // 12 -> -50k +30min timeout (1/12)

      let actualShares = 0;
      let penalty = 0;
      let timeoutMinutes = 0;
      let eventType = "success";

      if (roll === 1) {
        actualShares = request;
      } else if (roll <= 3) {
        actualShares = Math.floor(request * 0.5);
      } else if (roll <= 6) {
        actualShares = Math.floor(request * 0.35);
      } else if (roll <= 9) {
        // negative event on buyer
        penalty = 5000;
        timeoutMinutes = 10;
        eventType = "penalty_small";
      } else if (roll <= 11) {
        penalty = 25000;
        timeoutMinutes = 20;
        eventType = "penalty_med";
      } else {
        penalty = 50000;
        timeoutMinutes = 30;
        eventType = "penalty_large";
      }

      // compute cost for shares (based on seller.sharePrice)
      const pricePerShare = Number(seller.sharePrice || 100);
      const totalCost = pricePerShare * actualShares;

      // Ensure buyer has enough funds
      if (actualShares > 0 && buyer.funds < totalCost) {
        return { statusCode: 400, body: JSON.stringify({ error: "Insufficient funds for buyer for actual shares" }) };
      }

      // Perform DB updates in sequence (simple approach). For production, use TransactWrite.
      // 1) deduct buyer funds, add owner shares to buyer
      if (actualShares > 0) {
        const buyerNewFunds = Number(buyer.funds) - totalCost;
        const buyerOwners = buyer.owners || {};

        // increase buyer's holdings for seller
        const newHoldingsForSeller = (buyerOwners[target] || 0) + actualShares;
        buyerOwners[target] = newHoldingsForSeller;

        await ddb.send(new UpdateCommand({
          TableName: COMPANIES_TABLE,
          Key: { companyId: investor },
          UpdateExpression: "SET funds = :funds, owners = :owners, activeBuyTarget = :target",
          ExpressionAttributeValues: {
            ":funds": buyerNewFunds,
            ":owners": buyerOwners,
            ":target": target
          }
        }));
      } else {
        // If actualShares == 0 and penalty applies, still set activeBuyTarget? we will set lock below.
        await ddb.send(new UpdateCommand({
          TableName: COMPANIES_TABLE,
          Key: { companyId: investor },
          UpdateExpression: "SET activeBuyTarget = :target",
          ExpressionAttributeValues: { ":target": target }
        }));
      }

      // 2) deduct seller sharesAvailable, add funds to seller
      if (actualShares > 0) {
        const sellerNewAvailable = Number(seller.sharesAvailable) - actualShares;
        const sellerNewFunds = Number(seller.funds) + (pricePerShare * actualShares);

        // Update owners map for seller: buyer holds shares -> this is tracked in buyer. For seller's owners we also maintain map of owners, or you can compute from transactions.
        const sellerOwners = seller.owners || {};
        sellerOwners[investor] = (sellerOwners[investor] || 0) + actualShares;

        await ddb.send(new UpdateCommand({
          TableName: COMPANIES_TABLE,
          Key: { companyId: target },
          UpdateExpression: "SET sharesAvailable = :avail, funds = :funds, owners = :owners",
          ExpressionAttributeValues: {
            ":avail": sellerNewAvailable,
            ":funds": sellerNewFunds,
            ":owners": sellerOwners
          }
        }));

        // Update seller valuation using formula
        // Compute C (# of distinct companies owning >0 shares after update)
        const C = Object.keys(sellerOwners).length;
        const S = actualShares;
        const B = Number(seller.valuation || 0);
        const newValuation = Math.round(B * ((1 + C * 0.3) + (1 + S * 0.002)));

        await ddb.send(new UpdateCommand({
          TableName: COMPANIES_TABLE,
          Key: { companyId: target },
          UpdateExpression: "SET valuation = :val",
          ExpressionAttributeValues: { ":val": newValuation }
        }));
      }

      // 3) Apply penalty & timeout to buyer if eventType is penalty
      if (eventType !== "success") {
        // reduce buyer valuation
        const decrease = penalty;
        const newBuyerVal = Math.max(0, Number(buyer.valuation || 0) - decrease);
        const lockUntil = new Date(Date.now() + timeoutMinutes * 60000).toISOString();

        await ddb.send(new UpdateCommand({
          TableName: COMPANIES_TABLE,
          Key: { companyId: investor },
          UpdateExpression: "SET valuation = :val, buyLockUntil = :lock",
          ExpressionAttributeValues: {
            ":val": newBuyerVal,
            ":lock": lockUntil
          }
        }));
      }

      // 4) Record transaction
      const tx = {
        txId: uuidv4(),
        buyerId: investor,
        sellerId: target,
        requestedShares: request,
        actualShares,
        diceOutcome: roll,
        totalCost: pricePerShare * actualShares,
        status: "completed",
        timestamp: nowIso(),
      };
      await ddb.send(new PutCommand({
        TableName: TRANSACTIONS_TABLE,
        Item: tx,
      }));

      // 5) finalize: clear activeBuyTarget if transaction complete (buyer may still be active on same target; we allow buying only one at a time so clear)
      await ddb.send(new UpdateCommand({
        TableName: COMPANIES_TABLE,
        Key: { companyId: investor },
        UpdateExpression: "REMOVE activeBuyTarget"
      }));

      return { statusCode: 200, body: JSON.stringify({ tx, eventType }) };
    }

    // else unknown action
    return { statusCode: 400, body: JSON.stringify({ error: "Unknown action" }) };
  } catch (err) {
    console.error("Error in gameLogic:", err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message || err }) };
  }
};
