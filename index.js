import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, collection, doc, getDocs, getDoc, addDoc, setDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp, query, orderBy, writeBatch } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, sendPasswordResetEmail, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

// Firebase init promise - resolved when ready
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
const db = getFirestore(app);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

// Expose Firebase helpers globally for inline script / other usages
window._fb = { db, auth, googleProvider, collection, doc, getDocs, getDoc, addDoc, setDoc, updateDoc, deleteDoc, onSnapshot, serverTimestamp, query, orderBy, writeBatch, signInWithPopup, signOut, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, updateProfile };
if (window._resolveFb) window._resolveFb(window._fb);

// Listen to auth state changes
onAuthStateChanged(auth, async (user) => {
    if (user) {
        const adminEmails = ['chefbustercuisine@gmail.com'];
        let role = 'customer';

        // Always check Firestore first for the authoritative role
        try {
            const { db, doc, getDoc } = window._fb || {};
            if (db) {
                const userDoc = await getDoc(doc(db, 'users', user.uid));
                if (userDoc.exists() && userDoc.data().role === 'admin') {
                    role = 'admin';
                }
            }
        } catch(e) {
            console.warn('Auth state: Could not read Firestore role:', e);
        }

        // Fallback checks only if Firestore didn't confirm admin
        if (role !== 'admin') {
            if (adminEmails.includes(user.email)) {
                role = 'admin';
            } else {
                const existingRole = localStorage.getItem('userRole');
                const existingToken = localStorage.getItem('userToken');
                if (existingToken === user.uid && existingRole) {
                    role = existingRole;
                }
            }
        }

        localStorage.setItem('userToken', user.uid);
        localStorage.setItem('userRole', role);
        localStorage.setItem('userEmail', user.email);
        localStorage.setItem('userName', user.displayName || user.email);
        localStorage.setItem('userPhoto', user.photoURL || '');
    }
    if(window.updateSessionUI) window.updateSessionUI();
});

// Pre-initialize EmailJS when page loads
window.addEventListener('load', async function() {
    if (window.emailjs) {
        window.emailjs.init({ publicKey: 'xG6tOGlGNXpnAacku' });
        window.emailjsInitialized = true;
        console.log('✅ EmailJS pre-initialized on page load');
    }
});

// --- Session UI Management ---
function updateSessionUI() {
    const role = localStorage.getItem('userRole');
    const controls = document.getElementById('auth-controls');
    const adminBtn = document.getElementById('admin-view-btn');
    const userName = localStorage.getItem('userName');
    const userPhoto = localStorage.getItem('userPhoto');
    const isAdmin = role === 'admin';

    if (role) {
        const photoHTML = userPhoto
            ? `<img src="${userPhoto}" class="w-6 h-6 rounded-full border border-white/20 object-cover" referrerpolicy="no-referrer">`
            : `<span class="w-6 h-6 rounded-full ${isAdmin ? 'bg-amber-500' : 'bg-amber-600'} flex items-center justify-center text-[10px] font-bold text-black">${(userName||'U')[0].toUpperCase()}</span>`;

        const adminBadge = isAdmin ? `<span class="text-[9px] bg-amber-500 text-black px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">ADMIN</span>` : '';

        controls.innerHTML = `
            <div class="flex items-center gap-2">
                ${photoHTML}
                <div class="flex flex-col leading-none">
                    <span class="text-[10px] text-zinc-300 font-medium truncate max-w-[80px]">${userName || 'User'}</span>
                    ${adminBadge}
                </div>
                <button onclick="openProfileModal()" class="text-[10px] text-amber-500 hover:text-amber-400 transition-colors uppercase tracking-widest font-medium text-left">Profile</button>
                <span class="text-zinc-700 text-[10px]">•</span>
                <button onclick="logout()" class="text-[10px] text-red-500 hover:text-red-400 transition-colors uppercase tracking-widest font-medium text-left">Logout</button>
            </div>`;

        if (isAdmin) {
            adminBtn.classList.remove('hidden');
        } else {
            adminBtn.classList.add('hidden');
        }
    } else {
        controls.innerHTML = `
            <button onclick="openAuthModal('login')" class="text-[10px] text-zinc-500 hover:text-amber-500 transition-colors uppercase tracking-widest font-medium text-left">Login</button>
            <span class="hidden md:inline text-zinc-800 text-[10px]">•</span>
            <button onclick="openAuthModal('register')" class="text-[10px] text-zinc-500 hover:text-amber-500 transition-colors uppercase tracking-widest font-medium text-left">Register</button>
        `;
        adminBtn.classList.add('hidden');
    }
}

