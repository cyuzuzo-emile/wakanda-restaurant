import React from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

function App() {
  return <main className="page"><section className="card"><p className="eyebrow">WAKANDA RESTAURANT</p><h1>Order Management</h1><p className="intro">A shared workspace for clients, chefs, and servers.</p><div className="status"><span className="dot" /> System starter is running</div><p className="note">Next: connect menu ordering, role-based dashboards, and live order notifications.</p></section></main>;
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
