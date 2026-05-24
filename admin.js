import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, doc, getDocs, addDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp, query, orderBy } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// Firebase init promise - resolved by module script when ready
window._fbReady = new Promise((resolve) => {
    window._resolveFb = resolve;
});

const firebaseConfig = {
  apiKey: "AIzaSyDdJVUxGBpxv-7Vsh18NDLqElWUi6HsWh0",
  authDomain: "chefbuster-48981.firebaseapp.com",
  projectId: "chefbuster-48981",
  storageBucket: "chefbuster-48981.firebasestorage.app",
  messagingSenderId: "733553214399",
  appId: "1:733553214399:web:f58cc78ff9fb0b94cc970a",
  measurementId: "G-EW3JKSJXRF"
};

const app = initializeApp(firebaseConfig);
const firestore = getFirestore(app);
const auth = getAuth(app);

window._fb = { db: firestore, auth, collection, doc, getDocs, addDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp, query, orderBy, signOut };
if (window._resolveFb) window._resolveFb(window._fb);

// AUTH GATE: hide page until Firebase confirms session, then check role
document.body.style.visibility = 'hidden';

onAuthStateChanged(auth, (user) => {
  const adminEmails = ['chefbustercuisine@gmail.com'];
  const storedRole  = localStorage.getItem('userRole');
  const storedToken = localStorage.getItem('userToken');

  let isAdmin = false;
  if (user) {
    isAdmin = adminEmails.includes(user.email) || storedRole === 'admin';
  } else {
    isAdmin = !!(storedToken && storedRole === 'admin');
  }

  if (isAdmin) {
    document.body.style.visibility = 'visible';
    
    // Set logged-in user display details
    const staffName = (user && user.displayName) || localStorage.getItem('userName') || (user && user.email) || 'Staff';
    const staffEmail = (user && user.email) || localStorage.getItem('userEmail') || '';
    const staffPhoto = (user && user.photoURL) || localStorage.getItem('userPhoto') || '';

    const timeinInput = document.getElementById('timein-staff');
    if (timeinInput) timeinInput.value = staffName;
    const activityInput = document.getElementById('activity-staff');
    if (activityInput) activityInput.value = staffName;

    const headerName = document.getElementById('admin-header-name');
    if (headerName) headerName.textContent = staffName;
    const headerRole = document.getElementById('admin-header-role');
    if (headerRole) {
      headerRole.textContent = staffEmail === 'chefbustercuisine@gmail.com' ? 'Owner / Admin' : 'Staff / Admin';
    }
    const headerAvatar = document.getElementById('admin-header-avatar');
    if (headerAvatar) {
      headerAvatar.src = staffPhoto || `https://ui-avatars.com/api/?name=${encodeURIComponent(staffName)}&background=ea580c&color=fff`;
    }

    // Wait for _fb to be ready before starting listeners
    window._fbReady.then(() => {
      if (typeof window._startFirestoreListeners === 'function') {
        window._startFirestoreListeners();
      }
    });
  } else {
    window.location.href = 'index.html';
  }
});

// Start Firestore listeners - called after auth gate confirms admin
window._startFirestoreListeners = function() {
  if (!window._fb) {
      console.warn("Firebase not ready, retrying listeners...");
      setTimeout(() => window._startFirestoreListeners && window._startFirestoreListeners(), 1000);
      return;
  }
  const { db, collection, query, orderBy, onSnapshot } = window._fb;

  // Slots listener
  onSnapshot(query(collection(db, 'slots'), orderBy('date')), snap => {
    db_local.slots = snap.docs.map(d => ({ firestoreId: d.id, ...d.data() }));
    renderData();
  }, err => console.warn('Slots listener error:', err));

  // Bookings listener
  onSnapshot(query(collection(db, 'bookings'), orderBy('createdAt')), snap => {
    db_local.bookings = snap.docs.map(d => ({ firestoreId: d.id, ...d.data() }));
    renderData();
  }, err => console.warn('Bookings listener error:', err));

  // Feedback listener
  onSnapshot(query(collection(db, 'feedback'), orderBy('createdAt')), snap => {
    db_local.feedback = snap.docs.map(d => ({ firestoreId: d.id, ...d.data(), time: d.data().createdAt ? new Date(d.data().createdAt.seconds * 1000).toLocaleString() : 'Just now' }));
    renderData();
  }, err => console.warn('Feedback listener error:', err));

  // Activity listener
  onSnapshot(query(collection(db, 'activity'), orderBy('timestamp', 'desc')), snap => {
    db_local.activity = snap.docs.map(d => ({ firestoreId: d.id, ...d.data() }));
    renderData();
  }, err => console.warn('Activity listener error:', err));

  // Timeins listener
  onSnapshot(query(collection(db, 'timeins'), orderBy('timestamp', 'desc')), snap => {
    db_local.timeins = snap.docs.map(d => ({ firestoreId: d.id, ...d.data() }));
    renderData();
  }, err => console.warn('Timeins listener error:', err));

  // Menu listener
  onSnapshot(query(collection(db, 'menu_items'), orderBy('createdAt')), snap => {
    if(snap.empty) {
      seedMenuItems();
      return;
    }
    db_local.menu = snap.docs.map(d => ({
      firestoreId: d.id,
      id: d.id,
      name: d.data().name,
      category: d.data().category,
      desc: d.data().description || d.data().desc || '',
      description: d.data().description || d.data().desc || '',
      price: d.data().price,
      status: d.data().status || (d.data().active ? 'available' : 'unavailable'),
      active: d.data().active !== false
    }));
    renderData();
  }, err => console.warn('Menu listener error:', err));
};

// ---- DATA ----
let db_local = {
  slots: [],
  bookings: [],
  menu: [],
  feedback: [],
  activity: [],
  timeins: []
};

// ---- FAKE OWNER DATA ----
const ownerData = {
  fullStaffLogs: [
    { staff:"Chef Buster", type:"Time In", location:"13.6218, 123.1838", timestamp: new Date(Date.now()-3600000).toISOString(), locked:true },
    { staff:"Manager Maria", type:"Market Run", location:"Magsaysay Ave, Naga", timestamp: new Date(Date.now()-7200000).toISOString(), locked:true },
    { staff:"Sous Chef John", type:"Time In", location:"13.6198, 123.1850", timestamp: new Date(Date.now()-10800000).toISOString(), locked:true },
    { staff:"Server Alex", type:"Time In", location:"13.6205, 123.1842", timestamp: new Date(Date.now()-14400000).toISOString(), locked:true },
    { staff:"Chef Buster", type:"Time Out", location:"13.6218, 123.1838", timestamp: new Date(Date.now()-900000).toISOString(), locked:true }
  ],
  bookings: [
    { guest:"John Doe", date:"2026-03-01", time:"19:00", pax:4, amount:"₱2,600", status:"Completed", contact:"+63 912 345 6789" },
    { guest:"Maria Cruz", date:"2026-03-02", time:"18:00", pax:6, amount:"₱4,200", status:"Completed", contact:"+63 998 765 4321" },
    { guest:"Carlos Santos", date:"2026-03-05", time:"19:30", pax:2, amount:"₱1,400", status:"Completed", contact:"+63 977 123 4567" },
    { guest:"Ana Villanueva", date:"2026-03-07", time:"20:00", pax:8, amount:"₱5,800", status:"Completed", contact:"+63 920 987 6543" },
    { guest:"Rico Delos Santos", date:"2026-03-08", time:"18:30", pax:4, amount:"₱2,800", status:"Completed", contact:"+63 956 234 5678" },
    { guest:"Jenny Tan", date:"2026-03-10", time:"19:00", pax:2, amount:"₱1,500", status:"Upcoming", contact:"+63 917 345 6789" },
    { guest:"Mark Aguilar", date:"2026-03-13", time:"19:30", pax:6, amount:"₱4,500", status:"Upcoming", contact:"+63 933 456 7890" }
  ],
  revenue: [
    { label:"Mains", amount:28400, pct:59 },
    { label:"Appetizers", amount:9800, pct:20 },
    { label:"Drinks", amount:5200, pct:11 },
    { label:"Desserts", amount:4850, pct:10 }
  ]
};

let currentMenuFilter = 'All';

// ---- UI CORE ----
function showToast(message, type="info") {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  const colors = { success:'border-green-500/50 bg-[#0a1a0a] text-green-400', error:'border-red-500/50 bg-[#1a0a0a] text-red-400', info:'border-amber-500/50 bg-[#1a150a] text-amber-500' };
  toast.className = `toast px-4 py-3 rounded-lg border shadow-2xl flex items-center gap-3 min-w-[240px] ${colors[type]}`;
  toast.innerHTML = `<span class="text-sm font-medium">${message}</span>`;
  container.appendChild(toast);
  setTimeout(()=>toast.remove(), 3400);
}