async function signInWithGoogle() {
    if (!window._fb) { 
        showToast("Firebase is initializing, please wait..."); 
        window._fbReady.then(() => signInWithGoogle());
        return; 
    }
    const { auth, googleProvider, signInWithPopup, db, doc, getDoc, setDoc } = window._fb;
    const btn = document.getElementById('google-signin-btn');
    btn.disabled = true;
    btn.innerHTML = `<svg class="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> Signing in...`;
    try {
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;
        const adminEmails = ['chefbustercuisine@gmail.com'];

        // ── CHECK FIRESTORE FOR SAVED ROLE ─────────────────────────────
        let savedRole = null;
        try {
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            if (userDoc.exists()) {
                savedRole = userDoc.data().role;
            }
        } catch(e) {
            console.warn('Could not read user role from Firestore:', e);
        }

        let role = 'customer';
        if (adminEmails.includes(user.email)) {
            role = 'admin';
        } else if (savedRole === 'admin') {
            role = 'admin';  // Previously promoted via secret key
        }

        // Save/update user record in Firestore
        try {
            await setDoc(doc(db, 'users', user.uid), {
                email: user.email,
                role: role,
                displayName: user.displayName || user.email,
                photoURL: user.photoURL || '',
                updatedAt: new Date().toISOString()
            }, { merge: true });
        } catch(e) {
            console.warn('Could not save user role to Firestore:', e);
        }

        localStorage.setItem('userToken', user.uid);
        localStorage.setItem('userRole', role);
        localStorage.setItem('userEmail', user.email);
        localStorage.setItem('userName', user.displayName || user.email);
        localStorage.setItem('userPhoto', user.photoURL || '');

        updateSessionUI();
        closeAuthModal();

        const isAdmin = role === 'admin';
        showToast(`${isAdmin ? '👑 Admin' : '✅'} Welcome, ${user.displayName || user.email}!`);
        if (isAdmin) {
            setTimeout(() => { window.location.href = 'admin.html'; }, 1000);
        }
    } catch(e) {
        showToast("Google sign-in failed. Please try again.");
        console.error(e);
    } finally {
        btn.disabled = false;
        btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/><path fill="none" d="M0 0h48v48H0z"/></svg> Continue with Google`;
    }
}

async function sendPasswordReset() {
    const email = document.getElementById('auth-email').value.trim();
    if (!email) { showToast('Enter your email address first.', 'error'); return; }
    try {
        const { auth } = window._fb;
        await sendPasswordResetEmail(auth, email);
        showToast('Password reset email sent! Check your inbox.');
        closeAuthModal();
    } catch(e) {
        showToast('Could not send reset email. Check the address and try again.');
    }
}

async function logout() {
    if (window._fb && window._fb.auth) {
        try { await window._fb.signOut(window._fb.auth); } catch(e) {}
    }
    localStorage.clear();
    showToast("Logged out successfully.");
    updateSessionUI();
}

// --- Video Sound Control ---
function toggleVideoSound() {
    const video = document.getElementById('hero-video');
    const mutedIcon = document.getElementById('sound-icon-muted');
    const unmutedIcon = document.getElementById('sound-icon-unmuted');
    const soundText = document.getElementById('sound-text');

    video.muted = !video.muted;

    if (video.muted) {
        mutedIcon.classList.remove('hidden');
        unmutedIcon.classList.add('hidden');
        soundText.textContent = "Unmute";
    } else {
        mutedIcon.classList.add('hidden');
        unmutedIcon.classList.remove('hidden');
        soundText.textContent = "Mute";
    }
}

// --- Live Menu Fetch Logic ---
async function fetchLiveMenu() {
    if (!window._fb) {
        showToast("Loading menu...", "info");
        window._fbReady.then(() => fetchLiveMenu());
        return;
    }
    const { db, collection, query, orderBy, onSnapshot } = window._fb;
    const grid = document.getElementById('menu-grid');
    grid.innerHTML = `<div class="col-span-2 text-center text-zinc-600 py-10 text-sm italic">Loading menu from kitchen...</div>`;

    const q = query(collection(db, 'menu_items'), orderBy('createdAt'));
    onSnapshot(q, (snapshot) => {
        if (snapshot.empty) {
            grid.innerHTML = `<div class="col-span-2 text-center py-10">
                <p class="text-zinc-500 italic mb-4">Menu is being prepared. Check back shortly!</p>
                <p class="text-zinc-600 text-xs">If you're the admin, go to Admin Dashboard to seed the menu.</p>
            </div>`;
            return;
        }
        const activeItems = snapshot.docs
            .map(d => ({ firestoreId: d.id, ...d.data() }))
            .filter(item => item.active !== false);
        renderMenu(activeItems);
    }, (err) => {
        console.error("Menu listener error:", err);
        grid.innerHTML = `<div class="col-span-2 text-center text-red-400 py-10 text-sm">Unable to load menu. Please refresh.</div>`;
    });
}

function renderMenu(items) {
    const grid = document.getElementById('menu-grid');
    grid.innerHTML = '';

    const activeTab = document.querySelector('.menu-tab.text-amber-500');
    const currentCategory = activeTab ? activeTab.getAttribute('data-category') : 'all';

    if (items.length === 0) {
        grid.innerHTML = `<div class="col-span-2 text-center text-zinc-500 py-10">Menu is being updated. Check back soon!</div>`;
        return;
    }

    // Sort: new items first, then by category order
    const catOrder = { chicken:1, pork:2, lechon:3, bulaklak:4, pasta:5, drinks:6, sides:7 };
    items.sort((a,b) => {
        if (a.status==='new' && b.status!=='new') return -1;
        if (b.status==='new' && a.status!=='new') return 1;
        return (catOrder[a.category]||99) - (catOrder[b.category]||99);
    });

    items.forEach((item, index) => {
        const isVisible = currentCategory === 'all' || item.category === currentCategory;
        if (!isVisible) return;

        const div = document.createElement('div');
        const isNew = item.status === 'new';

        // First new item gets the scroll anchor
        if (isNew && !document.getElementById('new-item')) div.id = "new-item";

        div.className = `menu-item flex justify-between items-end border-b pb-4 group tab-animate ${isNew ? 'border-amber-500/50 relative' : 'border-white/10'}`;
        div.setAttribute('data-category', item.category || 'mains');

        let badge = '';
        if (isNew) {
            badge = `<div class="absolute -top-6 left-0 bg-amber-600 text-white text-[10px] uppercase font-bold tracking-widest px-2 py-1 rounded shadow-[0_0_15px_rgba(234,88,12,0.4)] z-10 flex items-center gap-2"><span class="relative flex h-2 w-2"><span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span><span class="relative inline-flex rounded-full h-2 w-2 bg-white"></span></span>Brand New</div>`;
        } else if (item.status === 'unavailable') {
            badge = `<div class="absolute -top-6 left-0 bg-red-900/80 text-red-300 text-[10px] uppercase font-bold tracking-widest px-2 py-1 rounded z-10">Currently Unavailable</div>`;
        }

        div.innerHTML = `
            ${badge}
            <div class="pr-4 flex-1">
                <div class="flex items-center gap-2 mb-1">
                    <h3 class="text-xl ${isNew ? 'text-amber-500' : 'group-hover:text-amber-500'} transition-colors">${item.name}</h3>
                    <span class="text-[9px] uppercase tracking-widest text-zinc-600 bg-white/5 px-2 py-0.5 rounded border border-white/5">${item.category}</span>
                </div>
                <p class="text-zinc-500 text-sm font-light">${item.description || item.desc || ''}</p>
            </div>
            <span class="text-xl font-bold font-mono ${isNew ? 'text-white' : 'text-zinc-300'} shrink-0 ml-4">₱${item.price}</span>
        `;
        grid.appendChild(div);
    });
}

// --- Firebase-Backed Reservation Slots ---
let mockAvailableSlots = []; // will be populated from Firestore

function formatTime12(time24) {
    const [h, m] = time24.split(':');
    const hr = parseInt(h);
    return `${hr % 12 || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'}`;
}

function formatDateReadable(dateStr) {
    const options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateStr).toLocaleDateString(undefined, options);
}

async function loadSlotsFromFirebase() {
    if (!window._fb) {
        window._fbReady.then(() => loadSlotsFromFirebase());
        return;
    }
    try {
        const { db, collection, query, orderBy, onSnapshot } = window._fb;
        const q = query(collection(db, 'slots'), orderBy('date'));
        onSnapshot(q, (snapshot) => {
            mockAvailableSlots = snapshot.docs
                .map(d => ({ firestoreId: d.id, ...d.data() }))
                .filter(s => !s.booked);
            renderAvailableSlots();
        });
    } catch(e) {
        console.warn("Firebase slots error, using fallback:", e);
        mockAvailableSlots = [
            { id: "S-1002", firestoreId: null, date: "2026-03-01", time: "20:30", pax: 2, booked: false },
            { id: "S-1004", firestoreId: null, date: "2026-03-02", time: "19:30", pax: 4, booked: false },
            { id: "S-1005", firestoreId: null, date: "2026-03-03", time: "18:00", pax: 6, booked: false }
        ];
        renderAvailableSlots();
    }
}

function renderAvailableSlots() {
    const grid = document.getElementById('available-slots-grid');

    if (mockAvailableSlots.length === 0) {
        grid.innerHTML = `<div class="col-span-full py-10 text-center text-zinc-500 italic">No available slots at the moment. Please check back later.</div>`;
        return;
    }

    grid.innerHTML = mockAvailableSlots.map(slot => `
        <div onclick="openBookingModal('${slot.id}', '${slot.date}', '${slot.time}', ${slot.pax})" class="bg-[#111113] border border-white/10 p-6 rounded-xl hover:border-amber-500/50 cursor-pointer transition-all duration-300 group hover:-translate-y-1 shadow-lg relative overflow-hidden" data-requires-login="true">
            <div class="absolute top-0 left-0 w-1 h-full bg-amber-500/50 group-hover:bg-amber-500 transition-colors"></div>
            <div class="flex justify-between items-start mb-4">
                <span class="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] uppercase px-2 py-1 rounded tracking-wider font-bold">Open</span>
                <span class="text-zinc-600 text-xs font-mono uppercase">Ref: ${slot.id}</span>
            </div>
            <h4 class="text-amber-500 font-bold mb-1 tracking-widest text-sm uppercase">${formatDateReadable(slot.date)}</h4>
            <div class="text-white text-3xl accent-font mb-4 tracking-wider">${formatTime12(slot.time)}</div>
            <div class="flex items-center gap-2 text-zinc-400 text-sm">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
                Max ${Math.min(slot.pax, 15)} guests
            </div>
        </div>
    `).join('');
}

let currentlySelectedSlot = null;

function openBookingModal(id, date, time, maxPax) {
    // Check if user is logged in
    const userToken = localStorage.getItem('userToken');
    if (!userToken) {
        showToast("Please login first to make a reservation.");
        setTimeout(() => openAuthModal('login'), 800);
        return;
    }

    currentlySelectedSlot = id;
    document.getElementById('booking-modal-date').textContent = formatDateReadable(date).toUpperCase();
    document.getElementById('booking-modal-time').textContent = formatTime12(time);
    document.getElementById('booking-modal-capacity').textContent = `Max capacity: ${maxPax} people`;
    document.getElementById('pax-hint').textContent = `Max: ${maxPax}`;
    // Set max on pax input and reset to 1
    const paxInput = document.getElementById('booking-pax');
    paxInput.max = Math.min(maxPax, 15);
    paxInput.value = Math.min(2, Math.min(maxPax, 15));

    // Auto-fill name from logged-in user
    const userName = localStorage.getItem('userName') || '';
    const userEmail = localStorage.getItem('userEmail') || '';
    document.getElementById('booking-name').value = userName;
    document.getElementById('booking-email').value = userEmail;
    // Make email read-only since it comes from auth
    document.getElementById('booking-email').readOnly = true;
    document.getElementById('booking-email').classList.add('opacity-60', 'cursor-not-allowed');

    const modal = document.getElementById('booking-modal');
    const modalContent = document.getElementById('booking-modal-content');
    modal.classList.remove('opacity-0', 'pointer-events-none');
    modalContent.classList.remove('scale-95');
    modalContent.classList.add('scale-100');
    document.body.classList.add('overflow-hidden');
}

function closeBookingModal() {
    const modal = document.getElementById('booking-modal');
    const modalContent = document.getElementById('booking-modal-content');
    modalContent.classList.remove('scale-100');
    modalContent.classList.add('scale-95');
    modal.classList.add('opacity-0', 'pointer-events-none');
    document.body.classList.remove('overflow-hidden');
}

// Email Notification using EmailJS REST API
async function sendBookingEmail(details) {
    const EMAILJS_SERVICE_ID = 'service_es4jn1f';
    const EMAILJS_TEMPLATE_ID = 'template_vi0iku9';
    const EMAILJS_PUBLIC_KEY = 'xG6tOGlGNXpnAacku';

    // ── EMAIL 1: Customer Confirmation ─────────────────────────────────────
    const customerParams = {
        to_name: details.name,
        to_email: details.email,
        reply_to: 'chefbustercuisine@gmail.com',
        from_name: 'Chef Buster Cuisine',
        booking_date: details.date,
        booking_time: details.time,
        guest_count: details.pax,
        reference: details.slotId,
        message: `Hi ${details.name}!

Your reservation at Chef Buster Cuisine is confirmed!

📅 Date: ${details.date}
⏰ Time: ${details.time}
👥 Guests: ${details.pax}
🎫 Reference: ${details.slotId}

See you soon!`
    };

    // ── EMAIL 2: Admin Notification ────────────────────────────────────────
    const adminParams = {
        to_name: 'Chef Buster Admin',
        to_email: 'chefbustercuisine@gmail.com',
        reply_to: details.email,
        from_name: 'Chef Buster Booking System',
        booking_date: details.date,
        booking_time: details.time,
        guest_count: details.pax,
        reference: details.slotId,
        message: `NEW BOOKING ALERT!

Customer: ${details.name}
Email: ${details.email}
Phone: ${details.phone || 'N/A'}

📅 Date: ${details.date}
⏰ Time: ${details.time}
👥 Guests: ${details.pax}
🎫 Reference: ${details.slotId}

Please prepare the table.`
    };

    console.log('📧 Sending dual emails via EmailJS...');
    console.log('   → Customer:', details.email);
    console.log('   → Admin: chefbustercuisine@gmail.com');

    try {
        // Send both emails in parallel
        const [customerRes, adminRes] = await Promise.all([
            fetch('https://api.emailjs.com/api/v1.0/email/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    service_id: EMAILJS_SERVICE_ID,
                    template_id: EMAILJS_TEMPLATE_ID,
                    user_id: EMAILJS_PUBLIC_KEY,
                    template_params: customerParams
                })
            }),
            fetch('https://api.emailjs.com/api/v1.0/email/send', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    service_id: EMAILJS_SERVICE_ID,
                    template_id: EMAILJS_TEMPLATE_ID,
                    user_id: EMAILJS_PUBLIC_KEY,
                    template_params: adminParams
                })
            })
        ]);

        const customerText = await customerRes.text();
        const adminText = await adminRes.text();

        console.log('EmailJS Customer response:', customerRes.status, customerText);
        console.log('EmailJS Admin response:', adminRes.status, adminText);

        if (customerRes.ok && adminRes.ok) {
            showToast("Confirmation sent to your email! 📧");
            return true;
        } else {
            const errMsg = !customerRes.ok ? `Customer email failed: ${customerText}` : `Admin email failed: ${adminText}`;
            console.error('EmailJS partial failure:', errMsg);
            showToast("Booking confirmed! (Email notification delayed)");
            return false;
        }

    } catch(err) {
        console.error('❌ EmailJS ERROR:', err);
        showToast("Booking confirmed! (Email could not be sent)");
        return false;
    }
}

