/* eslint-disable */
const AWS = require("aws-sdk");
const dynamo = new AWS.DynamoDB.DocumentClient();

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { action, investor, target, amount } = body;

    // Fetch investor & target company data
    const investorData = await dynamo.get({ TableName: "Companies", Key: { name: investor } }).promise();
    const targetData = await dynamo.get({ TableName: "Companies", Key: { name: target } }).promise();

    let investorVal = investorData.Item?.valuation || 100000;
    let targetVal = targetData.Item?.valuation || 100000;

    // Dice roll 🎲
    const roll = Math.ceil(Math.random() * 12);
    let message = "";

    if (action === "buy") {
      let sharesBought = amount / 100;
      let actualShares = sharesBought;

      if (roll === 1) actualShares = sharesBought;
      else if (roll === 2) actualShares = Math.floor(sharesBought * 0.5);
      else if (roll === 3 || roll === 4) actualShares = Math.floor(sharesBought * 0.35);
      else if (roll === 5 || roll === 6 || roll === 7) {
        investorVal -= 5000;
        message = `${investor} lost $5000 and is timed out for 10 mins`;
      } else if (roll === 8 || roll === 9) {
        investorVal -= 25000;
        message = `${investor} lost $25000 and is timed out for 20 mins`;
      } else if (roll >= 10) {
        investorVal -= 50000;
        message = `${investor} lost $50000 and is timed out for 30 mins`;
      }

      // Apply valuation formula
      const newValuation = targetVal * ((1 + 1 * 0.3) + (1 + sharesBought * 0.002));
      targetVal = Math.round(newValuation);

      await dynamo.put({
        TableName: "Companies",
        Item: { name: investor, valuation: investorVal },
      }).promise();

      await dynamo.put({
        TableName: "Companies",
        Item: { name: target, valuation: targetVal },
      }).promise();

      return {
        statusCode: 200,
        body: JSON.stringify({
          success: true,
          roll,
          investorVal,
          targetVal,
          message: message || `Roll: ${roll} — ${investor} bought ${actualShares} shares of ${target}`,
        }),
      };
    }

    return { statusCode: 400, body: JSON.stringify({ error: "Invalid action" }) };
  } catch (err) {
    console.error(err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