function switchTab(tabId) {
  // Reports tab requires owner auth
  if(tabId === 'reports') {
    if(!window._ownerAuthenticated) {
      window._pendingTab = 'reports';
      openPwModal();
      return;
    }
    // Set month picker default to current month
    const picker = document.getElementById('report-month-picker');
    if(!picker.value) {
      const now = new Date();
      picker.value = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    }
  }
  if(tabId==='timein') {
    startLiveClock();
  } else {
    if(typeof liveClockInterval !== 'undefined' && liveClockInterval) { clearInterval(liveClockInterval); liveClockInterval=null; }
  }
  document.querySelectorAll('.tab-content').forEach(t=>t.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l=>l.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  const link = document.querySelector(`.nav-link[data-target="${tabId}"]`);
  if(link) link.classList.add('active');
  const titles = { dashboard:'Dashboard', slots:'Slot Manager', 'menu-manager':'Menu Manager', 'staff-activity':'Staff Logs', timein:'Time In', feedback:'Feedback', reports:'Reports' };
  document.getElementById('page-title').textContent = titles[tabId]||'Admin';
  if(window.innerWidth<768) toggleSidebar();
  renderData();
  if(tabId==='reports') renderReport();
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('-translate-x-full');
  document.getElementById('sidebar-overlay').classList.toggle('hidden');
}

function openModal(id) {
  document.getElementById(id).classList.remove('hidden');
  if(id==='add-slot-modal') document.getElementById('new-slot-date').value = new Date().toISOString().split('T')[0];
}

function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

function formatTime12(time24) {
  const [h,m] = time24.split(':');
  const hr = parseInt(h);
  return `${hr%12||12}:${m} ${hr>=12?'PM':'AM'}`;
}

// ---- PASSWORD / OWNER VIEW ----
function openPwModal() {
  document.getElementById('pw-modal').classList.remove('hidden');
  document.getElementById('pw-input').value = '';
  document.getElementById('pw-error').classList.add('hidden');
  setTimeout(()=>document.getElementById('pw-input').focus(), 100);
}

function closePwModal() {
  document.getElementById('pw-modal').classList.add('hidden');
}

function togglePwVisibility() {
  const input = document.getElementById('pw-input');
  input.type = input.type==='password' ? 'text' : 'password';
}

function checkPassword() {
  const val = document.getElementById('pw-input').value;
  if(val === 'randyrosero') {
    window._ownerAuthenticated = true;
    closePwModal();
    if(window._pendingTab === 'reports') {
      window._pendingTab = null;
      switchTab('reports');
    } else {
      openOwnerPanel();
    }
  } else {
    document.getElementById('pw-error').classList.remove('hidden');
    document.getElementById('pw-input').value = '';
    document.getElementById('pw-input').classList.add('border-red-500');
    setTimeout(()=>document.getElementById('pw-input').classList.remove('border-red-500'), 1000);
  }
}

// Ensure togglePwVisibility and checkPassword are on window before referencing
window.togglePwVisibility = togglePwVisibility;
window.checkPassword = checkPassword;

function openOwnerPanel() {
  document.getElementById('owner-panel').style.display = 'flex';
  document.getElementById('owner-panel').style.flexDirection = 'column';
  renderOwnerData();
  showToast('Welcome, Randy! Owner view unlocked.', 'success');
}

function closeOwnerPanel() {
  document.getElementById('owner-panel').style.display = 'none';
  window._ownerAuthenticated = false;
}

function computeRevenueBreakdown() {
  const categoryTotals = {};
  let totalAll = 0;
  
  db_local.bookings.forEach(b => {
    if (b.itemsOrdered && Array.isArray(b.itemsOrdered)) {
      b.itemsOrdered.forEach(item => {
        const category = item.category || 'other';
        const cost = (item.price || 0) * (item.quantity || 1);
        categoryTotals[category] = (categoryTotals[category] || 0) + cost;
        totalAll += cost;
      });
    } else if (b.amount) {
      categoryTotals['other'] = (categoryTotals['other'] || 0) + b.amount;
      totalAll += b.amount;
    }
  });

  const categoriesList = [
    { id: 'chicken', label: '🍗 Chicken' },
    { id: 'pork', label: '🥩 Pork' },
    { id: 'lechon', label: '🐷 Lechon' },
    { id: 'bulaklak', label: '🍖 Bulaklak' },
    { id: 'pasta', label: '🍝 Pasta' },
    { id: 'drinks', label: '🥤 Drinks' },
    { id: 'sides', label: '🥗 Sides' },
    { id: 'other', label: '📦 Other' }
  ];

  const breakdown = categoriesList.map(c => {
    const amt = categoryTotals[c.id] || 0;
    const pct = totalAll > 0 ? Math.round((amt / totalAll) * 100) : 0;
    return { label: c.label, amount: amt, pct: pct };
  }).filter(item => item.amount > 0);

  return { breakdown, totalAll };
}

function computeMostOrderedFood() {
  const foodCounts = {};
  db_local.bookings.forEach(b => {
    if (b.itemsOrdered && Array.isArray(b.itemsOrdered)) {
      b.itemsOrdered.forEach(item => {
        const name = item.name;
        const qty = item.quantity || 1;
        const revenue = (item.price || 0) * qty;
        if (!foodCounts[name]) {
          foodCounts[name] = { name: name, quantity: 0, revenue: 0, category: item.category || 'other' };
        }
        foodCounts[name].quantity += qty;
        foodCounts[name].revenue += revenue;
      });
    }
  });

  return Object.values(foodCounts).sort((a,b) => b.quantity - a.quantity);
}

function switchOwnerTab(tabName) {
  const overviewContent = document.getElementById('owner-overview-content');
  const reportsContent = document.getElementById('owner-reports-content');
  const overviewBtn = document.getElementById('owner-tab-overview');
  const reportsBtn = document.getElementById('owner-tab-reports');
  
  if (tabName === 'overview') {
    if (overviewContent) overviewContent.classList.remove('hidden');
    if (reportsContent) reportsContent.classList.add('hidden');
    if (overviewBtn) overviewBtn.className = 'owner-tab-btn border-b-2 border-amber-500 text-amber-500 px-4 py-2 text-sm font-bold uppercase tracking-wider transition-all';
    if (reportsBtn) reportsBtn.className = 'owner-tab-btn border-b-2 border-transparent text-zinc-400 hover:text-white px-4 py-2 text-sm font-bold uppercase tracking-wider transition-all';
  } else {
    if (overviewContent) overviewContent.classList.add('hidden');
    if (reportsContent) reportsContent.classList.remove('hidden');
    if (overviewBtn) overviewBtn.className = 'owner-tab-btn border-b-2 border-transparent text-zinc-400 hover:text-white px-4 py-2 text-sm font-bold uppercase tracking-wider transition-all';
    if (reportsBtn) reportsBtn.className = 'owner-tab-btn border-b-2 border-amber-500 text-amber-500 px-4 py-2 text-sm font-bold uppercase tracking-wider transition-all';
    
    const picker = document.getElementById('report-month-picker');
    if (picker && !picker.value) {
      const now = new Date();
      const yr = now.getFullYear();
      const mo = String(now.getMonth() + 1).padStart(2, '0');
      picker.value = `${yr}-${mo}`;
      renderReport();
    }
  }
}
window.switchOwnerTab = switchOwnerTab;

function printOwnerReport() {
  const printContent = document.getElementById('report-print-area').innerHTML;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  
  const doc = iframe.contentWindow.document;
  doc.write(`
    <html>
      <head>
        <title>Chefbuster Monthly Report</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 40px; color: #111; background: #fff; }
          h1, h2, h3 { color: #000; margin-bottom: 10px; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
          th { background: #f5f5f5; font-weight: bold; }
          .text-right { text-align: right; }
          .font-bold { font-weight: bold; }
          .mb-6 { margin-bottom: 24px; }
          .grid { display: grid; grid-template-cols: 1fr 1fr; gap: 20px; }
          .border { border: 1px solid #ddd; }
          .p-4 { padding: 16px; }
          .rounded-lg { border-radius: 8px; }
        </style>
      </head>
      <body>
        ${printContent}
      </body>
    </html>
  `);
  doc.close();
  
  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    document.body.removeChild(iframe);
  }, 500);
}
window.printOwnerReport = printOwnerReport;