// DEBUG: Test EmailJS manually from browser console
window.testEmailJS = async function(testEmail, testName) {
    console.log('Testing EmailJS dual email with:', testEmail, testName);
    const result = await sendBookingEmail({
        name: testName || 'Test User',
        email: testEmail,
        phone: '+63 912 345 6789',
        date: '2026-05-24',
        time: '7:30 PM',
        pax: 2,
        slotId: 'TEST-001',
        maxPax: 4
    });
    console.log('Test result:', result);
    return result;
};

function adjustBookingPax(delta) {
    const input = document.getElementById('booking-pax');
    const max = parseInt(input.max) || 50;
    input.value = Math.max(1, Math.min(max, (parseInt(input.value) || 1) + delta));
}

async function submitBooking() {
    const name = document.getElementById('booking-name').value.trim();
    const phone = document.getElementById('booking-phone').value.trim();
    const pax = parseInt(document.getElementById('booking-pax').value) || 1;
    // Get email from logged-in user
    const email = localStorage.getItem('userEmail');
    const userId = localStorage.getItem('userToken');

    if (!name) {
        showToast("Please provide your name to confirm.");
        return;
    }
    if (!email || !userId) {
        showToast("Session expired. Please login again.");
        openAuthModal('login');
        return;
    }

    // Find slot details
    const slot = mockAvailableSlots.find(s => s.id === currentlySelectedSlot);
    if (!slot) { closeBookingModal(); return; }

    // Validate pax doesn't exceed max
    if (pax > slot.pax) {
        showToast(`Maximum ${slot.pax} guests allowed for this slot.`);
        return;
    }
    if (pax > 15) {
        showToast("Maximum 15 guests allowed per booking.");
        return;
    }

    const btn = document.querySelector('#booking-modal button[onclick="submitBooking()"]');
    if (btn) { btn.disabled = true; btn.textContent = 'CONFIRMING...'; }

    try {
        const { db, collection, addDoc, doc, updateDoc, serverTimestamp, writeBatch } = window._fb;

        // Use batch write for atomic operation: lock slot + create booking
        const batch = writeBatch(db);
        const slotRef = doc(db, 'slots', slot.firestoreId);
        const bookingRef = doc(collection(db, 'bookings'));

        // Update slot: mark as booked with user details
        batch.update(slotRef, { 
            booked: true, 
            guest: name, 
            contact: phone,
            bookedPax: pax,
            bookedAt: serverTimestamp(),
            bookedBy: name
        });

        // Create booking record
        batch.set(bookingRef, {
            slotId: slot.id,
            slotFirestoreId: slot.firestoreId,
            date: slot.date,
            time: slot.time,
            maxPax: slot.pax,
            bookedPax: pax,
            guest: name,
            contact: phone,
            status: 'confirmed',
            createdAt: serverTimestamp()
        });

        await batch.commit();
        showToast("Success! Your reservation is confirmed and locked.");
    } catch(e) {
        console.error("Firebase booking error:", e);
        showToast("Booking failed. Please try again.");
        if (btn) { btn.disabled = false; btn.textContent = 'CONFIRM RESERVATION'; }
        return;
    }

    // Send SMS confirmation
    await sendBookingEmail({
        name: name,
        email: email,
        phone: phone,
        date: slot.date,
        time: formatTime12(slot.time),
        pax: pax,
        slotId: slot.id,
        maxPax: slot.pax
    });

    document.getElementById('booking-name').value = '';
    document.getElementById('booking-phone').value = '';
    document.getElementById('booking-pax').value = '2';
    if (btn) { btn.disabled = false; btn.textContent = 'CONFIRM RESERVATION'; }
    closeBookingModal();
}

