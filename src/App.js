import React, { useEffect, useState } from "react";
import { Authenticator } from "@aws-amplify/ui-react";
import { post, get } from "aws-amplify/api";
import "@aws-amplify/ui-react/styles.css";
import "./index.css";
import { DataStore } from "@aws-amplify/datastore";
import { Company } from "./models";

function GameDashboard({ user }) {
  const [company, setCompany] = useState(null);
  const [companiesList, setCompaniesList] = useState([]);
  const [target, setTarget] = useState("");
  const [requestedShares, setRequestedShares] = useState(100);
  const [loading, setLoading] = useState(false);

  // ✅ Fetch all companies from DataStore
  const fetchCompanies = async () => {
    try {
      const res = await DataStore.query(Company);
      setCompaniesList(res);
      const myId = user.username.toLowerCase(); // e.g. "team1"
      const me = res.find((c) => c.companyId === myId);
      setCompany(me);
    } catch (e) {
      console.error("Fetch companies error:", e);
    }
  };

  // ✅ Refresh when any Company changes in DataStore
  useEffect(() => {
    fetchCompanies();
    const subscription = DataStore.observe(Company).subscribe(() => {
      fetchCompanies();
    });
    return () => subscription.unsubscribe();
  }, []);

  // ✅ Handle buy action
  const handleBuy = async () => {
    if (!target) return alert("Select target");
    setLoading(true);
    try {
      const r = post({
        apiName: "gameLogicAPI",
        path: "/play",
        options: {
          body: {
            action: "buy",
            investor: user.username.toLowerCase(),
            target,
            requestedShares: Number(requestedShares),
          },
        },
      });
      const { body } = await (await r).response;
      const data = await body.json();
      alert("Result: " + JSON.stringify(data));
      fetchCompanies();
    } catch (err) {
      console.error(err);
      alert("Error: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  // ✅ Handle loan action
  const handleLoan = async () => {
    const amt = Number(prompt("Loan amount:"));
    if (!amt) return;
    setLoading(true);
    try {
      const r = post({
        apiName: "gameLogicAPI",
        path: "/play",
        options: {
          body: {
            action: "loan",
            investor: user.username.toLowerCase(),
            amount: amt,
          },
        },
      });
      const { body } = await (await r).response;
      const data = await body.json();
      alert(JSON.stringify(data));
      fetchCompanies();
    } catch (e) {
      alert("Loan error: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  if (!company) return <div>Loading your data...</div>;

  return (
    <div style={{ padding: 24 }}>
      <h2>Welcome, {company.name}</h2>
      <p>Valuation: ₹{company.valuation}</p>
      <p>Funds: ₹{company.funds}</p>
      <p>Shares remaining: {company.sharesAvailable}</p>

      <div style={{ marginTop: 20 }}>
        <h3>Buy Shares</h3>
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="">-- select company --</option>
          {companiesList
            .filter((c) => c.companyId !== company.companyId)
            .map((c) => (
              <option key={c.companyId} value={c.companyId}>
                {c.name} (Shares: {c.sharesAvailable})
              </option>
            ))}
        </select>
        <input
          type="number"
          value={requestedShares}
          onChange={(e) => setRequestedShares(e.target.value)}
          min="1"
          style={{ marginLeft: 8, width: 100 }}
        />
        <button onClick={handleBuy} disabled={loading} style={{ marginLeft: 8 }}>
          Buy
        </button>
      </div>

      <div style={{ marginTop: 20 }}>
        <button onClick={handleLoan}>Take Loan</button>
      </div>

      <div style={{ marginTop: 30 }}>
        <h3>All Companies</h3>
        <table border="1" cellPadding="6">
          <thead>
            <tr>
              <th>Name</th>
              <th>Valuation</th>
              <th>Funds</th>
              <th>Shares</th>
            </tr>
          </thead>
          <tbody>
            {companiesList.map((c) => (
              <tr key={c.companyId}>
                <td>{c.name}</td>
                <td>₹{c.valuation}</td>
                <td>₹{c.funds}</td>
                <td>{c.sharesAvailable}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ✅ Auth wrapper
export default function App() {
  return (
    <Authenticator>
      {({ user }) => <GameDashboard user={user} />}
    </Authenticator>
  );
}