function renderReport() {
  const picker = document.getElementById('report-month-picker');
  if (!picker) return;
  const selectedMonth = picker.value;
  if (!selectedMonth) {
    document.getElementById('report-print-area').innerHTML = `
      <p class="text-zinc-500 italic text-sm text-center py-12">Please select a month to generate report</p>
    `;
    return;
  }

  const [yearStr, monthStr] = selectedMonth.split('-');
  const targetYear = parseInt(yearStr);
  const targetMonth = parseInt(monthStr);

  const monthlyBookings = db_local.bookings.filter(b => {
    if (!b.date) return false;
    const [by, bm, bd] = b.date.split('-').map(Number);
    return by === targetYear && bm === targetMonth;
  });

  const monthlyFeedback = db_local.feedback.filter(f => {
    if (!f.createdAt) return false;
    const d = new Date(f.createdAt.seconds * 1000);
    return d.getFullYear() === targetYear && (d.getMonth() + 1) === targetMonth;
  });

  const monthlyTimeins = db_local.timeins.filter(t => {
    if (!t.timestamp) return false;
    const d = new Date(t.timestamp);
    return d.getFullYear() === targetYear && (d.getMonth() + 1) === targetMonth;
  });

  const revenue = monthlyBookings.reduce((sum, b) => sum + (b.amount || 0), 0);
  const bookingsCount = monthlyBookings.length;
  const avgPax = bookingsCount > 0 
    ? (monthlyBookings.reduce((sum, b) => sum + (b.bookedPax || b.pax || 0), 0) / bookingsCount).toFixed(1)
    : '0.0';
  const avgRating = monthlyFeedback.length > 0
    ? (monthlyFeedback.reduce((sum, f) => sum + (f.rating || 5), 0) / monthlyFeedback.length).toFixed(1)
    : 'N/A';

  const foodCounts = {};
  monthlyBookings.forEach(b => {
    if (b.itemsOrdered && Array.isArray(b.itemsOrdered)) {
      b.itemsOrdered.forEach(item => {
        const name = item.name;
        const qty = item.quantity || 1;
        const rev = (item.price || 0) * qty;
        if (!foodCounts[name]) {
          foodCounts[name] = { name, category: item.category || 'other', quantity: 0, revenue: 0 };
        }
        foodCounts[name].quantity += qty;
        foodCounts[name].revenue += rev;
      });
    }
  });
  const sortedFoods = Object.values(foodCounts).sort((a,b) => b.quantity - a.quantity);

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const monthName = monthNames[targetMonth - 1];

  let html = `
    <div class="space-y-8 text-white">
      <div class="border-b border-white/10 pb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 class="text-2xl font-bold accent-font text-amber-400">Monthly Business Report</h2>
          <p class="text-zinc-400 text-sm mt-1">Chefbuster Restaurant Management System</p>
        </div>
        <div class="text-right">
          <p class="text-lg font-bold font-mono text-zinc-100">${monthName} ${targetYear}</p>
          <p class="text-xs text-zinc-500 font-mono">Generated: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}</p>
        </div>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-black/40 border border-white/5 p-4 rounded-xl">
          <p class="text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-1">Monthly Revenue</p>
          <p class="text-xl font-bold font-mono text-amber-400">₱${revenue.toLocaleString()}</p>
        </div>
        <div class="bg-black/40 border border-white/5 p-4 rounded-xl">
          <p class="text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-1">Total Bookings</p>
          <p class="text-xl font-bold text-zinc-100">${bookingsCount}</p>
        </div>
        <div class="bg-black/40 border border-white/5 p-4 rounded-xl">
          <p class="text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-1">Avg. Pax / Booking</p>
          <p class="text-xl font-bold text-zinc-100">${avgPax}</p>
        </div>
        <div class="bg-black/40 border border-white/5 p-4 rounded-xl">
          <p class="text-zinc-500 text-xs font-semibold uppercase tracking-wider mb-1">Avg. Feedback Rating</p>
          <p class="text-xl font-bold text-amber-400">${avgRating} ★</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div class="space-y-3">
          <h3 class="text-base font-bold accent-font text-amber-400 border-b border-white/5 pb-2">Menu Sales & Dish Rankings</h3>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="text-zinc-500 border-b border-white/5 uppercase">
                  <th class="py-2">Dish</th>
                  <th class="py-2 text-center">Qty</th>
                  <th class="py-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/5 text-zinc-300">
                ${sortedFoods.map((food, idx) => `
                  <tr>
                    <td class="py-2 font-medium"><span class="text-amber-500 font-bold mr-1">#${idx+1}</span> ${food.name}</td>
                    <td class="py-2 text-center font-mono">${food.quantity}</td>
                    <td class="py-2 text-right font-mono">₱${food.revenue.toLocaleString()}</td>
                  </tr>
                `).join('') || '<tr><td colspan="3" class="py-4 text-center text-zinc-600 italic">No food sales this month</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="space-y-3">
          <h3 class="text-base font-bold accent-font text-amber-400 border-b border-white/5 pb-2">Staff Activity & Time Summary</h3>
          <div class="space-y-3 max-h-[300px] overflow-y-auto pr-1">
            ${monthlyTimeins.map(t => {
              const d = new Date(t.timestamp);
              return `
                <div class="flex justify-between items-center bg-black/20 p-2.5 rounded-lg border border-white/5 text-xs">
                  <div>
                    <span class="font-medium text-zinc-200">${t.staff}</span>
                    <p class="text-[10px] text-zinc-500 font-mono">${d.toLocaleDateString()} at ${formatTime12(d.toTimeString().slice(0,5))}</p>
                  </div>
                  <span class="bg-green-500/10 text-green-400 px-2 py-0.5 rounded text-[10px] border border-green-500/20 font-bold uppercase">Clocked In</span>
                </div>
              `;
            }).join('') || '<p class="text-zinc-600 italic text-center text-xs py-8">No staff activity recorded this month</p>'}
          </div>
        </div>
      </div>

      <div class="space-y-3">
        <h3 class="text-base font-bold accent-font text-amber-400 border-b border-white/5 pb-2">Bookings Financial Details</h3>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs whitespace-nowrap">
            <thead>
              <tr class="text-zinc-500 border-b border-white/5 uppercase">
                <th class="py-2">Guest</th>
                <th class="py-2">Date & Time</th>
                <th class="py-2 text-center">Pax</th>
                <th class="py-2">Food Ordered</th>
                <th class="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/5 text-zinc-300">
              ${monthlyBookings.map(b => {
                const itemsStr = b.itemsOrdered && b.itemsOrdered.length > 0
                  ? b.itemsOrdered.map(item => `${item.name} (x${item.quantity})`).join(', ')
                  : '—';
                const amountText = b.amount ? `₱${b.amount.toLocaleString()}` : '—';
                return `
                  <tr>
                    <td class="py-2 text-white font-medium">${b.guest || b.bookedBy || 'Guest'}</td>
                    <td class="py-2">${b.date} <span class="text-zinc-500 ml-1 font-mono">${formatTime12(b.time)}</span></td>
                    <td class="py-2 text-center font-mono">${b.bookedPax || b.pax || 0}</td>
                    <td class="py-2 max-w-[200px] truncate text-zinc-400" title="${itemsStr}">${itemsStr}</td>
                    <td class="py-2 text-right font-mono text-amber-400 font-bold">${amountText}</td>
                  </tr>
                `;
              }).join('') || '<tr><td colspan="5" class="py-4 text-center text-zinc-600 italic">No bookings recorded this month</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  document.getElementById('report-print-area').innerHTML = html;
}
window.renderReport = renderReport;

function renderOwnerData() {
  const totalRevenue = db_local.bookings.reduce((sum, b) => sum + (b.amount || 0), 0);
  const totalBookings = db_local.bookings.length;
  const activeStaff = new Set(db_local.timeins.map(t => t.staff)).size;
  const ratings = db_local.feedback.map(fb => fb.rating || 5);
  const avgRating = ratings.length > 0 ? (ratings.reduce((sum, r) => sum + r, 0) / ratings.length).toFixed(1) : '5.0';

  const revEl = document.getElementById('owner-stat-revenue');
  if (revEl) revEl.textContent = `₱${totalRevenue.toLocaleString()}`;
  const bookingsEl = document.getElementById('owner-stat-bookings');
  if (bookingsEl) bookingsEl.textContent = totalBookings;
  const staffEl = document.getElementById('owner-stat-staff');
  if (staffEl) staffEl.textContent = activeStaff;
  const ratingEl = document.getElementById('owner-stat-rating');
  if (ratingEl) ratingEl.innerHTML = `${avgRating}<span class="text-base text-zinc-500">/5</span>`;

  const logsList = document.getElementById('owner-staff-logs');
  const realLogs = [];
  db_local.timeins.forEach(t => {
    realLogs.push({
      staff: t.staff,
      type: "Clock In",
      location: t.location,
      timestamp: t.timestamp
    });
  });
  db_local.activity.forEach(a => {
    realLogs.push({
      staff: a.staff,
      type: a.desc || a.type || '',
      location: a.location,
      timestamp: a.timestamp
    });
  });
  realLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  if (logsList) {
    logsList.innerHTML = realLogs.map(log => {
      const date = new Date(log.timestamp);
      const timeStr = formatTime12(date.toTimeString().slice(0,5));
      return `
      <div class="p-4 flex items-start gap-4 hover:bg-white/[0.02] transition-colors">
        <div class="w-9 h-9 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold shrink-0 border border-amber-500/20 text-sm">
          ${log.staff.charAt(0)}
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex justify-between items-start gap-2">
            <p class="text-white text-sm font-medium">${log.staff}</p>
            <span class="text-[9px] bg-red-500/10 text-red-400 px-2 py-0.5 rounded border border-red-500/20 font-bold uppercase shrink-0">🔒 Locked</span>
          </div>
          <p class="text-zinc-500 text-xs mt-0.5">${log.type}</p>
          ${log.location ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(log.location)}" target="_blank" class="inline-flex items-center gap-1 mt-1 text-blue-400 hover:text-blue-300 text-xs"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${log.location}</a>` : ''}
          <p class="text-zinc-600 text-[10px] mt-1 font-mono">${timeStr}</p>
        </div>
      </div>`;
    }).join('') || `<div class="p-8 text-center text-zinc-600 italic">No logs recorded yet.</div>`;
  }

  const tbody = document.getElementById('owner-bookings');
  if (tbody) {
    tbody.innerHTML = db_local.bookings.map(b => {
      const isCompleted = b.status === 'Completed' || (b.amount && b.amount > 0);
      const badgeColor = isCompleted ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      const statusText = isCompleted ? 'Completed' : (b.status || 'Confirmed');
      const amountText = b.amount ? `₱${b.amount.toLocaleString()}` : '—';
      return `
      <tr class="hover:bg-white/[0.02] transition-colors">
        <td class="px-5 py-3 text-white font-medium text-sm">${b.guest || b.bookedBy || 'Guest'}</td>
        <td class="px-5 py-3 text-zinc-400 text-sm">${b.date} <span class="text-zinc-600 font-mono ml-1">${formatTime12(b.time)}</span></td>
        <td class="px-5 py-3 text-zinc-400 text-sm text-center">${b.bookedPax || b.pax || 0}</td>
        <td class="px-5 py-3 text-amber-400 font-mono text-sm font-bold">${amountText}</td>
        <td class="px-5 py-3">
          <span class="px-2 py-1 ${badgeColor} border rounded text-[10px] uppercase font-bold tracking-widest">${statusText}</span>
        </td>
        <td class="px-5 py-3 text-zinc-500 text-xs font-mono">${b.contact || '—'}</td>
        <td class="px-5 py-3 text-right">
          <button onclick="openEditBookingModal('${b.firestoreId}')" class="px-3 py-1.5 bg-amber-500/10 text-amber-400 hover:bg-amber-500 hover:text-black border border-amber-500/30 rounded-lg text-xs font-bold uppercase tracking-wider transition-all">
            Edit Order
          </button>
        </td>
      </tr>`;
    }).join('') || `<tr><td colspan="7" class="px-5 py-8 text-center text-zinc-600 italic">No bookings recorded yet.</td></tr>`;
  }

  const { breakdown } = computeRevenueBreakdown();
  const revList = document.getElementById('owner-revenue');
  if (revList) {
    if (breakdown.length === 0) {
      revList.innerHTML = `<div class="p-6 text-center text-zinc-600 italic text-sm">No sales recorded yet.</div>`;
    } else {
      revList.innerHTML = breakdown.map(r => `
        <div>
          <div class="flex justify-between items-center mb-1.5">
            <span class="text-sm text-zinc-300 font-medium">${r.label}</span>
            <div class="text-right">
              <span class="text-sm text-amber-400 font-bold font-mono">₱${r.amount.toLocaleString()}</span>
              <span class="text-zinc-600 text-xs ml-2">${r.pct}%</span>
            </div>
          </div>
          <div class="w-full bg-black/60 rounded-full h-2 border border-white/5">
            <div class="bg-gradient-to-r from-amber-600 to-amber-400 h-2 rounded-full transition-all duration-700" style="width:${r.pct}%"></div>
          </div>
        </div>
      `).join('');
    }
  }

  const popularDishes = computeMostOrderedFood();
  const popularList = document.getElementById('owner-popular-dishes');
  if (popularList) {
    if (popularDishes.length === 0) {
      popularList.innerHTML = `<div class="p-8 text-center text-zinc-600 italic text-sm">No food items ordered yet.</div>`;
    } else {
      popularList.innerHTML = popularDishes.map((food, idx) => {
        const rankColors = ['text-amber-400', 'text-zinc-300', 'text-amber-700'];
        const rankColor = rankColors[idx] || 'text-zinc-500';
        return `
        <div class="py-3 flex items-center justify-between gap-3 text-sm">
          <div class="flex items-center gap-3 min-w-0">
            <span class="font-mono font-bold text-base ${rankColor}">#${idx + 1}</span>
            <div class="min-w-0">
              <p class="text-white font-medium truncate">${food.name}</p>
              <p class="text-zinc-500 text-xs font-mono">₱${food.revenue.toLocaleString()} total</p>
            </div>
          </div>
          <span class="text-zinc-400 font-mono font-bold shrink-0 bg-white/5 px-2.5 py-1 rounded-lg border border-white/10">${food.quantity} ordered</span>
        </div>`;
      }).join('');
    }
  }

  const fbList = document.getElementById('owner-feedback');
  if (fbList) {
    fbList.innerHTML = db_local.feedback.map(fb => `
      <div class="p-5 flex gap-4 hover:bg-white/[0.02] transition-colors ${fb.read?'':'bg-amber-500/[0.02]'}">
        <div class="w-9 h-9 rounded-full bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold shrink-0 text-sm border border-purple-500/20">
          ${fb.user.charAt(0)}
        </div>
        <div class="flex-1">
          <div class="flex justify-between items-start">
            <p class="text-white text-sm font-medium">${fb.user}</p>
            <div class="flex gap-0.5">${Array(fb.rating||5).fill(0).map(()=>'<span class="text-amber-400 text-xs">★</span>').join('')}</div>
          </div>
          <p class="text-zinc-400 text-sm mt-1">${fb.msg}</p>
          <p class="text-zinc-600 text-xs mt-1 font-mono">${fb.time}</p>
        </div>
      </div>
    `).join('') || `<div class="p-8 text-center text-zinc-600 italic">No feedback received yet.</div>`;
  }
}

// ---- RENDERING ----
function renderData() {
  renderDashboard();
  renderSlots();
  renderMenu();
  renderFeedback();
  renderStaffActivity();
  renderTimeInRecords();
  document.getElementById('stat-slots').innerText = db_local.slots.length;
  document.getElementById('stat-booked').innerText = db_local.slots.filter(s=>s.booked).length;
  document.getElementById('stat-open').innerText = db_local.slots.filter(s=>!s.booked).length;
  // Also update total guests stat if element exists
  const totalGuestsEl = document.getElementById('stat-guests');
  if(totalGuestsEl) {
    totalGuestsEl.innerText = db_local.slots.reduce((sum, s) => sum + (s.bookedPax || 0), 0);
  }
  document.getElementById('stat-feedback-count').innerText = db_local.feedback.filter(f=>!f.read).length;
  
  // Real-time update for owner view if active
  const ownerPanel = document.getElementById('owner-panel');
  if (ownerPanel && ownerPanel.style.display === 'flex') {
    renderOwnerData();
    renderReport();
  }

  setTimeout(renderCharts, 100);
}

function renderDashboard() {
  const feed = document.getElementById('activity-feed');
  const booked = db_local.slots.filter(s=>s.booked).slice(0,5);
  feed.innerHTML = booked.map(s=>`
    <div class="flex items-start gap-4 pb-4 border-b border-white/5">
      <div class="w-8 h-8 rounded bg-green-500/10 text-green-500 flex items-center justify-center shrink-0">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>
      </div>
      <div class="flex-1">
        <p class="text-sm text-zinc-300"><span class="text-white font-medium">${s.guest || s.bookedBy || 'Guest'}</span> booked the <span class="text-amber-500">${formatTime12(s.time)}</span> slot on ${s.date}.</p>
        <div class="flex items-center gap-3 mt-1">
          <p class="text-[10px] text-zinc-500 uppercase tracking-wider">${s.id}</p>
          ${s.bookedPax ? `<span class="text-[10px] bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded border border-blue-500/20">${s.bookedPax} guest${s.bookedPax > 1 ? 's' : ''}</span>` : ''}
          ${s.contact ? `<span class="text-[10px] text-zinc-600 font-mono">${s.contact}</span>` : ''}
        </div>
      </div>
    </div>
  `).join('') || `<p class="text-zinc-500 italic text-sm">No booked slots yet.</p>`;
}

function renderSlots(filterDate=null) {
  const tbody = document.getElementById('slot-table-body');
  let items = db_local.slots;
  if(filterDate) items = items.filter(s=>s.date===filterDate);
  tbody.innerHTML = items.map(s=>{
    const isBooked = s.booked === true;
    const bookedPax = s.bookedPax || (isBooked ? s.pax : 0);
    const guestName = s.guest || s.bookedBy || '';
    const guestContact = s.contact || '';

    return `
    <tr class="hover:bg-white/[0.02] transition-colors ${isBooked ? 'bg-blue-500/[0.02]' : ''}">
      <td class="px-6 py-4 text-zinc-500 font-mono text-xs uppercase">${s.id}</td>
      <td class="px-6 py-4 text-white font-medium">${s.date} <span class="text-zinc-500 ml-1 font-normal">${formatTime12(s.time)}</span></td>
      <td class="px-6 py-4 text-center text-zinc-400">${s.pax}</td>
      <td class="px-6 py-4 text-center">
        ${isBooked ? `<span class="text-blue-400 font-bold">${bookedPax}</span><span class="text-zinc-600 text-xs"> / ${s.pax}</span>` : '<span class="text-zinc-600">—</span>'}
      </td>
      <td class="px-6 py-4">
        <span class="px-2 py-1 ${isBooked ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'} border rounded text-[10px] uppercase font-bold tracking-widest">
          ${isBooked ? '🔒 Booked' : 'Open'}
        </span>
      </td>
      <td class="px-6 py-4">
        ${isBooked && guestName ? `
          <div class="flex flex-col gap-0.5">
            <span class="text-white text-sm font-medium">${guestName}</span>
            ${guestContact ? `<span class="text-zinc-500 text-xs font-mono">${guestContact}</span>` : ''}
            ${s.bookedAt ? `<span class="text-zinc-600 text-[10px]">Booked ${new Date(s.bookedAt.seconds ? s.bookedAt.seconds * 1000 : s.bookedAt).toLocaleDateString()}</span>` : ''}
          </div>
        ` : '<span class="text-zinc-600">—</span>'}
      </td>
      <td class="px-6 py-4 text-right flex justify-end gap-2">
        <button onclick="toggleSlotStatus('${s.firestoreId || s.id}')" title="${isBooked ? 'Unbook (Release Slot)' : 'Mark as Booked'}" class="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-zinc-500 hover:border-amber-500/50 hover:text-amber-500 transition-all">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 11V7a5 5 0 0 1 10 0v4"/><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/></svg>
        </button>
        <button onclick="deleteSlot('${s.firestoreId || s.id}')" class="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-zinc-500 hover:border-red-500/50 hover:text-red-500 transition-all">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
        </button>
      </td>
    </tr>
  `}).join('');
}

// ---- MENU STATUS HELPERS ----
function getStatusBadge(status) {
  if(status==='new') return `<span class="badge-new px-2 py-1 rounded text-[10px] uppercase font-bold tracking-widest">★ New</span>`;
  if(status==='unavailable') return `<span class="badge-unavailable px-2 py-1 rounded text-[10px] uppercase font-bold tracking-widest">Unavailable</span>`;
  return `<span class="badge-available px-2 py-1 rounded text-[10px] uppercase font-bold tracking-widest">Available</span>`;
}

function cycleMenuStatus(id) {
  const item = db_local.menu.find(i=>i.firestoreId===id);
  if(!item) return;
  const cycle = ['available','unavailable','new'];
  const idx = cycle.indexOf(item.status);
  const newStatus = cycle[(idx+1)%cycle.length];
  setMenuStatus(id, newStatus);
}

async function setMenuStatus(id, status) {
  const item = db_local.menu.find(i=>i.firestoreId===id);
  if(item) {
    if(item.firestoreId && window._fb) {
      const { db, doc, updateDoc } = window._fb;
      item.status = status;
      item.active = status !== 'unavailable';
      renderMenu();
      await updateDoc(doc(db, 'menu_items', item.firestoreId), {
        active: status !== 'unavailable',
        status: status
      });
    } else {
      item.status = status;
      renderMenu();
    }
    showToast(`${item.name} set to ${status}`, status==='available'?'success':status==='unavailable'?'error':'info');
  }
}

function renderMenu() {
  const grid = document.getElementById('menu-grid');
  const items = currentMenuFilter==='All' ? db_local.menu : db_local.menu.filter(i=>(i.category||'').toLowerCase()===(currentMenuFilter||'').toLowerCase());
  grid.innerHTML = items.map(item=>`
    <div class="bg-black border ${item.status==='new'?'border-amber-400/20':'border-white/10'} rounded-xl p-5 transition-all hover:border-white/20 relative">
      ${item.status==='new' ? '<div class="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-amber-400/60 via-amber-300/40 to-transparent rounded-t-xl"></div>' : ''}
      <div class="flex justify-between items-start mb-2">
        <h4 class="text-white font-bold pr-2">${item.name}</h4>
        <span class="text-[9px] uppercase tracking-widest text-zinc-600 bg-white/5 px-2 py-0.5 rounded border border-white/5 shrink-0">${item.category}</span>
      </div>
      <p class="text-zinc-500 text-xs mb-3 line-clamp-1">${item.desc || item.description || ''}</p>
      <div class="mb-4">
        <div class="toggle-wrap">
          <button onclick="setMenuStatus('${item.firestoreId}','available')" class="toggle-btn ${item.status==='available'?'active-available':''}">✓ Available</button>
          <button onclick="setMenuStatus('${item.firestoreId}','unavailable')" class="toggle-btn ${item.status==='unavailable'?'active-unavailable':''}">✗ Unavail.</button>
          <button onclick="setMenuStatus('${item.firestoreId}','new')" class="toggle-btn ${item.status==='new'?'active-new':''}">★ New</button>
        </div>
      </div>
      <div class="flex justify-between items-center border-t border-white/5 pt-4">
        <div class="flex items-center gap-2">
          <span class="text-amber-500 font-mono font-bold">₱${item.price}</span>
          ${getStatusBadge(item.status)}
        </div>
        <button onclick="deleteItem('${item.firestoreId}')" class="text-zinc-500 hover:text-red-500 transition-colors">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
        </button>
      </div>
    </div>
  `).join('') || `<div class="col-span-full py-12 text-center text-zinc-600 italic">No items found in this category.</div>`;
}

function renderStaffActivity() {
  const list = document.getElementById('activity-logs-list');
  if(!list) return;
  const fmt = iso => { const d=new Date(iso); return formatTime12(d.toTimeString().slice(0,5)); };
  list.innerHTML = db_local.activity.map(log=>`
    <div class="p-6 flex flex-col md:flex-row gap-6 hover:bg-white/[0.02] transition-colors">
      <div class="shrink-0 w-12 h-12 bg-amber-500/10 text-amber-500 rounded-full flex items-center justify-center font-bold text-lg border border-amber-500/20">${log.staff.charAt(0)}</div>
      <div class="flex-1">
        <div class="flex flex-col sm:flex-row sm:justify-between sm:items-start mb-2">
          <h4 class="text-white font-medium text-base">${log.staff}</h4>
          <div class="flex items-center gap-2 mt-1 sm:mt-0">
            <span class="text-[10px] bg-zinc-800 text-zinc-300 px-2 py-1 rounded font-mono uppercase tracking-widest flex items-center gap-1">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              ${fmt(log.timestamp)}
            </span>
            ${log.firestoreId ? `<button onclick="deleteActivity('${log.firestoreId}')" title="Delete log" class="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-zinc-600 hover:border-red-500/50 hover:text-red-500 transition-all flex-shrink-0"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg></button>` : ''}
          </div>
        </div>
        ${log.location?`<div class="mb-3"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(log.location)}" target="_blank" class="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border border-blue-500/20 rounded-md text-xs font-medium transition-colors"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>View Location</a></div>`:''}
        <p class="text-sm text-zinc-400 leading-relaxed mb-4">${log.desc}</p>
        ${log.photo?`<img src="${log.photo}" class="w-full max-w-sm rounded-lg border border-white/10 object-cover max-h-48">`:''}
      </div>
    </div>
  `).join('') || `<div class="p-8 text-center text-zinc-600 italic">No staff activity recorded yet.</div>`;
}

function renderFeedback() {
  const list = document.getElementById('feedback-list');
  list.innerHTML = db_local.feedback.map(fb=>`
    <div class="p-4 ${fb.read?'':'bg-amber-500/[0.02]'}">
      <div class="flex justify-between items-start">
        <p class="text-white text-sm font-medium">${fb.user}</p>
        <div class="flex gap-0.5">${Array(fb.rating||5).fill(0).map(()=>'<span class="text-amber-400 text-xs">★</span>').join('')}</div>
      </div>
      <p class="text-zinc-500 text-xs mt-1">${fb.msg}</p>
      <p class="text-zinc-700 text-xs mt-1">${fb.time}</p>
    </div>
  `).join('');
}

// ---- TIME IN FEATURE ----
let liveClockInterval = null;

function startLiveClock() {
  const clockEl = document.getElementById('live-clock');
  const dateEl = document.getElementById('live-date');
  if(liveClockInterval) clearInterval(liveClockInterval);
  const tick = () => {
    const now = new Date();
    clockEl.textContent = formatTime12(now.toTimeString().slice(0,5));
    dateEl.textContent = now.toLocaleDateString('en-PH', {weekday:'short', month:'short', day:'numeric', year:'numeric'});
  };
  tick();
  liveClockInterval = setInterval(tick, 1000);
}

function renderTimeInRecords() {
  const list = document.getElementById('timein-records');
  if(!list) return;
  if(db_local.timeins.length===0) {
    list.innerHTML = `<div class="p-6 text-center text-zinc-600 italic text-sm">No clock-in records for today yet.</div>`;
    return;
  }
  list.innerHTML = db_local.timeins.map(entry=>`
    <div class="p-4 flex items-start gap-3 hover:bg-white/[0.02] transition-colors">
      <div class="mt-0.5">
        <div class="w-8 h-8 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold text-sm border border-amber-500/20">${entry.staff.charAt(0)}</div>
      </div>
      <div class="flex-1 min-w-0">
        <div class="flex justify-between items-start gap-2">
          <p class="text-white text-sm font-medium">${entry.staff}</p>
          <span class="text-[9px] bg-red-500/10 text-red-400 px-2 py-0.5 rounded border border-red-500/20 font-bold uppercase shrink-0 flex items-center gap-1">
            <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            Locked
          </span>
        </div>
        <p class="text-amber-400 font-mono text-xs mt-0.5 font-bold">${entry.timeStr}</p>
        <div class="mt-1.5">
          <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(entry.location)}" target="_blank" class="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 text-xs transition-colors">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
            ${entry.location}
          </a>
        </div>
      </div>
    </div>
  `).join('');
}

// ---- STORE LOCATION CONFIG ----
const STORE_LAT = 13.62180;   // Chef Buster Cuisine latitude
const STORE_LNG = 123.18380;  // Chef Buster Cuisine longitude
const STORE_RADIUS_METERS = 100; // Must be within 100m of store

function getDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000; // Earth radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng/2) * Math.sin(dLng/2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function doTimeIn() {
  const staff = document.getElementById('timein-staff').value;
  const btn = document.getElementById('timein-btn');
  const gpsStatus = document.getElementById('gps-status');

  btn.disabled = true;
  btn.innerHTML = `<svg class="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> Checking Location...`;
  btn.classList.add('opacity-70');

  const now = new Date();
  const timeStr = formatTime12(now.toTimeString().slice(0,5));
  const dateStr = now.toLocaleDateString('en-PH', {weekday:'long', month:'long', day:'numeric', year:'numeric'});

  const resetBtn = () => {
    btn.disabled = false;
    btn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> Clock In Now`;
    btn.classList.remove('opacity-70');
  };

  const saveTimein = async (locationStr, lat, lng) => {
    gpsStatus.textContent = locationStr;
    gpsStatus.classList.remove('text-zinc-500', 'text-red-400');
    gpsStatus.classList.add('text-red-300');

    const timeinData = {
      staff, timeStr, dateStr,
      location: locationStr,
      lat: lat || null, lng: lng || null,
      timestamp: now.toISOString(),
      locked: true
    };

    try {
      if(window._fb) {
        const { db, collection, addDoc, serverTimestamp } = window._fb;
        await addDoc(collection(db, 'timeins'), { ...timeinData, createdAt: serverTimestamp() });
      } else {
        db_local.timeins.unshift({ id: Date.now(), ...timeinData });
        renderTimeInRecords();
      }
      resetBtn();
      renderTimeInRecords();
      showToast(`${staff} clocked in at ${timeStr}`, 'success');
    } catch(err) {
      console.error('saveTimein error:', err);
      resetBtn();
      showToast('Failed to save time-in: ' + (err.message || err), 'error');
    }
  };

  const onDenied = () => {
    gpsStatus.textContent = 'Location access denied — cannot clock in.';
    gpsStatus.classList.remove('text-zinc-500', 'text-red-300');
    gpsStatus.classList.add('text-red-400');
    resetBtn();
    showToast('Location permission denied. Enable GPS to clock in.', 'error');
  };

  if(!navigator.geolocation) {
    showToast('Geolocation not supported on this device.', 'error');
    resetBtn();
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      const distance = getDistanceMeters(latitude, longitude, STORE_LAT, STORE_LNG);
      const locationStr = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

      gpsStatus.textContent = `📍 ${locationStr} (±${Math.round(accuracy)}m) — ${Math.round(distance)}m from store`;

      if(distance <= STORE_RADIUS_METERS) {
        saveTimein(locationStr, latitude, longitude);
      } else {
        // Too far from store
        gpsStatus.classList.remove('text-zinc-500', 'text-red-300');
        gpsStatus.classList.add('text-red-400');
        resetBtn();
        showToast(
          `Too far from store (${Math.round(distance)}m away). Must be within ${STORE_RADIUS_METERS}m.`,
          'error'
        );

        // Show a more detailed error UI
        const display = document.getElementById('timein-location-display');
        display.classList.add('border-red-500/60');
        setTimeout(() => display.classList.remove('border-red-500/60'), 3000);
      }
    },
    (err) => {
      if(err.code === err.PERMISSION_DENIED) onDenied();
      else {
        gpsStatus.textContent = 'GPS error — try again.';
        resetBtn();
        showToast('Could not get GPS location. Try again.', 'error');
      }
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
  );
}

// ---- HANDLERS ----
function filterMenu(cat) {
  currentMenuFilter = cat;
  document.querySelectorAll('.menu-filter').forEach(btn=>{
    const bt = btn.textContent.trim().toLowerCase();
    const tc = cat==='All'?'all items':cat.toLowerCase();
    if(bt===tc) { btn.classList.add('active','bg-white/5','text-white'); btn.classList.remove('text-zinc-500'); }
    else { btn.classList.remove('active','bg-white/5','text-white'); btn.classList.add('text-zinc-500'); }
  });
  renderMenu();
}

function quickTime(time) {
  document.getElementById('new-slot-time').value = time;
  document.querySelectorAll('.time-chip').forEach(c=>{
    c.classList.remove('active');
    if(c.innerText.includes(formatTime12(time))) c.classList.add('active');
  });
}

function adjustPax(val) {
  const input = document.getElementById('new-slot-pax');
  input.value = Math.max(1, Math.min(50, (parseInt(input.value)||4)+val));
}

function toggleSlotStatus(id) {
  const slot = db_local.slots.find(s=>s.id===id || s.firestoreId===id);
  if(!slot) return;

  if(slot.firestoreId && window._fb) {
    const { db, doc, updateDoc } = window._fb;
    const newBooked = !slot.booked;

    if (newBooked) {
      // Booking manually
      updateDoc(doc(db, 'slots', slot.firestoreId), {
        booked: true,
        guest: "Manual Entry (Admin)",
        bookedBy: "Manual Entry (Admin)",
        contact: null,
        bookedPax: slot.pax,
        bookedAt: new Date().toISOString()
      }).then(() => showToast(`Slot marked as Booked`));
    } else {
      // Unbooking - clear ALL guest data
      updateDoc(doc(db, 'slots', slot.firestoreId), {
        booked: false,
        guest: null,
        bookedBy: null,
        contact: null,
        bookedPax: null,
        bookedAt: null
      }).then(() => showToast(`Slot released and is now Open`));
    }
  } else if(slot) {
    slot.booked = !slot.booked;
    if (!slot.booked) {
      slot.guest = null;
      slot.bookedBy = null;
      slot.contact = null;
      slot.bookedPax = null;
      slot.bookedAt = null;
    } else {
      slot.guest = "Manual Entry (Admin)";
      slot.bookedBy = "Manual Entry (Admin)";
      slot.bookedPax = slot.pax;
    }
    renderData();
    showToast(`Slot marked as ${slot.booked?'Booked':'Open'}`);
  }
}

// ---- BULK SLOT CREATION ----
function adjustBulkPax(val) {
  const input = document.getElementById('bulk-slot-pax');
  input.value = Math.max(1, Math.min(15, (parseInt(input.value)||4)+val));
  updateBulkPreview();
}

function updateBulkPreview() {
  const startDate = document.getElementById('bulk-start-date').value;
  const endDate = document.getElementById('bulk-end-date').value;
  const checkedTimes = Array.from(document.querySelectorAll('#bulk-slot-modal input[name="times"]:checked')).map(cb => cb.value);
  const pax = document.getElementById('bulk-slot-pax').value;

  if (!startDate || !endDate || checkedTimes.length === 0) {
    document.getElementById('bulk-preview').textContent = 'Select dates and times to see preview';
    return;
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  const days = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1);
  const totalSlots = days * checkedTimes.length;

  document.getElementById('bulk-preview').textContent = `${days} day(s) × ${checkedTimes.length} time(s) = ${totalSlots} slots @ ${pax} guests max`;
}

// Update preview when inputs change
document.addEventListener('DOMContentLoaded', () => {
  const bulkModal = document.getElementById('bulk-slot-modal');
  if (bulkModal) {
    bulkModal.querySelectorAll('input').forEach(input => {
      input.addEventListener('change', updateBulkPreview);
    });
  }
});

async function handleBulkAddSlots(e) {
  e.preventDefault();
  const btn = document.getElementById('bulk-submit-btn');
  if(btn) { btn.disabled = true; btn.textContent = 'Creating...'; }

  const f = new FormData(e.target);
  const startDate = new Date(f.get('startDate'));
  const endDate = new Date(f.get('endDate'));
  const times = Array.from(document.querySelectorAll('#bulk-slot-modal input[name="times"]:checked')).map(cb => cb.value);
  const maxPax = Math.min(parseInt(f.get('pax')), 15);

  if (times.length === 0) {
    showToast("Please select at least one time slot.", "error");
    if(btn) { btn.disabled = false; btn.textContent = 'Create All Slots'; }
    return;
  }

  const slots = [];
  const current = new Date(startDate);

  while (current <= endDate) {
    const dateStr = current.toISOString().split('T')[0];
    for (const time of times) {
      slots.push({
        id: `S-${Math.floor(Math.random()*9000)+1000}`,
        date: dateStr,
        time: time,
        pax: maxPax,
        maxPax: maxPax,
        booked: false,
        guest: null,
        contact: null,
        bookedPax: null,
        bookedBy: null,
        bookedAt: null
      });
    }
    current.setDate(current.getDate() + 1);
  }

  try {
    if (window._fb) {
      const { db, collection, addDoc, serverTimestamp } = window._fb;
      // Create all slots
      for (const slotData of slots) {
        await addDoc(collection(db, 'slots'), { ...slotData, createdAt: serverTimestamp() });
      }
    } else {
      db_local.slots.push(...slots);
      renderData();
    }
    showToast(`Created ${slots.length} slots successfully!`, "success");
    closeModal('bulk-slot-modal');
    e.target.reset();
    document.getElementById('bulk-preview').textContent = 'Select dates and times to see preview';
  } catch(err) {
    console.error('handleBulkAddSlots error:', err);
    showToast("Failed to create slots: " + (err.message || err), "error");
  } finally {
    if(btn) { btn.disabled = false; btn.textContent = 'Create All Slots'; }
  }
}

async function handleAddSlot(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  if(btn) { btn.disabled = true; btn.textContent = 'Publishing...'; }
  const f = new FormData(e.target);
  const maxPax = Math.min(parseInt(f.get('pax')), 15);
  const slotData = { 
    id: `S-${Math.floor(Math.random()*9000)+1000}`, 
    date: f.get('date'), 
    time: f.get('time'), 
    pax: maxPax,
    maxPax: maxPax,
    booked: false, 
    guest: null, 
    contact: null,
    bookedPax: null,
    bookedBy: null,
    bookedAt: null
  };
  try {
    if(window._fb) {
      const { db, collection, addDoc, serverTimestamp } = window._fb;
      await addDoc(collection(db, 'slots'), { ...slotData, createdAt: serverTimestamp() });
    } else {
      db_local.slots.unshift(slotData);
      renderData();
    }
    showToast("Availability slot published! Max " + maxPax + " guests.", "success");
    closeModal('add-slot-modal');
    e.target.reset();
  } catch(err) {
    console.error('handleAddSlot error:', err);
    showToast("Failed to publish slot: " + (err.message || err), "error");
  } finally {
    if(btn) { btn.disabled = false; btn.textContent = 'Publish Slot'; }
  }
}

async function handleAddItem(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  if(btn) { btn.disabled = true; btn.textContent = 'Saving...'; }
  const f = new FormData(e.target);
  const name = f.get('name');
  const status = f.get('status') || 'available';
  const category = f.get('category');
  try {
    if(window._fb) {
      const { db, collection, addDoc, serverTimestamp } = window._fb;
      await addDoc(collection(db, 'menu_items'), {
        name,
        price: parseFloat(f.get('price')),
        category: category,
        description: f.get('desc'),
        desc: f.get('desc'),
        status: status,
        active: status !== 'unavailable',
        createdAt: serverTimestamp()
      });
    } else {
      db_local.menu.unshift({ id: Date.now(), firestoreId: null, name, price: f.get('price'), category, desc: f.get('desc'), status });
      renderData();
    }
    showToast(`${name} added to ${category}!`, "success");
    closeModal('add-item-modal');
    e.target.reset();
  } catch(err) {
    console.error('handleAddItem error:', err);
    showToast("Failed to save item: " + (err.message || err), "error");
  } finally {
    if(btn) { btn.disabled = false; btn.textContent = 'Save Item'; }
  }
}

function previewActivityPhoto(e) {
  const file = e.target.files[0];
  if(file) {
    const reader = new FileReader();
    reader.onload = ev => {
      document.getElementById('photo-preview-img').src = ev.target.result;
      document.getElementById('photo-preview-container').classList.remove('hidden');
    };
    reader.readAsDataURL(file);
  }
}

function clearActivityPhoto() {
  document.getElementById('activity-photo').value = '';
  document.getElementById('photo-preview-img').src = '';
  document.getElementById('photo-preview-container').classList.add('hidden');
}

function fetchGPS() {
  const locationInput = document.getElementById('activity-location');
  if(navigator.geolocation) {
    locationInput.placeholder = "Fetching coordinates...";
    navigator.geolocation.getCurrentPosition(
      pos => { locationInput.value = `${pos.coords.latitude}, ${pos.coords.longitude}`; showToast("GPS coordinates acquired!", "success"); },
      () => { locationInput.placeholder = "Address or Coordinates"; showToast("Unable to fetch GPS.", "error"); }
    );
  } else { showToast("Geolocation not supported.", "error"); }
}

async function handleAddActivity(e) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  if(btn) { btn.disabled = true; btn.textContent = 'Submitting...'; }
  const f = new FormData(e.target);
  const photoInput = document.getElementById('activity-photo');
  const save = async (photoData) => {
    const actData = { staff:f.get('staff'), location:f.get('location'), desc:f.get('desc'), photo:photoData, timestamp:new Date().toISOString() };
    if(window._fb) {
      const { db, collection, addDoc, serverTimestamp } = window._fb;
      await addDoc(collection(db, 'activity'), { ...actData, createdAt: serverTimestamp() });
    } else {
      db_local.activity.unshift({ id:Date.now(), ...actData });
      renderData();
    }
  };
  try {
    if(photoInput.files && photoInput.files[0]) {
      await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = async ev => { try { await save(ev.target.result); resolve(); } catch(err) { reject(err); } };
        reader.onerror = () => reject(new Error('Failed to read photo'));
        reader.readAsDataURL(photoInput.files[0]);
      });
    } else {
      await save(null);
    }
    showToast("Staff activity logged successfully!", "success");
    closeModal('add-activity-modal');
    clearActivityPhoto();
    e.target.reset();
  } catch(err) {
    console.error('handleAddActivity error:', err);
    showToast("Failed to submit log: " + (err.message || err), "error");
  } finally {
    if(btn) { btn.disabled = false; btn.textContent = 'Submit Log'; }
  }
}

function applySlotFilter() { renderSlots(document.getElementById('slot-filter-date').value||null); }
async function deleteSlot(id) {
  const slot = db_local.slots.find(s=>s.id===id || s.firestoreId===id);
  if(!slot) return;
  if(slot.firestoreId && window._fb) {
    const { db, doc, deleteDoc } = window._fb;
    await deleteDoc(doc(db, 'slots', slot.firestoreId));
  } else {
    db_local.slots = db_local.slots.filter(s=>s.id!==id && s.firestoreId!==id);
    renderData();
  }
  showToast("Slot removed.");
}
async function deleteItem(id) {
  const item = db_local.menu.find(i=>i.id===id || i.firestoreId===id);
  if(item && item.firestoreId && window._fb) {
    const { db, doc, deleteDoc } = window._fb;
    await deleteDoc(doc(db, 'menu_items', item.firestoreId));
  } else {
    db_local.menu = db_local.menu.filter(i=>i.id!==id);
    renderData();
  }
  showToast("Menu item removed.");
}

async function seedMenuItems() {
  const { collection, addDoc, serverTimestamp } = window._fb;
  const defaultMenu = [
    // CHICKEN
    { name:'Chicken Inasal', price:280, category:'chicken', description:'Grilled chicken leg quarter marinated in calamansi, vinegar, and annatto oil. Served with rice and atchara.', status:'available', active:true },
    { name:'Crispy Chicken Wings', price:250, category:'chicken', description:'Double-fried wings tossed in your choice of buffalo, garlic parmesan, or honey sriracha glaze.', status:'available', active:true },
    { name:'Chicken Adobo', price:260, category:'chicken', description:'Classic Filipino braised chicken in soy sauce, vinegar, garlic, and bay leaves. Tender and savory.', status:'available', active:true },
    { name:'Chicken Sisig', price:270, category:'chicken', description:'Sizzling chopped chicken with onions, chilis, and calamansi on a hot plate with egg.', status:'available', active:true },
    { name:'Fried Chicken (2pc)', price:220, category:'chicken', description:'Crispy golden fried chicken with our secret spice blend. Served with gravy and rice.', status:'available', active:true },
    // PORK
    { name:'Crispy Pata', price:650, category:'pork', description:'Deep-fried pork knuckle with crackling skin. Served with soy-vinegar dipping sauce and atchara.', status:'available', active:true },
    { name:'Pork BBQ Skewers (4pcs)', price:180, category:'pork', description:'Char-grilled pork marinated in sweet and tangy Filipino BBQ sauce.', status:'available', active:true },
    { name:'Pork Sisig', price:290, category:'pork', description:'Sizzling chopped pork face and ears with calamansi, chilis, and egg on a hot plate.', status:'available', active:true },
    { name:'Lechon Kawali', price:380, category:'pork', description:'Deep-fried pork belly with ultra-crispy skin and tender meat. Served with liver sauce.', status:'available', active:true },
    { name:'Pork Sinigang', price:320, category:'pork', description:'Tamarind-based sour soup with pork belly, vegetables, and gabi. Comfort in a bowl.', status:'available', active:true },
    { name:'Pork Adobo', price:280, category:'pork', description:'Slow-braised pork belly in soy, vinegar, garlic, and peppercorns. A Filipino classic.', status:'available', active:true },
    { name:'Grilled Liempo', price:300, category:'pork', description:'Char-grilled pork belly slab marinated in calamansi, garlic, and soy. Smoky and juicy.', status:'available', active:true },
    // LECHON
    { name:'Lechon Belly (1kg)', price:850, category:'lechon', description:'Slow-roasted pork belly with shatteringly crispy skin and juicy meat. Good for 4-6 people.', status:'available', active:true },
    { name:'Lechon Belly (500g)', price:480, category:'lechon', description:'Half-kilo of our signature roasted pork belly with crispy skin. Good for 2-3 people.', status:'available', active:true },
    { name:'Lechon Paksiw', price:350, category:'lechon', description:'Leftover lechon stewed in vinegar, liver sauce, and sugar. Sweet, sour, and savory.', status:'new', active:true },
    { name:'Lechon Kawali Special', price:420, category:'lechon', description:'Premium deep-fried pork belly with extra-crispy skin. Served with special sarsa.', status:'available', active:true },
    { name:'Boneless Lechon Belly', price:920, category:'lechon', description:'Whole boneless pork belly rolled and roasted. Perfect for celebrations. Serves 6-8.', status:'available', active:true },
    // BULAKLAK
    { name:'Chicharon Bulaklak', price:280, category:'bulaklak', description:'Deep-fried pork mesentery until golden and crispy. The ultimate beer match.', status:'available', active:true },
    { name:'Bulaklak Sisig', price:300, category:'bulaklak', description:'Sizzling chopped chicharon bulaklak with onions, chilis, and calamansi.', status:'available', active:true },
    { name:'Spicy Bulaklak', price:290, category:'bulaklak', description:'Crispy pork mesentery tossed in spicy garlic and chili flakes.', status:'available', active:true },
    { name:'Bulaklak with Cheese Dip', price:320, category:'bulaklak', description:'Crispy bulaklak served with our signature gooey cheese dip.', status:'new', active:true },
    // PASTA
    { name:'Creamy Carbonara', price:280, category:'pasta', description:'Fettuccine in rich creamy sauce with bacon, mushrooms, and parmesan.', status:'available', active:true },
    { name:'Seafood Marinara', price:320, category:'pasta', description:'Spaghetti in tangy tomato sauce with shrimp, squid, and mussels.', status:'available', active:true },
    { name:'Aglio e Olio', price:240, category:'pasta', description:'Spaghetti tossed in garlic-infused olive oil with chili flakes and parsley.', status:'available', active:true },
    { name:'Baked Macaroni', price:260, category:'pasta', description:'Filipino-style macaroni with meat sauce, bechamel, and melted cheese.', status:'available', active:true },
    { name:'Pesto Pasta', price:270, category:'pasta', description:'Fresh basil pesto with pine nuts, parmesan, and cherry tomatoes.', status:'available', active:true },
    { name:'Tuna Pasta', price:250, category:'pasta', description:'Creamy tuna pasta with mushrooms, capers, and a hint of lemon.', status:'available', active:true },
    // DRINKS
    { name:'Mango Shake', price:120, category:'drinks', description:'Fresh ripe mango blended with milk and ice. Thick and refreshing.', status:'available', active:true },
    { name:'Buko Juice', price:90, category:'drinks', description:'Fresh young coconut juice served straight from the shell.', status:'available', active:true },
    { name:"Sago't Gulaman", price:80, category:'drinks', description:'Sweet Filipino refreshment with tapioca pearls and gelatin cubes.', status:'available', active:true },
    { name:'Iced Tea (Bottomless)', price:100, category:'drinks', description:'House-blend lemon iced tea. Free refills.', status:'available', active:true },
    { name:'Pineapple Juice', price:95, category:'drinks', description:'Freshly squeezed sweet pineapple juice.', status:'available', active:true },
    { name:'Cucumber Lemonade', price:110, category:'drinks', description:'Refreshing cucumber-infused lemonade with mint.', status:'new', active:true },
    { name:'Calamansi Juice', price:85, category:'drinks', description:'Fresh calamansi with water and a touch of honey. A Filipino staple.', status:'available', active:true },
    { name:'Coke/Sprite/Royal', price:75, category:'drinks', description:'Chilled canned soft drinks.', status:'available', active:true },
    { name:'San Miguel Pale Pilsen', price:95, category:'drinks', description:'Ice-cold Filipino beer. The perfect pairing for our crispy dishes.', status:'available', active:true },
    { name:'Red Horse (500ml)', price:110, category:'drinks', description:'Strong beer for those who want an extra kick with their meal.', status:'available', active:true },
    // SIDES
    { name:'Garlic Rice', price:50, category:'sides', description:'Steamed rice fried with crispy garlic bits and a hint of butter.', status:'available', active:true },
    { name:'Plain Rice', price:35, category:'sides', description:'Steamed jasmine rice. Simple and perfect.', status:'available', active:true },
    { name:'Atchara', price:45, category:'sides', description:'Pickled green papaya with carrots and raisins. The perfect palate cleanser.', status:'available', active:true },
    { name:'Ensaladang Talong', price:80, category:'sides', description:'Grilled eggplant salad with tomatoes, onions, and calamansi dressing.', status:'available', active:true },
    { name:'Lumpiang Shanghai (8pcs)', price:150, category:'sides', description:'Crispy spring rolls filled with seasoned ground pork. Served with sweet chili sauce.', status:'available', active:true },
    { name:'French Fries', price:90, category:'sides', description:'Crispy golden fries with sea salt. Perfect for sharing.', status:'available', active:true },
    { name:'Mashed Potatoes', price:100, category:'sides', description:'Creamy mashed potatoes with butter and a hint of garlic.', status:'available', active:true },
    { name:'Buttered Vegetables', price:85, category:'sides', description:'Mixed seasonal vegetables sauteed in butter.', status:'available', active:true }
  ];
  for(const item of defaultMenu) {
    await addDoc(collection(db, 'menu_items'), { ...item, desc: item.description, createdAt: serverTimestamp() });
  }
  showToast('Menu seeded with ' + defaultMenu.length + ' Chef Buster items!', 'success');
}

// ── LOGOUT ────────────────────────────────────────────────────────────────────
async function adminLogout() {
  if (window._fb && window._fb.auth) {
    try { await window._fb.signOut(window._fb.auth); } catch(e) {}
  }
  localStorage.clear();
  sessionStorage.clear();
  window.location.href = 'index.html';
}

// ── DELETE ACTIVITY LOG ───────────────────────────────────────────────────────
async function deleteActivity(id) {
  if (!confirm('Delete this activity log? This cannot be undone.')) return;
  const entry = db_local.activity.find(a => a.firestoreId === id);
  if (entry && window._fb) {
    const { db, doc, deleteDoc } = window._fb;
    await deleteDoc(doc(db, 'activity', entry.firestoreId));
    showToast('Activity log deleted.', 'success');
  }
}

// ── CHARTS (Chart.js) ────────────────────────────────────────────────────────
let chartRes = null, chartMenu = null;

function renderCharts() {
  if (typeof Chart === 'undefined') return;

  // -- Bar chart: bookings per day last 7 days --
  const labels = [];
  const counts = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0,10);
    labels.push(d.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' }));
    counts[key] = 0;
  }
  db_local.bookings.forEach(b => {
    const key = b.date || (b.createdAt ? new Date(b.createdAt.seconds * 1000).toISOString().slice(0,10) : null);
    if (key && counts[key] !== undefined) counts[key]++;
  });
  const barData = Object.values(counts);

  const ctxR = document.getElementById('chart-reservations');
  if (ctxR) {
    if (chartRes) chartRes.destroy();
    chartRes = new Chart(ctxR, {
      type: 'bar',
      data: {
        labels,
        datasets: [{ label: 'Bookings', data: barData, backgroundColor: 'rgba(234,88,12,0.75)', borderRadius: 6, borderSkipped: false }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: '#71717a', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#71717a', font: { size: 10 }, stepSize: 1 }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
        }
      }
    });
  }

  // -- Pie chart: menu items by category --
  const cats = {};
  db_local.menu.forEach(m => { cats[m.category] = (cats[m.category] || 0) + 1; });
  const catLabels = Object.keys(cats);
  const catData = Object.values(cats);
  const palette = ['#ea580c','#f59e0b','#3b82f6','#10b981','#8b5cf6','#ec4899'];

  const ctxM = document.getElementById('chart-menu');
  if (ctxM) {
    if (chartMenu) chartMenu.destroy();
    chartMenu = new Chart(ctxM, {
      type: 'doughnut',
      data: {
        labels: catLabels,
        datasets: [{ data: catData, backgroundColor: palette.slice(0, catLabels.length), borderWidth: 0 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { color: '#a1a1aa', font: { size: 11 }, padding: 16, boxWidth: 12 } }
        }
      }
    });
  }
}

// ── REPORTS ──────────────────────────────────────────────────────────────────

const STAFF_COLORS = {
  'Chef Buster':    '#b45309',
  'Manager Maria':  '#0f6e56',
  'Sous Chef John': '#185fa5',
  'Server Alex':    '#7c3aed'
};
function staffColor(name) { return STAFF_COLORS[name] || '#888'; }

function renderReport() {
  const picker = document.getElementById('report-month-picker');
  if(!picker || !picker.value) return;
  const [yr, mo] = picker.value.split('-').map(Number);
  const monthName = new Date(yr, mo-1, 1).toLocaleString('en-PH', { month:'long', year:'numeric' });
  const generatedDate = new Date().toLocaleDateString('en-PH', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  const printedDate = new Date().toLocaleDateString('en-PH', { month:'short', day:'numeric', year:'numeric' });

  // Helper: check if a date string (YYYY-MM-DD) or ISO timestamp is in selected month
  const inMonth = (dateStr) => {
    if(!dateStr) return false;
    const d = new Date(dateStr);
    return d.getFullYear()===yr && (d.getMonth()+1)===mo;
  };

  // ── SECTION 1: Reservations ─────────────────────────────────────────────
  const allBookings = [
    ...ownerData.bookings,
    ...db_local.bookings.map(b=>({
      guest: b.guest||b.name||'Guest',
      date: b.date||(b.createdAt?new Date(b.createdAt.seconds * 1000).toISOString().slice(0,10):''),
      time: b.time||'—',
      pax: b.bookedPax||b.pax||0,
      amount: b.amount||'—',
      status: b.status||'Upcoming',
      contact: b.contact||'—'
    }))
  ];
  const monthBookings = allBookings
    .filter(b=>inMonth(b.date))
    .sort((a,b)=>a.date.localeCompare(b.date));

  const totalBookings = monthBookings.length;
  const completed = monthBookings.filter(b=>b.status==='Completed').length;
  const upcoming  = monthBookings.filter(b=>b.status==='Upcoming').length;
  const totalGuests = monthBookings.reduce((s,b)=>s+(parseInt(b.pax)||0),0);

  const fmtDate = d => { const [y,m,dd]=d.split('-'); return `${m}/${dd}/${y}`; };
  const fmtAmt = a => { if(typeof a==='number') return `₱${a.toLocaleString()}`; return a||'—'; };

  const bookingRows = monthBookings.map(b=>`
    <tr>
      <td>${b.guest}</td>
      <td>${fmtDate(b.date)}</td>
      <td>${formatTime12(b.time)}</td>
      <td style="text-align:center">${b.pax}</td>
      <td style="font-family:monospace">${fmtAmt(b.amount)}</td>
      <td style="font-family:monospace;font-size:11px">${b.contact}</td>
      <td><span class="${b.status==='Completed'?'rpt-badge-completed':'rpt-badge-upcoming'}">${b.status}</span></td>
    </tr>`).join('') || `<tr><td colspan="7" style="text-align:center;color:#aaa;padding:20px">No bookings for this month.</td></tr>`;

  // ── SECTION 2: Revenue ──────────────────────────────────────────────────
  const monthRevNum = monthBookings.reduce((s,b)=>{
    const raw = typeof b.amount==='number' ? b.amount : parseFloat((b.amount||'').replace(/[^0-9.]/g,''))||0;
    return s+raw;
  }, 0);

  const totalRevBase = ownerData.revenue.reduce((s,r)=>s+r.amount, 0);
  const revenueRows = ownerData.revenue.map(r => {
    const scaledAmt = totalRevBase > 0 ? Math.round((r.amount/totalRevBase) * (monthRevNum||totalRevBase)) : r.amount;
    const pct = r.pct;
    return `
    <div style="margin-bottom:14px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px">
        <span style="font-weight:700;font-size:13px">${r.label}</span>
        <div style="display:flex;align-items:center;gap:10px">
          <span style="font-family:monospace;font-size:13px;font-weight:700">₱${scaledAmt.toLocaleString()}</span>
          <span style="color:#888;font-size:11px;min-width:32px;text-align:right">${pct}%</span>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        <div class="rpt-rev-bar-track" style="flex:1">
          <div class="rpt-rev-bar-fill" style="width:${pct}%"></div>
        </div>
      </div>
    </div>`;
  }).join('');

  const displayTotal = monthRevNum || ownerData.revenue.reduce((s,r)=>s+r.amount,0);

  // ── SECTION 3: Staff Attendance Calendar ───────────────────────────────
  const daysInMonth = new Date(yr, mo, 0).getDate();
  const firstDay   = new Date(yr, mo-1, 1).getDay(); // 0=Sun

  const allTimeins = [
    ...ownerData.fullStaffLogs.map(l=>({ staff:l.staff, timestamp:l.timestamp })),
    ...db_local.timeins.map(l=>({ staff:l.staff, timestamp:l.timestamp }))
  ].filter(l=>inMonth(l.timestamp));

  const dayStaffMap = {};
  allTimeins.forEach(l=>{
    const d = new Date(l.timestamp).getDate();
    if(!dayStaffMap[d]) dayStaffMap[d] = new Set();
    dayStaffMap[d].add(l.staff);
  });

  const staffDays = {};
  allTimeins.forEach(l=>{
    const d = new Date(l.timestamp).getDate();
    const key = `${l.staff}__${d}`;
    if(!staffDays[l.staff]) staffDays[l.staff] = new Set();
    staffDays[l.staff].add(d);
  });

  const todayDay = new Date().getDate();
  const todayMo  = new Date().getMonth()+1;
  const todayYr  = new Date().getFullYear();

  let cells = '';
  let cellCount = 0;

  for(let i=0;i<firstDay;i++) { cells+=`<td class="rpt-cal other-month"></td>`; cellCount++; }

  for(let d=1;d<=daysInMonth;d++) {
    if(cellCount%7===0 && cellCount>0) cells+='</tr><tr>';
    const isToday = (d===todayDay && mo===todayMo && yr===todayYr);
    const staffSet = dayStaffMap[d] || new Set();
    const avatars = [...staffSet].map(name=>{
      const initials = name.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
      const col = staffColor(name);
      return `<span class="rpt-avatar" style="background:${col}" title="${name}">${initials}</span>`;
    }).join('');
    cells += `<td class="rpt-cal${isToday?' today-cell':''}"><div class="day-num">${d}</div>${avatars}</td>`;
    cellCount++;
  }
  const remaining = 7-(cellCount%7);
  if(remaining<7) for(let i=0;i<remaining;i++) { cells+=`<td class="rpt-cal other-month"></td>`; }

  const allStaffNames = [...new Set(allTimeins.map(l=>l.staff))];
  const legend = allStaffNames.length===0
    ? `<p style="color:#aaa;font-size:12px;margin-top:8px">No time-in records for this month.</p>`
    : allStaffNames.map(name=>{
        const col = staffColor(name);
        const days = staffDays[name] ? staffDays[name].size : 0;
        const initials = name.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
        return `<div class="rpt-legend-item">
          <span class="rpt-avatar" style="background:${col};width:26px;height:26px;font-size:10px">${initials}</span>
          <span>${name}</span>
          <span style="color:#888;font-size:11px">${days} day${days!==1?'s':''} clocked in</span>
        </div>`;
      }).join('');

  const html = `
    <div class="rpt-header">
      <div>
        <div class="logo">🍴 CHEF BUSTER</div>
        <div style="font-size:11px;color:#888;margin-top:2px">Cuisine &amp; Restaurant</div>
      </div>
      <div class="meta">
        <strong style="color:#fff;font-size:13px">Owner Report — ${monthName}</strong><br>
        Generated: ${generatedDate}<br>
        Confidential Owner Document
      </div>
    </div>

    <!-- Section 1 -->
    <div class="rpt-section">
      <div class="rpt-section-title">Section 1 — Reservation Summary</div>
      <div class="rpt-stats">
        <div class="rpt-stat-box"><div class="val">${totalBookings}</div><div class="lbl">Total Bookings</div></div>
        <div class="rpt-stat-box"><div class="val" style="color:#059669">${completed}</div><div class="lbl">Completed</div></div>
        <div class="rpt-stat-box"><div class="val" style="color:#b45309">${upcoming}</div><div class="lbl">Upcoming</div></div>
        <div class="rpt-stat-box"><div class="val">${totalGuests}</div><div class="lbl">Total Guests</div></div>
      </div>
      <table class="rpt-table">
        <thead><tr>
          <th>Guest</th><th>Date</th><th>Time</th><th style="text-align:center">Pax</th><th>Amount</th><th>Contact</th><th>Status</th>
        </tr></thead>
        <tbody>${bookingRows}</tbody>
      </table>
    </div>

    <!-- Section 2 -->
    <div class="rpt-section">
      <div class="rpt-section-title">Section 2 — Revenue Breakdown</div>
      ${revenueRows}
      <div style="display:flex;justify-content:space-between;align-items:center;border-top:2px solid #222;padding-top:12px;margin-top:4px">
        <span style="font-weight:700;font-size:14px">Total Revenue</span>
        <span style="font-family:monospace;font-size:16px;font-weight:700;color:#b45309">₱${displayTotal.toLocaleString()}</span>
      </div>
    </div>

    <!-- Section 3 -->
    <div class="rpt-section">
      <div class="rpt-section-title">Section 3 — Staff Attendance Calendar</div>
      <table class="rpt-cal">
        <thead><tr>
          <th>Sun</th><th>Mon</th><th>Tue</th><th>Wed</th><th>Thu</th><th>Fri</th><th>Sat</th>
        </tr></thead>
        <tbody><tr>${cells}</tr></tbody>
      </table>
      <div class="rpt-legend">${legend}</div>
    </div>

    <div class="rpt-footer">
      <span>Chef Buster Cuisine — Confidential Owner Report</span>
      <span>Page 1 of 1 · Printed ${printedDate}</span>
    </div>
  `;

  document.getElementById('report-print-area').innerHTML = html;
}

window.showNotification = function(title, message, type = 'info') {
  const container = document.getElementById('toast-container') || document.body;
  const notification = document.createElement('div');
  const colors = { info: 'bg-blue-500/20 border-blue-500/30 text-blue-400', success: 'bg-green-500/20 border-green-500/30 text-green-400', error: 'bg-red-500/20 border-red-500/30 text-red-400' };
  notification.className = `${colors[type] || colors.info} border rounded-lg p-4 toast animate-slideIn`;
  notification.innerHTML = `<p class="font-bold text-sm">${title}</p><p class="text-xs mt-1">${message}</p>`;
  container.appendChild(notification);
  setTimeout(() => { notification.remove(); }, 4000);
};

window._editingBookingItems = [];

function openEditBookingModal(bookingId) {
  window._currentEditingBookingId = bookingId;
  const booking = db_local.bookings.find(b => b.firestoreId === bookingId || b.id === bookingId);
  if (!booking) {
    showToast('Booking not found', 'error');
    return;
  }

  document.getElementById('edit-booking-guest').textContent = `Guest: ${booking.guest || booking.bookedBy || 'Guest'}`;
  document.getElementById('edit-booking-amount').value = booking.amount || 0;
  window._editingBookingItems = booking.itemsOrdered ? JSON.parse(JSON.stringify(booking.itemsOrdered)) : [];

  renderEditBookingMenuList();
  openModal('edit-booking-modal');
}
window.openEditBookingModal = openEditBookingModal;

function closeEditBookingModal() {
  closeModal('edit-booking-modal');
  window._currentEditingBookingId = null;
  window._editingBookingItems = [];
}
window.closeEditBookingModal = closeEditBookingModal;

function renderEditBookingMenuList() {
  const container = document.getElementById('edit-booking-menu-list');
  if (!container) return;

  if (!db_local.menu || db_local.menu.length === 0) {
    container.innerHTML = `<p class="text-zinc-500 italic text-center py-4">No menu items found. Please add items in the Menu Manager.</p>`;
    return;
  }

  container.innerHTML = db_local.menu.map(m => {
    const existing = window._editingBookingItems.find(item => item.name === m.name);
    const qty = existing ? existing.quantity : 0;
    
    return `
      <div class="flex items-center justify-between py-3 text-sm">
        <div class="min-w-0 pr-2">
          <p class="text-white font-medium truncate">${m.name}</p>
          <p class="text-zinc-500 text-xs font-mono">₱${m.price.toLocaleString()} (${m.category})</p>
        </div>
        <div class="flex items-center gap-3">
          <button type="button" onclick="updateEditBookingItemQty('${encodeURIComponent(m.name)}', ${qty - 1}, ${m.price}, '${m.category}')" 
            class="w-8 h-8 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors flex items-center justify-center font-bold text-zinc-400 hover:text-white"
            ${qty === 0 ? 'disabled style="opacity:0.3; cursor:not-allowed;"' : ''}>
            -
          </button>
          <span class="w-6 text-center font-mono font-bold text-white">${qty}</span>
          <button type="button" onclick="updateEditBookingItemQty('${encodeURIComponent(m.name)}', ${qty + 1}, ${m.price}, '${m.category}')" 
            class="w-8 h-8 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors flex items-center justify-center font-bold text-zinc-400 hover:text-white">
            +
          </button>
        </div>
      </div>
    `;
  }).join('');
}
window.renderEditBookingMenuList = renderEditBookingMenuList;

function updateEditBookingItemQty(nameEncoded, newQty, price, category) {
  const name = decodeURIComponent(nameEncoded);
  const index = window._editingBookingItems.findIndex(item => item.name === name);
  
  if (newQty <= 0) {
    if (index !== -1) {
      window._editingBookingItems.splice(index, 1);
    }
  } else {
    if (index !== -1) {
      window._editingBookingItems[index].quantity = newQty;
    } else {
      window._editingBookingItems.push({ name, category, price, quantity: newQty });
    }
  }

  let autoAmount = 0;
  window._editingBookingItems.forEach(item => {
    autoAmount += (item.price || 0) * (item.quantity || 1);
  });
  const amountInput = document.getElementById('edit-booking-amount');
  if (amountInput) amountInput.value = autoAmount;

  renderEditBookingMenuList();
}
window.updateEditBookingItemQty = updateEditBookingItemQty;

async function saveBookingOrder() {
  const bookingId = window._currentEditingBookingId;
  if (!bookingId) return;

  const amountInput = document.getElementById('edit-booking-amount');
  const amountVal = amountInput ? parseFloat(amountInput.value) || 0 : 0;
  
  const { db, doc, updateDoc } = window._fb;
  
  try {
    const bookingRef = doc(db, 'bookings', bookingId);
    
    await updateDoc(bookingRef, {
      amount: amountVal,
      itemsOrdered: window._editingBookingItems,
      status: 'Completed'
    });
    
    showToast('Booking order updated successfully!', 'success');
    closeEditBookingModal();
  } catch (err) {
    console.error('Error updating booking order:', err);
    showToast('Failed to save booking order: ' + (err.message || err), 'error');
  }
}
window.saveBookingOrder = saveBookingOrder;

window.addEventListener('load', () => { renderData(); startLiveClock(); });

window.switchTab = switchTab;
window.toggleSidebar = toggleSidebar;
window.openModal = openModal;
window.closeModal = closeModal;
window.openPwModal = openPwModal;
window.closePwModal = closePwModal;
window.openOwnerPanel = openOwnerPanel;
window.closeOwnerPanel = closeOwnerPanel;
window.filterMenu = filterMenu;
window.quickTime = quickTime;
window.adjustPax = adjustPax;
window.handleAddSlot = handleAddSlot;
window.handleAddItem = handleAddItem;
window.handleAddActivity = handleAddActivity;
window.applySlotFilter = applySlotFilter;
window.deleteSlot = deleteSlot;
window.deleteItem = deleteItem;
window.deleteActivity = deleteActivity;
window.toggleSlotStatus = toggleSlotStatus;
window.setMenuStatus = setMenuStatus;
window.cycleMenuStatus = cycleMenuStatus;
window.doTimeIn = doTimeIn;
window.fetchGPS = fetchGPS;
window.previewActivityPhoto = previewActivityPhoto;
window.clearActivityPhoto = clearActivityPhoto;
window.renderReport = renderReport;
window.showToast = showToast;
window.adjustBulkPax = adjustBulkPax;
window.updateBulkPreview = updateBulkPreview;
window.handleBulkAddSlots = handleBulkAddSlots;
window.adminLogout = adminLogout;
window.showNotification = showNotification;