// Toast Popup Logic
function showToast(message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'bg-[#18191A] border border-amber-500/30 text-white px-6 py-4 rounded-xl shadow-[0_10px_30px_rgba(0,0,0,0.8)] text-sm tracking-wide flex items-center gap-3 toast-enter';
    toast.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> ${message}`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.replace('toast-enter', 'toast-exit');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

async function submitFeedback() {
    const msgInput = document.getElementById('feedback-message');
    const nameInput = document.getElementById('feedback-name');
    if (msgInput.value.trim() === '') {
        msgInput.focus();
        return;
    }
    const submitBtn = document.querySelector('#feedback-modal button[onclick]');
    if(submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending...'; }
    try {
        if(!window._fb) throw new Error('Firebase not ready. Please refresh and try again.');
        const { db, collection, addDoc, serverTimestamp } = window._fb;
        await addDoc(collection(db, 'feedback'), {
            user: nameInput.value.trim() || 'Anonymous',
            msg: msgInput.value.trim(),
            read: false,
            createdAt: serverTimestamp()
        });
        showToast("Thank you! Your feedback has been sent.");
        msgInput.value = '';
        nameInput.value = '';
        closeFeedbackModal();
    } catch(e) {
        console.error("Firebase feedback error:", e);
        showToast("Could not send feedback: " + (e.message || e));
    } finally {
        if(submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'SEND FEEDBACK'; }
    }
}

// Mobile Menu Dropdown & FB / Feedback Modals Logic
function openFbModal(element) {
    const modal = document.getElementById('fb-modal');
    const modalContent = document.getElementById('fb-modal-content');

    document.getElementById('modal-date').textContent = element.getAttribute('data-date');
    document.getElementById('modal-text').innerHTML = element.getAttribute('data-content');
    document.getElementById('modal-img').src = element.getAttribute('data-img');

    modal.classList.remove('opacity-0', 'pointer-events-none');
    modalContent.classList.remove('scale-95');
    modalContent.classList.add('scale-100');
    document.body.classList.add('overflow-hidden');
}

function closeFbModal() {
    const modal = document.getElementById('fb-modal');
    const modalContent = document.getElementById('fb-modal-content');

    modalContent.classList.remove('scale-100');
    modalContent.classList.add('scale-95');
    modal.classList.add('opacity-0', 'pointer-events-none');
    document.body.classList.remove('overflow-hidden');

    setTimeout(() => {
        document.getElementById('modal-img').src = '';
    }, 300);
}

function openFeedbackModal() {
    const modal = document.getElementById('feedback-modal');
    const modalContent = document.getElementById('feedback-modal-content');
    modal.classList.remove('opacity-0', 'pointer-events-none');
    modalContent.classList.remove('scale-95');
    modalContent.classList.add('scale-100');
    document.body.classList.add('overflow-hidden');
}

function closeFeedbackModal() {
    const modal = document.getElementById('feedback-modal');
    const modalContent = document.getElementById('feedback-modal-content');
    modalContent.classList.remove('scale-100');
    modalContent.classList.add('scale-95');
    modal.classList.add('opacity-0', 'pointer-events-none');
    document.body.classList.remove('overflow-hidden');
}

// --- Auth Modal Logic ---
let currentAuthMode = 'login';

function openAuthModal(mode) {
    currentAuthMode = mode;
    updateAuthUI();
    const modal = document.getElementById('auth-modal');
    const modalContent = document.getElementById('auth-modal-content');
    modal.classList.remove('opacity-0', 'pointer-events-none');
    modalContent.classList.remove('scale-95');
    modalContent.classList.add('scale-100');
    document.body.classList.add('overflow-hidden');
}

function closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    const modalContent = document.getElementById('auth-modal-content');
    modalContent.classList.remove('scale-100');
    modalContent.classList.add('scale-95');
    modal.classList.add('opacity-0', 'pointer-events-none');
    document.body.classList.remove('overflow-hidden');
}

function toggleAuthMode() {
    currentAuthMode = currentAuthMode === 'login' ? 'register' : 'login';
    updateAuthUI();
}

function updateAuthUI() {
    const title = document.getElementById('auth-modal-title');
    const submitBtn = document.getElementById('auth-submit-btn');
    const toggleBtn = document.getElementById('auth-toggle-btn');
    const regFields = document.getElementById('register-fields');

    if (currentAuthMode === 'login') {
        title.textContent = 'Login';
        submitBtn.textContent = 'LOGIN';
        toggleBtn.textContent = 'Need an account? Register';
        regFields.classList.add('hidden');
    } else {
        title.textContent = 'Register';
        submitBtn.textContent = 'REGISTER';
        toggleBtn.textContent = 'Already have an account? Login';
        regFields.classList.remove('hidden');
    }
}

async function submitAuth() {
    // Wait for Firebase to be ready
    if (!window._fb) {
        showToast("Firebase is initializing, please wait...");
        window._fbReady.then(() => submitAuth());
        return;
    }

    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;
    const displayName = document.getElementById('auth-display-name').value.trim();
    const adminKey = document.getElementById('auth-admin-key').value.trim();
    const submitBtn = document.getElementById('auth-submit-btn');

    if (currentAuthMode === 'register' && !displayName) {
        showToast("Please enter your display name.");
        return;
    }

    if (!email || !password) {
        showToast("Please enter both email and password.");
        return;
    }

    // Validate admin key (works for both login AND register)
    const ADMIN_SECRET = 'CHEFBUSTERSTAFF2026';
    const isAdminKeyValid = adminKey === ADMIN_SECRET;
    const isAdminKeyProvided = adminKey !== '';

    if (isAdminKeyProvided && !isAdminKeyValid) {
        showToast("Invalid Admin Secret Key!");
        return;
    }

    if (password.length < 6) {
        showToast("Password must be at least 6 characters.");
        return;
    }

    const originalBtnText = submitBtn.textContent;
    submitBtn.textContent = 'PROCESSING...';
    submitBtn.disabled = true;
    submitBtn.classList.add('opacity-70', 'cursor-not-allowed');

    try {
        const { auth, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, db, doc, getDoc, setDoc } = window._fb;
        let userCredential;

        if (currentAuthMode === 'register') {
            userCredential = await createUserWithEmailAndPassword(auth, email, password);
            if (displayName) {
                await updateProfile(userCredential.user, { displayName: displayName });
            }
        } else {
            userCredential = await signInWithEmailAndPassword(auth, email, password);
        }

        const user = userCredential.user;
        const adminEmails = ['chefbustercuisine@gmail.com'];

        // ── CHECK FIRESTORE FOR SAVED ROLE ─────────────────────────────
        let savedRole = null;
        let savedDisplayName = null;
        try {
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            if (userDoc.exists()) {
                savedRole = userDoc.data().role;
                savedDisplayName = userDoc.data().displayName;
            }
        } catch(e) {
            console.warn('Could not read user role from Firestore:', e);
        }

        // Determine role with priority:
        // 1. Hardcoded admin emails
        // 2. Previously saved role in Firestore (from secret key)
        // 3. Admin key provided this time
        // 4. Default to customer
        let role = 'customer';
        if (adminEmails.includes(user.email)) {
            role = 'admin';
        } else if (savedRole === 'admin') {
            role = 'admin';  // Previously promoted via secret key
        } else if (isAdminKeyValid) {
            role = 'admin';  // First-time promotion via secret key
        }

        // Determine final display name
        const finalDisplayName = (currentAuthMode === 'register') ? displayName : (savedDisplayName || user.displayName || user.email);

        // ── SAVE ROLE TO FIRESTORE ─────────────────────────────────────
        // Always update Firestore so admin status persists across devices/logouts
        try {
            await setDoc(doc(db, 'users', user.uid), {
                email: user.email,
                role: role,
                displayName: finalDisplayName,
                photoURL: user.photoURL || '',
                updatedAt: new Date().toISOString()
            }, { merge: true });
        } catch(e) {
            console.warn('Could not save user role to Firestore:', e);
        }

        localStorage.setItem('userToken', user.uid);
        localStorage.setItem('userRole', role);
        localStorage.setItem('userEmail', user.email);
        localStorage.setItem('userName', finalDisplayName);
        localStorage.setItem('userPhoto', user.photoURL || '');

        const isAdmin = role === 'admin';
        showToast(`${isAdmin ? '👑 Admin' : '✅'} ${currentAuthMode === 'login' ? 'Login' : 'Registration'} successful!`);

        document.getElementById('auth-email').value = '';
        document.getElementById('auth-password').value = '';
        document.getElementById('auth-admin-key').value = '';
        document.getElementById('auth-display-name').value = '';

        updateSessionUI();
        closeAuthModal();

        if (isAdmin) {
            setTimeout(() => { window.location.href = 'admin.html'; }, 1000);
        }

    } catch (error) {
        console.error("Auth/DB Error:", error.code, error.message, error);

        // Handle Firestore permission errors (from setDoc/getDoc)
        if (error.code === 'permission-denied' || error.message?.includes('Missing or insufficient permissions')) {
            showToast('Database permission denied. Ask admin to update Firestore rules.', 'error');
        } else {
            const msg = {
                'auth/user-not-found': 'No account found with that email.',
                'auth/wrong-password': 'Incorrect password.',
                'auth/email-already-in-use': 'This email is already registered. Try logging in instead.',
                'auth/weak-password': 'Password must be at least 6 characters.',
                'auth/invalid-email': 'Please enter a valid email address.',
                'auth/invalid-credential': 'Incorrect email or password.',
                'auth/too-many-requests': 'Too many attempts. Please wait and try again.',
                'auth/network-request-failed': 'Network error. Check your internet connection.',
                'auth/operation-not-allowed': 'Email/password sign-in is not enabled. Enable it in Firebase Console.'
            }[error.code] || (error.message || `Error: ${error.code || 'Unknown error'}`);
            showToast(msg);
        }
    } finally {
        submitBtn.textContent = originalBtnText;
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-70', 'cursor-not-allowed');
    }
}

// Digital Clock Logic
function updateClock() {
    const clockElement = document.getElementById('digital-clock');
    if (!clockElement) return;

    const now = new Date();
    let hours = now.getHours();
    let minutes = now.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';

    hours = hours % 12;
    hours = hours ? hours : 12;
    minutes = minutes < 10 ? '0' + minutes : minutes;

    clockElement.textContent = `${hours}:${minutes} ${ampm}`;
}

// --- Exterior Day/Night Switch Logic ---
const imageDayURL = 'https://res.cloudinary.com/dkogu5r9n/image/upload/v1773342053/Gemini_Generated_Image_hluppbhluppbhlup_zmxlcn.png';
const imageNightURL = 'https://res.cloudinary.com/dkogu5r9n/image/upload/v1773341818/night_c5oum2.jpg';

let isExtNightMode = false;

function applyExtTheme(night) {
    const extToggleCircle = document.getElementById('ext-toggle-circle');
    const extSunIcon = document.getElementById('ext-sun-icon');
    const extMoonIcon = document.getElementById('ext-moon-icon');
    const extImage = document.getElementById('ext-image');
    const extOverlay = document.getElementById('ext-overlay');

    if (!extImage) return;

    extImage.style.opacity = '0.1';

    setTimeout(() => {
        if (night) {
            if (extToggleCircle) {
                extToggleCircle.classList.add('translate-x-7');
                extToggleCircle.classList.remove('translate-x-0');
            }
            if (extMoonIcon) {
                extMoonIcon.classList.add('text-amber-500');
                extMoonIcon.classList.remove('text-zinc-500');
            }
            if (extSunIcon) {
                extSunIcon.classList.add('text-zinc-500');
                extSunIcon.classList.remove('text-amber-500');
            }
            extImage.src = imageNightURL;
            if (extOverlay) {
                extOverlay.classList.remove('bg-black/10');
                extOverlay.classList.add('bg-black/40');
            }
        } else {
            if (extToggleCircle) {
                extToggleCircle.classList.remove('translate-x-7');
                extToggleCircle.classList.add('translate-x-0');
            }
            if (extSunIcon) {
                extSunIcon.classList.add('text-amber-500');
                extSunIcon.classList.remove('text-zinc-500');
            }
            if (extMoonIcon) {
                extMoonIcon.classList.add('text-zinc-500');
                extMoonIcon.classList.remove('text-amber-500');
            }
            extImage.src = imageDayURL;
            if (extOverlay) {
                extOverlay.classList.remove('bg-black/40');
                extOverlay.classList.add('bg-black/10');
            }
        }

        extImage.onload = () => { extImage.style.opacity = '1'; };
    }, 150);
}

// ── PROFILE MODAL FUNCTIONS ──────────────────────────────────
function openProfileModal() {
    const modal = document.getElementById('profile-modal');
    modal.classList.remove('hidden');
    setTimeout(() => modal.classList.remove('opacity-0', 'pointer-events-none'), 10);
    loadProfileData();
}

function closeProfileModal() {
    const modal = document.getElementById('profile-modal');
    modal.classList.add('opacity-0', 'pointer-events-none');
    setTimeout(() => modal.classList.add('hidden'), 300);
}

function loadProfileData() {
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    const userName = localStorage.getItem('userName') || 'User';
    const userEmail = localStorage.getItem('userEmail') || 'user@example.com';
    
    document.getElementById('profile-name').textContent = userName;
    document.getElementById('profile-email').textContent = userEmail;
    document.getElementById('profile-full-name').value = userData.fullName || userName;
    document.getElementById('profile-form-email').value = userEmail;
    document.getElementById('profile-phone').value = userData.phone || '';
    document.getElementById('profile-location').value = userData.location || '';
    
    // Update avatar
    const avatarName = userName.replace(/[^a-zA-Z\s]/g, '');
    document.getElementById('profile-avatar').src = `https://ui-avatars.com/api/?name=${encodeURIComponent(avatarName)}&background=ea580c&color=fff&size=100`;
    
    // Load preferences
    document.getElementById('profile-notifications').checked = userData.notifications !== false;
    document.getElementById('profile-promotions').checked = userData.promotions === true;
    document.getElementById('profile-sms').checked = userData.sms === true;
}

