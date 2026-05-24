import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";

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
const auth = getAuth(app);

// ---- UI HELPERS ----
function showToast(message, type = "info") {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  const colors = { 
    success: 'border-green-500/50 bg-[#0a1a0a] text-green-400', 
    error: 'border-red-500/50 bg-[#1a0a0a] text-red-400', 
    info: 'border-amber-500/50 bg-[#1a150a] text-amber-500' 
  };
  toast.className = `px-4 py-3 rounded-lg border shadow-2xl flex items-center gap-3 min-w-[280px] ${colors[type]}`;
  toast.style.animation = 'fadeIn 0.3s ease-out forwards';
  toast.innerHTML = `<span class="text-sm font-medium">${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function setLoading(loading) {
  const btn = document.getElementById('send-btn');
  const btnText = document.getElementById('send-btn-text');
  const icon = document.getElementById('send-icon');

  if (loading) {
    btn.disabled = true;
    btn.classList.add('opacity-70', 'cursor-not-allowed');
    btn.classList.remove('animate-pulse-glow');
    btnText.textContent = 'Sending...';
    icon.innerHTML = '<circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>';
    icon.classList.add('animate-spin');
    icon.setAttribute('viewBox', '0 0 24 24');
  } else {
    btn.disabled = false;
    btn.classList.remove('opacity-70', 'cursor-not-allowed');
    btn.classList.add('animate-pulse-glow');
    btnText.textContent = 'Send Reset Link';
    icon.classList.remove('animate-spin');
    icon.innerHTML = '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>';
    icon.setAttribute('viewBox', '0 0 24 24');
  }
}

function showError(msg) {
  const errEl = document.getElementById('email-error');
  const errText = document.getElementById('email-error-text');
  errText.textContent = msg;
  errEl.classList.remove('hidden');

  const input = document.getElementById('reset-email');
  input.classList.add('animate-shake', 'border-red-500/50');
  setTimeout(() => {
    input.classList.remove('animate-shake');
  }, 400);
}

function clearError() {
  document.getElementById('email-error').classList.add('hidden');
  document.getElementById('reset-email').classList.remove('border-red-500/50');
}

function goToStep(step) {
  // Update progress bar
  const progress = step === 1 ? '0%' : '100%';
  document.getElementById('progress-bar').style.width = progress;

  // Update dots
  const dot1 = document.getElementById('step-dot-1');
  const dot2 = document.getElementById('step-dot-2');
  const label1 = document.getElementById('step-label-1');
  const label2 = document.getElementById('step-label-2');

  if (step === 1) {
    dot1.className = 'w-8 h-8 rounded-full bg-amber-600 text-black font-bold text-xs flex items-center justify-center transition-all';
    dot2.className = 'w-8 h-8 rounded-full bg-zinc-800 text-zinc-500 font-bold text-xs flex items-center justify-center border border-zinc-700 transition-all';
    label1.className = 'text-xs font-medium text-amber-500 transition-colors';
    label2.className = 'text-xs font-medium text-zinc-600 transition-colors';
  } else {
    dot1.className = 'w-8 h-8 rounded-full bg-green-600 text-black font-bold text-xs flex items-center justify-center transition-all';
    dot1.innerHTML = '✓';
    dot2.className = 'w-8 h-8 rounded-full bg-amber-600 text-black font-bold text-xs flex items-center justify-center transition-all';
    label1.className = 'text-xs font-medium text-green-500 transition-colors';
    label2.className = 'text-xs font-medium text-amber-500 transition-colors';
  }

  // Show/hide steps
  document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
  document.getElementById(`step-${step}`).classList.add('active');
}

// ---- PASSWORD RESET LOGIC ----
async function handlePasswordReset(e) {
  e.preventDefault();
  clearError();

  const email = document.getElementById('reset-email').value.trim();

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    showError('Please enter a valid email address');
    return;
  }

  setLoading(true);

  try {
    await sendPasswordResetEmail(auth, email);

    // Success - show step 2
    document.getElementById('sent-email-display').textContent = email;
    goToStep(2);
    showToast('Reset link sent successfully!', 'success');

  } catch (error) {
    console.error('Password reset error:', error);

    let errorMsg = 'Failed to send reset email. Please try again.';

    switch (error.code) {
      case 'auth/user-not-found':
        errorMsg = 'No account found with this email address.';
        break;
      case 'auth/invalid-email':
        errorMsg = 'Invalid email address format.';
        break;
      case 'auth/too-many-requests':
        errorMsg = 'Too many attempts. Please try again later.';
        break;
      case 'auth/network-request-failed':
        errorMsg = 'Network error. Check your internet connection.';
        break;
    }

    showError(errorMsg);
    showToast(errorMsg, 'error');
  } finally {
    setLoading(false);
  }
}

// Resend with cooldown
let resendCooldown = false;
async function resendEmail() {
  if (resendCooldown) return;

  const email = document.getElementById('sent-email-display').textContent;
  if (!email) return;

  const btn = document.getElementById('resend-btn');
  btn.disabled = true;
  btn.classList.add('opacity-50', 'cursor-not-allowed');

  try {
    await sendPasswordResetEmail(auth, email);
    showToast('Reset link resent!', 'success');

    // 60 second cooldown
    resendCooldown = true;
    let seconds = 60;
    btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg> Resend in ${seconds}s`;

    const interval = setInterval(() => {
      seconds--;
      if (seconds > 0) {
        btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg> Resend in ${seconds}s`;
      } else {
        clearInterval(interval);
        resendCooldown = false;
        btn.disabled = false;
        btn.classList.remove('opacity-50', 'cursor-not-allowed');
        btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg> Resend Email`;
      }
    }, 1000);

  } catch (error) {
    showToast('Failed to resend. Please try again.', 'error');
    btn.disabled = false;
    btn.classList.remove('opacity-50', 'cursor-not-allowed');
  }
}

// Clear error on input
document.addEventListener('DOMContentLoaded', () => {
  const resetEmailInput = document.getElementById('reset-email');
  if (resetEmailInput) {
    resetEmailInput.addEventListener('input', clearError);
  }
});

// Expose functions globally for HTML
window.handlePasswordReset = handlePasswordReset;
window.resendEmail = resendEmail;
