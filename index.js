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
        console.log('EmailJS initialized on page load');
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

    if (!controls) return;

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

        if (adminBtn) {
            if (isAdmin) {
                adminBtn.classList.remove('hidden');
            } else {
                adminBtn.classList.add('hidden');
            }
        }
    } else {
        controls.innerHTML = `
            <button onclick="openAuthModal('login')" class="text-[10px] text-zinc-500 hover:text-amber-500 transition-colors uppercase tracking-widest font-medium text-left">Login</button>
            <span class="hidden md:inline text-zinc-800 text-[10px]">•</span>
            <button onclick="openAuthModal('register')" class="text-[10px] text-zinc-500 hover:text-amber-500 transition-colors uppercase tracking-widest font-medium text-left">Register</button>
        `;
        if (adminBtn) adminBtn.classList.add('hidden');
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
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<svg class="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg> Signing in...`;
    }
    try {
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;
        const adminEmails = ['chefbustercuisine@gmail.com'];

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
            role = 'admin';  
        }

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
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/><path fill="none" d="M0 0h48v48H0z"/></svg> Continue with Google`;
        }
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

    if (!video) return;
    video.muted = !video.muted;

    if (video.muted) {
        if (mutedIcon) mutedIcon.classList.remove('hidden');
        if (unmutedIcon) unmutedIcon.classList.add('hidden');
        if (soundText) soundText.textContent = "Unmute";
    } else {
        if (mutedIcon) mutedIcon.classList.add('hidden');
        if (unmutedIcon) unmutedIcon.classList.remove('hidden');
        if (soundText) soundText.textContent = "Mute";
    }
}

// --- Live Menu Fetch Logic ---
async function fetchLiveMenu() {
    if (!window._fb) {
        window._fbReady.then(() => fetchLiveMenu());
        return;
    }
    const { db, collection, query, orderBy, onSnapshot } = window._fb;
    const grid = document.getElementById('menu-grid');
    if (grid) grid.innerHTML = `<div class="col-span-2 text-center text-zinc-600 py-10 text-sm italic">Loading menu...</div>`;

    const q = query(collection(db, 'menu_items'), orderBy('createdAt'));
    onSnapshot(q, (snapshot) => {
        if (!grid) return;
        if (snapshot.empty) {
            grid.innerHTML = `<div class="col-span-2 text-center py-10">
                <p class="text-zinc-500 italic mb-4">Menu is being prepared. Check back shortly!</p>
            </div>`;
            return;
        }
        const activeItems = snapshot.docs
            .map(d => ({ firestoreId: d.id, ...d.data() }))
            .filter(item => item.active !== false);
        renderMenu(activeItems);
    }, (err) => {
        console.error("Menu listener error:", err);
        if (grid) grid.innerHTML = `<div class="col-span-2 text-center text-red-400 py-10 text-sm">Unable to load menu.</div>`;
    });
}

function renderMenu(items) {
    const grid = document.getElementById('menu-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const activeTab = document.querySelector('.menu-tab.text-amber-500');
    const currentCategory = activeTab ? activeTab.getAttribute('data-category') : 'all';

    if (items.length === 0) {
        grid.innerHTML = `<div class="col-span-2 text-center text-zinc-500 py-10">Menu is being updated. Check back soon!</div>`;
        return;
    }

    const catOrder = { chicken:1, pork:2, lechon:3, bulaklak:4, pasta:5, drinks:6, sides:7 };
    items.sort((a,b) => {
        if (a.status==='new' && b.status!=='new') return -1;
        if (b.status==='new' && a.status!=='new') return 1;
        return (catOrder[a.category]||99) - (catOrder[b.category]||99);
    });

    items.forEach((item) => {
        const isVisible = currentCategory === 'all' || item.category === currentCategory;
        if (!isVisible) return;

        const div = document.createElement('div');
        const isNew = item.status === 'new';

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
let mockAvailableSlots = []; 

function formatTime12(time24) {
    if(!time24) return '';
    const [h, m] = time24.split(':');
    const hr = parseInt(h);
    return `${hr % 12 || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'}`;
}

// Timezone-safe local date parser
function formatDateReadable(dateStr) {
    if(!dateStr) return '';
    const [year, month, day] = dateStr.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' };
    return date.toLocaleDateString(undefined, options);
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
        console.warn("Firebase slots error:", e);
    }
}