async function saveProfileChanges() {
    const userData = {
        fullName: document.getElementById('profile-full-name').value,
        phone: document.getElementById('profile-phone').value,
        location: document.getElementById('profile-location').value,
        notifications: document.getElementById('profile-notifications').checked,
        promotions: document.getElementById('profile-promotions').checked,
        sms: document.getElementById('profile-sms').checked
    };
    
    localStorage.setItem('userData', JSON.stringify(userData));
    localStorage.setItem('userName', userData.fullName);
    
    try {
        if(window._fb) {
            const { db, doc, setDoc } = window._fb;
            const userToken = localStorage.getItem('userToken');
            if(userToken) {
                await setDoc(doc(db, 'users', userToken), userData, { merge: true });
            }
        }
        showToast('Profile updated successfully!');
        closeProfileModal();
        updateSessionUI();
    } catch(e) {
        console.error('Error saving profile:', e);
        showToast('Profile saved locally (sync failed)');
        closeProfileModal();
    }
}

// Expose all interactive functions on window for onclick= and event handlers in index.html
window.openAuthModal = openAuthModal;
window.closeAuthModal = closeAuthModal;
window.toggleAuthMode = toggleAuthMode;
window.submitAuth = submitAuth;
window.toggleVideoSound = toggleVideoSound;
window.openFbModal = openFbModal;
window.closeFbModal = closeFbModal;
window.openFeedbackModal = openFeedbackModal;
window.closeFeedbackModal = closeFeedbackModal;
window.submitFeedback = submitFeedback;
window.signInWithGoogle = signInWithGoogle;
window.sendPasswordReset = sendPasswordReset;
window.logout = logout;
window.adjustBookingPax = adjustBookingPax;
window.submitBooking = submitBooking;
window.openProfileModal = openProfileModal;
window.closeProfileModal = closeProfileModal;
window.loadProfileData = loadProfileData;
window.saveProfileChanges = saveProfileChanges;
window.showToast = showToast;
window.updateSessionUI = updateSessionUI;

