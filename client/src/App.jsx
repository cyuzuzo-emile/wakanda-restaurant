import { useEffect, useState } from "react";
import { io } from "socket.io-client";
const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const defaultMenu = [
  { id: 1, name: "Brochette", description: "Grilled meat skewers", price: 2500, category: "Main" },
  { id: 2, name: "Chips", description: "Crispy potato fries", price: 1500, category: "Side" },
  { id: 3, name: "Fresh juice", description: "Seasonal fruit juice", price: 1200, category: "Drink" }
];
const steps = ["new", "preparing", "ready", "delivered", "completed"];
const labels = { new:"New", preparing:"Preparing", ready:"Ready", delivered:"Delivered", completed:"Completed" };
export default function App() {
  const [mode,setMode]=useState("customer");
  const [cart,setCart]=useState([]);
  const [menu,setMenu]=useState(defaultMenu);
  const [name,setName]=useState("");
  const [table,setTable]=useState("");
  const [notice,setNotice]=useState("");
  const [live,setLive]=useState(false);
  const [orders,setOrders]=useState([]);
  const [busy,setBusy]=useState("");
  const [token,setToken]=useState("");
  const [staffEmail,setStaffEmail]=useState("");
  const [staffPassword,setStaffPassword]=useState("");
  const [staffUser,setStaffUser]=useState(null);
  const [newStaffEmail,setNewStaffEmail]=useState("");
  const [newStaffPassword,setNewStaffPassword]=useState("");
  const [newStaffRole,setNewStaffRole]=useState("chef");
  useEffect(()=>{fetch(API+"/api/menu").then(r=>r.ok?r.json():Promise.reject()).then(data=>{if(Array.isArray(data))setMenu(data);}).catch(()=>{});},[]);
  async function loadOrders(){if(!token)return;try{const r=await fetch(`${API}/api/orders`,{headers:{Authorization:"Bearer "+token}});if(r.ok)setOrders(await r.json());}catch{}}
  useEffect(()=>{
    if(!token)return;
    const socket=io(API,{auth:{token}});
    socket.on("connect",()=>setLive(true)); socket.on("disconnect",()=>setLive(false));
    socket.on("order:new",order=>{setOrders(old=>[order,...old.filter(x=>x.id!==order.id)]);setNotice(`New order ${order.id}`);});
    socket.on("order:updated",order=>setOrders(old=>old.map(x=>x.id===order.id?order:x)));
    loadOrders(); return()=>socket.disconnect();
  },[token]);
  async function staffLogin(e){e.preventDefault();setNotice("");try{const r=await fetch(`${API}/api/auth/login`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:staffEmail,password:staffPassword})});const data=await r.json();if(!r.ok)throw new Error(data.message||"Login failed.");setToken(data.token);setStaffUser(data.user);setStaffPassword("");setMode(data.user.role);setNotice("Signed in.");}catch(e){setNotice(e.message||"Login failed.");}}
  async function createStaff(e){
    e.preventDefault();setNotice("");
    try{
      const r=await fetch(`${API}/api/auth/staff`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({email:newStaffEmail,password:newStaffPassword,role:newStaffRole})});
      const data=await r.json();if(!r.ok)throw new Error(data.message||"Could not create staff account.");
      setNotice(`Created ${data.role} account for ${data.email}.`);setNewStaffEmail("");setNewStaffPassword("");setNewStaffRole("chef");
    }catch(e){setNotice(e.message||"Could not create staff account.");}
  }
  function staffLogout(){setToken("");setStaffUser(null);setOrders([]);setMode("customer");setNotice("Signed out.");}
  const total=cart.reduce((sum,item)=>sum+item.price,0);
  async function submit(e){
    e.preventDefault();
    if(!name.trim()||!cart.length)return setNotice("Andika izina, wongereho nibura ikiryo kimwe.");
    try{const r=await fetch(`${API}/api/orders`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({customerName:name,table:table||"Takeaway",items:cart})});const data=await r.json();if(!r.ok)throw new Error(data.message);setNotice(`Order ${data.id} yoherejwe mu gikoni!`);setCart([]);setName("");setTable("");}
    catch(e){setNotice(e.message||"Server ntiboneka. Reba niba iri gukora.");}
  }
  async function changeStatus(order,status){
    setBusy(order.id);try{const r=await fetch(`${API}/api/orders/${order.id}/status`,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({status})});const data=await r.json();if(!r.ok)throw new Error(data.message);setOrders(old=>old.map(x=>x.id===order.id?data:x));}
    catch(e){setNotice(e.message||"Status ntiyahinduwe.");}finally{setBusy("");}
  }
  function optionsForOrder(order){ if(mode==="chef") return order.status==="new"?["preparing"]:order.status==="preparing"?["ready"]:[]; if(mode==="server") return order.status==="ready"?["delivered"]:order.status==="delivered"?["completed"]:[]; return ({new:["preparing"],preparing:["ready"],ready:["delivered"],delivered:["completed"],completed:[]})[order.status]||[]; }
  return <main className="page">
    <header className="top"><a className="brand" href="#">W<span>AKANDA</span></a><span className={`status ${live?"on":""}`}>{live?"Live updates":"Offline"}</span></header>
    <section className="hero"><p className="eyebrow">GOOD FOOD. GOOD MOMENTS.</p><h1>Wakanda<br/><em>Restaurant</em></h1><p>Order management, from kitchen to table.</p></section>
    <nav className="role-tabs" aria-label="View selection"><button className={mode==="customer"?"selected":""} onClick={()=>{setMode("customer");setNotice("");}}>Customer</button>{!staffUser&&<button className={mode==="staff"?"selected":""} onClick={()=>{setMode("staff");setNotice("");}}>Staff sign in</button>}{staffUser&&<><span className="staff-identity">{staffUser.email} · {staffUser.role}</span><button onClick={staffLogout}>Sign out</button></>}</nav>
    {mode==="customer"?<section className="content"><div><div className="section-title"><div><p className="eyebrow">OUR MENU</p><h2>Choose your favorites</h2></div><span>RWF</span></div><div className="menu">{menu.map(item=><article className="food" key={item.id}><div className="food-icon">{item.category==="Drink"?"🥤":item.category==="Side"?"🍟":"🍢"}</div><div className="food-info"><small>{item.category}</small><h3>{item.name}</h3><p>{item.description}</p><strong>{item.price.toLocaleString()} RWF</strong></div><button className="add" onClick={()=>setCart(old=>[...old,item])}>+</button></article>)}</div></div>
      <aside className="order"><p className="eyebrow">YOUR ORDER</p><h2>Order summary</h2>{cart.length?cart.map((item,i)=><div className="cart-row" key={i}><span>{item.name}</span><b>{item.price.toLocaleString()}</b></div>):<p className="muted">Basket yawe iracyategereje ibyo uhitamo.</p>}<div className="total"><span>Total</span><b>{total.toLocaleString()} RWF</b></div><form onSubmit={submit}><label>Izina<input value={name} onChange={e=>setName(e.target.value)} placeholder="Andika izina ryawe" required/></label><label>Imeza / takeaway<input value={table} onChange={e=>setTable(e.target.value)} placeholder="Urugero: Imeza 4"/></label><button className="submit" disabled={!cart.length}>Ohereza order <span>→</span></button></form>{notice&&<p className="notice" role="status">{notice}</p>}</aside></section>
    :!staffUser?<section className="staff login-panel"><p className="eyebrow">STAFF ACCESS</p><h2>Sign in to your workspace</h2><p className="muted">Sign in with your staff account to view orders.</p><form onSubmit={staffLogin}><label>Email<input type="email" autoComplete="username" value={staffEmail} onChange={e=>setStaffEmail(e.target.value)} placeholder="staff@example.com" required /></label><label>Password<input type="password" autoComplete="current-password" value={staffPassword} onChange={e=>setStaffPassword(e.target.value)} placeholder="Password" required /></label><button className="submit">Sign in</button></form>{notice&&<p className="notice" role="status">{notice}</p>}</section>:<section className="staff"><div className="section-title"><div><p className="eyebrow">{mode.toUpperCase()} WORKSPACE</p><h2>{mode==="chef"?"Kitchen orders":mode==="server"?"Serving queue":"All restaurant orders"}</h2></div><button className="refresh" onClick={loadOrders}>Refresh</button></div>
      {mode==="admin"&&<form className="staff-create" onSubmit={createStaff}>
        <div><p className="eyebrow">STAFF ACCOUNTS</p><h3>Create staff login</h3></div>
        <label>Email<input type="email" value={newStaffEmail} onChange={e=>setNewStaffEmail(e.target.value)} placeholder="staff@example.com" required /></label>
        <label>Temporary password<input type="password" minLength={10} value={newStaffPassword} onChange={e=>setNewStaffPassword(e.target.value)} placeholder="At least 10 characters" required /></label>
        <label>Role<select value={newStaffRole} onChange={e=>setNewStaffRole(e.target.value)}><option value="chef">Chef</option><option value="server">Server</option><option value="admin">Admin</option></select></label>
        <button className="submit">Create account</button>
      </form>}
      {notice&&<p className="notice">{notice}</p>}
      {orders.length===0?<p className="muted">Nta order irahari. Order nshya zigaragara hano ako kanya.</p>:<div className="order-list">{orders.map(order=><article className="staff-order" key={order.id}><div className="staff-head"><div><small>{order.id}</small><h3>{order.customerName} · {order.table}</h3></div><span className={`badge ${order.status}`}>{labels[order.status]||order.status}</span></div><p>{order.items.map(x=>x.name).join(", ")}</p><div className="staff-foot"><b>{Number(order.total||0).toLocaleString()} RWF</b><div>{optionsForOrder(order).map(s=><button key={s} disabled={busy===order.id} onClick={()=>changeStatus(order,s)}>{labels[s]}</button>)}</div></div></article>)}</div>}
    </section>}
    <footer>Wakanda Restaurant · Made with care</footer>
  </main>;
}