import { useEffect, useState } from "react";
import { io } from "socket.io-client";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const menu = [
  { id: 1, name: "Brochette", description: "Grilled meat skewers", price: 2500, category: "Main" },
  { id: 2, name: "Chips", description: "Crispy potato fries", price: 1500, category: "Side" },
  { id: 3, name: "Fresh juice", description: "Seasonal fruit juice", price: 1200, category: "Drink" }
];
const steps = ["new", "preparing", "ready", "delivered", "completed"];
const labels = { new:"New", preparing:"Preparing", ready:"Ready", delivered:"Delivered", completed:"Completed" };
export default function App() {
  const [mode,setMode]=useState("customer");
  const [cart,setCart]=useState([]);
  const [name,setName]=useState("");
  const [table,setTable]=useState("");
  const [notice,setNotice]=useState("");
  const [live,setLive]=useState(false);
  const [orders,setOrders]=useState([]);
  const [busy,setBusy]=useState("");
  async function loadOrders(){try{const r=await fetch(`${API}/api/orders`);if(r.ok)setOrders(await r.json());}catch{}}
  useEffect(()=>{
    const socket=io(API);
    socket.on("connect",()=>setLive(true)); socket.on("disconnect",()=>setLive(false));
    socket.on("order:new",order=>{setOrders(old=>[order,...old.filter(x=>x.id!==order.id)]);setNotice(`New order ${order.id}`);});
    socket.on("order:updated",order=>setOrders(old=>old.map(x=>x.id===order.id?order:x)));
    loadOrders(); return()=>socket.disconnect();
  },[]);
  const total=cart.reduce((sum,item)=>sum+item.price,0);
  async function submit(e){
    e.preventDefault();
    if(!name.trim()||!cart.length)return setNotice("Andika izina, wongereho nibura ikiryo kimwe.");
    try{const r=await fetch(`${API}/api/orders`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({customerName:name,table:table||"Takeaway",items:cart})});const data=await r.json();if(!r.ok)throw new Error(data.message);setNotice(`Order ${data.id} yoherejwe mu gikoni!`);setCart([]);setName("");setTable("");}
    catch(e){setNotice(e.message||"Server ntiboneka. Reba niba iri gukora.");}
  }
  async function changeStatus(order,status){
    setBusy(order.id);try{const r=await fetch(`${API}/api/orders/${order.id}/status`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status})});const data=await r.json();if(!r.ok)throw new Error(data.message);setOrders(old=>old.map(x=>x.id===order.id?data:x));}
    catch(e){setNotice(e.message||"Status ntiyahinduwe.");}finally{setBusy("");}
  }
  const roleOptions=mode==="chef"?["preparing","ready"]:mode==="server"?["delivered","completed"]:steps;
  return <main className="page">
    <header className="top"><a className="brand" href="#">W<span>AKANDA</span></a><span className={`status ${live?"on":""}`}>{live?"Live updates":"Offline"}</span></header>
    <section className="hero"><p className="eyebrow">GOOD FOOD. GOOD MOMENTS.</p><h1>Wakanda<br/><em>Restaurant</em></h1><p>Order management, from kitchen to table.</p></section>
    <nav className="role-tabs" aria-label="View selection">{[["customer","Customer"],["chef","Chef"],["server","Server"],["admin","Admin"]].map(([id,title])=><button key={id} className={mode===id?"selected":""} onClick={()=>{setMode(id);setNotice("");if(id!=="customer")loadOrders();}}>{title}</button>)}</nav>
    {mode==="customer"?<section className="content"><div><div className="section-title"><div><p className="eyebrow">OUR MENU</p><h2>Choose your favorites</h2></div><span>RWF</span></div><div className="menu">{menu.map(item=><article className="food" key={item.id}><div className="food-icon">{item.category==="Drink"?"🥤":item.category==="Side"?"🍟":"🍢"}</div><div className="food-info"><small>{item.category}</small><h3>{item.name}</h3><p>{item.description}</p><strong>{item.price.toLocaleString()} RWF</strong></div><button className="add" onClick={()=>setCart(old=>[...old,item])}>+</button></article>)}</div></div>
      <aside className="order"><p className="eyebrow">YOUR ORDER</p><h2>Order summary</h2>{cart.length?cart.map((item,i)=><div className="cart-row" key={i}><span>{item.name}</span><b>{item.price.toLocaleString()}</b></div>):<p className="muted">Basket yawe iracyategereje ibyo uhitamo.</p>}<div className="total"><span>Total</span><b>{total.toLocaleString()} RWF</b></div><form onSubmit={submit}><label>Izina<input value={name} onChange={e=>setName(e.target.value)} placeholder="Andika izina ryawe" required/></label><label>Imeza / takeaway<input value={table} onChange={e=>setTable(e.target.value)} placeholder="Urugero: Imeza 4"/></label><button className="submit" disabled={!cart.length}>Ohereza order <span>→</span></button></form>{notice&&<p className="notice" role="status">{notice}</p>}</aside></section>
    :<section className="staff"><div className="section-title"><div><p className="eyebrow">{mode.toUpperCase()} WORKSPACE</p><h2>{mode==="chef"?"Kitchen orders":mode==="server"?"Serving queue":"All restaurant orders"}</h2></div><button className="refresh" onClick={loadOrders}>Refresh</button></div>
      {notice&&<p className="notice">{notice}</p>}
      {orders.length===0?<p className="muted">Nta order irahari. Order nshya zigaragara hano ako kanya.</p>:<div className="order-list">{orders.map(order=><article className="staff-order" key={order.id}><div className="staff-head"><div><small>{order.id}</small><h3>{order.customerName} · {order.table}</h3></div><span className={`badge ${order.status}`}>{labels[order.status]||order.status}</span></div><p>{order.items.map(x=>x.name).join(", ")}</p><div className="staff-foot"><b>{Number(order.total||0).toLocaleString()} RWF</b><div>{roleOptions.filter(s=>s!==order.status).map(s=><button key={s} disabled={busy===order.id} onClick={()=>changeStatus(order,s)}>{labels[s]}</button>)}</div></div></article>)}</div>}
    </section>}
    <footer>Wakanda Restaurant · Made with care</footer>
  </main>;
}