// --- Initialize Event Listeners & Hooks ---
window._fbReady.then(() => {
    console.log('Firebase ready, initializing app...');
    fetchLiveMenu();
    loadSlotsFromFirebase();
    updateSessionUI();
}).catch(err => {
    console.error('Firebase init failed:', err);
    showToast('Failed to connect to database. Please refresh.', 'error');
});

// Preloader Removal & Initialize Logic
window.addEventListener('load', () => {
    const preloader = document.getElementById('preloader');
    if (preloader) {
        setTimeout(() => {
            preloader.style.opacity = '0';
            document.body.classList.remove('overflow-hidden');
            setTimeout(() => {
                preloader.style.display = 'none';
            }, 1000);
        }, 800);
    }
});

// Menu Tabs Logic
const tabBtns = document.querySelectorAll('.menu-tab');
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tabBtns.forEach(b => {
            b.classList.remove('text-amber-500', 'border-amber-500');
            b.classList.add('text-zinc-500', 'border-transparent');
        });
        btn.classList.remove('text-zinc-500', 'border-transparent');
        btn.classList.add('text-amber-500', 'border-amber-500');

        const targetCategory = btn.getAttribute('data-category');

        document.querySelectorAll('.menu-item').forEach(item => {
            item.classList.remove('tab-animate');
            if (targetCategory === 'all' || item.getAttribute('data-category') === targetCategory) {
                item.style.display = 'flex';
                setTimeout(() => item.classList.add('tab-animate'), 10);
            } else {
                item.style.display = 'none';
            }
        });
    });
});

