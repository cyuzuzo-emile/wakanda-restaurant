import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import CustomerPage from "./pages/CustomerPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";
import ChefPage from "./pages/ChefPage.jsx";
import ServerPage from "./pages/ServerPage.jsx";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const defaultMenu = [
  { id: 1, name: "Brochette", description: "Grilled meat skewers", price: 2500, category: "Main" },
  { id: 2, name: "Chips", description: "Crispy potato fries", price: 1500, category: "Side" },
  { id: 3, name: "Fresh juice", description: "Seasonal fruit juice", price: 1200, category: "Drink" }
];
const steps = ["new", "preparing", "ready", "delivered", "completed"];
const labels = { new:"New", preparing:"Preparing", ready:"Ready", delivered:"Delivered", completed:"Completed" };
export default function App() {
  const routeMode = () => ({"/client":"customer","/login":"staff","/admin":"admin","/chef":"chef","/server":"server"}[window.location.pathname] || "customer");
  const [mode,setMode]=useState(()=>{const route=routeMode();if(route==="customer"||route==="staff")return route;try{return sessionStorage.getItem("wakanda_token")?route:"staff"}catch{return "staff"}});
  function navigate(path){const restricted=["/admin","/chef","/server"].includes(path);if(restricted&&(!token||!staffUser||staffUser.role!==path.slice(1))){setNotice("Please sign in with the correct staff account.");window.history.pushState({}, "", "/login");setMode("staff");return;}window.history.pushState({}, "", path);setMode(routeMode());setNotice("");}
  useEffect(()=>{const onPop=()=>{const next=routeMode();if(["admin","chef","server"].includes(next)&&(!token||!staffUser||staffUser.role!==next)){window.history.replaceState({}, "", "/login");setMode("staff");setNotice("Sign in to access this workspace.");}else setMode(next);};window.addEventListener("popstate",onPop);return()=>window.removeEventListener("popstate",onPop);},[token,staffUser]);
  const [cart,setCart]=useState([]);
  const [menu,setMenu]=useState(defaultMenu);
  const [name,setName]=useState("");
  const [table,setTable]=useState("");
  const [notice,setNotice]=useState("");
  const [live,setLive]=useState(false);
  const [orders,setOrders]=useState([]);
  const [busy,setBusy]=useState("");
  const [token,setToken]=useState(sessionStorage.getItem("wakanda_token")||"");
  const [staffEmail,setStaffEmail]=useState("");
  const [staffPassword,setStaffPassword]=useState("");
  const [staffUser,setStaffUser]=useState(()=>{try{return JSON.parse(sessionStorage.getItem("wakanda_user")||"null")}catch{return null}});
  const [newStaffEmail,setNewStaffEmail]=useState("");
  const [newStaffPassword,setNewStaffPassword]=useState("");
  const [newStaffRole,setNewStaffRole]=useState("chef");
  const [newMenuName,setNewMenuName]=useState("");
  const [newMenuDesc,setNewMenuDesc]=useState("");
  const [newMenuPrice,setNewMenuPrice]=useState("");
  const [newMenuCategory,setNewMenuCategory]=useState("Main");

  const [report,setReport]=useState(null);
  const [inventory,setInventory]=useState([]);
  const [staffList,setStaffList]=useState([]);
  const [inventoryName,setInventoryName]=useState("");
  const [inventoryUnit,setInventoryUnit]=useState("unit");
  const [inventoryQuantity,setInventoryQuantity]=useState("0");
  const [currentPassword,setCurrentPassword]=useState("");
  const [nextPassword,setNextPassword]=useState("");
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
  async function staffLogin(e){e.preventDefault();setNotice("");try{const r=await fetch(`${API}/api/auth/login`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:staffEmail,password:staffPassword})});const data=await r.json();if(!r.ok)throw new Error(data.message||"Login failed.");setToken(data.token);sessionStorage.setItem("wakanda_token",data.token);sessionStorage.setItem("wakanda_user",JSON.stringify(data.user));setStaffUser(data.user);setStaffPassword("");setMode(data.user.role);window.history.pushState({}, "", "/"+data.user.role);setNotice("Signed in.");}catch(e){setNotice(e.message||"Login failed.");}}
  async function createStaff(e){
    e.preventDefault();setNotice("");
    try{
      const r=await fetch(`${API}/api/auth/staff`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({email:newStaffEmail,password:newStaffPassword,role:newStaffRole})});
      const data=await r.json();if(!r.ok)throw new Error(data.message||"Could not create staff account.");
      setNotice(`Created ${data.role} account for ${data.email}.`);setNewStaffEmail("");setNewStaffPassword("");setNewStaffRole("chef");
    }catch(e){setNotice(e.message||"Could not create staff account.");}
  }
  async function addMenuItem(e){e.preventDefault();try{const r=await fetch(API+"/api/menu",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({name:newMenuName,description:newMenuDesc,price:Number(newMenuPrice),category:newMenuCategory})});const d=await r.json();if(!r.ok)throw new Error(d.message);setMenu(old=>[...old,d]);setNewMenuName("");setNewMenuDesc("");setNewMenuPrice("");setNotice("Menu item added.");}catch(e){setNotice(e.message||"Could not add menu item.");}}
  async function removeMenuItem(item){try{const r=await fetch(API+"/api/menu/"+item.id,{method:"DELETE",headers:{Authorization:"Bearer "+token}});const d=await r.json();if(!r.ok)throw new Error(d.message);setMenu(old=>old.filter(x=>x.id!==item.id));setNotice("Menu item removed.");}catch(e){setNotice(e.message||"Could not remove menu item.");}}
  useEffect(()=>{if(token&&staffUser?.role==="admin")loadAdminData();},[token,staffUser]);
  useEffect(()=>{if(staffUser&&["admin","chef","server"].includes(staffUser.role)&&mode!==staffUser.role){setMode(staffUser.role);window.history.replaceState({}, "", "/"+staffUser.role);}},[staffUser,mode]);
  async function loadAdminData(){try{const h={Authorization:"Bearer "+token};const [a,b,d]=await Promise.all([fetch(API+"/api/admin/reports",{headers:h}),fetch(API+"/api/admin/inventory",{headers:h}),fetch(API+"/api/admin/staff",{headers:h})]);if(a.ok)setReport(await a.json());if(b.ok)setInventory(await b.json());if(d.ok)setStaffList(await d.json());}catch{setNotice("Could not load admin data.");}}
  async function toggleStaff(user){try{const r=await fetch(API+"/api/admin/staff/"+user.id+"/active",{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({active:!user.active})});const d=await r.json();if(!r.ok)throw new Error(d.message);setStaffList(old=>old.map(x=>x.id===user.id?d:x));setNotice("Staff account updated.");}catch(e){setNotice(e.message||"Could not update staff.");}}
  async function addInventory(e){e.preventDefault();try{const r=await fetch(API+"/api/admin/inventory",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({name:inventoryName,unit:inventoryUnit,quantity:Number(inventoryQuantity)})});const d=await r.json();if(!r.ok)throw new Error(d.message);setInventory(old=>[...old,d]);setInventoryName("");setInventoryQuantity("0");setNotice("Stock item added.");}catch(e){setNotice(e.message||"Could not add stock.");}}
  async function updateStock(item,quantity){try{const r=await fetch(API+"/api/admin/inventory/"+item.id,{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({quantity:Number(quantity)})});const d=await r.json();if(!r.ok)throw new Error(d.message);setInventory(old=>old.map(x=>x.id===item.id?d:x));}catch(e){setNotice(e.message||"Could not update stock.");}}
  async function changePassword(e){e.preventDefault();try{const r=await fetch(API+"/api/auth/change-password",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({currentPassword,newPassword:nextPassword})});const d=await r.json();if(!r.ok)throw new Error(d.message);setNotice(d.message);setCurrentPassword("");setNextPassword("");staffLogout();}catch(e){setNotice(e.message||"Could not change password.");}}
  function staffLogout(){setToken("");sessionStorage.removeItem("wakanda_token");sessionStorage.removeItem("wakanda_user");setStaffUser(null);setOrders([]);navigate("/login");setNotice("Signed out.");}
  const total=cart.reduce((sum,item)=>sum+item.price,0);
  const Page = mode==="customer" ? CustomerPage : mode==="staff" ? LoginPage : mode==="admin" ? AdminPage : mode==="chef" ? ChefPage : ServerPage;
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
    <header className="top"><a className="brand" href="/client" onClick={e=>{e.preventDefault();navigate("/client");}}>W<span>AKANDA</span></a><span className={`status ${live?"on":""}`}>{live?"Live updates":"Offline"}</span></header>
    <section className="hero"><p className="eyebrow">GOOD FOOD. GOOD MOMENTS.</p><h1>Wakanda<br/><em>Restaurant</em></h1><p>Order management, from kitchen to table.</p></section>
    <nav className="role-tabs" aria-label="Main pages"><a className={mode==="customer"?"selected":""} href="/client" onClick={e=>{e.preventDefault();navigate("/client");}}>Customer</a>{!staffUser&&<a className={mode==="staff"?"selected":""} href="/login" onClick={e=>{e.preventDefault();navigate("/login");}}>Staff sign in</a>}{staffUser&&<><span className="staff-identity">{staffUser.email} · {staffUser.role}</span><button onClick={staffLogout}>Sign out</button></>}</nav>
    <Page>{mode==="customer"?<section className="content"><div><div className="section-title"><div><p className="eyebrow">OUR MENU</p><h2>Choose your favorites</h2></div><span>RWF</span></div><div className="menu">{menu.map(item=><article className="food" key={item.id}><div className="food-icon">{item.category==="Drink"?"🥤":item.category==="Side"?"🍟":"🍢"}</div><div className="food-info"><small>{item.category}</small><h3>{item.name}</h3><p>{item.description}</p><strong>{item.price.toLocaleString()} RWF</strong></div><button className="add" onClick={()=>setCart(old=>[...old,item])}>+</button></article>)}</div></div>
      <aside className="order"><p className="eyebrow">YOUR ORDER</p><h2>Order summary</h2>{cart.length?cart.map((item,i)=><div className="cart-row" key={i}><span>{item.name}</span><b>{item.price.toLocaleString()}</b></div>):<p className="muted">Basket yawe iracyategereje ibyo uhitamo.</p>}<div className="total"><span>Total</span><b>{total.toLocaleString()} RWF</b></div><form onSubmit={submit}><label>Izina<input value={name} onChange={e=>setName(e.target.value)} placeholder="Andika izina ryawe" required/></label><label>Imeza / takeaway<input value={table} onChange={e=>setTable(e.target.value)} placeholder="Urugero: Imeza 4"/></label><button className="submit" disabled={!cart.length}>Ohereza order <span>→</span></button></form>{notice&&<p className="notice" role="status">{notice}</p>}</aside></section>
    :!staffUser?<section className="staff login-panel"><p className="eyebrow">STAFF ACCESS</p><h2>Sign in to your workspace</h2><p className="muted">Sign in with your staff account to view orders.</p><form onSubmit={staffLogin}><label>Email<input type="email" autoComplete="username" value={staffEmail} onChange={e=>setStaffEmail(e.target.value)} placeholder="staff@example.com" required /></label><label>Password<input type="password" autoComplete="current-password" value={staffPassword} onChange={e=>setStaffPassword(e.target.value)} placeholder="Password" required /></label><button className="submit">Sign in</button></form>{notice&&<p className="notice" role="status">{notice}</p>}</section>:<section className="staff"><div className="workspace-nav"><span className="workspace-label">{mode.toUpperCase()} PAGE</span>{mode==="admin"&&<><a href="/admin" onClick={e=>{e.preventDefault();navigate("/admin");}}>Dashboard</a><a href="/chef" onClick={e=>{e.preventDefault();navigate("/chef");}}>Kitchen</a><a href="/server" onClick={e=>{e.preventDefault();navigate("/server");}}>Service</a></>}</div><div className="section-title"><div><p className="eyebrow">{mode.toUpperCase()} WORKSPACE</p><h2>{mode==="chef"?"Kitchen orders":mode==="server"?"Serving queue":"All restaurant orders"}</h2></div><button className="refresh" onClick={()=>{loadOrders();if(mode==="admin")loadAdminData();}}>Refresh</button></div>
      {mode==="admin"&&<section className="admin-tools">
        <div className="admin-stats"><div><small>Orders today</small><strong>{report?.today?.total_orders??"—"}</strong></div><div><small>Completed revenue</small><strong>{Number(report?.today?.completed_revenue||0).toLocaleString()} RWF</strong></div><div><small>Active orders</small><strong>{report?.today?.active_orders??"—"}</strong></div></div>
        <div className="staff-create"><div><p className="eyebrow">STAFF DIRECTORY</p><h3>Manage staff accounts</h3></div><div className="admin-menu-list">{staffList.map(user=><div key={user.id}><span>{user.email} · {user.role} · {user.active?"Active":"Disabled"}</span>{user.id!==staffUser.id&&<button type="button" onClick={()=>toggleStaff(user)}>{user.active?"Disable":"Enable"}</button>}</div>)}</div></div>
        <form className="staff-create" onSubmit={addMenuItem}><div><p className="eyebrow">MENU MANAGEMENT</p><h3>Add menu item</h3></div><label>Name<input value={newMenuName} onChange={e=>setNewMenuName(e.target.value)} required maxLength={100}/></label><label>Description<input value={newMenuDesc} onChange={e=>setNewMenuDesc(e.target.value)} maxLength={300}/></label><label>Price (RWF)<input type="number" min="0" step="1" value={newMenuPrice} onChange={e=>setNewMenuPrice(e.target.value)} required/></label><label>Category<select value={newMenuCategory} onChange={e=>setNewMenuCategory(e.target.value)}><option>Main</option><option>Side</option><option>Drink</option><option>Dessert</option></select></label><button className="submit">Add menu item</button><div className="admin-menu-list">{menu.map(item=><div key={item.id}><span>{item.name} · {Number(item.price).toLocaleString()} RWF</span><button type="button" onClick={()=>removeMenuItem(item)}>Remove</button></div>)}</div></form>
        <form className="staff-create" onSubmit={addInventory}><div><p className="eyebrow">INVENTORY</p><h3>Add stock item</h3></div><label>Item name<input value={inventoryName} onChange={e=>setInventoryName(e.target.value)} required/></label><label>Unit<input value={inventoryUnit} onChange={e=>setInventoryUnit(e.target.value)} required/></label><label>Quantity<input type="number" min="0" step="0.01" value={inventoryQuantity} onChange={e=>setInventoryQuantity(e.target.value)} required/></label><button className="submit">Add stock</button><div className="admin-menu-list">{inventory.map(item=><div key={item.id}><span>{item.name}: {item.quantity} {item.unit} {Number(item.quantity)<=Number(item.low_stock_threshold)?"· LOW STOCK":""}</span><input aria-label={"Update "+item.name+" quantity"} type="number" min="0" step="0.01" defaultValue={item.quantity} onBlur={e=>updateStock(item,e.target.value)}/></div>)}</div></form>
        <form className="staff-create" onSubmit={changePassword}><div><p className="eyebrow">ACCOUNT SECURITY</p><h3>Change password</h3></div><label>Current password<input type="password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} required/></label><label>New password<input type="password" minLength={10} value={nextPassword} onChange={e=>setNextPassword(e.target.value)} required/></label><button className="submit">Change password</button></form>
      </section>}
      {mode==="admin"&&<form className="staff-create" onSubmit={createStaff}>
        <div><p className="eyebrow">STAFF ACCOUNTS</p><h3>Create staff login</h3></div>
        <label>Email<input type="email" value={newStaffEmail} onChange={e=>setNewStaffEmail(e.target.value)} placeholder="staff@example.com" required /></label>
        <label>Temporary password<input type="password" minLength={10} value={newStaffPassword} onChange={e=>setNewStaffPassword(e.target.value)} placeholder="At least 10 characters" required /></label>
        <label>Role<select value={newStaffRole} onChange={e=>setNewStaffRole(e.target.value)}><option value="chef">Chef</option><option value="server">Server</option><option value="admin">Admin</option></select></label>
        <button className="submit">Create account</button>
      </form>}
      {notice&&<p className="notice">{notice}</p>}
      {orders.length===0?<p className="muted">Nta order irahari. Order nshya zigaragara hano ako kanya.</p>:<div className="order-list">{orders.map(order=><article className="staff-order" key={order.id}><div className="staff-head"><div><small>{order.id}</small><h3>{order.customerName} · {order.table}</h3></div><span className={`badge ${order.status}`}>{labels[order.status]||order.status}</span></div><p>{order.items.map(x=>x.name).join(", ")}</p><div className="staff-foot"><b>{Number(order.total||0).toLocaleString()} RWF</b><div>{optionsForOrder(order).map(s=><button key={s} disabled={busy===order.id} onClick={()=>changeStatus(order,s)}>{labels[s]}</button>)}</div></div></article>)}</div>}
    </section>}</Page>
    <footer>Wakanda Restaurant · Made with care</footer>
  </main>;
}