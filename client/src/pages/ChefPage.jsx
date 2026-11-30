import StaffOrders from "./StaffOrders.jsx";
export default function ChefPage({orders,labels,optionsForOrder,changeStatus,busy,notice,loadOrders}) {
 return <section className="staff"><div className="workspace-nav"><span className="workspace-label">CHEF PAGE</span></div><div className="section-title"><div><p className="eyebrow">CHEF WORKSPACE</p><h2>Kitchen orders</h2></div><button className="refresh" onClick={loadOrders}>Refresh</button></div>{notice&&<p className="notice">{notice}</p>}<StaffOrders {...{orders,labels,optionsForOrder,changeStatus,busy}}/></section>;
}