function renderAvailableSlots() {
    const grid = document.getElementById('available-slots-grid');
    if (!grid) return;

    if (mockAvailableSlots.length === 0) {
        grid.innerHTML = `<div class="col-span-full py-10 text-center text-zinc-500 italic">No available slots at the moment. Please check back later.</div>`;
        return;
    }

    grid.innerHTML = mockAvailableSlots.map(slot => `
        <div onclick="openBookingModal('${slot.id}', '${slot.date}', '${slot.time}', ${slot.pax})" class="bg-[#111113] border border-white/10 p-6 rounded-xl hover:border-amber-500/50 cursor-pointer transition-all duration-300 group hover:-translate-y-1 shadow-lg relative overflow-hidden">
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
    const userToken = localStorage.getItem('userToken');
    if (!userToken) {
        showToast("Please login first to make a reservation.");
        setTimeout(() => openAuthModal('login'), 800);
        return;
    }

    currentlySelectedSlot = id;
    
    const dateEl = document.getElementById('booking-modal-date');
    if (dateEl) dateEl.textContent = formatDateReadable(date).toUpperCase();
    
    const timeEl = document.getElementById('booking-modal-time');
    if (timeEl) timeEl.textContent = formatTime12(time);
    
    const capacityEl = document.getElementById('booking-modal-capacity');
    if (capacityEl) capacityEl.textContent = `Max capacity: ${maxPax} people`;
    
    const hintEl = document.getElementById('pax-hint');
    if (hintEl) hintEl.textContent = `Max: ${maxPax}`;

    const paxInput = document.getElementById('booking-pax');
    if (paxInput) {
        paxInput.max = Math.min(maxPax, 15);
        paxInput.value = Math.min(2, Math.min(maxPax, 15));
    }

    const userName = localStorage.getItem('userName') || '';
    const userEmail = localStorage.getItem('userEmail') || '';
    
    const nameInput = document.getElementById('booking-name');
    if (nameInput) nameInput.value = userName;
    
    const emailInput = document.getElementById('booking-email');
    if (emailInput) {
        emailInput.value = userEmail;
        emailInput.readOnly = true;
        emailInput.classList.add('opacity-60', 'cursor-not-allowed');
    }

    const modal = document.getElementById('booking-modal');
    const modalContent = document.getElementById('booking-modal-content');
    if (modal && modalContent) {
        modal.classList.remove('opacity-0', 'pointer-events-none');
        modalContent.classList.remove('scale-95');
        modalContent.classList.add('scale-100');
    }
    document.body.classList.add('overflow-hidden');
}

function closeBookingModal() {
    const modal = document.getElementById('booking-modal');
    const modalContent = document.getElementById('booking-modal-content');
    if (modal && modalContent) {
        modalContent.classList.remove('scale-100');
        modalContent.classList.add('scale-95');
        modal.classList.add('opacity-0', 'pointer-events-none');
    }
    document.body.classList.remove('overflow-hidden');
}

async function sendBookingEmail(details) {
    const EMAILJS_SERVICE_ID = 'service_es4jn1f';
    const EMAILJS_TEMPLATE_ID = 'template_vi0iku9';
    const EMAILJS_PUBLIC_KEY = 'xG6tOGlGNXpnAacku';

    const customerParams = {
        to_name: details.name,
        to_email: details.email,
        reply_to: 'chefbustercuisine@gmail.com',
        from_name: 'Chef Buster Cuisine',
        booking_date: details.date,
        booking_time: details.time,
        guest_count: details.pax,
        reference: details.slotId,
        message: `Hi ${details.name}! Your reservation at Chef Buster Cuisine is confirmed!\n\n📅 Date: ${details.date}\n⏰ Time: ${details.time}\n👥 Guests: ${details.pax}\n🎫 Reference: ${details.slotId}\n\nSee you soon!`
    };

    const adminParams = {
        to_name: 'Chef Buster Admin',
        to_email: 'chefbustercuisine@gmail.com',
        reply_to: details.email,
        from_name: 'Chef Buster Booking System',
        booking_date: details.date,
        booking_time: details.time,
        guest_count: details.pax,
        reference: details.slotId,
        message: `NEW BOOKING ALERT!\n\nCustomer: ${details.name}\nEmail: ${details.email}\nPhone: ${details.phone || 'N/A'}\n\n📅 Date: ${details.date}\n⏰ Time: ${details.time}\n👥 Guests: ${details.pax}\n🎫 Reference: ${details.slotId}`
    };

    try {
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

        if (customerRes.ok && adminRes.ok) {
            showToast("Confirmation sent to your email! 📧");
            return true;
        } else {
            showToast("Booking confirmed! (Email notification delayed)");
            return false;
        }
    } catch(err) {
        console.error('EmailJS Error:', err);
        showToast("Booking confirmed! (Email could not be sent)");
        return false;
    }
}

function adjustBookingPax(delta) {
    const input = document.getElementById('booking-pax');
    if (input) {
        const max = parseInt(input.max) || 50;
        input.value = Math.max(1, Math.min(max, (parseInt(input.value) || 1) + delta));
    }
}

async function submitBooking() {
    const nameInput = document.getElementById('booking-name');
    const phoneInput = document.getElementById('booking-phone');
    const paxInput = document.getElementById('booking-pax');

    const name = nameInput ? nameInput.value.trim() : '';
    const phone = phoneInput ? phoneInput.value.trim() : '';
    const pax = paxInput ? parseInt(paxInput.value) || 1 : 1;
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

    const slot = mockAvailableSlots.find(s => s.id === currentlySelectedSlot);
    if (!slot) { closeBookingModal(); return; }

    if (pax > slot.pax) {
        showToast(`Maximum ${slot.pax} guests allowed for this slot.`);
        return;
    }

    const btn = document.querySelector('#booking-modal button[onclick="submitBooking()"]');
    if (btn) { btn.disabled = true; btn.textContent = 'CONFIRMING...'; }

    try {
        const { db, collection, doc, writeBatch, serverTimestamp } = window._fb;

        const batch = writeBatch(db);
        const slotRef = doc(db, 'slots', slot.firestoreId);
        const bookingRef = doc(collection(db, 'bookings'));

        batch.update(slotRef, { 
            booked: true, 
            guest: name, 
            contact: email,
            bookedPax: pax,
            bookedAt: serverTimestamp(),
            bookedBy: name
        });

        batch.set(bookingRef, {
            slotId: slot.id,
            slotFirestoreId: slot.firestoreId,
            date: slot.date,
            time: slot.time,
            maxPax: slot.pax,
            bookedPax: pax,
            guest: name,
            contact: email,
            phone: phone,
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

    if (nameInput) nameInput.value = '';
    if (phoneInput) phoneInput.value = '';
    if (paxInput) paxInput.value = '2';
    if (btn) { btn.disabled = false; btn.textContent = 'CONFIRM RESERVATION'; }
    closeBookingModal();
}

function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'bg-[#18191A] border border-amber-500/30 text-white px-6 py-4 rounded-xl shadow-[0_10px_30px_rgba(0,0,0,0.8)] text-sm tracking-wide flex items-center gap-3 toast-enter';
    toast.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg> ${message}`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.replace('toast-enter', 'toast-exit');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

async function submitFeedback() {
    const msgInput = document.getElementById('feedback-message');
    const nameInput = document.getElementById('feedback-name');
    if (!msgInput || msgInput.value.trim() === '') {
        if (msgInput) msgInput.focus();
        return;
    }
    const submitBtn = document.querySelector('#feedback-modal button[onclick]');
    if(submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending...'; }
    try {
        if(!window._fb) throw new Error('Firebase not ready. Please refresh and try again.');
        const { db, collection, addDoc, serverTimestamp } = window._fb;
        await addDoc(collection(db, 'feedback'), {
            user: nameInput ? nameInput.value.trim() || 'Anonymous' : 'Anonymous',
            msg: msgInput.value.trim(),
            read: false,
            createdAt: serverTimestamp()
        });
        showToast("Thank you! Your feedback has been sent.");
        if (msgInput) msgInput.value = '';
        if (nameInput) nameInput.value = '';
        closeFeedbackModal();
    } catch(e) {
        console.error("Firebase feedback error:", e);
        showToast("Could not send feedback: " + (e.message || e));
    } finally {
        if(submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'SEND FEEDBACK'; }
    }
}

function openFbModal(element) {
    const modal = document.getElementById('fb-modal');
    const modalContent = document.getElementById('fb-modal-content');
    if (!modal || !modalContent) return;

    const modalDate = document.getElementById('modal-date');
    if (modalDate) modalDate.textContent = element.getAttribute('data-date');
    
    const modalText = document.getElementById('modal-text');
    if (modalText) modalText.innerHTML = element.getAttribute('data-content');
    
    const modalImg = document.getElementById('modal-img');
    if (modalImg) modalImg.src = element.getAttribute('data-img');

    modal.classList.remove('opacity-0', 'pointer-events-none');
    modalContent.classList.remove('scale-95');
    modalContent.classList.add('scale-100');
    document.body.classList.add('overflow-hidden');
}

function closeFbModal() {
    const modal = document.getElementById('fb-modal');
    const modalContent = document.getElementById('fb-modal-content');
    if (modal && modalContent) {
        modalContent.classList.remove('scale-100');
        modalContent.classList.add('scale-95');
        modal.classList.add('opacity-0', 'pointer-events-none');
    }
    document.body.classList.remove('overflow-hidden');

    setTimeout(() => {
        const modalImg = document.getElementById('modal-img');
        if (modalImg) modalImg.src = '';
    }, 300);
}

function openFeedbackModal() {
    const modal = document.getElementById('feedback-modal');
    const modalContent = document.getElementById('feedback-modal-content');
    if (modal && modalContent) {
        modal.classList.remove('opacity-0', 'pointer-events-none');
        modalContent.classList.remove('scale-95');
        modalContent.classList.add('scale-100');
    }
    document.body.classList.add('overflow-hidden');
}

function closeFeedbackModal() {
    const modal = document.getElementById('feedback-modal');
    const modalContent = document.getElementById('feedback-modal-content');
    if (modal && modalContent) {
        modalContent.classList.remove('scale-100');
        modalContent.classList.add('scale-95');
        modal.classList.add('opacity-0', 'pointer-events-none');
    }
    document.body.classList.remove('overflow-hidden');
}

let currentAuthMode = 'login';

function openAuthModal(mode) {
    currentAuthMode = mode;
    updateAuthUI();
    const modal = document.getElementById('auth-modal');
    const modalContent = document.getElementById('auth-modal-content');
    if (modal && modalContent) {
        modal.classList.remove('opacity-0', 'pointer-events-none');
        modalContent.classList.remove('scale-95');
        modalContent.classList.add('scale-100');
    }
    document.body.classList.add('overflow-hidden');
}

function closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    const modalContent = document.getElementById('auth-modal-content');
    if (modal && modalContent) {
        modalContent.classList.remove('scale-100');
        modalContent.classList.add('scale-95');
        modal.classList.add('opacity-0', 'pointer-events-none');
    }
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

    if (!title || !submitBtn || !toggleBtn || !regFields) return;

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

    const originalBtnText = submitBtn ? submitBtn.textContent : 'PROCESS';
    if (submitBtn) {
        submitBtn.textContent = 'PROCESSING...';
        submitBtn.disabled = true;
        submitBtn.classList.add('opacity-70', 'cursor-not-allowed');
    }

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

        let role = 'customer';
        if (adminEmails.includes(user.email)) {
            role = 'admin';
        } else if (savedRole === 'admin') {
            role = 'admin';  
        } else if (isAdminKeyValid) {
            role = 'admin';  
        }

        const finalDisplayName = (currentAuthMode === 'register') ? displayName : (savedDisplayName || user.displayName || user.email);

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
        console.error("Auth/DB Error:", error);
        if (error.code === 'permission-denied' || error.message?.includes('Missing or insufficient permissions')) {
            showToast('Database permission denied. Contact admin.');
        } else {
            const msg = {
                'auth/user-not-found': 'No account found with that email.',
                'auth/wrong-password': 'Incorrect password.',
                'auth/email-already-in-use': 'This email is already registered.',
                'auth/weak-password': 'Password must be at least 6 characters.',
                'auth/invalid-email': 'Please enter a valid email address.',
                'auth/invalid-credential': 'Incorrect email or password.',
                'auth/too-many-requests': 'Too many attempts. Please try again later.',
                'auth/network-request-failed': 'Network error.'
            }[error.code] || (error.message || `Error: ${error.code || 'Unknown error'}`);
            showToast(msg);
        }
    } finally {
        if (submitBtn) {
            submitBtn.textContent = originalBtnText;
            submitBtn.disabled = false;
            submitBtn.classList.remove('opacity-70', 'cursor-not-allowed');
        }
    }
}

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

function openProfileModal() {
    const modal = document.getElementById('profile-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    setTimeout(() => modal.classList.remove('opacity-0', 'pointer-events-none'), 10);
    loadProfileData();
    loadProfileBookings();
}

function closeProfileModal() {
    const modal = document.getElementById('profile-modal');
    if (!modal) return;
    modal.classList.add('opacity-0', 'pointer-events-none');
    setTimeout(() => modal.classList.add('hidden'), 300);
}

function loadProfileData() {
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');
    const userName = localStorage.getItem('userName') || 'User';
    const userEmail = localStorage.getItem('userEmail') || 'user@example.com';
    
    const nameEl = document.getElementById('profile-name');
    if (nameEl) nameEl.textContent = userName;
    
    const emailEl = document.getElementById('profile-email');
    if (emailEl) emailEl.textContent = userEmail;
    
    const fullNameInput = document.getElementById('profile-full-name');
    if (fullNameInput) fullNameInput.value = userData.fullName || userName;
    
    const formEmailInput = document.getElementById('profile-form-email');
    if (formEmailInput) formEmailInput.value = userEmail;
    
    const phoneInput = document.getElementById('profile-phone');
    if (phoneInput) phoneInput.value = userData.phone || '';
    
    const locInput = document.getElementById('profile-location');
    if (locInput) locInput.value = userData.location || '';
    
    const avatarImg = document.getElementById('profile-avatar');
    if (avatarImg) {
        const avatarName = userName.replace(/[^a-zA-Z\s]/g, '');
        avatarImg.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(avatarName)}&background=ea580c&color=fff&size=100`;
    }
    
    const notifCheck = document.getElementById('profile-notifications');
    if (notifCheck) notifCheck.checked = userData.notifications !== false;
    
    const promoCheck = document.getElementById('profile-promotions');
    if (promoCheck) promoCheck.checked = userData.promotions === true;
    
    const smsCheck = document.getElementById('profile-sms');
    if (smsCheck) smsCheck.checked = userData.sms === true;
}

// Fetch active user reservations from the database to update profile stats
async function loadProfileBookings() {
    const userEmail = localStorage.getItem('userEmail');
    if (!userEmail || !window._fb) return;
    try {
        const { db, collection, getDocs, query } = window._fb;
        const q = query(collection(db, 'bookings'));
        const snap = await getDocs(q);
        const myBookings = snap.docs
            .map(d => d.data())
            .filter(b => b.contact === userEmail || b.guest === localStorage.getItem('userName'));
        
        const total = myBookings.length;
        const completed = myBookings.filter(b => b.status === 'Completed' || b.status === 'completed').length;
        const upcoming = myBookings.filter(b => b.status === 'Upcoming' || b.status === 'confirmed').length;
        
        const totalEl = document.getElementById('profile-total-bookings');
        const compEl = document.getElementById('profile-completed');
        const upcEl = document.getElementById('profile-upcoming');
        
        if (totalEl) totalEl.textContent = total;
        if (compEl) compEl.textContent = completed;
        if (upcEl) upcEl.textContent = upcoming;
    } catch(e) {
        console.warn("Could not load user booking stats:", e);
    }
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

// Global Exports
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
window.openBookingModal = openBookingModal;
window.closeBookingModal = closeBookingModal;
window.openProfileModal = openProfileModal;
window.closeProfileModal = closeProfileModal;
window.loadProfileData = loadProfileData;
window.saveProfileChanges = saveProfileChanges;
window.showToast = showToast;
window.updateSessionUI = updateSessionUI;

// App Setup
window._fbReady.then(() => {
    console.log('Firebase initialized');
    fetchLiveMenu();
    loadSlotsFromFirebase();
    updateSessionUI();
}).catch(err => {
    console.error('Firebase init failed:', err);
    showToast('Failed to connect to database. Please refresh.');
});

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

updateClock();
setInterval(updateClock, 1000);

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

const fbModal = document.getElementById('fb-modal');
if (fbModal) {
    fbModal.addEventListener('click', function (e) {
        if (e.target === this) {
            closeFbModal();
        }
    });
}

const feedbackModal = document.getElementById('feedback-modal');
if (feedbackModal) {
    feedbackModal.addEventListener('click', function (e) {
        if (e.target === this) {
            closeFeedbackModal();
        }
    });
}

const authModal = document.getElementById('auth-modal');
if (authModal) {
    authModal.addEventListener('click', function (e) {
        if (e.target === this) {
            closeAuthModal();
        }
    });
}

const bookingModal = document.getElementById('booking-modal');
if (bookingModal) {
    bookingModal.addEventListener('click', function (e) {
        if (e.target === this) {
            closeBookingModal();
        }
    });
}