// Clock Updates
updateClock();
setInterval(updateClock, 1000);

// Day/Night switch listener
const extThemeToggle = document.getElementById('ext-theme-toggle');
if (extThemeToggle) {
    const currentHour = new Date().getHours();
    isExtNightMode = currentHour >= 18 || currentHour < 6;
    applyExtTheme(isExtNightMode);

    extThemeToggle.addEventListener('click', () => {
        isExtNightMode = !isExtNightMode;
        applyExtTheme(isExtNightMode);
    });
}

// Mobile Menu Toggle
const mobileBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');
const mobileLinks = document.querySelectorAll('.mobile-link');

if (mobileBtn && mobileMenu) {
    mobileBtn.addEventListener('click', () => {
        mobileMenu.classList.toggle('hidden');
    });

    mobileLinks.forEach(link => {
        link.addEventListener('click', () => {
            mobileMenu.classList.add('hidden');
        });
    });
}

// Back to Top button
const backToTopBtn = document.getElementById('back-to-top');
if (backToTopBtn) {
    window.addEventListener('scroll', () => {
        if (window.scrollY > 500) {
            backToTopBtn.classList.remove('opacity-0', 'translate-y-10', 'pointer-events-none');
            backToTopBtn.classList.add('opacity-100', 'translate-y-0');
        } else {
            backToTopBtn.classList.add('opacity-0', 'translate-y-10', 'pointer-events-none');
            backToTopBtn.classList.remove('opacity-100', 'translate-y-0');
        }
    });
    backToTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

// Add FB Modal click to close listener
const fbModal = document.getElementById('fb-modal');
if (fbModal) {
    fbModal.addEventListener('click', function (e) {
        if (e.target === this) {
            closeFbModal();
        }
    });
}

// Add Feedback Modal click to close listener
const feedbackModal = document.getElementById('feedback-modal');
if (feedbackModal) {
    feedbackModal.addEventListener('click', function (e) {
        if (e.target === this) {
            closeFeedbackModal();
        }
    });
}

// Add Auth Modal click to close listener
const authModal = document.getElementById('auth-modal');
if (authModal) {
    authModal.addEventListener('click', function (e) {
        if (e.target === this) {
            closeAuthModal();
        }
    });
}

// Add Booking Modal click to close listener
const bookingModal = document.getElementById('booking-modal');
if (bookingModal) {
    bookingModal.addEventListener('click', function (e) {
        if (e.target === this) {
            closeBookingModal();
        }
    });
}
