// scripts/seedCompanies.js
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";

const REGION = process.env.AWS_REGION || "us-east-1";
const client = new DynamoDBClient({ region: REGION });
const ddb = DynamoDBDocumentClient.from(client);

async function seed() {
  for (let i = 1; i <= 70; i++) {
    const id = `team${i}`;
    const item = {
      companyId: id,
      name: `Team ${i}`,
      valuation: 100000, // starting valuation
      funds: 100000, // starting funds
      sharesAvailable: 1000,
      sharePrice: 100,
      owners: {}, // empty
      activeBuyTarget: null,
      buyLockUntil: null,
      loan: { amount: 0, interest: 0, taken: false },
      createdAt: new Date().toISOString(),
    };
    await ddb.send(new PutCommand({ TableName: "Companies", Item: item }));
    console.log("Seeded", id);
  }
  console.log("Done seeding 70 teams");
}

seed().catch((e) => { console.error(e); process.exit(1); });
