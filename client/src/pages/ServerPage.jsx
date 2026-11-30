import StaffOrders from "./StaffOrders.jsx";
export default function ServerPage({orders,labels,optionsForOrder,changeStatus,busy,notice,loadOrders}) {
 return <section className="staff"><div className="workspace-nav"><span className="workspace-label">SERVER PAGE</span></div><div className="section-title"><div><p className="eyebrow">SERVER WORKSPACE</p><h2>Serving queue</h2></div><button className="refresh" onClick={loadOrders}>Refresh</button></div>{notice&&<p className="notice">{notice}</p>}<StaffOrders {...{orders,labels,optionsForOrder,changeStatus,busy}}/></section>;
}
