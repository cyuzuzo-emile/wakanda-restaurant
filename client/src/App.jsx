import { useEffect, useState } from "react";
import { io } from "socket.io-client";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const menu = [
  { id: 1, name: "Brochette", description: "Grilled meat skewers", price: 2500, category: "Main" },
  { id: 2, name: "Chips", description: "Crispy potato fries", price: 1500, category: "Side" },
  { id: 3, name: "Fresh juice", description: "Seasonal fruit juice", price: 1200, category: "Drink" }
];
export default function App() {
  const [cart, setCart] = useState([]);
  const [name, setName] = useState("");
  const [table, setTable] = useState("");
  const [notice, setNotice] = useState("");
  const [live, setLive] = useState(false);
  useEffect(() => {
    const socket = io(API);
    socket.on("connect", () => setLive(true));
    socket.on("disconnect", () => setLive(false));
    socket.on("order:new", order => setNotice(`Kitchen received order ${order.id}`));
    return () => socket.disconnect();
  }, []);
  const add = item => setCart(old => [...old, item]);
  const total = cart.reduce((sum, item) => sum + item.price, 0);
  async function submit(e) {
    e.preventDefault();
    if (!name.trim() || cart.length === 0) return setNotice("Enter your name and add an item first.");
    try {
      const res = await fetch(`${API}/api/orders`, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ customerName:name, table:table || "Takeaway", items:cart }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not send order");
      setNotice(`Order ${data.id} sent to the kitchen!`); setCart([]); setName(""); setTable("");
    } catch { setNotice("Could not reach the server. Check that the backend is running."); }
  }
  return <main className="page">
    <header className="top"><a className="brand" href="#">W<span>AKANDA</span></a><span className={`status ${live ? "on" : ""}`}>{live ? "Live connection" : "Offline"}</span></header>
    <section className="hero"><p className="eyebrow">GOOD FOOD. GOOD MOMENTS.</p><h1>Welcome to<br/><em>Wakanda Restaurant</em></h1><p>Freshly prepared favorites, made for sharing.</p></section>
    <section className="content"><div><div className="section-title"><div><p className="eyebrow">OUR MENU</p><h2>Choose your favorites</h2></div><span>RWF</span></div>
      <div className="menu">{menu.map(item=><article className="food" key={item.id}><div className="food-icon">{item.category === "Drink" ? "🥤" : item.category === "Side" ? "🍟" : "🍢"}</div><div className="food-info"><small>{item.category}</small><h3>{item.name}</h3><p>{item.description}</p><strong>{item.price.toLocaleString()} RWF</strong></div><button className="add" onClick={()=>add(item)} aria-label={`Add ${item.name}`}>+</button></article>)}</div>
    </div><aside className="order"><p className="eyebrow">YOUR ORDER</p><h2>Order summary</h2>{cart.length ? cart.map((item,i)=><div className="cart-row" key={i}><span>{item.name}</span><b>{item.price.toLocaleString()}</b></div>) : <p className="muted">Your basket is waiting for something delicious.</p>}<div className="total"><span>Total</span><b>{total.toLocaleString()} RWF</b></div><form onSubmit={submit}><label>Your name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your name" required/></label><label>Table / pickup<input value={table} onChange={e=>setTable(e.target.value)} placeholder="e.g. Table 4 or Takeaway"/></label><button className="submit" disabled={!cart.length}>Send order to kitchen <span>→</span></button></form>{notice && <p className="notice" role="status">{notice}</p>}</aside></section>
    <footer>Wakanda Restaurant · Made with care</footer>
  </main>;
}
