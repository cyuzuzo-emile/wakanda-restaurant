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
  function navigate(path){const restricted=["/admin","/chef","/server"].includes(path);if(restricted&&(!token||!staffUser||staffUser.role!==path.slice(1)&&staffUser.role!=="admin")){setNotice("Please sign in with the correct staff account.");window.history.pushState({}, "", "/login");setMode("staff");return;}window.history.pushState({}, "", path);setMode(routeMode());setNotice("");}
  useEffect(()=>{const onPop=()=>{const next=routeMode();if(["admin","chef","server"].includes(next)&&(!token||!staffUser||staffUser.role!==next&&staffUser.role!=="admin")){window.history.replaceState({}, "", "/login");setMode("staff");setNotice("Sign in to access this workspace.");}else setMode(next);};window.addEventListener("popstate",onPop);return()=>window.removeEventListener("popstate",onPop);},[token,staffUser]);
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
  useEffect(()=>{if(staffUser&&staffUser.role!=="admin"&&["admin","chef","server"].includes(staffUser.role)&&mode!==staffUser.role){setMode(staffUser.role);window.history.replaceState({}, "", "/"+staffUser.role);}},[staffUser,mode]);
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
    <Page {...{
      menu,cart,total,name,setName,table,setTable,submit,setCart,notice,
      staffLogin,staffEmail,setStaffEmail,staffPassword,setStaffPassword,
      report,staffList,staffUser,toggleStaff,addMenuItem,newMenuName,setNewMenuName,
      newMenuDesc,setNewMenuDesc,newMenuPrice,setNewMenuPrice,newMenuCategory,setNewMenuCategory,
      removeMenuItem,addInventory,inventoryName,setInventoryName,inventoryUnit,setInventoryUnit,
      inventoryQuantity,setInventoryQuantity,inventory,updateStock,changePassword,
      currentPassword,setCurrentPassword,nextPassword,setNextPassword,createStaff,
      newStaffEmail,setNewStaffEmail,newStaffPassword,setNewStaffPassword,newStaffRole,setNewStaffRole,
      orders,labels,optionsForOrder,changeStatus,busy,loadOrders,loadAdminData
    }} />
    <footer>Wakanda Restaurant · Made with care</footer>
  </main>;
}