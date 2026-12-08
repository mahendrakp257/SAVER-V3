import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, Bookmark,
  Box, Building2, CheckCircle2, ChevronDown, CircleHelp, Clock3, Compass,
  Factory, Filter, Grid2X2, Heart, Leaf, MapPin, Menu, PackageCheck,
  Plus, Search, ShieldCheck, ShoppingBag, SlidersHorizontal, Sparkles,
  Truck, UploadCloud, Wallet, X, ScanLine, TrendingUp
} from 'lucide-react';
import './style.css';

const categories = ['All materials', 'Steel & metal', 'Cement', 'Bricks & blocks', 'Tiles', 'Timber', 'Pipes'];
const products = [
  { id: 1, name: 'TMT steel bars · Fe 500D', type: 'Steel & metal', qty: '1.8 tonnes', place: 'Whitefield, Bengaluru', distance: '4.2 km', price: 54800, old: 61200, unit: ' / tonne', tag: 'High demand', grade: 'Grade verified', img: 'https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?auto=format&fit=crop&w=700&q=85' },
  { id: 2, name: 'OPC 53 grade cement', type: 'Cement', qty: '86 bags', place: 'Hoodi, Bengaluru', distance: '6.1 km', price: 355, old: 410, unit: ' / bag', tag: 'Bulk deal', grade: 'Sealed bags', img: 'https://images.unsplash.com/photo-1513467655676-561b7d489a88?auto=format&fit=crop&w=700&q=85' },
  { id: 3, name: 'Red clay bricks', type: 'Bricks & blocks', qty: '2,400 pieces', place: 'KR Puram, Bengaluru', distance: '8.5 km', price: 7.5, old: 9, unit: ' / piece', tag: 'Ready today', grade: 'Reusable', img: 'https://images.unsplash.com/photo-1590073844006-33379778ae09?auto=format&fit=crop&w=700&q=85' },
  { id: 4, name: 'Vitrified floor tiles', type: 'Tiles', qty: '520 sq. ft.', place: 'Marathahalli, Bengaluru', distance: '9.3 km', price: 42, old: 58, unit: ' / sq. ft.', tag: 'Lot clearance', grade: 'Unused stock', img: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=700&q=85' },
  { id: 5, name: 'Pinewood shuttering planks', type: 'Timber', qty: '140 pieces', place: 'Mahadevapura, Bengaluru', distance: '5.7 km', price: 185, old: 240, unit: ' / piece', tag: 'Good condition', grade: 'Seller rated', img: 'https://images.unsplash.com/photo-1513467655676-561b7d489a88?auto=format&fit=crop&w=700&q=85' },
  { id: 6, name: 'PVC plumbing pipes', type: 'Pipes', qty: '310 metres', place: 'Varthur, Bengaluru', distance: '11 km', price: 68, old: 84, unit: ' / metre', tag: 'New surplus', grade: 'Unused stock', img: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=700&q=85' }
];

function App() {
  const [active, setActive] = useState('All materials');
  const [query, setQuery] = useState('');
  const [saved, setSaved] = useState([]);
  const [toast, setToast] = useState('');
  const [scanOpen, setScanOpen] = useState(false);
  const [sellOpen, setSellOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [cart, setCart] = useState(0);
  const [sort, setSort] = useState('Recommended');

  const filtered = useMemo(() => products.filter(p =>
    (active === 'All materials' || p.type === active) &&
    (p.name.toLowerCase().includes(query.toLowerCase()) || p.place.toLowerCase().includes(query.toLowerCase()))
  ), [active, query]);

  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 2400); };
  const toggleSave = (id) => setSaved(v => v.includes(id) ? v.filter(x => x !== id) : [...v, id]);

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'open' : ''}`}>
      <div className="brand"><div className="brand-mark">S</div><div><b>SAVER</b><small>BUILD SMART. WASTE LESS.</small></div><button className="mobile-close" onClick={() => setMobileNav(false)}><X size={18}/></button></div>
      <div className="side-label">WORKSPACE</div>
      <nav>
        <button className="nav-item active"><Grid2X2 size={18}/> Discover <span className="nav-dot"/></button>
        <button className="nav-item" onClick={() => setScanOpen(true)}><ScanLine size={18}/> AI material scan <span className="nav-new">AI</span></button>
        <button className="nav-item" onClick={() => notify('Nearby map preview is coming next.')}><Compass size={18}/> Nearby deals</button>
        <button className="nav-item" onClick={() => notify('Your orders will appear here.')}><ShoppingBag size={18}/> My orders</button>
        <button className="nav-item" onClick={() => setSellOpen(true)}><Plus size={18}/> Sell materials</button>
      </nav>
      <div className="side-label tools-label">INTELLIGENCE</div>
      <nav>
        <button className="nav-item" onClick={() => notify('LiveRate is currently showing sample reference values.')}><Activity size={18}/> LiveRate <span className="live-indicator"/></button>
        <button className="nav-item" onClick={() => notify('Waste-to-Wallet insights are being prepared.')}><Wallet size={18}/> Waste-to-Wallet</button>
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><b>Need a hand?</b><p>Our team can help you buy or list surplus stock.</p><button onClick={() => notify('Support request started.')}>Get support <ArrowRight size={14}/></button></div>
        <div className="profile-mini"><div className="avatar">RK</div><div><b>Rahul Kumar</b><small>Buyer account</small></div><ChevronDown size={16}/></div>
      </div>
    </aside>

    <main className="main">
      <header className="topbar">
        <button className="menu-button" onClick={() => setMobileNav(true)}><Menu size={20}/></button>
        <div className="location"><MapPin size={17}/><div><small>DELIVERING TO</small><b>Bengaluru, Karnataka <ChevronDown size={14}/></b></div></div>
        <div className="top-search"><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search steel, cement, bricks, tiles..."/><kbd>⌘ K</kbd></div>
        <button className="icon-button" onClick={() => notify('You’re all caught up.')}><Bell size={19}/><i/></button>
        <button className="cart-button" onClick={() => notify(`${cart} item${cart === 1 ? '' : 's'} added to your shortlist.`)}><ShoppingBag size={17}/><span>Shortlist</span><b>{cart}</b></button>
      </header>

      <div className="content">
        <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> THE CIRCULAR CONSTRUCTION MARKETPLACE</div><h1>Build more.<br/><em>Waste less.</em></h1><p className="welcome-copy">Find quality surplus materials from verified sites around you — at prices that make every project go further.</p></div><div className="welcome-meta"><div className="meta-pill"><span className="pulse"/> MARKETPLACE OPEN</div><small>Curated surplus · Local pickup & delivery</small></div></div>

        <section className="hero">
          <div className="hero-copy"><div className="hero-kicker"><Sparkles size={14}/> SMARTER MATERIAL SOURCING</div><h2>See it. Scan it.<br/><span>Save on it.</span></h2><p>Use AI-assisted scanning to identify materials and discover matching deals from nearby construction sites.</p><button className="primary-btn" onClick={() => setScanOpen(true)}>Try AI material scan <ScanLine size={16}/></button><div className="hero-foot"><ShieldCheck size={15}/> AI suggestions are estimates. You confirm the material details.</div></div>
          <div className="hero-visual"><div className="scan-frame"><div className="scan-corner tl"/><div className="scan-corner tr"/><div className="scan-corner bl"/><div className="scan-corner br"/><div className="scan-line"/></div><div className="scan-chip"><span className="scan-pulse"/> MATERIAL DETECTED <b>Concrete blocks</b><small>AI match · Demo preview</small></div><div className="hero-orb orb-one"/><div className="hero-orb orb-two"/></div>
        </section>

        <section className="category-section"><div className="section-heading"><div><span className="eyebrow">BROWSE BY MATERIAL</span><h3>What are you building with?</h3></div><button className="text-link" onClick={() => setActive('All materials')}>View all materials <ArrowRight size={15}/></button></div><div className="category-list">{categories.map((c,i)=><button key={c} onClick={() => setActive(c)} className={`category-chip ${active===c?'selected':''}`}><span className="cat-symbol">{['◈','▤','▰','▦','▧','▥','⌁'][i]}</span>{c}</button>)}</div></section>

        <div className="market-layout">
          <section className="deals-section">
            <div className="section-heading deals-heading"><div><span className="eyebrow">CLOSE TO YOUR SITE</span><h3>Deals near you <span className="count">{filtered.length.toString().padStart(2,'0')}</span></h3></div><div className="deal-controls"><button className="filter-btn" onClick={() => notify('Filters: condition, distance and quantity are coming next.')}><SlidersHorizontal size={15}/> Filters</button><select value={sort} onChange={e => setSort(e.target.value)}><option>Recommended</option><option>Price: low to high</option><option>Nearest first</option></select></div></div>
            <div className="product-grid">{filtered.map(p=><article className="product-card" key={p.id}><div className="product-image" style={{backgroundImage:`url(${p.img})`}}><span className="product-tag">{p.tag}</span><button className={`save-btn ${saved.includes(p.id)?'saved':''}`} onClick={() => toggleSave(p.id)}><Heart size={16} fill={saved.includes(p.id)?'currentColor':'none'}/></button></div><div className="product-info"><div className="product-meta"><span>{p.type}</span><span className="verified"><CheckCircle2 size={12}/>{p.grade}</span></div><h4>{p.name}</h4><div className="quantity"><PackageCheck size={14}/>{p.qty}</div><div className="seller-location"><MapPin size={13}/>{p.place}<span>· {p.distance}</span></div><div className="price-row"><div><b>₹{p.price.toLocaleString('en-IN')}</b><small>{p.unit}</small><del>₹{p.old.toLocaleString('en-IN')}</del></div><button className="add-btn" onClick={() => {setCart(v=>v+1);notify('Added to your shortlist.')}}><Plus size={17}/></button></div></div></article>)}</div>
            {filtered.length===0 && <div className="empty-state"><Search size={24}/><b>No materials found</b><span>Try another material or location.</span></div>}
          </section>

          <aside className="right-rail">
            <section className="rail-card live-card"><div className="rail-title"><div><span className="eyebrow">MARKET PULSE</span><h3>LiveRate <span className="live-dot"/></h3></div><button className="more-btn" onClick={() => notify('Market reference history is coming soon.')}>•••</button></div><p className="rail-sub">Illustrative reference rates · Not live market quotes</p><div className="rate-row"><div><span> TMT steel · per tonne</span><b>₹58,400</b><small className="up"><ArrowUpRight size={13}/> 1.8% <span>sample trend</span></small></div><div className="sparkline"><svg viewBox="0 0 110 42"><path d="M2 32 C14 29 17 33 28 24 S43 27 53 17 S69 21 78 12 S94 17 108 5" fill="none" stroke="#1b9b72" strokeWidth="2.5" strokeLinecap="round"/><path d="M2 32 C14 29 17 33 28 24 S43 27 53 17 S69 21 78 12 S94 17 108 5 L108 42 L2 42Z" fill="#1b9b72" opacity=".08"/></svg></div></div><div className="rate-row"><div><span>OPC cement · per bag</span><b>₹392</b><small className="down"><ArrowDownRight size={13}/> 0.6% <span>sample trend</span></small></div><div className="sparkline"><svg viewBox="0 0 110 42"><path d="M2 7 C14 14 18 10 29 19 S43 15 53 25 S69 20 78 30 S95 25 108 36" fill="none" stroke="#d49a40" strokeWidth="2.5" strokeLinecap="round"/></svg></div></div><div className="rate-note"><Clock3 size={13}/> Connect a verified price feed to publish current rates.</div></section>

            <section className="rail-card nearby-card"><div className="rail-title"><div><span className="eyebrow">LOCAL INVENTORY</span><h3>Around your site</h3></div><button className="more-btn" onClick={() => notify('Map view is coming soon.')}>↗</button></div><div className="map-visual"><div className="map-grid"/><div className="map-road road-a"/><div className="map-road road-b"/><div className="map-road road-c"/><div className="map-pin pin-a"><Building2 size={14}/></div><div className="map-pin pin-b"><Factory size={14}/></div><div className="map-pin pin-c"><MapPin size={14}/></div><div className="map-you">YOU</div><div className="map-you-dot"/></div><div className="nearby-foot"><div><b>18</b><span>active listings nearby</span></div><button onClick={() => notify('Nearby map view is coming soon.')}>Explore map <ArrowRight size={14}/></button></div></section>

            <section className="impact-card"><div className="impact-icon"><Leaf size={19}/></div><div><span>THE SAVER IMPACT</span><h3>Good for your<br/>budget. Better for<br/>the planet.</h3><p>Give usable materials another life.</p></div><div className="impact-stat"><b>↗</b><span>Reuse starts here</span></div></section>
          </aside>
        </div>

        <section className="bottom-promo"><div className="promo-icon"><Truck size={22}/></div><div><b>Have surplus materials on site?</b><span>Turn idle inventory into recovered value with SAVER.</span></div><button onClick={() => setSellOpen(true)}>List your materials <ArrowRight size={15}/></button></section>
        <footer><span>© 2026 SAVER Marketplace</span><span>Built for a more circular construction industry</span><div><a>About</a><a>How it works</a><a>Help centre</a></div></footer>
      </div>
    </main>

    {toast && <div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
    {(scanOpen || sellOpen) && <div className="modal-backdrop" onClick={() => {setScanOpen(false);setSellOpen(false)}}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={() => {setScanOpen(false);setSellOpen(false)}}><X size={18}/></button>{scanOpen ? <><div className="modal-icon"><ScanLine size={22}/></div><span className="eyebrow">SAVER AI ASSIST</span><h2>Scan a material</h2><p>Upload a clear photo. SAVER can suggest a likely material category; you’ll confirm grade, quantity and condition before matching listings.</p><div className="upload-zone"><UploadCloud size={27}/><b>Drop a material photo here</b><span>JPG or PNG · Demo interface</span><button onClick={() => notify('Photo upload will be connected in the next build.')}>Choose image</button></div><small className="modal-disclaimer">AI identification is an estimate, not a quality certification.</small></> : <><div className="modal-icon"><Plus size={22}/></div><span className="eyebrow">SELL ON SAVER</span><h2>List surplus materials</h2><p>Share a few details to create a listing for buyers around your site.</p><label>Material name<input placeholder="e.g. TMT steel bars, Fe 500D"/></label><div className="form-split"><label>Available quantity<input placeholder="e.g. 2 tonnes"/></label><label>Expected price<input placeholder="₹ Enter amount"/></label></div><label>Pickup location<input placeholder="Area, city"/></label><button className="primary-btn full" onClick={() => {setSellOpen(false);notify('Listing draft saved in this demo.')}}>Save listing draft <ArrowRight size={16}/></button></>}</div></div>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
