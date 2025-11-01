import { useEffect, useState } from "react";
import { db } from "./firebase";
import { collection, onSnapshot } from "firebase/firestore";

function App() {
  const [companies, setCompanies] = useState([]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "companies"), (snapshot) => {
      const list = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setCompanies(list);
    });
    return () => unsub();
  }, []);

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <h1 className="text-3xl font-bold mb-6">🏦 Virtual Share Market</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {companies.map((c) => (
          <div
            key={c.id}
            className="bg-white p-4 rounded-xl shadow hover:shadow-lg transition"
          >
            <h2 className="text-xl font-semibold">{c.name}</h2>
            <p>Funds: ₹{c.funds}</p>
            <p>Valuation: ₹{c.valuation}</p>
            <p>Shares: {c.sharesAvailable}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
