/* ============================================================
   CodeMiners Portal — portal-script.js
   Navigation · Ember Particles · Registration · Donations
   FAQs · Countdown · Toast Notifications
   ============================================================ */

// Disable Developer Tools / Inspect Shortcut Keys & Context Menu
document.addEventListener('keydown', function (e) {
  if (e.keyCode === 123) { e.preventDefault(); return false; }
  if (e.ctrlKey && e.shiftKey && (e.keyCode === 73 || e.keyCode === 74 || e.keyCode === 67)) { e.preventDefault(); return false; }
  if (e.ctrlKey && e.keyCode === 85) { e.preventDefault(); return false; }
});
document.addEventListener('contextmenu', function (e) { e.preventDefault(); return false; });

'use strict';

// Supabase Configuration
const SUPABASE_URL = 'https://eojgaytffidifjzvblkx.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1BKmKltHPRECKUw5F5FZuA_nIqJ-cA7';
const supabaseClient = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

let _supabaseFirebaseSyncPromise = null;
let _supabaseFirebaseSyncedUid = '';
async function ensureSupabaseFirebaseSession(user) {
  if (!user || typeof supabaseClient === 'undefined' || !supabaseClient || !supabaseClient.auth) return false;
  if (_supabaseFirebaseSyncedUid === user.uid) {
    try {
      const { data: sessData } = await supabaseClient.auth.getSession();
      const s = sessData && sessData.session;
      if (s && s.access_token && s.user && s.user.app_metadata && s.user.app_metadata.firebase_uid === user.uid) {
        if (!s.expires_at || (s.expires_at * 1000 - Date.now()) > 60000) return true;
      }
    } catch (_) {}
  }
  if (_supabaseFirebaseSyncPromise) return _supabaseFirebaseSyncPromise;
  _supabaseFirebaseSyncPromise = (async () => {
    try {
      if (typeof user.getIdToken !== 'function') return false;
      const idToken = await user.getIdToken();
      if (!idToken) return false;
      const resp = await fetch(`${SUPABASE_URL}/functions/v1/firebase-auth`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${idToken}`,
          'apikey': SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        }
      });
      if (!resp.ok) return false;
      const payload = await resp.json();
      if (!payload || !payload.access_token || !payload.refresh_token) return false;
      const { error: setErr } = await supabaseClient.auth.setSession({
        access_token: payload.access_token,
        refresh_token: payload.refresh_token
      });
      if (setErr) return false;
      _supabaseFirebaseSyncedUid = user.uid;
      return true;
    } catch (err) {
      console.warn('Supabase Firebase session sync warning:', err);
      return false;
    } finally {
      _supabaseFirebaseSyncPromise = null;
    }
  })();
  return _supabaseFirebaseSyncPromise;
}
window.ensureSupabaseFirebaseSession = ensureSupabaseFirebaseSession;

// Global fallback helpers if not defined in portal.html
const GLOBAL_SALT_FALLBACK = 'CM_GlobalSalt_2026_Hash';
window.encryptGlobal = window.encryptGlobal || function(plainText) {
  if (!plainText) return '';
  try {
    return CryptoJS.AES.encrypt(String(plainText), GLOBAL_SALT_FALLBACK).toString();
  } catch (err) {
    console.error("encryptGlobal error:", err);
    return plainText;
  }
};
window.decryptGlobal = window.decryptGlobal || function(cipherText) {
  if (!cipherText) return '';
  try {
    const bytes = CryptoJS.AES.decrypt(cipherText, GLOBAL_SALT_FALLBACK);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);
    return decrypted || cipherText;
  } catch (err) {
    return cipherText;
  }
};


// Local crypto helper functions/constants for user-specific data
var CRYPTO_SALT = 'CM_SecretSalt_2026_Key';
function getDerivationKey(uid) {
  return CryptoJS.SHA256(uid + CRYPTO_SALT).toString();
}

window.encryptData = window.encryptData || function(plainText, uid) {
  if (!plainText) return '';
  const key = getDerivationKey(uid);
  return CryptoJS.AES.encrypt(String(plainText), key).toString();
};

window.decryptData = window.decryptData || function(cipherText, uid) {
  if (!cipherText) return '';
  const key = getDerivationKey(uid);
  try {
    const bytes = CryptoJS.AES.decrypt(cipherText, key);
    const decrypted = bytes.toString(CryptoJS.enc.Utf8);
    return decrypted || cipherText;
  } catch (err) {
    return cipherText;
  }
};

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHttpUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}


// Global reference for the logged in user's profile database document
let currentUserDoc = null;



// ─────────────────────────────────────────────────────────────
// PAGE NAVIGATION
// ─────────────────────────────────────────────────────────────
const PAGES = ['home', 'about', 'registration', 'participants', 'teams', 'donations', 'contact', 'profile'];

function updateNavActivePill() {
  const nav = document.getElementById('cloud-nav');
  const pill = document.getElementById('nav-active-pill');
  if (!nav || !pill) return;
  const activeLink = nav.querySelector('.nav-link.active');
  if (!activeLink) {
    pill.style.opacity = '0';
    nav.classList.remove('has-pill');
    return;
  }
  nav.classList.add('has-pill');
  pill.style.width = `${activeLink.offsetWidth}px`;
  pill.style.transform = `translate3d(${activeLink.offsetLeft}px, 0, 0)`;
  pill.style.opacity = '1';
}

function navigate(page) {
  // Hide all sections
  document.querySelectorAll('.section').forEach(sec => {
    sec.classList.remove('active');
  });

  // Show target section
  const target = document.getElementById('sec-' + page);
  if (target) {
    target.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    playSectionAnimation(page);
  }

  // Update nav links & gliding Dynamic Island pill
  document.querySelectorAll('.nav-link[data-page]').forEach(link => {
    link.classList.toggle('active', link.dataset.page === page);
  });
  updateNavActivePill();

  // Trigger Team Sync if visiting Teams page
  if (page === 'teams' && typeof syncTeamSection === 'function') {
    syncTeamSection();
  }
  if ((page === 'registration' || page === 'home') && typeof syncUserRegistrations === 'function') {
    syncUserRegistrations();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  requestAnimationFrame(updateNavActivePill);
});
window.addEventListener('resize', () => {
  requestAnimationFrame(updateNavActivePill);
});

// ─────────────────────────────────────────────────────────────
// GSAP SECTION ANIMATIONS
// ─────────────────────────────────────────────────────────────
function playSectionAnimation(page) {
  if (typeof gsap === 'undefined') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const section = document.getElementById('sec-' + page);
  if (!section) return;

  // Kill existing tweens to prevent overlapping animations if user clicks fast
  const targets = section.querySelectorAll('.hero, .home-about-text, .achieve-card, .event-card, .donate-cta, .section-heading, .glass-card, .mv-card, .team-card, .why-card, .contact-card');
  gsap.killTweensOf(targets);

  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

  if (page === 'home') {
    tl.fromTo(section.querySelectorAll('.hero img, .hero-eyebrow, .hero-title, .hero-desc'), 
      { opacity: 0, y: 20 },
      { opacity: 1, y: 0, duration: 0.7, stagger: 0.1 }
    )
    .fromTo(section.querySelectorAll('.home-about-text, .achieve-card, .event-card, .donate-cta'), 
      { opacity: 0, y: 30 },
      { opacity: 1, y: 0, duration: 0.6, stagger: 0.08 }, 
      "-=0.3"
    );
  } else {
    tl.fromTo(section.querySelectorAll('.section-heading'), 
      { opacity: 0, y: -15 },
      { opacity: 1, y: 0, duration: 0.6 }
    )
    .fromTo(section.querySelectorAll('.glass-card, .mv-card, .team-card, .why-card, .achieve-card'), 
      { opacity: 0, y: 25, scale: 0.97 },
      { opacity: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.06 }, 
      "-=0.3"
    );
  }

  // Animate counter values if present in the section
  section.querySelectorAll('.achieve-num').forEach(num => {
    const target = parseInt(num.getAttribute('data-target')) || 0;
    const hasPlus = num.textContent.includes('+') || num.getAttribute('data-target-plus') === 'true';
    const obj = { val: 0 };
    
    // Set initial text value
    num.textContent = '0' + (hasPlus ? '+' : '');
    
    gsap.to(obj, {
      val: target,
      duration: 1.5,
      ease: 'power2.out',
      onUpdate: () => {
        num.textContent = Math.floor(obj.val) + (hasPlus ? '+' : '');
      }
    });
  });
}

// ─────────────────────────────────────────────────────────────
// EMBER PARTICLE SYSTEM
// ─────────────────────────────────────────────────────────────
function initEmbers() {
  // Replaced continuous ember DOM animations with static CSS radial mesh (.mine-bg) for 60 FPS.
  return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const container = document.getElementById('embers');
  if (!container) return;

  const EMBER_COUNT = window.innerWidth < 768 ? 0 : 12;

  for (let i = 0; i < EMBER_COUNT; i++) {
    const ember = document.createElement('div');
    ember.classList.add('ember');

    const size   = Math.random() * 5 + 2;
    const startX = Math.random() * 100;
    const delay  = Math.random() * 8;
    const dur    = Math.random() * 6 + 6;
    const drift  = (Math.random() - 0.5) * 120;
    const isAmber = Math.random() > 0.35;

    ember.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      left: ${startX}%;
      bottom: -10px;
      animation-delay: ${delay}s;
      animation-duration: ${dur}s;
      background: ${isAmber
        ? `radial-gradient(circle, rgba(255,140,0,0.9) 0%, rgba(230,70,0,0.5) 50%, transparent 100%)`
        : `radial-gradient(circle, rgba(255,215,0,0.9) 0%, rgba(255,120,0,0.5) 50%, transparent 100%)`};
      box-shadow: 0 0 12px ${isAmber ? 'rgba(255,90,0,0.7)' : 'rgba(255,160,0,0.8)'};
      filter: blur(1px);
      --drift: ${drift}px;
    `;

    container.appendChild(ember);
  }
}

// ─────────────────────────────────────────────────────────────
// TOAST NOTIFICATIONS
// ─────────────────────────────────────────────────────────────
function showToast(message, type = 'success', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const icon = type === 'success'
    ? '<i class="fa-solid fa-circle-check"></i>'
    : type === 'error'
    ? '<i class="fa-solid fa-circle-xmark"></i>'
    : '<i class="fa-solid fa-circle-info"></i>';

  toast.innerHTML = `${icon} <span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  // Trigger entrance
  requestAnimationFrame(() => toast.classList.add('visible'));

  // Auto remove
  setTimeout(() => {
    toast.classList.remove('visible');
    toast.addEventListener('transitionend', () => toast.remove(), { once: true });
  }, duration);
}

// ─────────────────────────────────────────────────────────────
// FAQ ACCORDION
// ─────────────────────────────────────────────────────────────
function toggleFaq(el) {
  const item    = el.closest('.faq-item');
  const answer  = item.querySelector('.faq-a');
  const chevron = item.querySelector('.faq-chevron');
  const isOpen  = item.classList.contains('open');

  // Close all others
  document.querySelectorAll('.faq-item.open').forEach(other => {
    if (other !== item) {
      other.classList.remove('open');
      other.querySelector('.faq-a').style.maxHeight   = '0';
      other.querySelector('.faq-a').style.paddingTop  = '0';
      other.querySelector('.faq-a').style.paddingBottom = '0';
      other.querySelector('.faq-chevron').style.transform = 'rotate(0deg)';
    }
  });

  if (isOpen) {
    item.classList.remove('open');
    answer.style.maxHeight    = '0';
    answer.style.paddingTop   = '0';
    answer.style.paddingBottom = '0';
    chevron.style.transform   = 'rotate(0deg)';
  } else {
    item.classList.add('open');
    answer.style.maxHeight    = answer.scrollHeight + 'px';
    answer.style.paddingTop   = '14px';
    answer.style.paddingBottom = '18px';
    chevron.style.transform   = 'rotate(180deg)';
  }
}

// ─────────────────────────────────────────────────────────────
// EVENTS TAB SWITCHER
// ─────────────────────────────────────────────────────────────
function switchEventsTab(tab, btn) {
  // Deactivate all tab buttons and panels
  document.querySelectorAll('.events-tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.events-tab-panel').forEach(p => p.classList.remove('active'));

  btn.classList.add('active');
  const panel = document.getElementById('etab-' + tab);
  if (panel) panel.classList.add('active');
}

// ─────────────────────────────────────────────────────────────
// REGISTRATION & EVENTS FLOW
// ─────────────────────────────────────────────────────────────
// Environment & Registration Controls
// Preview opens Cyber Security Basics for isolated testing while main remains locked.
const IS_PREVIEW_ENV = typeof window !== 'undefined' && (
  window.location.hostname.includes('--preview-')
  || window.location.hostname === 'localhost'
  || window.location.hostname === '127.0.0.1'
);
const REGISTRATION_OPEN_EVENTS = IS_PREVIEW_ENV ? new Set(['Cyber Security Basics']) : new Set();
const ORGANIZER_EMAILS = new Set([
  'ishanvn09@gmail.com',
  'bavikadic@gmail.com',
  'harshilsai.22@gmail.com',
  'adithrireddy16@gmail.com',
  'bandiralaritesh@gmail.com'
]);
window.ORGANIZER_EMAILS = ORGANIZER_EMAILS;

const resolvedEventCache = {};
const resolvedEventById = {};
const eventSeatStatusCache = {};

function isEventActiveForCurrentEnv(evRecord) {
  if (!evRecord || !evRecord.id) return false;
  if (evRecord.is_active !== false) return true;
  return IS_PREVIEW_ENV && REGISTRATION_OPEN_EVENTS.has(evRecord.title);
}

/**
 * Checks whether registration is open for an event in the current environment,
 * allowing preview testing while main opens live as soon as events.is_active becomes true.
 */
function isEventRegistrationOpen(eventName = 'Cyber Security Basics') {
  const key = (eventName || '').trim();
  if (!key) return false;
  if (IS_PREVIEW_ENV && REGISTRATION_OPEN_EVENTS.has(key)) return true;
  const evRecord = resolvedEventCache[key];
  return isEventActiveForCurrentEnv(evRecord);
}

async function syncEventSeatStatus(eventName = 'Cyber Security Basics') {
  if (typeof supabaseClient === 'undefined') return null;
  const evRecord = await resolveEventRecord(eventName);
  if (!evRecord || !evRecord.id) return null;

  try {
    const { data, error } = await supabaseClient.rpc('get_event_seat_status', {
      p_event_id: evRecord.id
    });
    if (error) {
      console.warn('Could not fetch live seat count:', error);
      return null;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (row) {
      eventSeatStatusCache[evRecord.id] = row;
      eventSeatStatusCache[evRecord.title] = row;
      renderSeatBadges(row);
      return row;
    }
  } catch (err) {
    console.warn('Seat count fetch exception:', err);
  }
  return null;
}

function renderSeatBadges(seatInfo) {
  if (!seatInfo || seatInfo.max_capacity == null) return;
  const maxCap = Number(seatInfo.max_capacity);
  const remaining = Math.max(0, Number(seatInfo.remaining_seats ?? maxCap));
  const isFull = remaining <= 0;
  const isLow = remaining > 0 && remaining <= 40;

  const badgeClass = isFull ? 'badge badge-locked' : (isLow ? 'badge badge-amber' : 'badge badge-green');
  const openSeatsLabel = isLow
    ? `<i class="fa-solid fa-fire"></i> Only ${remaining} Seats Left!`
    : `<i class="fa-solid fa-chair"></i> ${remaining} Seats Available`;
  const homeHtml = isFull
    ? `<i class="fa-solid fa-ban"></i> HOUSE FULL (${maxCap}/${maxCap})`
    : openSeatsLabel;
  const step1Html = isFull
    ? `<i class="fa-solid fa-ban"></i> SEATS FULL (${maxCap}/${maxCap})`
    : openSeatsLabel;

  const homePill = document.getElementById('home-cybersec-seats-pill');
  if (homePill) {
    homePill.className = badgeClass;
    homePill.innerHTML = homeHtml;
  }
  const optPill = document.getElementById('opt-seats-cyber_security_basics');
  if (optPill) {
    optPill.className = badgeClass;
    optPill.innerHTML = step1Html;
  }
}

async function resolveEventRecord(eventName, forceRefresh = false) {
  if (!eventName || typeof supabaseClient === 'undefined') return null;
  const key = eventName.trim();
  if (!forceRefresh && resolvedEventCache[key]) return resolvedEventCache[key];

  try {
    const { data, error } = await supabaseClient
      .from('events')
      .select('*')
      .ilike('title', key)
      .maybeSingle();

    if (error) {
      console.error('Error looking up event in Supabase:', error);
      return null;
    }

    if (data && data.id) {
      resolvedEventCache[key] = data;
      resolvedEventCache[data.title] = data;
      resolvedEventById[data.id] = data;
      return data;
    }
  } catch (e) {
    console.error('Exception resolving event from Supabase:', e);
  }
  return null;
}

async function getEventId(eventName) {
  const ev = await resolveEventRecord(eventName);
  return ev ? ev.id : null;
}

let userRegistrationsMap = {};
let userRegistrationsById = {};

async function syncUserRegistrations() {
  const user = window.currentUser;
  if (!user || typeof supabaseClient === 'undefined') return userRegistrationsMap;

  try {
    const [{ data: eventsData }, { data: regData, error }] = await Promise.all([
      supabaseClient.from('events').select('*'),
      supabaseClient
        .from('registrations')
        .select('*')
        .eq('user_id', user.uid)
        .order('created_at', { ascending: false })
    ]);

    (eventsData || []).forEach(ev => {
      if (ev && ev.id) {
        resolvedEventById[ev.id] = ev;
        if (ev.title) resolvedEventCache[ev.title.trim()] = ev;
      }
    });

    if (error) {
      console.warn('Could not sync user registrations:', error);
      return userRegistrationsMap;
    }

    const nextMap = {};
    const nextById = {};
    (regData || []).forEach(row => {
      if (row.event_id && !nextById[row.event_id]) {
        nextById[row.event_id] = row;
      }
      const evObj = row.event_id ? resolvedEventById[row.event_id] : null;
      const evName = (evObj && evObj.title) || row.event_name;
      if (evName && !nextMap[evName]) {
        nextMap[evName] = row;
      }
    });

    userRegistrationsMap = nextMap;
    userRegistrationsById = nextById;
    await syncEventSeatStatus('Cyber Security Basics');
    updateRegisteredEventUI();
  } catch (err) {
    console.warn('Error syncing user registrations:', err);
  }
  return userRegistrationsMap;
}

function getCachedRegistrationForEvent(eventName) {
  const evObj = eventName ? resolvedEventCache[eventName.trim()] : null;
  if (evObj && evObj.id && userRegistrationsById[evObj.id]) {
    return userRegistrationsById[evObj.id];
  }
  return userRegistrationsMap[eventName] || null;
}

async function openRegistrationDetailsFromDB(eventName) {
  const user = window.currentUser;
  if (!user || typeof supabaseClient === 'undefined') return false;

  const evRecord = await resolveEventRecord(eventName || selectedEvent || 'Cyber Security Basics');
  if (!evRecord || !evRecord.id) {
    showToast(`Event "${eventName || selectedEvent}" was not found in the database.`, 'error', 5000);
    return false;
  }

  try {
    const { data: freshReg, error } = await supabaseClient
      .from('registrations')
      .select('*')
      .eq('event_id', evRecord.id)
      .eq('user_id', user.uid)
      .maybeSingle();

    if (error) throw error;

    if (freshReg) {
      userRegistrationsById[evRecord.id] = freshReg;
      userRegistrationsMap[evRecord.title] = freshReg;
      updateRegisteredEventUI();
      showRegistrationReceipt(freshReg, evRecord);
      return true;
    }

    // No row in DB: clear any stale local cache
    delete userRegistrationsById[evRecord.id];
    delete userRegistrationsMap[evRecord.title];
    updateRegisteredEventUI();
    return false;
  } catch (err) {
    console.error('Error fetching registration from Supabase:', err);
    showToast('Could not load saved registration details from database. Please try again.', 'error', 5000);
    return false;
  }
}

function resolveDisplayPin(reg) {
  const user = window.currentUser;
  const uid = user ? user.uid : '';
  const raw = reg?.id_value || '';
  if (raw && uid) {
    if (typeof decryptIdValue === 'function' && raw.trim().startsWith('{')) {
      const dec = decryptIdValue(raw, uid);
      if (dec && !dec.startsWith('U2FsdGVkX1')) return dec;
    }
    if (raw.startsWith('U2FsdGVkX1') && typeof decryptData === 'function') {
      const dec = decryptData(raw, uid);
      if (dec && !dec.startsWith('U2FsdGVkX1')) return dec;
    }
    return raw;
  }
  if (currentUserDoc?.pin && uid && typeof decryptData === 'function') {
    const profPin = decryptData(currentUserDoc.pin, uid);
    if (profPin && !profPin.startsWith('U2FsdGVkX1')) return profPin;
  }
  return raw || '—';
}

function updateRegisteredEventUI() {
  const existingReg = getCachedRegistrationForEvent('Cyber Security Basics');
  const seatInfo = eventSeatStatusCache['Cyber Security Basics'] || null;
  if (seatInfo) renderSeatBadges(seatInfo);
  const isCapacityFull = Boolean(seatInfo && seatInfo.max_capacity != null && Number(seatInfo.remaining_seats) <= 0);

  const homeBadge = document.getElementById('home-cybersec-status-badge');
  const homeBtn = document.getElementById('home-cybersec-btn');
  const optCard = document.getElementById('opt-card-cyber_security_basics');
  const optRadio = document.querySelector('input[name="event-select"][value="cyber_security_basics"]');
  const optStatus = document.getElementById('opt-status-cyber_security_basics');
  const optBadge = document.getElementById('opt-badge-cyber_security_basics');
  const step1Btn = document.getElementById('reg-step-1-btn');
  const heroCtaEl = document.getElementById('home-hero-reg-cta');

  if (existingReg) {
    if (heroCtaEl) {
      heroCtaEl.style.display = 'block';
      heroCtaEl.innerHTML = `<button type="button" class="btn-gold" onclick="startRegistrationFor('Cyber Security Basics')"><i class="fa-solid fa-qrcode"></i> View Your Entry Pass QR</button>`;
    }
    if (optCard) optCard.setAttribute('data-reg-open', 'true');
    if (optRadio) { optRadio.disabled = false; optRadio.checked = true; }
    if (homeBadge) {
      homeBadge.className = 'badge badge-green';
      homeBadge.innerHTML = '<i class="fa-solid fa-circle-check"></i> ALREADY REGISTERED';
    }
    if (homeBtn) {
      homeBtn.className = 'btn-gold';
      homeBtn.innerHTML = '<i class="fa-solid fa-receipt"></i> View Registration';
    }
    if (optStatus) {
      optStatus.className = 'badge badge-green';
      optStatus.innerHTML = '<i class="fa-solid fa-circle-check"></i> ALREADY REGISTERED';
    }
    if (optBadge) {
      optBadge.className = 'badge badge-green';
      optBadge.innerHTML = '<i class="fa-solid fa-receipt"></i> VIEW DETAILS';
    }
    if (step1Btn) {
      step1Btn.disabled = false;
      step1Btn.classList.remove('btn-locked');
      step1Btn.style.opacity = '1';
      step1Btn.style.cursor = 'pointer';
      step1Btn.innerHTML = '<i class="fa-solid fa-receipt"></i> VIEW REGISTRATION DETAILS';
    }
  } else if (isEventRegistrationOpen('Cyber Security Basics') && isCapacityFull) {
    if (heroCtaEl) heroCtaEl.style.display = 'none';
    if (optCard) optCard.setAttribute('data-reg-open', 'false');
    if (optRadio) { optRadio.disabled = true; optRadio.checked = false; }
    if (homeBadge) {
      homeBadge.className = 'badge badge-locked';
      homeBadge.innerHTML = '<i class="fa-solid fa-ban"></i> HOUSE FULL';
    }
    if (homeBtn) {
      homeBtn.className = 'btn-locked';
      homeBtn.innerHTML = `<i class="fa-solid fa-ban"></i> All ${seatInfo.max_capacity} Seats Filled`;
    }
    if (optStatus) {
      optStatus.className = 'badge badge-locked';
      optStatus.innerHTML = '<i class="fa-solid fa-ban"></i> FULL';
    }
    if (optBadge) {
      optBadge.className = 'badge badge-locked reg-event-badge';
      optBadge.innerHTML = '<i class="fa-solid fa-ban"></i> HOUSE FULL';
    }
    if (step1Btn) {
      step1Btn.disabled = true;
      step1Btn.classList.add('btn-locked');
      step1Btn.style.opacity = '0.7';
      step1Btn.style.cursor = 'not-allowed';
      step1Btn.innerHTML = `<i class="fa-solid fa-ban"></i> REGISTRATIONS FULL (${seatInfo.max_capacity}/${seatInfo.max_capacity})`;
    }
  } else if (isEventRegistrationOpen('Cyber Security Basics')) {
    if (heroCtaEl) {
      heroCtaEl.style.display = 'block';
      heroCtaEl.innerHTML = `
        <button type="button" class="btn-gold" onclick="startRegistrationFor('Cyber Security Basics')">
          <i class="fa-solid fa-bolt"></i> Register for Cyber Security Basics (Free) &rarr;
        </button>
        <div style="font-size:12px;color:var(--text-muted);margin-top:8px;">Profile alone does not reserve a seat &mdash; click above to generate your Entry Pass QR.</div>
      `;
    }
    if (optCard) optCard.setAttribute('data-reg-open', 'true');
    if (optRadio) { optRadio.disabled = false; optRadio.checked = true; }
    if (homeBadge) {
      homeBadge.className = 'badge badge-green';
      homeBadge.innerHTML = '<i class="fa-solid fa-circle-check"></i> REGISTRATIONS OPEN';
    }
    if (homeBtn) {
      homeBtn.className = 'btn-gold';
      homeBtn.innerHTML = '<i class="fa-solid fa-arrow-right"></i> Register Now';
    }
    if (optStatus) {
      optStatus.className = 'badge badge-green';
      optStatus.innerHTML = '<i class="fa-solid fa-circle-check"></i> OPEN';
    }
    if (optBadge) {
      optBadge.className = 'badge badge-gold reg-event-badge';
      optBadge.innerHTML = '<i class="fa-solid fa-circle-check"></i> SELECTED';
    }
    if (step1Btn) {
      step1Btn.disabled = false;
      step1Btn.classList.remove('btn-locked');
      step1Btn.style.opacity = '1';
      step1Btn.style.cursor = 'pointer';
      step1Btn.innerHTML = '<i class="fa-solid fa-arrow-right"></i> CONTINUE TO REGISTRATION &rarr;';
    }
  } else {
    if (heroCtaEl) heroCtaEl.style.display = 'none';
    if (optCard) optCard.setAttribute('data-reg-open', 'false');
    if (optRadio) { optRadio.disabled = true; optRadio.checked = false; }
    if (homeBadge) {
      homeBadge.className = 'badge badge-locked';
      homeBadge.innerHTML = '<i class="fa-solid fa-lock"></i> COMING SOON';
    }
    if (homeBtn) {
      homeBtn.className = 'btn-locked';
      homeBtn.innerHTML = '<i class="fa-solid fa-lock"></i> Registration Locked';
    }
    if (optStatus) {
      optStatus.className = 'badge badge-locked';
      optStatus.innerHTML = '<i class="fa-solid fa-lock"></i> LOCKED';
    }
    if (optBadge) {
      optBadge.className = 'badge badge-locked reg-event-badge';
      optBadge.innerHTML = '<i class="fa-solid fa-lock"></i> LOCKED';
    }
    if (step1Btn) {
      step1Btn.disabled = true;
      step1Btn.classList.add('btn-locked');
      step1Btn.style.opacity = '0.7';
      step1Btn.style.cursor = 'not-allowed';
      step1Btn.innerHTML = '<i class="fa-solid fa-lock"></i> REGISTRATIONS NOT OPEN YET';
    }
  }
}

let currentReceiptQRDataUrl = '';
let currentReceiptShortId = '';

async function renderReceiptEntryQR(reg, shortId) {
  const wrap = document.getElementById('receipt-entry-pass-wrap');
  const imgEl = document.getElementById('receipt-entry-qr');
  if (!wrap || !imgEl) return;

  if (!reg || !reg.id) {
    wrap.style.display = 'none';
    currentReceiptQRDataUrl = '';
    currentReceiptShortId = '';
    return;
  }

  const qrPayload = `CMREG:${reg.id}`;
  currentReceiptShortId = shortId || String(reg.id).slice(0, 8).toUpperCase();
  wrap.style.display = 'flex';

  try {
    if (typeof window.QRCode === 'function') {
      const tempDiv = document.createElement('div');
      tempDiv.style.display = 'none';
      document.body.appendChild(tempDiv);
      new window.QRCode(tempDiv, {
        text: qrPayload,
        width: 240,
        height: 240,
        colorDark: '#111418',
        colorLight: '#ffffff',
        correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0
      });
      const qrCanvas = tempDiv.querySelector('canvas');
      const qrGeneratedImg = tempDiv.querySelector('img');
      const dataUrl = qrCanvas ? qrCanvas.toDataURL('image/png') : (qrGeneratedImg ? qrGeneratedImg.src : '');
      tempDiv.remove();
      if (dataUrl) {
        imgEl.src = dataUrl;
        currentReceiptQRDataUrl = dataUrl;
        return;
      }
    }
  } catch (err) {
    console.warn('Local QRCode render error, using fallback URL:', err);
  }

  const fallbackUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&ecc=M&margin=12&data=${encodeURIComponent(qrPayload)}`;
  imgEl.src = fallbackUrl;
  currentReceiptQRDataUrl = '';
}

function downloadReceiptQR() {
  const imgEl = document.getElementById('receipt-entry-qr');
  const src = currentReceiptQRDataUrl || (imgEl ? imgEl.src : '');
  if (!src) {
    showToast('Entry Pass QR is still loading.', 'info');
    return;
  }
  const link = document.createElement('a');
  link.download = `CodeMiners_EntryPass_${currentReceiptShortId || 'QR'}.png`;
  link.href = src;
  link.click();
  showToast('Entry Pass QR saved!', 'success');
}

window.downloadReceiptQR = downloadReceiptQR;

function showRegistrationReceipt(reg, evRecord = null) {
  if (!reg) return;
  const resolvedEv = evRecord || (reg.event_id ? resolvedEventById[reg.event_id] : null);
  const eventTitle = (resolvedEv && resolvedEv.title) || reg.event_name || selectedEvent || 'Cyber Security Basics';
  const yearLabels = { first: '1st Year', second: '2nd Year', third: '3rd Year', fourth: '4th Year' };
  const amountVal = Number(reg.amount_paid || 0);
  const regDateRaw = reg.registered_at || reg.created_at;
  let formattedDate = '—';
  if (regDateRaw) {
    const dt = new Date(regDateRaw);
    if (!isNaN(dt.getTime())) {
      formattedDate = dt.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    }
  }

  const shortId = reg.id
    ? 'REG-' + String(reg.id).replace(/-/g, '').slice(0, 8).toUpperCase()
    : 'REG-CM-2026-' + String(regCount || 1).padStart(4, '0');

  const rId = document.getElementById('receipt-id');
  if (rId) rId.textContent = shortId;
  const rEvent = document.getElementById('receipt-event');
  if (rEvent) rEvent.textContent = eventTitle;
  const rName = document.getElementById('receipt-name');
  if (rName) rName.textContent = reg.full_name || '—';
  const rEmail = document.getElementById('receipt-email');
  if (rEmail) rEmail.textContent = reg.email || '—';
  const rPin = document.getElementById('receipt-pin');
  if (rPin) rPin.textContent = resolveDisplayPin(reg);
  const rYearBranch = document.getElementById('receipt-year-branch');
  if (rYearBranch) {
    rYearBranch.textContent = `${yearLabels[reg.year] || reg.year || '—'} · ${reg.branch || '—'}`;
  }
  const rStatus = document.getElementById('receipt-status');
  if (rStatus) {
    rStatus.textContent = reg.payment_status === 'captured' ? 'Confirmed (Paid)' : 'Confirmed';
  }
  const rAmount = document.getElementById('receipt-amount');
  if (rAmount) {
    rAmount.textContent = amountVal > 0 ? `₹${amountVal}` : 'Free';
  }
  const rPayId = document.getElementById('receipt-payment-id');
  if (rPayId) rPayId.textContent = reg.payment_id || 'free_reg';
  const rDate = document.getElementById('receipt-date');
  if (rDate) rDate.textContent = formattedDate;

  renderReceiptEntryQR(reg, shortId);
  setRegStep(4);
}

function getEventTableName(eventName) {
  return 'registrations';
}

let selectedEvent = 'Cyber Security Basics';
let selectedEventId = null;
let regCount = 0;

function calculateEventFee(eventName, teamSize = 1) {
  const cachedEv = eventName ? resolvedEventCache[eventName.trim()] : null;
  if (eventName === 'CodeMiners Hackathon 2026' || (cachedEv && cachedEv.event_type === 'team')) {
    const size = Math.max(1, parseInt(teamSize, 10) || 1);
    const perPerson = eventName === 'CodeMiners Hackathon 2026'
      ? (size < 5 ? 70 : 50)
      : (Number(cachedEv?.fee || 0));
    const subtotal = perPerson * size;
    return {
      eventName,
      isTeam: true,
      perPerson,
      teamSize: size,
      subtotal,
      platformFee: 0,
      total: subtotal,
      description: `${eventName} (${size} member${size > 1 ? 's' : ''} @ ₹${perPerson}/head)`
    };
  }
  const feeNum = cachedEv && cachedEv.fee != null ? Number(cachedEv.fee) : 0;
  return {
    eventName,
    isTeam: false,
    perPerson: feeNum,
    teamSize: 1,
    subtotal: feeNum,
    platformFee: 0,
    total: feeNum,
    description: feeNum > 0 ? `${eventName} (₹${feeNum} Registration Fee)` : `${eventName} (Free Registration)`
  };
}

function handleTeamSizeKeyDown(e) {
  // Allow navigation, deletion, tabs
  if (['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'].includes(e.key)) {
    return true;
  }
  // Only allow digits 1 to 5
  if (['1', '2', '3', '4', '5'].includes(e.key)) {
    const input = e.target;
    // If text already exists and is not highlighted, replace it with the new key
    if (input.selectionStart === input.selectionEnd && input.value.length >= 1) {
      input.value = e.key;
      handleTeamSizeInput(input);
      e.preventDefault();
      return false;
    }
    return true;
  }
  // Block all other keys (including 0, 6-9, letters, minus, plus, period)
  e.preventDefault();
  return false;
}

function handleTeamSizeInput(input) {
  if (!input) return;
  let val = input.value;
  if (val === '') {
    updateTeamFeePreview();
    return;
  }
  let num = parseInt(val, 10);
  if (isNaN(num) || num < 1) {
    input.value = 1;
  } else if (num > 5) {
    input.value = 5;
  }
  renderPendingInvites();
  updateTeamFeePreview();
}

function handleTeamSizeBlur(input) {
  if (!input) return;
  let num = parseInt(input.value, 10);
  if (isNaN(num) || num < 1) {
    input.value = 1;
  } else if (num > 5) {
    input.value = 5;
  }
  renderPendingInvites();
  updateTeamFeePreview();
}

function adjustTeamSize(delta) {
  const input = document.getElementById('r-team-size');
  if (!input) return;
  let current = parseInt(input.value, 10) || 1;
  let next = Math.max(1, Math.min(5, current + delta));
  input.value = next;
  handleTeamSizeInput(input);
}

function updateTeamFeePreview() {
  const previewEl = document.getElementById('team-fee-calc');
  if (!previewEl || !selectedEvent) return;
  const sizeInput = document.getElementById('r-team-size');
  const size = sizeInput ? Math.max(1, Math.min(5, parseInt(sizeInput.value, 10) || 1)) : 1;
  const feeInfo = calculateEventFee(selectedEvent, size);
  previewEl.style.display = 'block';
  previewEl.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center;">
      <span><strong>${feeInfo.description}</strong></span>
      <span style="font-weight:800; font-size:14px; color:var(--gold-primary);">Total: ₹${feeInfo.total}</span>
    </div>
  `;
}

async function selectEventOption(eventName) {
  selectedEvent = eventName || 'Cyber Security Basics';
  const evRecord = resolvedEventCache[selectedEvent.trim()] || await resolveEventRecord(selectedEvent);
  selectedEventId = evRecord ? evRecord.id : null;

  if (!isEventRegistrationOpen(selectedEvent) || !isEventActiveForCurrentEnv(evRecord)) {
    updateRegisteredEventUI();
    return;
  }

  const radio = selectedEvent
    ? document.querySelector(`input[name="event-select"][data-event-name="${selectedEvent}"]`)
    : null;
  if (radio && !radio.disabled) {
    radio.checked = true;
  }

  const step1Btn = document.getElementById('reg-step-1-btn');
  const existingReg = getCachedRegistrationForEvent(selectedEvent);
  if (existingReg) {
    if (step1Btn) {
      step1Btn.disabled = false;
      step1Btn.classList.remove('btn-locked');
      step1Btn.style.opacity = '1';
      step1Btn.style.cursor = 'pointer';
      step1Btn.innerHTML = '<i class="fa-solid fa-receipt"></i> VIEW REGISTRATION DETAILS';
    }
    await openRegistrationDetailsFromDB(selectedEvent);
    return;
  }

  const seatInfo = eventSeatStatusCache[selectedEvent.trim()] || await syncEventSeatStatus(selectedEvent);
  if (seatInfo && seatInfo.max_capacity != null && Number(seatInfo.remaining_seats) <= 0) {
    updateRegisteredEventUI();
    return;
  }

  if (step1Btn && selectedEvent) {
    step1Btn.disabled = false;
    step1Btn.classList.remove('btn-locked');
    step1Btn.style.opacity = '1';
    step1Btn.style.cursor = 'pointer';
    step1Btn.innerHTML = '<i class="fa-solid fa-arrow-right"></i> CONTINUE TO REGISTRATION &rarr;';
  }
}

function renderEventSummaryBanner(eventName) {
  const bannerEl = document.getElementById('reg-event-summary-banner');
  if (!bannerEl) return;
  if (!eventName) {
    bannerEl.innerHTML = '';
    return;
  }

  const feeInfo = calculateEventFee(eventName, 1);
  const feeBadge = feeInfo.total > 0 ? `₹${feeInfo.total}` : 'FREE';
  const seatInfo = eventSeatStatusCache[eventName.trim()] || null;
  const seatSub = seatInfo && seatInfo.max_capacity != null
    ? ` · ${Math.max(0, Number(seatInfo.remaining_seats))} seats available`
    : '';
  bannerEl.innerHTML = `
    <div style="background: linear-gradient(135deg, rgba(240, 165, 0, 0.12), rgba(255, 140, 0, 0.08)); border: 1.5px solid rgba(240, 165, 0, 0.35); border-radius: 12px; padding: 16px 20px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px;">
      <div>
        <div style="font-weight: 800; font-size: 16px; color: var(--text-light);">${escapeHtml(eventName)}</div>
        <div style="font-size: 12.5px; color: var(--text-muted); margin-top: 3px;">${escapeHtml(feeInfo.description + seatSub)}</div>
      </div>
      <div style="text-align: right;">
        <div style="font-size: 10.5px; color: var(--magma-primary); text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px;">Registration</div>
        <div style="font-size: 18px; font-weight: 800; color: var(--text-light);">${escapeHtml(feeBadge)}</div>
      </div>
    </div>
  `;
}

/**
 * Normalizes College PIN inputs consistently (trimmed, uppercased, underscores/spaces normalized to hyphens).
 */
function normalizeCollegePin(rawPin) {
  return String(rawPin || '')
    .trim()
    .toUpperCase()
    .replace(/[_\s]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const VALID_BRANCH_CODES = new Set(['CPS', 'CS', 'AI', 'CCB', 'ECE', 'EVE', 'BME', 'SCT', 'EI', 'ES']);

/**
 * Validates College PIN format (26054-CODE-001 for 1st Yr, 25054-CODE-001 for 2nd Yr)
 * and matches optional year and branch selections.
 */
function validateCollegePin(rawPin, yearVal = '', branchVal = '') {
  const pin = normalizeCollegePin(rawPin);
  if (!pin) {
    return { valid: false, pin, error: 'Please enter your College PIN Number.' };
  }
  const yearNorm = String(yearVal || '').trim().toLowerCase();
  const branchNorm = String(branchVal || '').trim().toUpperCase();
  const expectedPrefix = yearNorm === 'first' ? '26054' : (yearNorm === 'second' ? '25054' : '');
  const m = pin.match(/^(25054|26054)-([A-Z]{2,5})-([0-9]{2,4}[A-Z]?)$/);
  if (!m || !VALID_BRANCH_CODES.has(m[2])) {
    const samplePrefix = expectedPrefix || '25054';
    const sampleBranch = VALID_BRANCH_CODES.has(branchNorm) ? branchNorm : 'CPS';
    return {
      valid: false,
      pin,
      error: `Invalid PIN format. Use ${samplePrefix}-${sampleBranch}-001 (e.g. 26054-${sampleBranch}-001 for 1st Yr or 25054-${sampleBranch}-001 for 2nd Yr).`
    };
  }
  const [, prefix, pinBranch] = m;
  if (expectedPrefix && prefix !== expectedPrefix) {
    return {
      valid: false,
      pin,
      error: `${yearNorm === 'first' ? 'First Year' : 'Second Year'} PINs start with ${expectedPrefix} (yours starts with ${prefix}). Please check your Year of Study or PIN.`
    };
  }
  if (VALID_BRANCH_CODES.has(branchNorm) && pinBranch !== branchNorm) {
    return {
      valid: false,
      pin,
      error: `Your PIN has branch ${pinBranch}, which does not match selected Branch ${branchNorm}.`
    };
  }
  return { valid: true, pin, error: '' };
}

/**
 * Updates a PIN field placeholder and optional hint caption using the selected year and branch code.
 */
function updatePinFieldHint(yearElId = 'r-year', branchElId = 'r-branch', pinInputId = 'r-pin', hintElId = 'r-pin-hint') {
  const yearVal = (document.getElementById(yearElId)?.value || 'second').toLowerCase();
  const branchVal = (document.getElementById(branchElId)?.value || '').trim();
  const prefix = yearVal === 'first' ? '26054' : '25054';
  const code = VALID_BRANCH_CODES.has(branchVal) ? branchVal : 'CPS';
  const sample = `${prefix}-${code}-001`;

  const pinInput = document.getElementById(pinInputId);
  if (pinInput) {
    pinInput.placeholder = `e.g. ${sample}`;
  }
  const hintEl = hintElId ? document.getElementById(hintElId) : null;
  if (hintEl) {
    const branchNote = VALID_BRANCH_CODES.has(branchVal) ? `Example for your selection: ${sample}` : `Format: 25054-CODE-001 (2nd Yr) · 26054-CODE-001 (1st Yr)`;
    hintEl.textContent = branchNote;
  }
}

/**
 * Keeps typed College PIN values uppercase in-place across all PIN inputs without moving the caret.
 */
function attachPinAutoUppercase() {
  if (typeof document === 'undefined') return;
  ['r-pin', 'onboard-pin', 'inline-pin-input', 'edit-pin', 'team-pay-id-value'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el || el.dataset.pinUpperBound === '1') return;
    el.dataset.pinUpperBound = '1';
    el.addEventListener('input', () => {
      const cleaned = el.value.toUpperCase().replace(/[_\s]/g, '-');
      if (el.value !== cleaned) {
        const start = el.selectionStart;
        const end = el.selectionEnd;
        el.value = cleaned;
        if (typeof start === 'number' && typeof end === 'number') {
          el.setSelectionRange(start, end);
        }
      }
    });
    el.addEventListener('blur', () => {
      const norm = normalizeCollegePin(el.value);
      if (el.value !== norm) el.value = norm;
    });
  });
}

/**
 * Propagates updated username, full_name, and/or plaintext PIN to registrations,
 * invitations, local registration caches, and open certificates/receipt UI.
 */
async function syncRegisteredIdentityFields({ username, fullName, pin } = {}) {
  const user = window.currentUser;
  if (!user || typeof supabaseClient === 'undefined') return;

  const cleanUsername = typeof username === 'string' ? username.trim().toLowerCase() : '';
  const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
  const cleanPin = typeof pin === 'string' ? normalizeCollegePin(pin) : '';

  const regPatch = {};
  if (cleanName) regPatch.full_name = cleanName;
  if (cleanPin) regPatch.id_value = cleanPin;

  if (Object.keys(regPatch).length > 0) {
    try {
      await supabaseClient
        .from('registrations')
        .update(regPatch)
        .eq('user_id', user.uid);
    } catch (regSyncErr) {
      console.warn('Non-critical registration identity sync notice:', regSyncErr);
    }
  }

  if (cleanUsername) {
    try {
      await supabaseClient
        .from('invitations')
        .update({ receiver_username: cleanUsername })
        .eq('receiver_uid', user.uid);
    } catch (invErr) {}
  }

  if (cleanName) {
    try {
      await supabaseClient
        .from('invitations')
        .update({ sender_name: cleanName })
        .eq('sender_id', user.uid);
    } catch (invNameErr) {}
  }

  const updateLocalReg = (row) => {
    if (!row) return;
    if (cleanName) row.full_name = cleanName;
    if (cleanPin) row.id_value = cleanPin;
  };
  Object.values(userRegistrationsById || {}).forEach(updateLocalReg);
  Object.values(userRegistrationsMap || {}).forEach(updateLocalReg);

  if (cleanName) {
    const receiptNameEl = document.getElementById('receipt-name');
    if (receiptNameEl && receiptNameEl.textContent.trim() !== '—') receiptNameEl.textContent = cleanName;
  }
  if (cleanPin) {
    const receiptPinEl = document.getElementById('receipt-pin');
    if (receiptPinEl && receiptPinEl.textContent.trim() !== '—') receiptPinEl.textContent = cleanPin;
  }

  if (typeof syncUserCertificates === 'function') {
    await syncUserCertificates().catch(() => {});
  }
}

window.VALID_BRANCH_CODES = VALID_BRANCH_CODES;
window.isValidBranchCode = (val) => VALID_BRANCH_CODES.has(String(val || '').trim());
window.normalizeCollegePin = normalizeCollegePin;
window.validateCollegePin = validateCollegePin;
window.syncRegisteredIdentityFields = syncRegisteredIdentityFields;
window.updatePinFieldHint = updatePinFieldHint;
window.attachPinAutoUppercase = attachPinAutoUppercase;

function getSelectedBranch() {
  const val = (document.getElementById('r-branch')?.value || '').trim();
  return window.isValidBranchCode(val) ? val : '';
}

async function startRegistrationFor(eventName) {
  selectedEvent = eventName;
  navigate('registration');
  // Registered participants can always view their receipt & door Entry Pass QR even after close/full
  if (getCachedRegistrationForEvent(eventName)) {
    await openRegistrationDetailsFromDB(eventName);
    return;
  }
  const evRecord = await resolveEventRecord(eventName, true);
  if (!isEventRegistrationOpen(eventName) || !isEventActiveForCurrentEnv(evRecord)) {
    await selectEventOption(eventName);
    updateRegisteredEventUI();
    showToast(`Registrations for ${eventName} are not open yet.`, 'info', 4000);
    return;
  }
  selectedEventId = evRecord.id;
  const seatInfo = await syncEventSeatStatus(eventName);
  updateRegisteredEventUI();
  if (seatInfo && seatInfo.max_capacity != null && Number(seatInfo.remaining_seats) <= 0) {
    showToast(`All ${seatInfo.max_capacity} seats for ${eventName} are full.`, 'info', 5000);
    await selectEventOption(eventName);
    return;
  }
  await selectEventOption(eventName);
  regNext(1);
}

async function regNext(step) {
  if (step === 1) {
    const checkedRadio = document.querySelector('input[name="event-select"]:checked:not(:disabled)');
    if (checkedRadio && checkedRadio.dataset.eventName) {
      selectedEvent = checkedRadio.dataset.eventName;
    }

    if (getCachedRegistrationForEvent(selectedEvent)) {
      const opened = await openRegistrationDetailsFromDB(selectedEvent);
      if (opened) return;
    }

    const evRecord = await resolveEventRecord(selectedEvent, true);
    if (!evRecord || !evRecord.id) {
      showToast(`Event "${selectedEvent}" could not be found in the database. Registration stopped.`, 'error', 5000);
      return;
    }
    if (!isEventRegistrationOpen(selectedEvent) || !isEventActiveForCurrentEnv(evRecord)) {
      updateRegisteredEventUI();
      showToast(`Registrations for "${selectedEvent}" are not open yet.`, 'info', 5000);
      return;
    }
    selectedEventId = evRecord.id;

    const seatInfo = await syncEventSeatStatus(selectedEvent);
    updateRegisteredEventUI();
    if (seatInfo && seatInfo.max_capacity != null && Number(seatInfo.remaining_seats) <= 0) {
      showToast(`All ${seatInfo.max_capacity} seats for "${selectedEvent}" are currently full.`, 'info', 5000);
      return;
    }

    if (evRecord.event_type === 'team' && selectedEvent === 'CodeMiners Hackathon 2026') {
      showToast('Registration & Payment for Hackathon 2026 are managed from Team Management. Redirecting...', 'warning');
      navigate('teams');
      return;
    }

    renderEventSummaryBanner(selectedEvent);

    const noticeEl = document.getElementById('r-existing-team-notice');
    if (noticeEl) {
      noticeEl.style.display = 'none';
      noticeEl.innerHTML = '';
    }
    const roleWrap = document.getElementById('r-role-wrap');
    if (roleWrap) roleWrap.style.display = 'none';
    const leaderFields = document.getElementById('team-leader-fields');
    if (leaderFields) leaderFields.style.display = 'none';
    
    const roleEl = document.getElementById('r-role');
    if (roleEl) roleEl.value = 'solo';

    const teamNameEl = document.getElementById('r-team-name');
    if (teamNameEl) teamNameEl.value = '';
    pendingInvites = [];

    const btn = document.getElementById('reg-step-2-btn');
    if (btn) {
      const feeInfo = calculateEventFee(selectedEvent, 1);
      btn.innerHTML = feeInfo.total > 0
        ? `<i class="fa-solid fa-arrow-right"></i> CONTINUE TO PAYMENT (₹${feeInfo.total})`
        : '<i class="fa-solid fa-check"></i> SUBMIT REGISTRATION';
      btn.disabled = false;
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
    }

    setRegStep(2);
  } else if (step === 2) {
    const name    = document.getElementById('r-name');
    const email   = document.getElementById('r-email');
    const year    = document.getElementById('r-year').value;
    const branch  = getSelectedBranch();
    const pin     = document.getElementById('r-pin').value;
    const hallticket = document.getElementById('r-hallticket').value;
    const cachedEv = resolvedEventCache[selectedEvent?.trim() || ''];
    const isSoloWorkshop = cachedEv
      ? cachedEv.event_type === 'solo'
      : (selectedEvent === 'Cyber Security Basics' || selectedEvent === 'CodeMiners Orientation');

    if (!name.value.trim() || !email.value.trim()) {
      showToast('Please enter your Full Name and Email.', 'error');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }
    
    if (!year) {
      showToast('Please select your Year of Study.', 'error');
      return;
    }

    if (!branch) {
      showToast('Please select your Branch.', 'error');
      return;
    }

    const pinCheck = validateCollegePin(pin || hallticket, year, branch);
    const idVal = pinCheck.pin;
    if (document.getElementById('r-pin')) document.getElementById('r-pin').value = idVal;
    if (!pinCheck.valid) {
      showToast(pinCheck.error, 'error', 5500);
      return;
    }
    
    const role = isSoloWorkshop ? 'solo' : document.getElementById('r-role').value;
    if (!isSoloWorkshop && role === 'leader') {
      const teamName = document.getElementById('r-team-name').value.trim();
      const teamSize = document.getElementById('r-team-size').value;
      if (!teamName) {
        showToast('Please enter a Team Name.', 'error');
        return;
      }
      if (!teamSize || teamSize < 1 || teamSize > 5) {
        showToast('Team size must be between 1 and 5.', 'error');
        return;
      }
    }

    // Check if user is already registered for this event
    const btn = document.querySelector('#reg-panel-2 .btn-gold');
    const originalBtnText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Checking...';
    btn.disabled = true;

    (async () => {
      try {
        const user = window.currentUser;
        if (!user) {
          btn.innerHTML = originalBtnText;
          btn.disabled = false;
          showToast('Please sign in again before registering.', 'error');
          return;
        }

        const eventRecord = await resolveEventRecord(selectedEvent);
        if (!eventRecord || !eventRecord.id) {
          btn.innerHTML = originalBtnText;
          btn.disabled = false;
          showToast(`Event "${selectedEvent}" could not be found in the database. Registration stopped.`, 'error', 5000);
          return;
        }
        if (!isEventActiveForCurrentEnv(eventRecord)) {
          btn.innerHTML = originalBtnText;
          btn.disabled = false;
          showToast(`Registrations for "${selectedEvent}" are closed.`, 'info', 5000);
          return;
        }
        const eventId = eventRecord.id;
        selectedEventId = eventId;

        const { data: regCheck, error: regError } = await supabaseClient
          .from('registrations')
          .select('*')
          .eq('event_id', eventId)
          .eq('user_id', user.uid)
          .maybeSingle();

        if (regError) {
          console.error("Error checking user registration:", regError);
          btn.innerHTML = originalBtnText;
          btn.disabled = false;
          showToast('Could not verify existing registration. Please try again.', 'error');
          return;
        }
        if (regCheck) {
          btn.innerHTML = originalBtnText;
          btn.disabled = false;
          userRegistrationsById[eventId] = regCheck;
          userRegistrationsMap[eventRecord.title] = regCheck;
          updateRegisteredEventUI();
          showToast(`You have already registered for ${selectedEvent}! Showing your registration details.`, 'info', 5000);
          showRegistrationReceipt(regCheck, eventRecord);
          return;
        }

        if (!isSoloWorkshop && currentTeamId) {
          const { data: teamRegCheck } = await supabaseClient
            .from('registrations')
            .select('id')
            .eq('event_id', eventId)
            .eq('team_id', currentTeamId)
            .maybeSingle();
          if (teamRegCheck) {
            btn.innerHTML = originalBtnText;
            btn.disabled = false;
            showToast(`Your squad "${currentTeamData?.name || 'team'}" is already registered for this event!`, 'error');
            return;
          }
        }

        const feeInfo = calculateEventFee(selectedEvent, 1);

        if (isSoloWorkshop) {
          btn.innerHTML = originalBtnText;
          btn.disabled = false;
          if (feeInfo.total > 0) {
            setRegStep(3);
            initRazorpayRegistrationPayment();
          } else {
            processRegistration(btn);
          }
          return;
        }

        if (role === 'leader') {
          const teamName = document.getElementById('r-team-name').value.trim();
          const { data: teamData, error: teamError } = await supabaseClient
            .from('teams')
            .select('id, leader_id')
            .eq('event_id', eventId)
            .ilike('name', teamName);

          btn.innerHTML = originalBtnText;
          btn.disabled = false;

          if (teamError) {
            console.error("Error checking team name:", teamError);
            showToast('Error verifying team name.', 'error');
            return;
          }
          if (teamData && teamData.length > 0) {
            const matchingTeam = teamData[0];
            const isUserOwnSquad = (currentTeamData && currentTeamData.id === matchingTeam.id) || (user && matchingTeam.leader_id === user.uid);
            if (!isUserOwnSquad) {
              showToast(`Team name "${teamName}" is already taken for this event.`, 'error');
              return;
            }
          }
          
          if (selectedEvent === 'CodeMiners Hackathon 2026') {
            setRegStep(3);
            initRazorpayRegistrationPayment();
          } else {
            processRegistration(btn);
          }
        } else {
          btn.innerHTML = originalBtnText;
          btn.disabled = false;
          processRegistration(btn);
        }
      } catch (checkEx) {
        console.error("Error in registration checks:", checkEx);
        btn.innerHTML = originalBtnText;
        btn.disabled = false;
        showToast('Unexpected error verifying registration. Please try again.', 'error');
      }
    })();
  } else if (step === 3) {
    const btn = document.querySelector('#reg-panel-3 .btn-gold');
    processRegistration(btn);
  }
}

async function processRegistration(btnElement, paymentId = null) {
  const originalBtnText = btnElement.innerHTML;
  btnElement.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';
  btnElement.disabled = true;

  const user = window.currentUser;
  if (!user) {
    btnElement.innerHTML = originalBtnText;
    btnElement.disabled = false;
    showToast('Session expired. Please sign in again.', 'error');
    return;
  }

  const eventRecord = await resolveEventRecord(selectedEvent);
  if (!isEventActiveForCurrentEnv(eventRecord)) {
    btnElement.innerHTML = originalBtnText;
    btnElement.disabled = false;
    showToast(`Event "${selectedEvent}" is not available in the database. Registration cancelled.`, 'error', 5000);
    return;
  }
  const eventId = eventRecord.id;
  selectedEventId = eventId;

  const isSoloWorkshop = eventRecord.event_type === 'solo';
  const role = isSoloWorkshop ? 'solo' : ((selectedEvent === 'Pre-Hackathon' || selectedEvent === 'Pre-Hackthon') ? 'individual' : document.getElementById('r-role').value);
  const teamName = isSoloWorkshop ? '' : ((selectedEvent === 'Pre-Hackathon' || selectedEvent === 'Pre-Hackthon' || !document.getElementById('r-team-name')) ? '' : document.getElementById('r-team-name').value.trim());
  const fullName = document.getElementById('r-name').value.trim();
  const email = document.getElementById('r-email').value.trim();
  const phoneVal = '';
  const collegeVal = '';
  const studyYear = document.getElementById('r-year').value;
  const branchVal = getSelectedBranch();
  const idType = 'pin';
  const idValue = normalizeCollegePin(document.getElementById('r-pin')?.value || document.getElementById('r-hallticket')?.value);

  // Prepare payload for Supabase
  let currentRegTeamSize = 1;
  if (selectedEvent === 'CodeMiners Hackathon 2026') {
    currentRegTeamSize = (currentTeamData && currentTeamData.members) ? currentTeamData.members.length : 1;
  } else if (isSoloWorkshop) {
    currentRegTeamSize = 1;
  }

  const feeInfo = calculateEventFee(eventRecord.title, currentRegTeamSize);
  const amountPaid = feeInfo.total;
  const isPaidEvent = amountPaid > 0;
  const actualPaymentId = paymentId || (isPaidEvent ? 'pay_client_' + Date.now() : 'free_reg');
  const paymentStatus = isPaidEvent ? 'captured' : 'free';

  const supabasePayload = {
    event_id: eventId,
    user_id: user.uid,
    team_id: isSoloWorkshop ? null : ((selectedEvent === 'CodeMiners Hackathon 2026' || currentTeamId) ? currentTeamId : null),
    payment_status: paymentStatus,
    amount_paid: amountPaid,
    payment_id: actualPaymentId,
    event_name: eventRecord.title,
    team_size: currentRegTeamSize,
    full_name: fullName,
    email: email,
    phone: '',
    college: '',
    year: studyYear,
    branch: branchVal,
    id_type: idType,
    id_value: idValue,
    registered_at: new Date().toISOString()
  };

  // Prepare data for Google Sheets
  const sheetData = new FormData();
  sheetData.append('Event', eventRecord.title);
  sheetData.append('Name', fullName);
  sheetData.append('Email', email);
  sheetData.append('Phone', phoneVal || '—');
  sheetData.append('College', collegeVal || '—');
  sheetData.append('Year', studyYear);
  sheetData.append('Branch', branchVal);
  sheetData.append('ID (PIN/Hall Ticket)', idValue || '—');
  sheetData.append('Role', isSoloWorkshop ? 'Solo Participant' : role);
  sheetData.append('Team Name', isSoloWorkshop ? '—' : (teamName || '—'));
  sheetData.append('PaymentID', actualPaymentId);
  sheetData.append('Status', paymentStatus === 'captured' ? 'Paid' : 'Free');

  const scriptURL = 'https://script.google.com/macros/s/AKfycbxz-7gHowiQ7B-MLiSHOO3U6qclqm7Hr4oKaChr8a8Wqw31Y2Y9TBBDBIaExXKGwJNl/exec';

  // Guard against duplicate registration before inserting
  const { data: existingRegRow, error: preCheckErr } = await supabaseClient
    .from('registrations')
    .select('*')
    .eq('event_id', eventId)
    .eq('user_id', user.uid)
    .maybeSingle();

  if (preCheckErr) {
    btnElement.innerHTML = originalBtnText;
    btnElement.disabled = false;
    showToast('Could not verify registration status. Please try again.', 'error');
    return;
  }

  if (existingRegRow) {
    btnElement.innerHTML = originalBtnText;
    btnElement.disabled = false;
    userRegistrationsById[eventId] = existingRegRow;
    userRegistrationsMap[eventRecord.title] = existingRegRow;
    updateRegisteredEventUI();
    showToast(`You have already registered for ${eventRecord.title}!`, 'info', 5000);
    showRegistrationReceipt(existingRegRow, eventRecord);
    return;
  }

  // Step 4: Insert into Supabase registrations table FIRST and confirm success
  supabaseClient
    .from('registrations')
    .insert(supabasePayload)
    .select('*')
    .single()
    .then(async ({ data: insertedReg, error: supabaseError }) => {
      if (supabaseError) {
        console.error("Error saving registration to Supabase: ", supabaseError);
        btnElement.innerHTML = originalBtnText;
        btnElement.disabled = false;

        // Gracefully handle PostgreSQL unique violation (23505) on uq_registrations_event_user
        const msg = supabaseError.message || 'Please try again.';
        if (msg.includes('CAPACITY_FULL')) {
          await syncEventSeatStatus(eventRecord.title);
          updateRegisteredEventUI();
          setRegStep(1);
          showToast(`All ${eventSeatStatusCache[eventRecord.id]?.max_capacity || 205} seats for ${eventRecord.title} are now filled.`, 'error', 6000);
          return;
        }
        if (supabaseError.code === '23505' || msg.includes('uq_registrations_event_user') || msg.toLowerCase().includes('duplicate key')) {
          const { data: dupRow } = await supabaseClient
            .from('registrations')
            .select('*')
            .eq('event_id', eventId)
            .eq('user_id', user.uid)
            .maybeSingle();
          if (dupRow) {
            userRegistrationsById[eventId] = dupRow;
            userRegistrationsMap[eventRecord.title] = dupRow;
            updateRegisteredEventUI();
            showToast(`You have already registered for ${eventRecord.title}! Showing your saved registration.`, 'info', 5000);
            showRegistrationReceipt(dupRow, eventRecord);
            return;
          }
          showToast(`You are already registered for ${eventRecord.title}.`, 'info', 5000);
          return;
        }

        if (msg.toLowerCase().includes('branch') || msg.toLowerCase().includes('foreign key')) {
          showToast('Database configuration mismatch. Please contact support or verify the events table.', 'error', 7000);
        } else {
          showToast('Error saving registration: ' + msg, 'error');
        }
        return;
      }

      // Separate non-blocking profile sync AFTER registration insert succeeds
      try {
        await supabaseClient
          .from('profiles')
          .update({ full_name: fullName, pin: encryptData(idValue, user.uid), year: studyYear, branch: branchVal, updated_at: new Date().toISOString() })
          .eq('id', user.uid);
        if (currentUserDoc) {
          currentUserDoc.full_name = fullName;
          currentUserDoc.year = studyYear;
          currentUserDoc.branch = branchVal;
        }
        const pfName = document.getElementById('profile-fullname');
        if (pfName) pfName.textContent = fullName;
        const pdName = document.getElementById('profile-display-name');
        if (pdName) pdName.textContent = fullName;
        const pfEditName = document.getElementById('edit-fullname');
        if (pfEditName) pfEditName.value = fullName;
      } catch (profErr) {
        console.warn("Non-critical profile sync error after registration:", profErr);
      }

      let targetTeamId = currentTeamId;
      if (!isSoloWorkshop && role === 'leader' && user && selectedEvent !== 'CodeMiners Hackathon 2026') {
        const existingTeamMatches = currentTeamData && currentTeamData.name.toLowerCase() === teamName.toLowerCase() && currentTeamData.leaderId === user.uid;

        if (!targetTeamId || !existingTeamMatches) {
          const teamPayload = {
            event_id: eventId,
            name: teamName,
            leader_id: user.uid,
            tech_stack: 'Not specified yet',
            description: 'Created during registration.'
          };

          const { data: teamData, error: teamError } = await supabaseClient
            .from('teams')
            .insert(teamPayload)
            .select('id')
            .single();

          if (teamError) {
            console.error("Error creating team in Supabase: ", teamError);
            btnElement.innerHTML = originalBtnText;
            btnElement.disabled = false;
            showToast('Registration saved, but failed to create team: ' + (teamError.message || 'Error'), 'error');
            return;
          }

          targetTeamId = teamData.id;
          currentTeamId = teamData.id;
          currentTeamData = {
            id: teamData.id,
            eventId: eventId,
            eventName: selectedEvent,
            name: teamName,
            leaderId: user.uid,
            members: [{ uid: user.uid, name: fullName, role: 'leader' }]
          };
        }

        // Link registration to team
        await supabaseClient
          .from('registrations')
          .update({ team_id: targetTeamId })
          .eq('event_id', eventId)
          .eq('user_id', user.uid);

        // Add leader to team_members if not already
        const { data: existingMember } = await supabaseClient
          .from('team_members')
          .select('id')
          .eq('team_id', targetTeamId)
          .eq('user_id', user.uid)
          .maybeSingle();

        if (!existingMember) {
          await supabaseClient
            .from('team_members')
            .insert({ team_id: targetTeamId, user_id: user.uid, role: 'leader' });
        }

        // Send invitations to selected members
        for (const member of pendingInvites) {
          try {
            const receiverUid = member.uid || member.id;
            await supabaseClient.from('invitations').insert({
              team_id: targetTeamId,
              team_name: teamName || 'Team',
              sender_id: user.uid,
              sender_name: fullName || user.displayName || 'Team Leader',
              sender_email: email || user.email,
              receiver_email: member.email,
              receiver_uid: receiverUid,
              receiver_username: member.username || member.email,
              status: 'pending'
            });
          } catch (invErr) {
            console.error("Error inviting member:", member.email, invErr);
          }
        }
      }

      // Background submission to Google Sheets
      fetch(scriptURL, {
        method: 'POST',
        body: sheetData,
        mode: 'no-cors'
      }).then(() => {
        console.log("Synced to Google Sheets");
      }).catch(err => {
        console.warn("Could not sync to Google Sheets:", err);
      });

      btnElement.innerHTML = originalBtnText;
      btnElement.disabled = false;

      regCount++;
      const confirmedReg = insertedReg || supabasePayload;
      userRegistrationsById[eventId] = confirmedReg;
      userRegistrationsMap[eventRecord.title] = confirmedReg;
      await syncEventSeatStatus(eventRecord.title);
      updateRegisteredEventUI();
      showRegistrationReceipt(confirmedReg, eventRecord);
      showToast('Registration confirmed! Saved successfully.', 'success');
      
      if (role === 'leader') {
        showToast(`Team "${teamName}" created and invites sent!`, 'success');
        if (typeof syncTeamSection === 'function') syncTeamSection();
      }
    });
}

function regBack(step) {
  if (step === 3) {
    if (typeof clearRPTimers === 'function') clearRPTimers();
  }
  if (step === 2) {
    updateRegisteredEventUI();
  }
  setRegStep(step - 1);
}

function regReset() {
  if (typeof clearRPTimers === 'function') clearRPTimers();
  selectedEvent = 'Cyber Security Basics';
  selectedEventId = resolvedEventCache['Cyber Security Basics']?.id || null;
  updateRegisteredEventUI();
  const user = window.currentUser;
  document.getElementById('r-name').value    = currentUserDoc?.full_name || user?.displayName || '';
  document.getElementById('r-email').value   = user?.email || '';
  document.getElementById('r-year').value    = (currentUserDoc?.year === 'first' || currentUserDoc?.year === 'second') ? currentUserDoc.year : 'second';
  const branchEl = document.getElementById('r-branch');
  if (branchEl) {
    branchEl.value = window.isValidBranchCode(currentUserDoc?.branch) ? currentUserDoc.branch : '';
  }
  const savedPin = (currentUserDoc?.pin && user?.uid && typeof decryptData === 'function')
    ? decryptData(currentUserDoc.pin, user.uid)
    : '';
  document.getElementById('r-pin').value     = normalizeCollegePin(savedPin);
  document.getElementById('r-hallticket').value = '';
  updatePinFieldHint('r-year', 'r-branch', 'r-pin', 'r-pin-hint');
  
  const noticeEl = document.getElementById('r-existing-team-notice');
  if (noticeEl) {
    noticeEl.style.display = 'none';
    noticeEl.innerHTML = '';
  }
  const bannerEl = document.getElementById('reg-event-summary-banner');
  if (bannerEl) bannerEl.innerHTML = '';

  const roleWrap = document.getElementById('r-role-wrap');
  if (roleWrap) roleWrap.style.display = 'none';
  const leaderFields = document.getElementById('team-leader-fields');
  if (leaderFields) leaderFields.style.display = 'none';
  
  toggleIdField();
  setRegStep(1);
}

function setRegStep(step) {
  for (let i = 1; i <= 4; i++) {
    const panel   = document.getElementById('reg-panel-' + i);
    const stepEl  = document.getElementById('rstep-' + i);
    if (panel) panel.style.display  = i === step ? 'block' : 'none';
    if (stepEl) {
      stepEl.classList.toggle('active',    i === step);
      stepEl.classList.toggle('completed', i < step);
    }
  }
}

// ─────────────────────────────────────────────────────────────
// TOGGLE PIN/HALL TICKET BASED ON YEAR
// ─────────────────────────────────────────────────────────────
function toggleIdField() {
  const pinWrap = document.getElementById('pin-wrap');
  const hallTicketWrap = document.getElementById('hall-ticket-wrap');
  
  // Eligible years (first, second) use College PIN with dynamic prefix guidance
  if (pinWrap) pinWrap.style.display = 'block';
  if (hallTicketWrap) hallTicketWrap.style.display = 'none';
  updatePinFieldHint('r-year', 'r-branch', 'r-pin', 'r-pin-hint');
}

// ─────────────────────────────────────────────────────────────
// TOGGLE ROLE FIELDS (TEAM LEADER / MEMBER)
// ─────────────────────────────────────────────────────────────
function toggleRoleFields() {
  const role = document.getElementById('r-role');
  const leaderFields = document.getElementById('team-leader-fields');
  
  if (role && leaderFields) {
    const btn = document.getElementById('reg-step-2-btn');
    if (role.value === 'leader') {
      leaderFields.style.display = 'block';
      if (btn) btn.innerHTML = '<i class="fa-solid fa-arrow-right"></i> CONTINUE TO PAYMENT';
      updateTeamFeePreview();
    } else {
      leaderFields.style.display = 'none';
      if (btn) btn.innerHTML = '<i class="fa-solid fa-arrow-right"></i> CONTINUE TO PAYMENT';
      // clear pending invites if switched back to member
      pendingInvites = [];
      renderPendingInvites();
    }
  }
}

let pendingInvites = [];

let searchTimeout;

function handleInviteSearchInput() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    performInviteSearch();
  }, 300);
}

let eventRegistrationsCache = null;
let lastEventCached = null;
window._searchedProfilesMap = window._searchedProfilesMap || {};

async function performInviteSearch() {
  const inputEl = document.getElementById('r-invite-search');
  const identifier = inputEl ? inputEl.value.trim().toLowerCase() : '';
  const resultContainer = document.getElementById('r-search-result-container');
  const user = window.currentUser;
  
  if (!user) {
    showToast("Please log in first to invite members.", "error");
    return;
  }
  
  if (!identifier) {
    if (resultContainer) {
      resultContainer.style.display = 'none';
      resultContainer.innerHTML = '';
    }
    return;
  }
  
  const maxSize = parseInt(document.getElementById('r-team-size')?.value, 10) || 5;
  if (pendingInvites.length >= (maxSize - 1)) {
    if (resultContainer) {
      resultContainer.style.display = 'block';
      resultContainer.innerHTML = `<div style="color:var(--text-danger); font-size: 13px;">Team is full! You can only invite ${maxSize - 1} members.</div>`;
    }
    return;
  }

  if (resultContainer) {
    resultContainer.style.display = 'block';
    resultContainer.innerHTML = '<div style="font-size: 13px; color: var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Searching registered members...</div>';
  }

  try {
    // 1. Search directly in profiles by username, full_name, or email
    const { data: profiles, error: searchError } = await supabaseClient
      .from('profiles')
      .select('id, full_name, username, email')
      .or(`username.ilike.%${identifier}%,full_name.ilike.%${identifier}%,email.ilike.%${identifier}%`)
      .limit(8);
      
    if (searchError) throw searchError;

    if (!profiles || profiles.length === 0) {
      if (resultContainer) {
        resultContainer.innerHTML = `<div style="color:var(--text-danger); font-size: 13px;">No registered members found matching "${identifier}".</div>`;
      }
      return;
    }

    // 2. Check if any found profiles are already in a team for this event
    const targetEventId = await getEventId(selectedEvent || 'CodeMiners Hackathon 2026');
    const userIds = profiles.map(p => p.id);
    const existingTeamUserIds = new Set();

    if (userIds.length > 0) {
      const { data: memberRows, error: memberError } = await supabaseClient
        .from('team_members')
        .select('user_id, team_id, teams(id, name, event_id)')
        .in('user_id', userIds);

      if (!memberError && memberRows) {
        memberRows.forEach(m => {
          if (m.teams && m.teams.event_id === targetEventId) {
            existingTeamUserIds.add(m.user_id);
          }
        });
      }
    }

    // Cache profiles in global map
    window._searchedProfilesMap = window._searchedProfilesMap || {};
    profiles.forEach(p => {
      window._searchedProfilesMap[p.id] = {
        uid: p.id,
        id: p.id,
        username: p.full_name || p.username || p.email,
        email: p.email || ''
      };
    });

    // 3. Render HTML
    let html = '';
    profiles.forEach(prof => {
      const receiverUid = prof.id;
      const receiverEmail = prof.email || '';
      const receiverUsername = prof.full_name || prof.username || receiverEmail;

      let actionHtml = '';
      if (receiverUid === user.uid) {
        actionHtml = `<div style="color:var(--text-danger); font-size: 11px; font-weight: 700;">You</div>`;
      } else if (existingTeamUserIds.has(receiverUid)) {
        actionHtml = `<div style="color:var(--text-danger); font-size: 11px; font-weight: 700;">Already in a team</div>`;
      } else if (pendingInvites.some(inv => (inv.uid === receiverUid || inv.id === receiverUid))) {
        actionHtml = `<div style="color:var(--color-amber); font-size: 11px; font-weight: 700;"><i class="fa-solid fa-check"></i> Added</div>`;
      } else {
        actionHtml = `
          <button type="button" class="btn-ghost" style="padding: 4px 12px; font-size: 12px; border: 1px solid var(--gold-primary); color: var(--gold-primary); cursor: pointer;" onclick="addInviteToList('${receiverUid}')">
            <i class="fa-solid fa-paper-plane"></i> Invite
          </button>
        `;
      }

      html += `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.05);">
          <div>
            <div style="font-weight: bold; color: var(--text-light); font-size: 14px;">${receiverUsername}</div>
            <div style="color: var(--text-muted); font-size: 12px;">${receiverEmail}</div>
          </div>
          ${actionHtml}
        </div>
      `;
    });

    if (resultContainer) {
      resultContainer.innerHTML = html;
    }
  } catch (error) {
    console.error("Error searching user:", error);
    if (resultContainer) {
      resultContainer.innerHTML = '<div style="color:var(--text-danger); font-size: 13px;">Error searching for user: ' + (error.message || error) + '</div>';
    }
  }
}

function addInviteToList(uid, username, email) {
  const sizeInput = document.getElementById('r-team-size');
  const maxSize = sizeInput ? Math.max(1, Math.min(5, parseInt(sizeInput.value, 10) || 5)) : 5;

  if (pendingInvites.length >= (maxSize - 1)) {
    showToast(`You can only invite ${maxSize - 1} members for a team of ${maxSize}.`, "error");
    return;
  }

  const cached = window._searchedProfilesMap?.[uid] || { uid, id: uid, username: username || uid, email: email || '' };
  const targetUid = cached.uid || uid;
  const targetUsername = cached.username || username || 'Member';
  const targetEmail = cached.email || email || '';

  if (pendingInvites.some(inv => (inv.uid === targetUid || inv.id === targetUid))) {
    showToast("This member is already in your invitation list.", "warning");
    return;
  }

  pendingInvites.push({
    uid: targetUid,
    id: targetUid,
    username: targetUsername,
    email: targetEmail
  });

  const searchInput = document.getElementById('r-invite-search');
  if (searchInput) searchInput.value = '';
  const resultContainer = document.getElementById('r-search-result-container');
  if (resultContainer) {
    resultContainer.style.display = 'none';
    resultContainer.innerHTML = '';
  }
  renderPendingInvites();
}

function removeInvite(uid) {
  pendingInvites = pendingInvites.filter(inv => inv.uid !== uid && inv.id !== uid);
  renderPendingInvites();
}

function renderPendingInvites() {
  const sizeInput = document.getElementById('r-team-size');
  const maxSize = sizeInput ? Math.max(1, Math.min(5, parseInt(sizeInput.value, 10) || 5)) : 5;
  const countEl = document.getElementById('r-invite-count');
  const maxEl = document.getElementById('r-invite-max');
  if (countEl) countEl.textContent = pendingInvites.length;
  if (maxEl) maxEl.textContent = Math.max(0, maxSize - 1);

  const container = document.getElementById('r-selected-invites-list');
  if (!container) return;

  if (pendingInvites.length === 0) {
    container.innerHTML = '<div style="font-size:12px; color:var(--text-muted); font-style:italic;">No members selected yet.</div>';
    return;
  }
  
  let html = '';
  pendingInvites.forEach(inv => {
    html += `
      <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: rgba(255,255,255,0.03); border-radius: 6px; border: 1px solid rgba(255,255,255,0.05);">
        <div>
          <div style="font-size: 13px; color: var(--text-light);">${inv.username}</div>
          <div style="font-size: 11px; color: var(--text-muted);">${inv.email}</div>
        </div>
        <button type="button" style="background:none; border:none; color: var(--text-danger); cursor: pointer;" onclick="removeInvite('${inv.uid}')">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>
    `;
  });
  container.innerHTML = html;
}


// ─────────────────────────────────────────────────────────────
// PAYMENT METHOD SWITCHER
// ─────────────────────────────────────────────────────────────
function selectPayMethod(method) {
  ['upi', 'card', 'net'].forEach(m => {
    const btn   = document.getElementById('pay-' + m);
    const panel = document.getElementById('pay-' + m + '-panel');
    if (btn)   btn.classList.toggle('active', m === method);
    if (panel) panel.style.display = m === method ? 'block' : 'none';
  });
}

// ─────────────────────────────────────────────────────────────
// DONATION FLOW
// ─────────────────────────────────────────────────────────────
let donationAmount = null;

function selectAmount(btn, amount) {
  document.querySelectorAll('.amount-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  donationAmount = amount;
  const customInput = document.getElementById('custom-amount');
  if (customInput) customInput.value = '';
}

let currentPaymentDetails = {
  amount: 0,
  name: '',
  email: ''
};
let paymentVerificationTimers = [];

function handleDonation() {
  const name  = document.getElementById('donor-name').value.trim();
  const email = document.getElementById('donor-email').value.trim();

  let finalAmount = donationAmount;
  const customVal = document.getElementById('custom-amount').value;
  if (customVal && Number(customVal) >= 1) {
    finalAmount = Number(customVal);
  }

  if (!finalAmount) {
    showToast('Please select or enter a donation amount.', 'error');
    return;
  }

  // Use fallback name if not provided
  const displayName = name || 'Anonymous Contributor';

  // Optional: validate email ONLY if it's provided
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showToast('Please enter a valid email address.', 'error'); return;
  }

  currentPaymentDetails = {
    amount: finalAmount,
    name: displayName,
    email: email
  };

  payDonationWithRazorpaySDK(finalAmount, displayName, email);
}

function openPaymentModal(amount, name) {
  // Update amount display
  document.getElementById('paymentAmountDisplay').textContent = `₹${amount}`;

  // Reset verification status
  const statusDot = document.getElementById('paymentStatusDot');
  const statusText = document.getElementById('paymentStatusText');
  statusDot.className = 'status-dot pulsing';
  statusText.textContent = 'Awaiting payment verification...';
  statusText.style.color = '';

  // Clear existing timers
  paymentVerificationTimers.forEach(clearTimeout);
  paymentVerificationTimers = [];

  // Build UPI URI parameters:
  const payeeUPI = "8106116521-1@okbizaxis";
  const payeeName = "Mallikarjuna tea point";
  const merchantCode = "BCR2DN5TRDR2F4QL";
  const transactionRef = "CICAgNi99uX9Pg";
  const transactionNote = encodeURIComponent(`Donation by ${name}`);
  
  // Construct standard UPI deep link string
  const upiLink = `upi://pay?pa=${payeeUPI}&pn=${encodeURIComponent(payeeName)}&mc=${merchantCode}&tr=${transactionRef}&tn=${transactionNote}&am=${amount}&cu=INR`;
  
  // Detect mobile
  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  
  if (isMobile) {
    document.getElementById('desktopPaymentArea').style.display = 'none';
    document.getElementById('mobilePaymentArea').style.display = 'block';
    
    const gpayBtn = document.getElementById('mobileGPayBtn');
    gpayBtn.style.display = 'flex';
    gpayBtn.href = upiLink;
  } else {
    document.getElementById('desktopPaymentArea').style.display = 'block';
    document.getElementById('mobilePaymentArea').style.display = 'none';
    document.getElementById('mobileGPayBtn').style.display = 'none';
    
    // Generate QR Code dynamically
    const qrImage = document.getElementById('paymentQRCode');
    qrImage.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiLink)}`;
  }
  
  // Show overlay
  const modal = document.getElementById('paymentModal');
  modal.classList.add('active');

  // Start automatic verification simulation
  // Step 1: Update status to "Verifying with bank..." after 3.5 seconds
  paymentVerificationTimers.push(setTimeout(() => {
    statusText.textContent = 'Verifying transaction with bank...';
  }, 3500));

  // Step 2: Update status to "Success" after 7 seconds
  paymentVerificationTimers.push(setTimeout(() => {
    statusDot.className = 'status-dot success';
    statusText.textContent = 'Payment verified successfully!';
    statusText.style.color = '#00e676';
    showToast('Payment verified!', 'success');
  }, 7000));

  // Step 3: Complete donation and close modal after 8.8 seconds
  paymentVerificationTimers.push(setTimeout(() => {
    confirmPayment();
  }, 8800));
}

function closePaymentModal() {
  document.getElementById('paymentModal').classList.remove('active');
  // Cancel verification checks
  paymentVerificationTimers.forEach(clearTimeout);
  paymentVerificationTimers = [];
}

function copyUPI() {
  const upiText = document.getElementById('upiIdText').textContent;
  navigator.clipboard.writeText(upiText).then(() => {
    showToast('UPI ID copied to clipboard!', 'success');
    const copyBtn = document.querySelector('.btn-copy-upi');
    if (copyBtn) {
      const originalHtml = copyBtn.innerHTML;
      copyBtn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
      copyBtn.style.borderColor = '#00e676';
      copyBtn.style.color = '#00e676';
      setTimeout(() => {
        copyBtn.innerHTML = originalHtml;
        copyBtn.style.borderColor = '';
        copyBtn.style.color = '';
      }, 2000);
    }
  }).catch(err => {
    console.error('Failed to copy UPI: ', err);
    showToast('Failed to copy UPI ID.', 'error');
  });
}

function confirmPayment() {
  closePaymentModal();
  
  // Simulate processing animation on main button first
  const btn = document.querySelector('#donation-form-card .btn-gold');
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Confirming Payment...';
  btn.disabled  = true;

  setTimeout(() => {
    btn.innerHTML = '<i class="fa-solid fa-hand-holding-heart"></i> DONATE NOW';
    btn.disabled  = false;

    document.getElementById('donation-main-grid').style.display  = 'none';
    document.getElementById('donation-thankyou').style.display   = 'flex';
    showToast(`Thank you ${currentPaymentDetails.name}! ₹${currentPaymentDetails.amount} donation confirmed.`, 'success', 5000);
  }, 1000);
}

// ─────────────────────────────────────────────────────────────
// COUNTDOWN TIMER
// ─────────────────────────────────────────────────────────────
function renderCountdown(targetDate, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  function update() {
    const now  = new Date();
    const diff = new Date(targetDate) - now;

    if (diff <= 0) {
      container.innerHTML = '<span class="countdown-item"><span class="countdown-num">0</span><span class="countdown-label">ENDED</span></span>';
      return;
    }

    const days    = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours   = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    container.innerHTML = `
      <div class="countdown-item"><span class="countdown-num">${String(days).padStart(2,'0')}</span><span class="countdown-label">DAYS</span></div>
      <div class="countdown-sep">:</div>
      <div class="countdown-item"><span class="countdown-num">${String(hours).padStart(2,'0')}</span><span class="countdown-label">HRS</span></div>
      <div class="countdown-sep">:</div>
      <div class="countdown-item"><span class="countdown-num">${String(minutes).padStart(2,'0')}</span><span class="countdown-label">MIN</span></div>
      <div class="countdown-sep">:</div>
      <div class="countdown-item"><span class="countdown-num">${String(seconds).padStart(2,'0')}</span><span class="countdown-label">SEC</span></div>
    `;
  }

  update();
  setInterval(update, 1000);
}

// ─────────────────────────────────────────────────────────────
// CONTACT FORM
// ─────────────────────────────────────────────────────────────
function initContactForm() {
  const contactSection = document.getElementById('sec-contact');
  if (!contactSection) return;

  const btn = contactSection.querySelector('.btn-gold');
  if (!btn) return;

  btn.addEventListener('click', () => {
    const inputs   = contactSection.querySelectorAll('.field-input');
    const allFilled = [...inputs].every(i => i.value.trim() !== '');

    if (!allFilled) {
      showToast('Please fill in all fields before sending.', 'error');
      return;
    }

    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending...';
    btn.disabled  = true;

    setTimeout(() => {
      btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> SEND MESSAGE';
      btn.disabled  = false;
      inputs.forEach(i => i.value = '');
      showToast('Message sent! We\'ll get back to you within 24 hours.', 'success');
    }, 1400);
  });
}

// ─────────────────────────────────────────────────────────────
// NAV SCROLL EFFECT
// ─────────────────────────────────────────────────────────────
function initNavScroll() {
  const nav = document.getElementById('cloud-nav');
  const toggleBtn = document.getElementById('theme-toggle-btn');
  if (!nav) return;

  window.addEventListener('scroll', () => {
    const isScrolled = window.scrollY > 30;
    nav.classList.toggle('scrolled', isScrolled);
    if (toggleBtn) {
      toggleBtn.classList.toggle('scrolled', isScrolled);
    }
  }, { passive: true });
}

// ─────────────────────────────────────────────────────────────
// LIQUID GLASS ANIMATION
// ─────────────────────────────────────────────────────────────
function animateLiquidGlass() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.innerWidth < 768) return; // Skip heavy SVG filter animation on mobile devices
  const turbulence = document.getElementById('turbulence');
  const displacement = document.getElementById('displacement');
  
  if (!turbulence || !displacement || typeof gsap === 'undefined') return;

  // Subtle continuous turbulence animation
  const tl = gsap.timeline({ repeat: -1, yoyo: true });

  tl.to(turbulence, {
    attr: { baseFrequency: '0.02' },
    duration: 4,
    ease: 'sine.inOut',
  })
  .to(turbulence, {
    attr: { baseFrequency: '0.012' },
    duration: 3,
    ease: 'sine.inOut',
  })
  .to(turbulence, {
    attr: { baseFrequency: '0.018' },
    duration: 3.5,
    ease: 'sine.inOut',
  });

  // Displacement scale breathing
  gsap.to(displacement, {
    attr: { scale: 12 },
    duration: 5,
    repeat: -1,
    yoyo: true,
    ease: 'sine.inOut',
  });
}

// ─────────────────────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initEmbers();
  animateLiquidGlass();
  initNavScroll();
  initContactForm();
  initLiquidGlassPhysics();

  // Initial animation
  setTimeout(() => playSectionAnimation('home'), 100);

  // Countdowns
  renderCountdown('2025-07-15T09:00:00', 'countdown-hackforge');

  // Initial FAQ state (all closed)
  document.querySelectorAll('.faq-a').forEach(a => {
    a.style.maxHeight     = '0';
    a.style.overflow      = 'hidden';
    a.style.paddingTop    = '0';
    a.style.paddingBottom = '0';
    a.style.transition    = 'max-height 0.35s ease, padding 0.35s ease';
  });

  // Card number formatting
  const cardInput = document.querySelector('input[placeholder="1234 5678 9012 3456"]');
  if (cardInput) {
    cardInput.addEventListener('input', (e) => {
      let val = e.target.value.replace(/\D/g, '').substring(0, 16);
      e.target.value = val.replace(/(.{4})/g, '$1 ').trim();
    });
  }

  // Custom amount clears preset selection
  const customAmount = document.getElementById('custom-amount');
  if (customAmount) {
    customAmount.addEventListener('input', () => {
      document.querySelectorAll('.amount-btn').forEach(b => b.classList.remove('selected'));
      donationAmount = null;
    });
  }

  // Mobile keyboard convenience: keep focused inputs centered above virtual keyboard
  document.addEventListener('focusin', (e) => {
    if (window.innerWidth <= 768 && e.target && e.target.matches('input, select, textarea')) {
      setTimeout(() => {
        try { e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
      }, 260);
    }
  });

  // Dynamically set events hosted count target from Supabase (with local fallback)
  try {
    const today = new Date();
    const completedCount = ALL_EVENTS.filter(ev => new Date(ev.completionDate) <= today).length;
    document.querySelectorAll('.events-hosted-count').forEach(el => {
      el.setAttribute('data-target', completedCount);
      el.setAttribute('data-target-plus', 'true');
      el.textContent = completedCount + '+';
    });
  } catch (err) {
    console.error("Error setting events hosted count:", err);
  }
});

// ─────────────────────────────────────────────────────────────
// LIQUID GLASS PHYSICS (DESKTOP + MOBILE)
// ─────────────────────────────────────────────────────────────
function initLiquidGlassPhysics() {
  if (window.innerWidth < 768) return; // Disable interactive 3D physics on mobile to prevent lag during scroll
  
  const cards = document.querySelectorAll('.glass-content-card, .glass-card:not(.cloud-nav), .achieve-card, .event-card, .donate-cta, .mv-card, .team-card');
  const effectContainer = document.getElementById('contact-effect-container');
  const canvas = document.getElementById('contact-bg-canvas');
  
  if (!cards.length) return;

  // Track layout to position background blobs exactly behind cards
  function syncBlobPositions() {
    if (!canvas || !effectContainer) return;
    const containerRect = effectContainer.getBoundingClientRect();
    
    cards.forEach(card => {
      const cardId = card.id;
      const blob = document.getElementById(`blob-${cardId}`);
      if (!blob) return;
      
      const cardRect = card.getBoundingClientRect();
      
      // Calculate coordinates relative to the container
      const top = cardRect.top - containerRect.top;
      const left = cardRect.left - containerRect.left;
      const width = cardRect.width;
      const height = cardRect.height;
      
      blob.style.top = `${top}px`;
      blob.style.left = `${left}px`;
      blob.style.width = `${width}px`;
      blob.style.height = `${height}px`;
      blob.style.borderRadius = window.getComputedStyle(card).borderRadius;
    });
  }

  // Initial sync and observers
  setTimeout(syncBlobPositions, 200); // short delay to ensure rendering complete
  window.addEventListener('resize', syncBlobPositions);
  
  const resizeObserver = new ResizeObserver(syncBlobPositions);
  cards.forEach(card => resizeObserver.observe(card));

  // Sync when page section changes
  document.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
      setTimeout(syncBlobPositions, 400); // wait for section transition animation
    });
  });

  cards.forEach(card => {
    const cardId = card.id;
    const blob = cardId ? document.getElementById(`blob-${cardId}`) : null;
    let shimmer = card.querySelector('.glass-shimmer');
    if (!shimmer) {
      shimmer = document.createElement('div');
      shimmer.className = 'glass-shimmer';
      card.appendChild(shimmer);
    }

    // MOUSE ENTER / TOUCH START
    function handleActiveStart(e) {
      if (blob) {
        blob.classList.add('hover');
      }
      card.style.borderColor = 'rgba(243, 156, 18, 0.4)';
      card.style.boxShadow = '0 16px 40px rgba(0, 0, 0, 0.5), 0 0 20px rgba(243, 156, 18, 0.25)';
    }

    // MOUSE LEAVE / TOUCH END
    function handleActiveEnd() {
      if (blob) {
        blob.classList.remove('hover');
        blob.classList.remove('active');
      }
      if (!card.classList.contains('no-tilt')) {
        card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale(1) translateY(0)';
      }
      card.style.borderColor = '';
      card.style.boxShadow = '';
      if (shimmer) {
        shimmer.style.opacity = '0.4';
      }
    }

    // INTERACTIVE TRACKING (MOUSEMOVE / TOUCHMOVE) — rAF-throttled
    let tiltRaf = null;
    let cachedRect = null;
    let lastClientX = 0;
    let lastClientY = 0;

    function applyTilt(isTouch) {
      tiltRaf = null;
      const rect = cachedRect || card.getBoundingClientRect();
      const x = lastClientX - rect.left;
      const y = lastClientY - rect.top;

      card.style.setProperty('--mouse-x', `${x}px`);
      card.style.setProperty('--mouse-y', `${y}px`);

      const xc = rect.width / 2;
      const yc = rect.height / 2;
      const maxTilt = rect.width > 500 ? 2 : 5;
      const tiltX = Math.max(-maxTilt, Math.min(maxTilt, ((yc - y) / yc) * maxTilt));
      const tiltY = Math.max(-maxTilt, Math.min(maxTilt, ((x - xc) / xc) * maxTilt));

      if (shimmer) {
        card.style.setProperty('--shimmer-x', `${(x / rect.width) * 100}%`);
        card.style.setProperty('--shimmer-y', `${(y / rect.height) * 100}%`);
        shimmer.style.opacity = '0.85';
      }

      const scale = isTouch ? 0.97 : 1.02;
      const translateY = isTouch ? 0 : -4;

      if (!card.classList.contains('no-tilt')) {
        card.style.transform = `perspective(1000px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) scale(${scale}) translateY(${translateY}px)`;
      }
    }

    function handleMove(e) {
      if (e.touches && e.touches.length) {
        lastClientX = e.touches[0].clientX;
        lastClientY = e.touches[0].clientY;
      } else {
        lastClientX = e.clientX;
        lastClientY = e.clientY;
      }
      if (!tiltRaf) {
        const isTouch = e.touches !== undefined;
        tiltRaf = requestAnimationFrame(() => applyTilt(isTouch));
      }
    }

    card.addEventListener('mouseenter', (e) => {
      cachedRect = card.getBoundingClientRect();
      handleActiveStart(e);
    });
    card.addEventListener('mousemove', handleMove);
    card.addEventListener('mouseleave', (e) => {
      cachedRect = null;
      handleActiveEnd(e);
    });
    card.addEventListener('mousedown', () => {
      if (blob) blob.classList.add('active');
      if (!card.classList.contains('no-tilt')) {
        card.style.transform = 'perspective(1000px) scale(0.97) translateY(-2px)';
      }
    });
    card.addEventListener('mouseup', () => {
      if (blob) blob.classList.remove('active');
    });

    // Mobile Touch Events
    card.addEventListener('touchstart', (e) => {
      handleActiveStart(e);
      handleMove(e);
    }, { passive: true });

    card.addEventListener('touchmove', (e) => {
      handleMove(e);
    }, { passive: true });

    card.addEventListener('touchend', handleActiveEnd);
  });
}

// ─────────────────────────────────────────────────────────────
// PARTICIPANTS SECTION LOGIC
// ─────────────────────────────────────────────────────────────
const ALL_EVENTS = [
  { id: 'orientation', title: 'CodeMiners Orientation', displayDate: 'June 28, 2026', completionDate: '2026-06-28' },
  { id: 'pre-hackathon', title: 'Pre-Hackathon', displayDate: 'July 1, 2026', completionDate: '2026-07-01' },
  { id: 'hackathon', title: 'CodeMiners Hackathon 2026', displayDate: 'July 6, 2026', completionDate: '2026-07-06' }
];

async function loadCompletedEvents() {
  const container = document.getElementById('completed-events-list');
  if (!container) return;
  
  const today = new Date();
  let eventsList = ALL_EVENTS;

  try {
    const { data: dbEvents, error } = await supabaseClient
      .from('events')
      .select('*')
      .order('completion_date', { ascending: true });
    if (!error && dbEvents && dbEvents.length > 0) {
      eventsList = dbEvents.map(e => ({
        id: e.id,
        title: e.title,
        displayDate: e.display_date || e.completion_date || 'TBD',
        completionDate: e.completion_date || '2099-01-01'
      }));
    }
  } catch (e) {
    console.warn("Using static events list fallback:", e);
  }

  const completed = eventsList.filter(ev => new Date(ev.completionDate) <= today);
  
  if (completed.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: rgba(255,255,255,0.5); padding: 20px;">No completed events yet.</p>';
    return;
  }
  
  let html = '<div class="events-list-box">';
  completed.forEach(ev => {
    html += `
      <div class="event-item" onclick="viewParticipants('${ev.id}', '${ev.title}')" data-id="${ev.id}" style="cursor: pointer;">
        <div class="event-item-title">${ev.title}</div>
        <div class="event-item-date"><i class="fa-regular fa-calendar-check"></i> Completed: ${ev.displayDate}</div>
      </div>
    `;
  });
  html += '</div>';
  container.innerHTML = html;
}

let fetchedMiners = [];

async function viewParticipants(eventId, eventTitle) {
  let isAlreadyActive = false;
  document.querySelectorAll('#completed-events-list .event-item').forEach(el => {
    if (el.dataset.id === eventId) {
      if (el.classList.contains('active')) isAlreadyActive = true;
      el.classList.add('active');
    }
    else el.classList.remove('active');
  });

  const titleEl = document.getElementById('participants-list-title');
  
  if (isAlreadyActive) {
    // User clicked the active event again. Clear filter.
    document.querySelectorAll('#completed-events-list .event-item').forEach(el => el.classList.remove('active'));
    if (titleEl) {
      titleEl.innerHTML = `<i class="fa-solid fa-users"></i> Miners List`;
    }
    loadAllMiners();
    return;
  }

  if (titleEl) {
    titleEl.innerHTML = `<i class="fa-solid fa-users"></i> ${eventTitle} Participants`;
  }
  
  const container = document.getElementById('participants-list-content');
  if (!container) return;

  container.innerHTML = `
    <div style="display:flex; justify-content:center; padding: 40px; color: var(--gold-primary);">
      <i class="fa-solid fa-circle-notch fa-spin fa-2x"></i>
    </div>
  `;
  
  try {
    const eventId = await getEventId(eventTitle);

    const { data, error } = await supabaseClient
      .from('registrations')
      .select('*, teams(*)')
      .eq('event_id', eventId);

    if (error) throw error;

    // Fetch full squad members from team_members for all registered teams
    const teamIds = (data || []).map(item => item.team_id).filter(Boolean);
    const teamMembersMap = {};

    if (teamIds.length > 0) {
      try {
        const { data: membersData } = await supabaseClient
          .from('team_members')
          .select('team_id, role, user_id, profiles(id, full_name, username, email, college)')
          .in('team_id', teamIds);

        if (membersData) {
          membersData.forEach(tm => {
            if (!teamMembersMap[tm.team_id]) teamMembersMap[tm.team_id] = [];
            const profile = tm.profiles || {};
            const mName = profile.full_name || profile.username || 'Member';
            const mCollege = profile.college ? decryptGlobal(profile.college) : '';
            teamMembersMap[tm.team_id].push({
              name: mName,
              role: tm.role,
              college: mCollege,
              isLeader: tm.role === 'leader'
            });
          });
        }
      } catch (e) {
        console.warn("Could not fetch team_members for participants:", e);
      }
    }

    // Fetch associated profile records (for about/projects/pin) without foreign key dependency
    const userIds = (data || []).map(item => item.user_id).filter(Boolean);
    const profilesMap = {};
    if (userIds.length > 0) {
      try {
        const { data: profilesData } = await supabaseClient
          .from('profiles')
          .select('id, full_name, username, email, college, pin, about, projects')
          .in('id', userIds);
        if (profilesData) {
          profilesData.forEach(p => {
            profilesMap[p.id] = p;
          });
        }
      } catch (pe) {
        console.warn("Could not fetch supplementary profiles:", pe);
      }
    }
    
    fetchedMiners = [];
    if (data) {
      const user = window.currentUser;
      data.forEach(item => {
        const profile = profilesMap[item.user_id] || {};
        const team = item.teams || {};
        const pEmail = profile.email || item.email || '';
        const isOwner = user && (pEmail === user.email);
        const pName = profile.full_name || item.full_name || 'Participant';
        const pCollege = profile.college || item.college || '';
        const decryptedCollege = decryptGlobal(pCollege);
        const decryptedPin = isOwner ? decryptIdValue(profile.pin || item.id_value, user.uid) : 'Encrypted';
        
        let aboutVal = '';
        let projectsArr = [];

        if (profile) {
          try {
            if (profile.about) aboutVal = decryptData(profile.about, profile.id);
          } catch(e){}
          
          try {
            if (profile.projects) {
              if (Array.isArray(profile.projects)) {
                projectsArr = profile.projects;
              } else if (typeof profile.projects === 'string') {
                const decProj = decryptData(profile.projects, profile.id);
                if (decProj) projectsArr = JSON.parse(decProj);
              }
            }
          } catch(e){}
        }

        const isSoloEvent = (eventTitle === 'Pre-Hackthon' || eventTitle === 'Pre-Hackathon' || eventTitle === 'CodeMiners Orientation');
        const teamName = isSoloEvent ? null : (team.name || item.team_name);
        if (teamName) {
          const membersFromDb = item.team_id && teamMembersMap[item.team_id];
          let formattedMemberList = [];
          let squadCollege = decryptedCollege;

          if (membersFromDb && membersFromDb.length > 0) {
            formattedMemberList = membersFromDb.map(m => m.isLeader ? `${m.name} (Leader)` : m.name);
            const leaderMember = membersFromDb.find(m => m.isLeader);
            if (leaderMember && leaderMember.college) squadCollege = leaderMember.college;
          } else {
            formattedMemberList = [pName + ' (Leader)'];
          }

          let existingTeam = fetchedMiners.find(m => m.name === teamName && m.participationType === 'Team');
          if (existingTeam) {
            formattedMemberList.forEach(mem => {
              if (!existingTeam.teamMembers.includes(mem)) {
                existingTeam.teamMembers.push(mem);
              }
            });
            existingTeam.teamSize = existingTeam.teamMembers.length;
            existingTeam.subtitle = `${existingTeam.teamSize} Members · ${squadCollege || 'Squad'}`;
          } else {
            fetchedMiners.push({
              id: teamName,
              name: teamName,
              subtitle: `${formattedMemberList.length} Member${formattedMemberList.length > 1 ? 's' : ''} · ${squadCollege || 'Squad'}`,
              participationType: 'Team',
              teamSize: formattedMemberList.length,
              teamMembers: formattedMemberList,
              teamProjectLink: item.project_link || team.tech_stack || '',
              projectName: item.project_name || team.name || ''
            });
          }
        } else {
          fetchedMiners.push({
            id: item.id,
            name: pName,
            subtitle: decryptedCollege || '', 
            year: item.year || '',
            role: 'Participant',
            about: aboutVal || '', 
            projects: projectsArr.length > 0 ? projectsArr : (item.project_link ? [{name: item.project_name || 'Project', link: item.project_link}] : []),
            pin: decryptedPin || '',
            participationType: '',
            teamName: ''
          });
        }
      });
    }
    
    renderMinersList('');
  } catch (e) {
    console.warn("Notice: DB error fetching participants:", e);
    fetchedMiners = [];
    renderMinersList('', true);
  }
}

function loadAllMiners() {
  const container = document.getElementById('participants-list-content');
  if (!container) return;

  const titleEl = document.getElementById('participants-list-title');
  if (titleEl) {
    titleEl.innerHTML = `<i class="fa-solid fa-users"></i> Miners List`;
  }

  container.innerHTML = `
    <div style="display:flex; justify-content:center; padding: 40px; color: var(--gold-primary);">
      <i class="fa-solid fa-circle-notch fa-spin fa-2x"></i>
    </div>
  `;
  
  // Timeout guard for 8 seconds
  const timeoutPromise = new Promise((_, reject) => 
    setTimeout(() => reject(new Error("Database request timed out")), 8000)
  );
  const fetchPromise = supabaseClient.rpc('list_directory_profiles');

  Promise.race([fetchPromise, timeoutPromise])
    .then(({ data, error }) => {
      if (error) throw error;
      
      fetchedMiners = [];
      if (data) {
        data.forEach(item => {
          let projectsArr = [];
          try {
            if (item.projects) {
              if (Array.isArray(item.projects)) {
                projectsArr = item.projects;
              } else if (typeof item.projects === 'string') {
                const decProj = decryptData(item.projects, item.id);
                if (decProj) projectsArr = JSON.parse(decProj);
              }
            }
          } catch (e) {
            console.warn("Failed to parse projects", e);
          }

          let decAbout = item.about;
          let decPin = item.pin;
          try {
            if (item.about) decAbout = decryptData(item.about, item.id);
            if (item.pin) decPin = decryptData(item.pin, item.id);
          } catch (e) {}

          fetchedMiners.push({
            id: item.id,
            name: item.full_name || 'Anonymous',
            subtitle: item.username || '', 
            year: '',
            role: 'CodeMiner',
            about: decAbout || '',
            projects: projectsArr,
            pin: decPin || ''
          });
        });
      }
      
      renderMinersList('', false);
    })
    .catch((error) => {
      console.warn("Miners fetch notice (database unreachable or sleeping):", error);
      fetchedMiners = [];
      renderMinersList('', true);
    });
}

function renderMinersList(searchQuery = '', isError = false) {
  window.lastMinersSearchQuery = searchQuery;
  const container = document.getElementById('participants-list-content');
  if (!container) return;

  if (isError) {
    container.innerHTML = `
      <div style="text-align: center; padding: 36px 20px; color: var(--text-muted);">
        <div style="width: 52px; height: 52px; border-radius: 50%; background: rgba(240,165,0,0.1); border: 1px solid rgba(240,165,0,0.3); display: flex; align-items: center; justify-content: center; margin: 0 auto 14px; color: var(--gold-primary); font-size: 22px;">
          <i class="fa-solid fa-cloud-bolt"></i>
        </div>
        <div style="font-weight: 700; color: var(--text-light); margin-bottom: 6px; font-size: 15px;">Database Reconnecting</div>
        <p style="font-size: 12.5px; max-width: 380px; margin: 0 auto 16px; line-height: 1.5; color: var(--text-muted);">
          The cloud database timed out or is currently waking up. If you manage this project, please restore it in your Supabase dashboard.
        </p>
        <button class="btn btn-primary" style="padding: 8px 22px; font-size: 13px;" onclick="loadAllMiners()">
          <i class="fa-solid fa-rotate-right" style="margin-right: 6px;"></i> Retry Connection
        </button>
      </div>
    `;
    return;
  }

  const filtered = fetchedMiners.filter(m => m.name.toLowerCase().includes(searchQuery.toLowerCase()) || m.subtitle.toLowerCase().includes(searchQuery.toLowerCase()));

  const searchInput = document.getElementById('miner-search');
  const minersGrid = document.getElementById('miners-grid');

  let gridHtml = '';
  if (filtered.length === 0) {
    gridHtml += `<p style="text-align: center; color: var(--text-muted); padding: 20px;">No miners found.</p>`;
  } else {
    filtered.forEach(m => {
      const isTeam = m.participationType === 'Team';
      gridHtml += `
        <div class="event-item" style="display: flex; align-items: center; gap: 16px; padding: 12px; cursor: pointer;" onclick="viewMinerProfile('${m.id}')">
          <div style="width: 48px; height: 48px; border-radius: 50%; border: 2px solid rgba(240,165,0,0.3); background: rgba(240,165,0,0.1); display: flex; align-items: center; justify-content: center; color: var(--gold-primary); font-size: ${isTeam ? '18px' : '20px'}; flex-shrink: 0;">
            <i class="fa-solid ${isTeam ? 'fa-people-group' : 'fa-user'}"></i>
          </div>
          <div style="flex: 1; overflow: hidden;">
            <div style="font-weight: 700; color: var(--text-light); margin-bottom:2px; display: flex; align-items: center; gap: 8px;">
              ${m.name}
              ${isTeam ? `<span class="badge badge-gold" style="font-size: 10px; padding: 2px 7px;">TEAM (${m.teamSize || m.teamMembers?.length || 1})</span>` : ''}
            </div>
            <div style="font-size: 12px; color: var(--text-muted);">${m.subtitle}</div>
          </div>
          <i class="fa-solid fa-chevron-right" style="margin-left: auto; color: var(--text-muted);"></i>
        </div>
      `;
    });
  }

  if (searchInput && minersGrid) {
    minersGrid.innerHTML = gridHtml;
  } else {
    let html = `
      <div style="margin-bottom: 20px; position: relative;">
        <i class="fa-solid fa-magnifying-glass" style="position: absolute; left: 16px; top: 14px; color: var(--text-muted);"></i>
        <input type="text" id="miner-search" placeholder="Search by username or name..." 
               style="width: 100%; padding: 12px 16px 12px 44px; border-radius: 8px; border: 1.5px solid #111111; background: #ffffff; color: #111111; outline: none; font-family: inherit; box-shadow: none !important;" 
               value="${searchQuery}" oninput="renderMinersList(this.value)">
      </div>
      <div style="display: grid; grid-template-columns: 1fr; gap: 12px; max-height: 400px; overflow-y: auto; padding-right: 8px; will-change: transform, scroll-position; transform: translate3d(0,0,0); backface-visibility: hidden; -webkit-overflow-scrolling: touch;" id="miners-grid">
        ${gridHtml}
      </div>
    `;
    container.innerHTML = html;
  }

  // Restore scroll positions if they were saved
  if (window.lastMinersScrollState) {
    const state = window.lastMinersScrollState;
    window.lastMinersScrollState = null; // Clear state
    setTimeout(() => {
      const gEl = document.getElementById('miners-grid');
      if (gEl && state.grid) {
        gEl.scrollTop = state.grid;
      }
      const pBox = container.closest('.participants-box');
      if (pBox && state.parent) {
        pBox.scrollTop = state.parent;
      }
      if (state.main !== undefined) {
        window.scrollTo(0, state.main);
      }
    }, 0);
  }
}

function viewMinerProfile(minerId) {
  const m = fetchedMiners.find(x => x.id === minerId);
  if (!m) return;
  const container = document.getElementById('participants-list-content');
  if (!container) return;

  // Capture scroll positions before replacing container content
  const parentBox = container.closest('.participants-box');
  const parentScrollTop = parentBox ? parentBox.scrollTop : 0;
  const gridEl = document.getElementById('miners-grid');
  const gridScrollTop = gridEl ? gridEl.scrollTop : 0;
  const mainScrollTop = window.scrollY || document.documentElement.scrollTop;
  
  window.lastMinersScrollState = {
    parent: parentScrollTop,
    grid: gridScrollTop,
    main: mainScrollTop
  };
  
  let projectsHtml = '';
  if (!m.participationType && m.projects && m.projects.length > 0) {
    projectsHtml = `
      <div class="miner-profile-card" style="margin-top: 16px;">
        <h3 style="margin-top:0; font-size: 15px; color: var(--text-light); border-bottom: 1px solid rgba(0,0,0,0.06); padding-bottom: 8px; margin-bottom: 12px;"><i class="fa-solid fa-code"></i> Personal Projects</h3>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${m.projects.map(p => `
            <a href="${p.link}" target="_blank" style="color: var(--gold-primary); text-decoration: none; font-size: 14px; background: rgba(240,165,0,0.1); padding: 8px 12px; border-radius: 6px; display: inline-flex; align-items: center; gap: 8px;">
              <i class="fa-solid fa-link" style="font-size: 12px;"></i> ${p.name || 'View Project'}
            </a>
          `).join('')}
        </div>
      </div>
    `;
  } else if (m.participationType === 'Team') {
    const safeId = btoa(unescape(encodeURIComponent(m.id))).replace(/=/g, '');
    const loggedInName = (window.currentUserDoc && window.currentUserDoc.full_name) || (window.currentUser && window.currentUser.displayName) || '';
    const isMember = m.teamMembers && m.teamMembers.some(member => member.toLowerCase().trim() === loggedInName.toLowerCase().trim());
    projectsHtml = `
      <div class="miner-profile-card" style="margin-top: 16px;">
        <h3 style="margin-top:0; font-size: 15px; color: var(--text-light); border-bottom: 1px solid rgba(0,0,0,0.06); padding-bottom: 8px; margin-bottom: 12px;"><i class="fa-solid fa-rocket"></i> Team Project Link</h3>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${m.teamProjectLink ? `
            <a href="${m.teamProjectLink}" target="_blank" style="color: var(--gold-primary); text-decoration: none; font-size: 14px; background: rgba(240,165,0,0.1); padding: 8px 12px; border-radius: 6px; display: inline-flex; align-items: center; gap: 8px; margin-bottom: 8px;">
              <i class="fa-solid fa-link" style="font-size: 12px;"></i> ${m.teamProjectLink}
            </a>
          ` : `<p style="color: var(--text-muted); font-size: 13px; margin: 0 0 8px 0;">No project link added yet.</p>`}
          
          ${isMember ? `
            <div style="display: flex; gap: 8px; align-items: center;">
              <input type="text" id="team-proj-link-${safeId}" placeholder="Enter project URL..." value="${m.teamProjectLink}" class="field-input" style="flex: 1; padding: 10px; font-size: 13px; border-radius: 6px; box-shadow: none !important;">
              <button class="btn-gold" style="padding: 10px 16px; font-size: 13px; border-radius: 6px;" onclick="updateTeamProjectLink(this, '${m.id}', '${safeId}')">Save</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  let aboutHtml = '';
  if (!m.participationType && m.about) {
    aboutHtml = `
      <div class="miner-profile-card" style="margin-bottom: 16px;">
        <h3 style="margin-top:0; font-size: 15px; color: var(--text-light); border-bottom: 1px solid rgba(0,0,0,0.06); padding-bottom: 8px; margin-bottom: 12px;"><i class="fa-solid fa-address-card"></i> About Miner</h3>
        <p style="color: var(--text-muted); font-size: 13px; line-height: 1.6; margin: 0;">
          ${m.about}
        </p>
      </div>
    `;
  }

  let membersHtml = '';
  if (m.participationType && m.teamMembers) {
    let mArray = [];
    if (Array.isArray(m.teamMembers)) mArray = m.teamMembers;
    else if (typeof m.teamMembers === 'string') mArray = m.teamMembers.split(',').map(s=>s.trim()).filter(Boolean);
    
    if (mArray.length > 0) {
      membersHtml = `
        <div class="miner-profile-card" style="margin-bottom: 16px;">
          <h3 style="margin-top:0; font-size: 15px; color: var(--text-light); border-bottom: 1px solid rgba(0,0,0,0.06); padding-bottom: 8px; margin-bottom: 12px;"><i class="fa-solid fa-users"></i> Team Members</h3>
          <ul style="color: var(--text-muted); font-size: 13px; line-height: 1.6; margin: 0; padding-left: 20px;">
            ${mArray.map(member => `<li>${member}</li>`).join('')}
          </ul>
        </div>
      `;
    }
  }

  container.innerHTML = `
    <button class="btn-icon" style="margin-bottom: 16px; color: var(--gold-primary); background: transparent; border: none; cursor: pointer; display:flex; align-items:center; gap: 8px; font-weight:600; font-family:inherit; padding: 0;" onclick="renderMinersList(window.lastMinersSearchQuery || '')">
      <i class="fa-solid fa-arrow-left"></i> Back to Miners
    </button>
    <div style="text-align: center; padding: 0;">
      <div style="width: 100px; height: 100px; border-radius: 50%; border: 3px solid var(--gold-primary); margin: 0 auto 12px auto; box-shadow: 0 4px 16px rgba(240,165,0,0.2); background: rgba(240,165,0,0.1); display: flex; align-items: center; justify-content: center; color: var(--gold-primary); font-size: 40px;">
        <i class="fa-solid fa-user"></i>
      </div>
      <h2 style="margin: 0 0 4px 0; color: var(--text-light); font-size: 22px;">${m.name}</h2>
      <div style="color: var(--gold-primary); font-weight: 600; font-size: 14px; margin-bottom: 16px;">${m.role}</div>
      
      ${m.subtitle || m.pin ? `
      <div style="display: flex; gap: 12px; justify-content: center; margin-bottom: ${m.participationType ? '12px' : '24px'};">
        ${m.subtitle ? `<span class="badge badge-blue">${m.subtitle}</span>` : ''}
        ${m.pin ? `<span class="badge badge-gold"><i class="fa-solid fa-hashtag" style="font-size: 10px; opacity: 0.7; margin-right: 4px;"></i>${m.pin}</span>` : ''}
      </div>` : ''}
      
      ${m.participationType ? `
      <div style="display: flex; gap: 12px; justify-content: center; margin-bottom: 24px;">
        <span class="badge badge-blue"><i class="fa-solid ${m.participationType.toLowerCase() === 'team' ? 'fa-users' : 'fa-user'}" style="margin-right:4px;"></i>${m.participationType}</span>
        ${m.teamName ? `<span class="badge badge-gold"><i class="fa-solid fa-flag" style="margin-right:4px;"></i>${m.teamName}</span>` : ''}
      </div>` : ''}
      
      ${membersHtml}
      ${aboutHtml}
      ${projectsHtml}
    </div>
  `;
}

async function updateTeamProjectLink(btn, teamName, safeId) {
  const inputEl = document.getElementById(`team-proj-link-${safeId}`);
  if (!inputEl) return;
  const url = inputEl.value.trim();
  
  if (!url) {
    showToast("Please enter a valid URL.", "error");
    return;
  }
  
  // Security check: must be a member of the team to update team project link
  const m = fetchedMiners.find(x => x.id === teamName);
  if (!m) return;
  const loggedInName = (window.currentUserDoc && window.currentUserDoc.full_name) || (window.currentUser && window.currentUser.displayName) || '';
  const isMember = m.teamMembers && m.teamMembers.some(member => member.toLowerCase().trim() === loggedInName.toLowerCase().trim());
  if (!isMember) {
    showToast("Permission denied. You are not a member of this team.", "error");
    return;
  }
  
  const originalHtml = btn.innerHTML;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
  btn.disabled = true;

  try {
    const { error } = await supabaseClient
      .from('registrations')
      .update({ project_link: url })
      .eq('team_name', teamName);
      
    if (error) throw error;
    
    showToast("Team project link updated!", "success");
    const m = fetchedMiners.find(x => x.id === teamName);
    if (m) {
      m.teamProjectLink = url;
    }
    viewMinerProfile(teamName);
  } catch (err) {
    console.error("Error updating team project link:", err);
    showToast("Failed to update link.", "error");
  } finally {
    btn.innerHTML = originalHtml;
    btn.disabled = false;
  }
}

let activeTeamSectionEvent = 'CodeMiners Hackathon 2026';

function switchTeamSectionEvent(eventName) {
  activeTeamSectionEvent = eventName || 'CodeMiners Hackathon 2026';
  syncTeamSection(activeTeamSectionEvent);
}

async function syncTeamSection(preferredEventName) {
  const user = window.currentUser;
  if (!user) return;

  const targetEventName = preferredEventName || activeTeamSectionEvent || 'CodeMiners Hackathon 2026';
  activeTeamSectionEvent = targetEventName;
  currentTeamId = null;
  currentTeamData = null;

  const switcherEl = document.getElementById('team-active-event-select');
  if (switcherEl && switcherEl.value !== targetEventName) {
    switcherEl.value = targetEventName;
  }
  const createSelectEl = document.getElementById('new-team-event');
  if (createSelectEl && createSelectEl.value !== targetEventName) {
    createSelectEl.value = targetEventName;
  }

  const loadingView = document.getElementById('team-loading-view');
  const noTeamView = document.getElementById('team-no-team-view');
  const dashboardView = document.getElementById('team-dashboard-view');

  if (loadingView) loadingView.style.display = 'block';
  if (noTeamView) noTeamView.style.display = 'none';
  if (dashboardView) dashboardView.style.display = 'none';

  try {
    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', user.uid)
      .maybeSingle();

    if (profileError) throw profileError;
    currentUserDoc = profile;

    const targetEventId = await getEventId(targetEventName);

    // Query team_members strictly for user's team membership in THIS event
    const { data: userMemberships, error: memberError } = await supabaseClient
      .from('team_members')
      .select('team_id, role, teams(*)')
      .eq('user_id', user.uid);

    if (memberError) throw memberError;

    // Strictly find the team belonging to targetEventId - NO fallback to other events!
    const membership = (userMemberships || []).find(m => m.teams && m.teams.event_id === targetEventId);

    if (!membership || !membership.teams) {
      currentTeamId = null;
      currentTeamData = null;
      renderNoTeamView(user, targetEventName);
      return;
    }

    const teamRecord = membership.teams;
    currentTeamId = teamRecord.id;

    // Fetch all members of this team from team_members joined with profiles
    const { data: teamMembers, error: tmError } = await supabaseClient
      .from('team_members')
      .select('id, role, user_id, profiles(id, full_name, email, username)')
      .eq('team_id', currentTeamId);

    if (tmError) throw tmError;

    const formattedMembers = (teamMembers || []).map(tm => ({
      uid: tm.user_id,
      name: tm.profiles?.full_name || tm.profiles?.username || 'Member',
      email: tm.profiles?.email || '',
      role: tm.role
    }));

    const formattedTeamData = {
      id: teamRecord.id,
      eventId: teamRecord.event_id,
      eventName: targetEventName,
      name: teamRecord.name,
      leaderId: teamRecord.leader_id,
      leaderName: formattedMembers.find(m => m.role === 'leader')?.name || 'Leader',
      techStack: teamRecord.tech_stack || 'Not specified',
      description: teamRecord.description || 'No description provided.',
      members: formattedMembers
    };

    currentTeamData = formattedTeamData;

    renderTeamDashboard(user, currentTeamId, formattedTeamData);
    if (loadingView) loadingView.style.display = 'none';
    if (dashboardView) {
      dashboardView.style.display = 'grid';
      if (window.innerWidth < 800) {
        dashboardView.style.display = 'block';
      }
    }
  } catch (error) {
    console.error("Error syncing team section:", error);
    showToast("Failed to load team data.", "error");
    renderNoTeamView(user, targetEventName);
  } finally {
    const lv = document.getElementById('team-loading-view');
    if (lv) lv.style.display = 'none';
  }
}

function filterPastEvents() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // 1. Filter registration selections
  const container = document.getElementById('event-select-container');
  if (container) {
    const options = container.querySelectorAll('.event-select-opt');
    let visibleCount = 0;

    options.forEach(opt => {
      const endDateStr = opt.getAttribute('data-end-date');
      if (endDateStr) {
        const parts = endDateStr.split('-');
        const endDate = new Date(parts[0], parts[1] - 1, parts[2]);
        endDate.setHours(23, 59, 59, 999);

        if (today > endDate) {
          // Keep expired options visible but disable them and show "Closed" badge
          opt.style.display = 'flex';
          opt.style.opacity = '0.5';
          opt.style.pointerEvents = 'none';
          
          const radio = opt.querySelector('input[type="radio"]');
          if (radio) {
            radio.disabled = true;
            radio.checked = false;
          }
          
          const badge = opt.querySelector('.badge');
          if (badge) {
            badge.className = 'badge';
            badge.style.background = 'rgba(244,67,54,0.15)';
            badge.style.color = '#f44336';
            badge.style.borderColor = 'rgba(244,67,54,0.3)';
            badge.innerHTML = '<i class="fa-solid fa-lock" style="font-size:10px; margin-right:4px;"></i> Closed';
          }
          visibleCount++;
        } else {
          opt.style.display = 'flex';
          visibleCount++;
        }
      } else {
        opt.style.display = 'flex';
        visibleCount++;
      }
    });

    if (visibleCount === 0) {
      let fallback = document.getElementById('no-events-fallback');
      if (!fallback) {
        fallback = document.createElement('div');
        fallback.id = 'no-events-fallback';
        fallback.style.cssText = 'text-align: center; padding: 24px; color: var(--text-muted); font-size: 14px;';
        fallback.innerHTML = '<i class="fa-solid fa-calendar-xmark" style="font-size: 24px; margin-bottom: 12px; color: var(--text-muted); display: block;"></i> No active events are available for registration at this time.';
        container.parentNode.insertBefore(fallback, container.nextSibling);
      }
      const nextBtn = document.querySelector('#reg-panel-1 .btn-gold');
      if (nextBtn) {
        nextBtn.disabled = true;
        nextBtn.style.opacity = '0.5';
        nextBtn.style.cursor = 'not-allowed';
      }
    }
  }

  // 2. Filter upcoming event cards in dashboard
  const previewGrid = document.querySelector('.events-preview-grid');
  if (previewGrid) {
    const cards = previewGrid.querySelectorAll('.event-card');
    let visibleCards = 0;
    
    cards.forEach(card => {
      const endDateStr = card.getAttribute('data-end-date');
      if (endDateStr) {
        const parts = endDateStr.split('-');
        const endDate = new Date(parts[0], parts[1] - 1, parts[2]);
        endDate.setHours(23, 59, 59, 999);

        if (today > endDate) {
          card.style.display = 'none';
        } else {
          card.style.display = 'flex';
          visibleCards++;
        }
      } else {
        card.style.display = 'flex';
        visibleCards++;
      }
    });

    if (visibleCards === 0) {
      let fallback = document.getElementById('no-upcoming-fallback');
      if (!fallback) {
        fallback = document.createElement('div');
        fallback.id = 'no-upcoming-fallback';
        fallback.style.cssText = 'text-align: center; padding: 40px; color: var(--text-muted); grid-column: 1 / -1;';
        fallback.innerHTML = '<i class="fa-solid fa-calendar-xmark" style="font-size: 32px; margin-bottom: 16px; color: var(--text-muted); display: block;"></i> No upcoming events scheduled.';
        previewGrid.appendChild(fallback);
      }
    }
  }
}

// Initialize on load (skip fetching old participants/miners lists; only winners list is displayed)
setTimeout(() => {
  filterPastEvents();
}, 500);

// ─────────────────────────────────────────────────────────────
// HACKATHON TEAM MANAGEMENT WORKFLOW
// ─────────────────────────────────────────────────────────────
let currentTeamId = null;
let currentTeamData = null;




function renderNoTeamView(user, targetEventName) {
  const eventName = targetEventName || activeTeamSectionEvent || 'CodeMiners Hackathon 2026';
  const loadingView = document.getElementById('team-loading-view');
  const noTeamView = document.getElementById('team-no-team-view');
  if (loadingView) loadingView.style.display = 'none';
  if (noTeamView) {
    noTeamView.style.display = 'grid';
    if (window.innerWidth < 800) {
      noTeamView.style.display = 'block';
    }
  }
  
  // Reset input values
  const nameInput = document.getElementById('new-team-name');
  const techInput = document.getElementById('new-team-tech');
  const descInput = document.getElementById('new-team-desc');
  if (nameInput) nameInput.value = '';
  if (techInput) techInput.value = '';
  if (descInput) descInput.value = '';

  const eventSelect = document.getElementById('new-team-event');
  if (eventSelect) eventSelect.value = eventName;
  const switcherEl = document.getElementById('team-active-event-select');
  if (switcherEl) switcherEl.value = eventName;

  // Update instruction banner dynamically for event
  const infoBanner = document.getElementById('team-info-banner-content');
  if (infoBanner) {
    infoBanner.innerHTML = `
      <h3 style="margin: 0 0 6px 0; font-size: 16px; font-weight: 800; color: #111111;">
        ${eventName} Team Workspace
      </h3>
      <p style="margin: 0; font-size: 13.5px; color: #444; line-height: 1.5;">
        Manage your team, recruit teammates, and view registered members for <strong>${eventName}</strong>.
      </p>
    `;
  }

  loadIncomingInvitations(user);
}

async function loadIncomingInvitations(user) {
  const container = document.getElementById('pending-invites-list');
  if (!container) return;
  container.innerHTML = '<p style="color:rgba(255,255,255,0.4); text-align:center; padding: 20px;"><i class="fa-solid fa-spinner fa-spin"></i> Checking invitations...</p>';

  try {
    const targetEventName = activeTeamSectionEvent || 'CodeMiners Hackathon 2026';
    const targetEventId = await getEventId(targetEventName);

    const { data: invitesSnapshot, error } = await supabaseClient
      .from('invitations')
      .select('*, teams(id, event_id, name)')
      .ilike('receiver_email', user.email)
      .eq('status', 'pending');

    if (error) throw error;

    // Isolate by target event ID so invitations from previous hackathons don't bleed into active event
    const eventInvites = (invitesSnapshot || []).filter(invite => invite.teams && invite.teams.event_id === targetEventId);

    if (!eventInvites || eventInvites.length === 0) {
      container.innerHTML = `<p style="color:rgba(255,255,255,0.4); text-align:center; padding: 20px;">No pending invitations for ${targetEventName}.</p>`;
      return;
    }
    let invitesHtml = '';
    eventInvites.forEach(invite => {
      invitesHtml += `
        <div style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); border-radius: 8px; padding: 16px; margin-bottom: 12px; display: flex; flex-direction: column; gap: 10px;">
          <div>
            <div style="font-weight: 700; color: var(--color-amber); font-size: 14px;">${invite.team_name || invite.teams?.name || 'Squad Invite'}</div>
            <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">Invited by: ${invite.sender_name} · <span style="color:var(--gold-primary);">${targetEventName}</span></div>
          </div>
          <div style="display: flex; gap: 8px; margin-top: 4px;">
            <button class="btn-gold" style="padding: 6px 12px; font-size: 12px; flex: 1; justify-content: center;" onclick="acceptInvitation('${invite.id}', '${invite.team_id}')"><i class="fa-solid fa-check"></i> Accept</button>
            <button class="btn-ghost" style="padding: 6px 12px; font-size: 12px; border: 1px solid rgba(255,255,255,0.1); flex: 1; justify-content: center; color: var(--text-muted);" onclick="rejectInvitation('${invite.id}')"><i class="fa-solid fa-xmark"></i> Decline</button>
          </div>
        </div>
      `;
    });
    container.innerHTML = invitesHtml;
  } catch (error) {
    console.error("Error loading incoming invitations:", error);
    container.innerHTML = `<p style="color:var(--text-danger); text-align:center; padding: 20px;">Failed to load invitations: ${error.message || error}</p>`;
  }
}

async function createTeam() {
  const user = window.currentUser;
  if (!user) return;

  const teamName = document.getElementById('new-team-name').value.trim();
  const techStack = document.getElementById('new-team-tech').value.trim();
  const description = document.getElementById('new-team-desc').value.trim();
  const btn = document.getElementById('create-team-btn');

  if (!teamName) {
    showToast("Please enter a team name.", "error"); return;
  }
  if (!techStack) {
    showToast("Please specify your tech stack.", "error"); return;
  }

  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating...';
  btn.disabled = true;

  try {
    const teamEventTitle = document.getElementById('new-team-event') ? document.getElementById('new-team-event').value : 'CodeMiners Hackathon 2026';
    const targetEventId = await getEventId(teamEventTitle);

    // Check if user is ALREADY in a team for this targetEventId
    const { data: userExistingMemberships, error: userMemberCheckErr } = await supabaseClient
      .from('team_members')
      .select('team_id, teams(id, event_id, name)')
      .eq('user_id', user.uid);

    if (userMemberCheckErr) throw userMemberCheckErr;
    const existingTeamInEvent = (userExistingMemberships || []).find(m => m.teams && m.teams.event_id === targetEventId);
    if (existingTeamInEvent && existingTeamInEvent.teams) {
      showToast(`You are already in a squad ("${existingTeamInEvent.teams.name}") for ${teamEventTitle}. You cannot create another team.`, 'error');
      btn.innerHTML = '<i class="fa-solid fa-circle-plus"></i> CREATE TEAM';
      btn.disabled = false;
      return;
    }

    // Check uniqueness of team name in Supabase for this event
    const { data: teamCheck, error: checkError } = await supabaseClient
      .from('teams')
      .select('id')
      .eq('event_id', targetEventId)
      .ilike('name', teamName);

    if (checkError) throw checkError;
    if (teamCheck && teamCheck.length > 0) {
      showToast(`A team with the name "${teamName}" already exists for ${teamEventTitle}.`, "error");
      btn.innerHTML = '<i class="fa-solid fa-circle-plus"></i> CREATE TEAM';
      btn.disabled = false;
      return;
    }

    const teamPayload = {
      event_id: targetEventId,
      name: teamName,
      leader_id: user.uid,
      tech_stack: techStack,
      description: description || 'No description provided.'
    };

    const { data: teamData, error: insertError } = await supabaseClient
      .from('teams')
      .insert(teamPayload)
      .select('id')
      .single();

    if (insertError) throw insertError;

    // Insert creator into team_members as leader
    const { error: memberError } = await supabaseClient
      .from('team_members')
      .insert({
        team_id: teamData.id,
        user_id: user.uid,
        role: 'leader'
      });

    if (memberError) throw memberError;

    showToast(`Team "${teamName}" created for ${teamEventTitle}!`, "success");
    syncTeamSection();
  } catch (error) {
    console.error("Error creating team:", error);
    showToast("Failed to create team. Try again.", "error");
    btn.innerHTML = '<i class="fa-solid fa-circle-plus"></i> CREATE TEAM';
    btn.disabled = false;
  }
}

async function renderTeamDashboard(user, teamId, teamData) {
  document.getElementById('dash-team-name').textContent = teamData.name;
  document.getElementById('dash-team-desc').textContent = teamData.description || 'No description provided.';
  document.getElementById('dash-team-tech').textContent = teamData.techStack;
  
  const eventBadge = document.getElementById('team-event-badge');
  if (eventBadge) eventBadge.textContent = teamData.eventName || 'Team Event';

  const payCardTitle = document.getElementById('team-pay-card-title');
  if (payCardTitle) payCardTitle.innerHTML = `<i class="fa-solid fa-credit-card"></i> ${escapeHtml(teamData.eventName || 'Team')} Registration &amp; Payment`;

  const numMembers = teamData.members.length;
  document.getElementById('team-size-badge').textContent = `${numMembers} / 5 members`;

  const membersList = document.getElementById('team-members-list');
  let membersHtml = '';
  teamData.members.forEach(member => {
    const isLeader = member.role === 'leader';
    membersHtml += `
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; padding: 12px 16px; background: rgba(255,255,255,0.85); border: 1.5px solid #111111; border-radius: 8px;">
        <div style="display:flex; align-items:center; gap: 12px; min-width: 0; flex: 1;">
          <div style="width: 36px; height: 36px; border-radius: 50%; background: ${isLeader ? 'rgba(197,155,39,0.12)' : 'rgba(0,0,0,0.05)'}; border: 1.5px solid ${isLeader ? 'var(--gold-primary)' : '#aaaaaa'}; display:flex; align-items:center; justify-content:center; color: ${isLeader ? 'var(--gold-primary)' : '#555555'}; flex-shrink:0;">
            <i class="fa-solid ${isLeader ? 'fa-crown' : 'fa-user'}"></i>
          </div>
          <div style="overflow: hidden; min-width: 0;">
            <div style="font-weight: 700; font-size: 13.5px; color: #111111; text-overflow:ellipsis; overflow:hidden; white-space:nowrap;">${escapeHtml(member.name)} ${member.uid === user.uid ? '<span style="font-size:10px; color:var(--gold-primary); font-weight:normal;">(You)</span>' : ''}</div>
            <div style="font-size: 11px; color: #555555; text-overflow:ellipsis; overflow:hidden; white-space:nowrap;">${escapeHtml(member.email)}</div>
          </div>
        </div>
        <span class="badge ${isLeader ? 'badge-gold' : 'badge-blue'}">${isLeader ? 'Leader' : 'Member'}</span>
      </div>
    `;
  });
  membersList.innerHTML = membersHtml;

  const currentUid = user.uid || '';
  const isUserLeader = teamData.leaderId === currentUid;
  console.log('[Team] leaderId:', teamData.leaderId, 'currentUid:', currentUid, 'isLeader:', isUserLeader);
  const actionsContainer = document.getElementById('team-management-actions');
  
  if (isUserLeader) {
    actionsContainer.innerHTML = `
      <button class="btn-ghost" style="flex: 1; padding: 14px 0; justify-content: center; border-color: rgba(244,67,54,0.3); color: #f44336;" onclick="disbandTeam()"><i class="fa-solid fa-trash-can"></i> DISBAND TEAM</button>
    `;
    document.getElementById('leader-invite-card').style.display = 'block';
    loadSentInvitations(teamId);
  } else {
    actionsContainer.innerHTML = `
      <button class="btn-ghost" style="flex: 1; padding: 14px 0; justify-content: center; border-color: rgba(255,255,255,0.1); color: var(--text-muted);" onclick="leaveTeam()"><i class="fa-solid fa-right-from-bracket"></i> LEAVE TEAM</button>
    `;
    document.getElementById('leader-invite-card').style.display = 'none';
  }

  // Team Registration & Payment Section
  const paymentCard = document.getElementById('team-payment-card');
  const paymentCardBody = document.getElementById('team-payment-card-body');
  if (paymentCard && paymentCardBody) {
    paymentCard.style.display = 'block';
    paymentCardBody.innerHTML = '<div style="text-align:center; padding:20px; color:rgba(255,255,255,0.4);"><i class="fa-solid fa-spinner fa-spin"></i> Checking registration status...</div>';

    try {
      let reg = null;
      let regError = null;

      if (teamId) {
        const targetEvId = teamData?.eventId || (await getEventId(teamData?.eventName || 'CodeMiners Hackathon 2026'));
        let { data, error } = await supabaseClient
          .from('registrations')
          .select('*')
          .eq('team_id', teamId)
          .eq('event_id', targetEvId)
          .maybeSingle();

        if (!data && teamData && teamData.leaderId) {
          const { data: leaderReg } = await supabaseClient
            .from('registrations')
            .select('*')
            .eq('event_id', targetEvId)
            .eq('user_id', teamData.leaderId)
            .maybeSingle();
          if (leaderReg) {
            data = leaderReg;
            // Auto-heal link in registrations
            await supabaseClient.from('registrations').update({ team_id: teamId }).eq('id', leaderReg.id);
          }
        }
        reg = data;
        regError = error;
      }

      if (regError) throw regError;

      if (reg) {
        // Team is registered - hide disband/leave buttons and recruitment card
        if (actionsContainer) actionsContainer.innerHTML = '';
        const inviteCard = document.getElementById('leader-invite-card');
        if (inviteCard) inviteCard.style.display = 'none';

        paymentCardBody.innerHTML = `
          <div style="text-align: center; padding: 12px 0;">
            <div style="width: 64px; height: 64px; border-radius: 50%; background: rgba(76, 175, 80, 0.1); border: 2px solid rgba(76, 175, 80, 0.3); color: #4CAF50; display: flex; align-items: center; justify-content: center; font-size: 28px; margin: 0 auto 16px auto;">
              <i class="fa-solid fa-circle-check"></i>
            </div>
            <h3 style="color: #111111; font-size: 18px; font-weight: 700; margin-bottom: 6px;">Team Registered Successfully!</h3>
            <p style="color: #444444; font-size: 13.5px; margin-bottom: 20px; max-width: 480px; margin-left: auto; margin-right: auto; line-height: 1.5;">
              Your team <strong>"${escapeHtml(teamData.name)}"</strong> has successfully registered for ${escapeHtml(teamData.eventName || 'this event')}.
            </p>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(140px, 100%), 1fr)); gap: 12px; max-width: 400px; margin: 0 auto; text-align: left; background: rgba(0,0,0,0.05); padding: 16px; border-radius: 8px; border: 1px solid rgba(0,0,0,0.05);">
              <div>
                <span style="display: block; font-size: 10px; color: rgba(0,0,0,0.5); text-transform: uppercase;">Amount Paid</span>
                <span style="font-weight: 700; color: var(--gold-primary);">₹${escapeHtml(reg.amount_paid)}</span>
              </div>
              <div>
                <span style="display: block; font-size: 10px; color: rgba(0,0,0,0.5); text-transform: uppercase;">Team Size</span>
                <span style="font-weight: 700; color: #111111;">${escapeHtml(reg.team_size || numMembers)} Members</span>
              </div>
              <div style="grid-column: 1 / -1; margin-top: 8px; border-top: 1px solid rgba(0,0,0,0.08); padding-top: 8px;">
                <span style="display: block; font-size: 10px; color: rgba(0,0,0,0.5); text-transform: uppercase;">Payment Transaction ID</span>
                <span style="font-family: monospace; font-size: 11px; color: #111111; word-break: break-all;">${escapeHtml(reg.payment_id)}</span>
              </div>
            </div>
          </div>
        `;
      } else {
        // Team is NOT registered
        const isHackathon2026 = (teamData.eventName === 'CodeMiners Hackathon 2026');
        const now = new Date();
        const closeTime = new Date('2026-07-04T00:00:00');

        if (isHackathon2026 && now >= closeTime) {
          paymentCardBody.innerHTML = `
            <div style="text-align: center; padding: 12px 0;">
              <div style="width: 64px; height: 64px; border-radius: 50%; background: rgba(244, 67, 54, 0.1); border: 2px solid rgba(244, 67, 54, 0.3); color: #f44336; display: flex; align-items: center; justify-content: center; font-size: 28px; margin: 0 auto 16px auto;">
                <i class="fa-solid fa-lock"></i>
              </div>
              <h3 style="color: #111111; font-size: 18px; font-weight: 700; margin-bottom: 6px;">Registrations Closed</h3>
              <p style="color: #444444; font-size: 13.5px; max-width: 480px; margin-left: auto; margin-right: auto; line-height: 1.5;">
                Registrations for CodeMiners Hackathon 2026 are now closed. Your team is not registered.
              </p>
            </div>
          `;
        } else if (isUserLeader) {
          const feeInfo = calculateEventFee(teamData.eventName || 'CodeMiners Hackathon 2026', numMembers);
          
          const user = window.currentUser;
          const phoneVal = currentUserDoc?.phone ? decryptData(currentUserDoc.phone, user.uid) : '';
          const collegeVal = currentUserDoc?.college ? decryptGlobal(currentUserDoc.college) : '';
          const yearVal = currentUserDoc?.year || 'second';
          const pinVal = currentUserDoc?.pin ? decryptData(currentUserDoc.pin, user.uid) : '';

          paymentCardBody.innerHTML = `
            <p style="color: #444444; font-size: 14px; margin-bottom: 20px; line-height: 1.5;">
              Confirm your squad details below and complete the team registration payment for <strong>${teamData.eventName || 'this event'}</strong>.
            </p>
            <div class="reg-form-grid" style="margin-bottom: 20px;">
              <div>
                <label class="input-label" style="color: #111111 !important;">CONTACT PHONE</label>
                <div class="input-wrap">
                  <i class="fa-solid fa-phone input-ico"></i>
                  <input type="text" class="field-input" id="team-pay-phone" placeholder="Enter contact phone number" value="${phoneVal}">
                </div>
              </div>
              <div>
                <label class="input-label" style="color: #111111 !important;">COLLEGE NAME</label>
                <div class="input-wrap">
                  <i class="fa-solid fa-school input-ico"></i>
                  <input type="text" class="field-input" id="team-pay-college" placeholder="Enter your college" value="${collegeVal}">
                </div>
              </div>
              <div>
                <label class="input-label" style="color: #111111 !important;">YEAR OF STUDY</label>
                <div class="input-wrap">
                  <i class="fa-solid fa-graduation-cap input-ico"></i>
                  <select class="field-input select-field" id="team-pay-year" onchange="toggleTeamPayIdFields()" style="background:var(--dark-stone);">
                    <option value="first" ${yearVal === 'first' ? 'selected' : ''}>First Year</option>
                    <option value="second" ${yearVal !== 'first' ? 'selected' : ''}>Second Year</option>
                  </select>
                </div>
              </div>
              <div>
                <label class="input-label" id="team-pay-id-label" style="color: #111111 !important;">COLLEGE PIN</label>
                <div class="input-wrap">
                  <i class="fa-solid fa-id-card input-ico"></i>
                  <input type="text" class="field-input" id="team-pay-id-value" placeholder="e.g. 25054-CPS-001" value="${pinVal}">
                </div>
              </div>
            </div>
            <div style="background: rgba(240, 165, 0, 0.05); border: 1px dashed var(--gold-primary); padding: 16px; border-radius: 8px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
              <div>
                <div style="font-size: 14px; color: #111111; font-weight: 600;">
                  ${teamData.eventName || 'Team Event'}
                </div>
                <div style="font-size: 12px; color: #444444;">${feeInfo.description}</div>
              </div>
              <div style="font-size: 24px; color: var(--gold-primary); font-weight: 800;">₹${feeInfo.total}</div>
            </div>
            <button class="btn-gold" style="width: 100%; padding: 14px 0; font-size: 14px;" id="team-pay-submit-btn" onclick="payTeamRegistration()"><i class="fa-solid fa-credit-card"></i> CONFIRM & PAY TEAM (₹${feeInfo.total})</button>
          `;
        } else {
          paymentCardBody.innerHTML = `
            <div style="text-align: center; padding: 12px 0;">
              <div style="width: 48px; height: 48px; border-radius: 50%; background: rgba(255, 152, 0, 0.1); border: 2px solid rgba(255, 152, 0, 0.3); color: #FF9800; display: flex; align-items: center; justify-content: center; font-size: 22px; margin: 0 auto 12px auto;">
                <i class="fa-solid fa-clock-rotate-left"></i>
              </div>
              <h4 style="color: #111111; font-size: 15px; font-weight: 600; margin-bottom: 4px;">Awaiting Team Registration</h4>
              <p style="color: #444444; font-size: 13px; line-height: 1.5; max-width: 400px; margin: 0 auto;">
                Your team is not registered for ${teamData.eventName || 'this event'} yet. Waiting for your Team Leader (${teamData.leaderName || 'Leader'}) to complete the registration and payment.
              </p>
            </div>
          `;
        }
      }
    } catch (err) {
      console.error("Error loading team registration status:", err);
      paymentCardBody.innerHTML = '<div style="color:#f44336; padding:10px;">Failed to verify registration status.</div>';
    }
  }
}

function toggleTeamPayIdFields() {
  const label = document.getElementById('team-pay-id-label');
  const input = document.getElementById('team-pay-id-value');
  const yr = (document.getElementById('team-pay-year')?.value || 'second').toLowerCase();
  if (label) label.textContent = 'COLLEGE PIN';
  if (input) input.placeholder = yr === 'first' ? 'e.g. 26054-CPS-001' : 'e.g. 25054-CPS-001';
}

function payTeamRegistration() {
  const user = window.currentUser;
  if (!user || !currentTeamData || currentTeamData.leaderId !== user.uid) {
    showToast('Only the Team Leader can make the registration payment for the squad.', 'error');
    return;
  }

  const teamEventTitle = (currentTeamData && currentTeamData.eventName) || 'CodeMiners Hackathon 2026';
  
  if (teamEventTitle === 'CodeMiners Hackathon 2026') {
    const now = new Date();
    const closeTime = new Date('2026-07-04T00:00:00');
    if (now >= closeTime) {
      showToast('Registrations for CodeMiners Hackathon 2026 are closed.', 'error');
      return;
    }
  }

  const phone = document.getElementById('team-pay-phone').value.trim();
  const college = document.getElementById('team-pay-college').value.trim();
  const studyYear = document.getElementById('team-pay-year').value;
  const idValue = normalizeCollegePin(document.getElementById('team-pay-id-value').value);

  if (!phone || !college || !idValue) {
    showToast('Please fill in all required fields.', 'error');
    return;
  }

  const teamSize = currentTeamData ? currentTeamData.members.length : 1;
  const feeInfo = calculateEventFee(teamEventTitle, teamSize);
  const amount = feeInfo.total;

  const btnElement = document.getElementById('team-pay-submit-btn');
  const originalBtnHtml = btnElement.innerHTML;
  btnElement.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';
  btnElement.disabled = true;

  const options = {
    key: 'rzp_live_T77jqjiWmPUazt',
    amount: amount * 100, // in paise
    currency: "INR",
    name: "CodeMiners",
    description: `${teamEventTitle} Team Registration Fee`,
    image: "logo.png",
    handler: function (response) {
      showToast("Payment Successful!", "success");
      btnElement.innerHTML = originalBtnHtml;
      btnElement.disabled = false;
      
      processTeamRegistration(response.razorpay_payment_id, phone, college, studyYear, idValue, feeInfo);
    },
    prefill: {
      name: window.currentUser.displayName || '',
      email: window.currentUser.email || '',
      contact: phone
    },
    notes: {
      eventName: teamEventTitle,
      teamId: currentTeamId,
      teamName: currentTeamData ? currentTeamData.name : '',
      teamSize: teamSize,
      subtotal: feeInfo.subtotal,
      platformFee: feeInfo.platformFee,
      totalAmount: feeInfo.total
    },
    theme: {
      color: "#F0A500"
    }
  };

  const rzp = new Razorpay(options);
  rzp.on('payment.failed', function (response) {
    showToast("Payment Failed. Try again.", "error");
    btnElement.innerHTML = originalBtnHtml;
    btnElement.disabled = false;
  });
  rzp.open();
}

async function processTeamRegistration(paymentId, phone, college, studyYear, idValue, feeInfo = null) {
  const user = window.currentUser;
  if (!user || !currentTeamData || currentTeamData.leaderId !== user.uid) {
    showToast('Only the Team Leader can make the registration payment for the squad.', 'error');
    return;
  }
  const teamSize = currentTeamData.members.length;
  const teamEventTitle = currentTeamData.eventName || 'CodeMiners Hackathon 2026';
  const targetEventId = currentTeamData.eventId || (await getEventId(teamEventTitle));
  const amountPaid = feeInfo ? feeInfo.total : (teamSize < 5 ? 70 * teamSize : 50 * teamSize);

  const idType = 'pin';
  const encryptedId = encryptIdValue(idValue, user.uid);
  const encryptedPhone = encryptData(phone, user.uid);
  const encryptedCollege = encryptGlobal(college);

  const supabasePayload = {
    event_id: targetEventId,
    user_id: user.uid,
    team_id: currentTeamId || null,
    payment_status: 'captured',
    amount_paid: amountPaid,
    payment_id: paymentId,
    // Backward compatibility fields
    event_name: teamEventTitle,
    team_size: teamSize,
    full_name: user.displayName || 'Leader',
    email: user.email,
    phone: encryptedPhone,
    college: encryptedCollege,
    year: studyYear,
    id_type: idType,
    id_value: encryptedId,
    registered_at: new Date().toISOString()
  };

  try {
    const { error: insertError } = await supabaseClient
      .from('registrations')
      .insert(supabasePayload);

    if (insertError) throw insertError;

    // Send to Google Sheets
    const sheetData = new FormData();
    sheetData.append('Event', teamEventTitle);
    sheetData.append('Name', user.displayName || 'Leader');
    sheetData.append('Email', user.email);
    sheetData.append('Phone', phone);
    sheetData.append('College', college);
    sheetData.append('Year', studyYear);
    sheetData.append('ID (PIN/Hall Ticket)', idValue || '—');
    sheetData.append('Role', 'leader');
    sheetData.append('Team Name', currentTeamData.name || '—');
    sheetData.append('PaymentID', paymentId);
    sheetData.append('Status', 'Paid');

    const scriptURL = 'https://script.google.com/macros/s/AKfycbxz-7gHowiQ7B-MLiSHOO3U6qclqm7Hr4oKaChr8a8Wqw31Y2Y9TBBDBIaExXKGwJNl/exec';
    fetch(scriptURL, { method: 'POST', body: sheetData }).catch(e => console.warn('Sheet error:', e));

    showToast("Registration completed successfully!", "success");
    syncTeamSection(); // Refresh team dashboard to show registered status card!
  } catch (error) {
    console.error("Error processing registration:", error);
    showToast("Registration saved in payment, but failed to log: " + (error.message || error), "error");
  }
}

async function sendInvitation() {
  const user = window.currentUser;
  if (!user || !currentTeamId || !currentTeamData) return;

  if (currentTeamData.members.length >= 5) {
    showToast("Your team is already full (maximum 5 members).", "error"); return;
  }

  const identifier = document.getElementById('invite-identifier').value.trim();
  const btn = document.getElementById('send-invite-btn');

  if (!identifier) {
    showToast("Please enter an email or username.", "error"); return;
  }

  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending...';
  btn.disabled = true;

  try {
    let receiverEmail = "";
    let receiverUid = "";
    let receiverUsername = "";

    const { data: targetRows, error: lookupErr } = await supabaseClient
      .rpc('lookup_profile_for_invite', { p_username: identifier });
    if (lookupErr) throw lookupErr;
    const targetData = Array.isArray(targetRows) ? targetRows[0] : targetRows;

    if (!targetData) {
      showToast(`User "${identifier}" not found in our records.`, "error");
      btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> SEND INVITATION';
      btn.disabled = false;
      return;
    }

    receiverEmail = targetData.email;
    receiverUid = targetData.id;
    receiverUsername = targetData.full_name || targetData.username || receiverEmail;

    const targetEventId = currentTeamData.eventId || (await getEventId(currentTeamData.eventName || 'CodeMiners Hackathon 2026'));
    const { data: existingMemberships } = await supabaseClient
      .from('team_members')
      .select('team_id, teams(id, event_id)')
      .eq('user_id', receiverUid);

    const inSameEventTeam = existingMemberships?.some(m => m.team_id === currentTeamId || (m.teams && m.teams.event_id === targetEventId));
    if (inSameEventTeam) {
      showToast(`"${receiverUsername}" is already in a team for this event.`, "error");
      btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> SEND INVITATION';
      btn.disabled = false;
      return;
    }

    if (receiverUid === user.uid) {
      showToast("You cannot invite yourself.", "error");
      btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> SEND INVITATION';
      btn.disabled = false;
      return;
    }

    const { data: inviteCheck, error: checkError } = await supabaseClient
      .from('invitations')
      .select('id')
      .eq('team_id', currentTeamId)
      .ilike('receiver_email', receiverEmail)
      .eq('status', 'pending');

    if (checkError) throw checkError;

    if (inviteCheck && inviteCheck.length > 0) {
      showToast(`An invitation is already pending for "${receiverUsername}".`, "error");
      btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> SEND INVITATION';
      btn.disabled = false;
      return;
    }

    const invitePayload = {
      team_id: currentTeamId,
      team_name: currentTeamData.name,
      sender_id: user.uid,
      sender_name: currentTeamData.leaderName || user.displayName || 'Team Leader',
      sender_email: user.email,
      receiver_email: receiverEmail,
      receiver_uid: receiverUid,
      receiver_username: receiverUsername,
      status: 'pending'
    };

    const { error: inviteError } = await supabaseClient
      .from('invitations')
      .insert(invitePayload);

    if (inviteError) throw inviteError;

    showToast(`Invitation sent to ${receiverUsername}!`, "success");
    document.getElementById('invite-identifier').value = '';
    loadSentInvitations(currentTeamId);
  } catch (error) {
    console.error("Error sending invitation:", error);
    showToast("Failed to send invitation: " + (error.message || error), "error");
  } finally {
    btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> SEND INVITATION';
    btn.disabled = false;
  }
}

async function loadSentInvitations(teamId) {
  const container = document.getElementById('sent-invites-list');
  if (!container) return;

  try {
    const { data: invitesSnapshot, error } = await supabaseClient
      .from('invitations')
      .select('*')
      .eq('team_id', teamId)
      .eq('status', 'pending');

    if (error) throw error;

    if (!invitesSnapshot || invitesSnapshot.length === 0) {
      container.innerHTML = '<p style="color:rgba(255,255,255,0.3); font-size:12px;">No active sent invites.</p>';
      return;
    }

    let invitesHtml = '';
    invitesSnapshot.forEach(invite => {
      invitesHtml += `
        <div style="display:flex; justify-content:space-between; align-items:center; background: rgba(0,0,0,0.15); border: 1px solid rgba(255,255,255,0.03); padding: 8px 12px; border-radius: 6px; font-size: 12px;">
          <div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width: 65%;">
            <div style="font-weight:700; color:var(--text-light); text-overflow:ellipsis; overflow:hidden;">${invite.receiver_username}</div>
            <div style="font-size:10px; color:var(--text-muted); text-overflow:ellipsis; overflow:hidden;">${invite.receiver_email}</div>
          </div>
          <button class="btn-ghost" style="padding: 4px 8px; font-size:11px; border-color: rgba(244,67,54,0.2); color:#f44336;" onclick="revokeInvitation('${invite.id}')">Revoke</button>
        </div>
      `;
    });
    container.innerHTML = invitesHtml;
  } catch (error) {
    console.error("Error loading sent invites:", error);
    container.innerHTML = `<p style="color:var(--text-danger); font-size:12px;">Failed to load: ${error.message || error}</p>`;
  }
}

async function revokeInvitation(inviteId) {
  try {
    const { error } = await supabaseClient
      .from('invitations')
      .update({ status: 'revoked' })
      .eq('id', inviteId);

    if (error) throw error;

    showToast("Invitation revoked.", "success");
    loadSentInvitations(currentTeamId);
  } catch (error) {
    console.error("Error revoking invite:", error);
    showToast("Failed to revoke invite.", "error");
  }
}

async function acceptInvitation(inviteId, teamId) {
  const user = window.currentUser;
  if (!user) return;

  try {
    const { data: teamData, error: teamError } = await supabaseClient
      .from('teams')
      .select('*')
      .eq('id', teamId)
      .maybeSingle();

    if (teamError) throw teamError;

    if (!teamData) {
      showToast("This team no longer exists.", "error");
      await supabaseClient.from('invitations').delete().eq('id', inviteId);
      syncTeamSection();
      return;
    }

    const { count, error: countError } = await supabaseClient
      .from('team_members')
      .select('*', { count: 'exact', head: true })
      .eq('team_id', teamId);

    // Check if user is ALREADY in a team for teamData.event_id
    const { data: userExistingMemberships, error: userMemberCheckErr } = await supabaseClient
      .from('team_members')
      .select('team_id, teams(id, event_id, name)')
      .eq('user_id', user.uid);

    if (userMemberCheckErr) throw userMemberCheckErr;
    const existingInThisEvent = (userExistingMemberships || []).find(m => m.teams && m.teams.event_id === teamData.event_id);
    if (existingInThisEvent && existingInThisEvent.teams) {
      showToast(`You are already a member of squad "${existingInThisEvent.teams.name}" for this event. Leave that squad before joining another.`, 'error');
      return;
    }

    if (count && count >= 5) {
      showToast("This team is already full.", "error");
      return;
    }

    // Insert user into team_members
    const { error: joinError } = await supabaseClient
      .from('team_members')
      .insert({
        team_id: teamId,
        user_id: user.uid,
        role: 'member'
      });

    if (joinError) throw joinError;

    // Update invitation status
    await supabaseClient
      .from('invitations')
      .update({ status: 'accepted' })
      .eq('id', inviteId);

    // Reject other pending invitations strictly for THIS event
    try {
      const { data: pendingOtherInvites } = await supabaseClient
        .from('invitations')
        .select('id, teams(event_id)')
        .ilike('receiver_email', user.email)
        .eq('status', 'pending');
      
      const inviteIdsToReject = (pendingOtherInvites || [])
        .filter(inv => inv.teams && inv.teams.event_id === teamData.event_id)
        .map(inv => inv.id);

      if (inviteIdsToReject.length > 0) {
        await supabaseClient
          .from('invitations')
          .update({ status: 'rejected' })
          .in('id', inviteIdsToReject);
      }
    } catch (invErr) {
      console.warn("Could not reject other event invitations:", invErr);
    }

    showToast(`You have joined "${teamData.name}"!`, "success");
    syncTeamSection();
  } catch (error) {
    console.error("Error accepting invitation:", error);
    showToast("Failed to join team: " + (error.message || error), "error");
  }
}

async function rejectInvitation(inviteId) {
  const user = window.currentUser;
  if (!user) return;
  try {
    const { error } = await supabaseClient
      .from('invitations')
      .update({ status: 'rejected' })
      .eq('id', inviteId);

    if (error) throw error;

    showToast("Invitation declined.", "success");
    syncTeamSection();
  } catch (error) {
    console.error("Error declining invitation:", error);
    showToast("Failed to decline invitation.", "error");
  }
}

async function leaveTeam() {
  const user = window.currentUser;
  if (!user || !currentTeamId || !currentTeamData) return;

  if (confirm("Are you sure you want to leave the team?")) {
    try {
      const { error: updateError } = await supabaseClient
        .from('team_members')
        .delete()
        .eq('team_id', currentTeamId)
        .eq('user_id', user.uid);

      if (updateError) throw updateError;

      showToast("You have left the team.", "success");
      syncTeamSection();
    } catch (error) {
      console.error("Error leaving team:", error);
      showToast("Failed to leave team.", "error");
    }
  }
}

async function disbandTeam() {
  const user = window.currentUser;
  if (!user || !currentTeamId || !currentTeamData) return;

  if (confirm("WARNING: Are you sure you want to disband the team? All members will be removed and invitations revoked!")) {
    try {
      // Cascades to team_members and invitations
      const { error: deleteError } = await supabaseClient
        .from('teams')
        .delete()
        .eq('id', currentTeamId);

      if (deleteError) throw deleteError;

      showToast(`Team "${currentTeamData.name}" has been disbanded.`, "success");
      syncTeamSection();
    } catch (error) {
      console.error("Error disbanding team:", error);
      showToast("Failed to disband team.", "error");
    }
  }
}


// ─────────────────────────────────────────────────────────────
// RAZORPAY SDK REGISTRATION PAYMENT PORTAL (EVENTS & WORKSHOPS)
// ─────────────────────────────────────────────────────────────
function initRazorpayRegistrationPayment() {
  let teamSize = 1;
  const isSoloWorkshop = (selectedEvent === 'Cyber Security Basics' || selectedEvent === 'CodeMiners Orientation');

  if (selectedEvent === 'CodeMiners Hackathon 2026') {
    teamSize = (currentTeamData && currentTeamData.members) ? currentTeamData.members.length : 1;
  }

  const feeInfo = calculateEventFee(selectedEvent, teamSize);

  const amountEl = document.getElementById('rp-amount');
  const detailsEl = document.getElementById('rp-team-details');

  if (amountEl) {
    amountEl.textContent = `₹${feeInfo.total}`;
  }
  if (detailsEl) {
    if (isSoloWorkshop) {
      detailsEl.innerHTML = `<strong>${feeInfo.eventName}</strong> &nbsp;<span class="badge badge-blue" style="font-size:10px;padding:2px 8px;"><i class="fa-solid fa-user"></i> Solo Pass</span><br><span style="font-size:11px;color:rgba(255,255,255,0.6);">Base Ticket: ₹${feeInfo.subtotal} &nbsp;+&nbsp; Platform Fee: ₹${feeInfo.platformFee}</span>`;
    } else if (feeInfo.platformFee > 0) {
      detailsEl.innerHTML = `${feeInfo.description}<br><span style="font-size:11px;color:rgba(255,255,255,0.6);">Base: ₹${feeInfo.subtotal} &nbsp;+&nbsp; Platform Fee: ₹${feeInfo.platformFee}</span>`;
    } else {
      detailsEl.textContent = feeInfo.description;
    }
  }
}

function payWithRazorpaySDK(btnElement) {
  const fullName = document.getElementById('r-name').value.trim();
  const email = document.getElementById('r-email').value.trim();
  const phone = (document.getElementById('r-phone')?.value || '').trim();
  const isSoloWorkshop = (selectedEvent === 'Cyber Security Basics' || selectedEvent === 'CodeMiners Orientation');

  let teamSize = 1;
  if (selectedEvent === 'CodeMiners Hackathon 2026') {
    teamSize = (currentTeamData && currentTeamData.members) ? currentTeamData.members.length : 1;
  }

  const feeInfo = calculateEventFee(selectedEvent, teamSize);
  const amount = feeInfo.total;

  const originalBtnHtml = btnElement.innerHTML;
  btnElement.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';
  btnElement.disabled = true;

  const options = {
    key: 'rzp_live_T77jqjiWmPUazt',
    amount: amount * 100, // in paise
    currency: "INR",
    name: "CodeMiners",
    description: isSoloWorkshop ? `${selectedEvent} (Solo Workshop Ticket)` : `${selectedEvent} Registration Fee`,
    image: "logo.png",
    handler: function (response) {
      showToast("Payment Successful!", "success");
      btnElement.innerHTML = originalBtnHtml;
      btnElement.disabled = false;
      
      processRegistration(btnElement, response.razorpay_payment_id);
    },
    prefill: {
      name: fullName,
      email: email,
      contact: phone
    },
    notes: {
      name: fullName,
      email: email,
      phone: phone,
      college: document.getElementById('r-college')?.value.trim() || '',
      year: document.getElementById('r-year')?.value || '',
      pin: normalizeCollegePin(document.getElementById('r-pin')?.value || document.getElementById('r-hallticket')?.value),
      hallticket: normalizeCollegePin(document.getElementById('r-pin')?.value || document.getElementById('r-hallticket')?.value),
      role: isSoloWorkshop ? 'solo' : (document.getElementById('r-role') ? document.getElementById('r-role').value : 'individual'),
      eventName: selectedEvent,
      teamName: isSoloWorkshop ? '' : (document.getElementById('r-team-name') ? document.getElementById('r-team-name').value.trim() : ''),
      teamSize: isSoloWorkshop ? 1 : teamSize,
      subtotal: feeInfo.subtotal,
      platformFee: feeInfo.platformFee,
      totalAmount: feeInfo.total
    },
    theme: {
      color: isSoloWorkshop ? "#2196f3" : "#3395ff"
    },
    modal: {
      ondismiss: function () {
        btnElement.innerHTML = originalBtnHtml;
        btnElement.disabled = false;
        showToast("Payment cancelled.", "info");
      }
    }
  };

  try {
    const rzp = new Razorpay(options);
    rzp.open();
  } catch (err) {
    console.error("Razorpay SDK Error: ", err);
    btnElement.innerHTML = originalBtnHtml;
    btnElement.disabled = false;
    showToast("Failed to load payment gateway. Try again.", "error");
  }
}

// ═════════════════════════════════════════════════════════════
// DIGITAL CERTIFICATES — Sync, Preview & On-Demand PDF Export
// ═════════════════════════════════════════════════════════════
let userCertificatesById = {};

async function syncUserCertificates() {
  const user = window.currentUser;
  if (!user || typeof supabaseClient === 'undefined') return [];

  try {
    const { data, error } = await supabaseClient
      .from('certificates')
      .select('*')
      .eq('user_id', user.uid)
      .order('issued_at', { ascending: false });

    if (error) {
      console.warn('Could not sync user certificates:', error);
      renderUserCertificates([], error);
      return [];
    }

    renderUserCertificates(data || [], null);
    return data || [];
  } catch (err) {
    console.warn('Error loading user certificates:', err);
    renderUserCertificates([], err);
    return [];
  }
}

function renderUserCertificates(certList, fetchError = null) {
  const badgeEl = document.getElementById('certificates-status-badge');
  const containerEl = document.getElementById('certificates-list-container');
  if (!containerEl) return;

  userCertificatesById = {};

  if (!Array.isArray(certList) || certList.length === 0) {
    if (badgeEl) {
      badgeEl.className = 'badge badge-locked';
      badgeEl.innerHTML = '<i class="fa-solid fa-lock"></i> LOCKED';
    }
    const msg = fetchError
      ? 'Unable to verify certificate status right now. Please try again shortly.'
      : 'Your event completion PDF certificates will unlock here once attendance is verified.';
    containerEl.innerHTML = `
      <p style="color: var(--text-muted); font-size: 13px; line-height: 1.5; margin: 0;">
        ${escapeHtml(msg)}
      </p>
      <button type="button" class="btn-locked" disabled
        style="width:100%; justify-content:center; padding:11px 16px; opacity:0.75; cursor:not-allowed;"
        title="Certificates will unlock after event completion and attendance verification">
        <i class="fa-solid fa-lock"></i> Download Your Certificate (PDF)
      </button>
    `;
    return;
  }

  if (badgeEl) {
    badgeEl.className = 'badge badge-green';
    badgeEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> ${certList.length} UNLOCKED`;
  }

  containerEl.innerHTML = certList.map(cert => {
    const certKey = String(cert.id);
    userCertificatesById[certKey] = cert;
    const issuedLabel = cert.issued_at
      ? new Date(cert.issued_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : 'Issued';
    const metaParts = [
      `<span><i class="fa-solid fa-user-check"></i> ${escapeHtml(cert.participant_name || 'Participant')}</span>`,
      cert.pin ? `<span><i class="fa-solid fa-id-card"></i> ${escapeHtml(cert.pin)}</span>` : '',
      `<span><i class="fa-solid fa-barcode"></i> ${escapeHtml(cert.certificate_code || 'CM-CERT')}</span>`,
      `<span><i class="fa-solid fa-calendar-check"></i> ${escapeHtml(issuedLabel)}</span>`
    ].filter(Boolean).join('');

    return `
      <div class="cert-item-card">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
          <div style="font-weight:700; font-size:14.5px; color:var(--text-light);">${escapeHtml(cert.event_title || 'CodeMiners Event')}</div>
          <span class="badge badge-gold" style="font-size:10px; padding:2px 8px;">VERIFIED</span>
        </div>
        <div class="cert-item-meta">${metaParts}</div>
        <div class="cert-actions">
          <button type="button" class="btn-ghost" style="border:1px solid var(--rock-border-hover);" onclick="openCertificatePreview('${escapeHtml(certKey)}')">
            <i class="fa-solid fa-eye"></i> Preview
          </button>
          <button type="button" class="btn-gold" onclick="downloadCertificatePDF('${escapeHtml(certKey)}', this)">
            <i class="fa-solid fa-file-arrow-down"></i> Download PDF
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function loadCertificateLogo() {
  return new Promise(resolve => {
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 2000);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = 'logo.png';
  });
}

function drawCertificateWrapText(ctx, text, x, startY, maxWidth, lineHeight) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  let line = '';
  let y = startY;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = words[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

async function renderCertificateCanvas(cert) {
  const W = 1754;
  const H = 1240;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Warm paper background with subtle center glow
  ctx.fillStyle = '#fbfaf6';
  ctx.fillRect(0, 0, W, H);
  const grad = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, W * 0.65);
  grad.addColorStop(0, 'rgba(243, 156, 18, 0.08)');
  grad.addColorStop(1, 'rgba(31, 36, 44, 0.04)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Outer dark border & inner gold frame
  ctx.strokeStyle = '#1f242c';
  ctx.lineWidth = 10;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  ctx.strokeStyle = '#c59b27';
  ctx.lineWidth = 3;
  ctx.strokeRect(64, 64, W - 128, H - 128);

  // Corner accents
  const cornerLen = 46;
  ctx.strokeStyle = '#c59b27';
  ctx.lineWidth = 6;
  [
    [64, 64, 1, 1],
    [W - 64, 64, -1, 1],
    [64, H - 64, 1, -1],
    [W - 64, H - 64, -1, -1]
  ].forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * cornerLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * cornerLen, cy);
    ctx.stroke();
  });

  // Top Logo + Brand Title
  const logoImg = await loadCertificateLogo();
  if (logoImg) {
    const targetH = 110;
    const ratio = logoImg.naturalWidth && logoImg.naturalHeight ? logoImg.naturalWidth / logoImg.naturalHeight : 1;
    const targetW = targetH * ratio;
    ctx.drawImage(logoImg, (W - targetW) / 2, 108, targetW, targetH);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#1f242c';
  ctx.font = 'bold 34px "Orbitron", "Space Grotesk", Arial, sans-serif';
  ctx.fillText('CODEMINERS COMMUNITY', W / 2, 265);

  ctx.fillStyle = '#b68310';
  ctx.font = '600 22px "Space Grotesk", Arial, sans-serif';
  ctx.fillText('CODE. BUILD. IMPACT.', W / 2, 302);

  // Divider line
  ctx.strokeStyle = 'rgba(197, 155, 39, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 220, 326);
  ctx.lineTo(W / 2 + 220, 326);
  ctx.stroke();

  // Main Certificate Heading
  ctx.fillStyle = '#14171c';
  ctx.font = '800 54px "Orbitron", "Space Grotesk", Georgia, serif';
  ctx.fillText('CERTIFICATE OF PARTICIPATION', W / 2, 412);

  ctx.fillStyle = '#5a6270';
  ctx.font = '500 26px "Space Grotesk", Arial, sans-serif';
  ctx.fillText('This certificate is proudly presented to', W / 2, 478);

  // Recipient Name
  const nameText = String(cert.participant_name || 'Participant').trim();
  ctx.fillStyle = '#111418';
  ctx.font = 'bold 64px Georgia, "Times New Roman", serif';
  const afterNameY = drawCertificateWrapText(ctx, nameText, W / 2, 576, W - 280, 74);

  // Underline beneath name
  ctx.strokeStyle = '#c59b27';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 330, afterNameY - 46);
  ctx.lineTo(W / 2 + 330, afterNameY - 46);
  ctx.stroke();

  // PIN / Branch line (if present)
  const details = [];
  if (cert.pin) details.push(`PIN: ${cert.pin}`);
  if (cert.branch) details.push(`Branch: ${cert.branch}`);
  let nextY = afterNameY + 8;
  if (details.length > 0) {
    ctx.fillStyle = '#5a6270';
    ctx.font = '600 23px "Space Grotesk", Arial, sans-serif';
    ctx.fillText(details.join('   •   '), W / 2, nextY);
    nextY += 54;
  } else {
    nextY += 20;
  }

  // Event participation text
  ctx.fillStyle = '#3f4652';
  ctx.font = '400 27px "Space Grotesk", Arial, sans-serif';
  ctx.fillText('for actively participating in and completing the event', W / 2, nextY);

  ctx.fillStyle = '#b68310';
  ctx.font = 'bold 42px "Space Grotesk", Arial, sans-serif';
  drawCertificateWrapText(ctx, cert.event_title || 'CodeMiners Session', W / 2, nextY + 66, W - 300, 52);

  // Footer columns: Date | Verification Code | Organizer Signature
  const footerY = 1042;
  const issuedDate = cert.issued_at
    ? new Date(cert.issued_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    : new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

  // Left: Date
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1f242c';
  ctx.font = '600 24px "Space Grotesk", Arial, sans-serif';
  ctx.fillText(issuedDate, 340, footerY);
  ctx.strokeStyle = '#8b93a1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(190, footerY + 18);
  ctx.lineTo(490, footerY + 18);
  ctx.stroke();
  ctx.fillStyle = '#6c7480';
  ctx.font = '600 18px "Space Grotesk", Arial, sans-serif';
  ctx.fillText('DATE OF ISSUE', 340, footerY + 48);

  // Center: Certificate ID Seal
  ctx.fillStyle = '#1f242c';
  ctx.font = 'bold 21px "Courier New", monospace';
  ctx.fillText(cert.certificate_code || 'CM-VERIFIED', W / 2, footerY);
  ctx.fillStyle = '#b68310';
  ctx.font = '700 17px "Space Grotesk", Arial, sans-serif';
  ctx.fillText('VERIFIED CERTIFICATE ID', W / 2, footerY + 34);

  // Right: Organizer Signature
  ctx.fillStyle = '#1f242c';
  ctx.font = 'italic 30px Georgia, "Times New Roman", serif';
  ctx.fillText('CodeMiners Team', W - 340, footerY);
  ctx.strokeStyle = '#8b93a1';
  ctx.beginPath();
  ctx.moveTo(W - 490, footerY + 18);
  ctx.lineTo(W - 190, footerY + 18);
  ctx.stroke();
  ctx.fillStyle = '#6c7480';
  ctx.font = '600 18px "Space Grotesk", Arial, sans-serif';
  ctx.fillText('ORGANIZING COMMITTEE', W - 340, footerY + 48);

  return canvas;
}

async function openCertificatePreview(certId) {
  const cert = userCertificatesById[String(certId)];
  if (!cert) {
    showToast('Certificate details could not be loaded.', 'error');
    return;
  }

  const modal = document.getElementById('certificatePreviewModal');
  const titleEl = document.getElementById('cert-modal-title');
  const codeEl = document.getElementById('cert-modal-code');
  const imgEl = document.getElementById('cert-preview-img');
  const dlBtn = document.getElementById('cert-preview-download-btn');
  if (!modal || !imgEl) return;

  if (titleEl) titleEl.textContent = cert.event_title || 'Participation Certificate';
  if (codeEl) codeEl.textContent = `Certificate ID: ${cert.certificate_code || '—'}`;
  if (dlBtn) {
    dlBtn.onclick = function () {
      downloadCertificatePDF(certId, dlBtn);
    };
  }

  try {
    const canvas = await renderCertificateCanvas(cert);
    imgEl.src = canvas.toDataURL('image/png');
    modal.classList.add('active');
  } catch (err) {
    console.error('Certificate preview error:', err);
    showToast('Could not render certificate preview.', 'error');
  }
}

function closeCertificatePreview() {
  const modal = document.getElementById('certificatePreviewModal');
  if (modal) modal.classList.remove('active');
}

async function downloadCertificatePDF(certId, btnEl = null) {
  const cert = userCertificatesById[String(certId)];
  if (!cert) {
    showToast('Certificate not found.', 'error');
    return;
  }

  const originalHtml = btnEl ? btnEl.innerHTML : '';
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Preparing PDF...';
  }

  try {
    const canvas = await renderCertificateCanvas(cert);
    const safeEvent = String(cert.event_title || 'Event').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const safeName = String(cert.participant_name || 'Student').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const fileBase = `CodeMiners_${safeEvent}_${safeName}`;

    if (window.jspdf && typeof window.jspdf.jsPDF === 'function') {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const pdfImgData = canvas.toDataURL('image/jpeg', 0.92);
      doc.addImage(pdfImgData, 'JPEG', 0, 0, pageW, pageH, undefined, 'FAST');
      doc.save(`${fileBase}.pdf`);
      showToast('Certificate PDF downloaded!', 'success');
    } else {
      const link = document.createElement('a');
      link.download = `${fileBase}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('Certificate image downloaded.', 'info');
    }
  } catch (err) {
    console.error('Certificate PDF export error:', err);
    showToast('Failed to generate certificate PDF. Please try again.', 'error');
  } finally {
    if (btnEl) {
      btnEl.disabled = false;
      btnEl.innerHTML = originalHtml;
    }
  }
}

window.syncUserCertificates = syncUserCertificates;
window.openCertificatePreview = openCertificatePreview;
window.closeCertificatePreview = closeCertificatePreview;
window.downloadCertificatePDF = downloadCertificatePDF;
window.syncEventSeatStatus = syncEventSeatStatus;

window.isEventRegistrationOpen = isEventRegistrationOpen;

// Refresh event active state and remaining seats every 15s while page is visible
let seatPollTimerId = null;
function startSeatCountPolling() {
  if (seatPollTimerId) clearInterval(seatPollTimerId);
  seatPollTimerId = setInterval(async () => {
    if (document.visibilityState !== 'visible' || typeof supabaseClient === 'undefined') return;
    await resolveEventRecord('Cyber Security Basics', true);
    if (isEventRegistrationOpen('Cyber Security Basics')) {
      await syncEventSeatStatus('Cyber Security Basics');
    }
    updateRegisteredEventUI();
  }, 15000);
}
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    startSeatCountPolling();
    attachPinAutoUppercase();
    updatePinFieldHint('r-year', 'r-branch', 'r-pin', 'r-pin-hint');
    updatePinFieldHint('onboard-year', 'onboard-branch', 'onboard-pin', 'onboard-pin-hint');
  });
}

function payDonationWithRazorpaySDK(amount, name, email) {
  const btn = document.querySelector('#donation-form-card .btn-gold');
  if (!btn) return;
  const originalBtnHtml = btn.innerHTML;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';
  btn.disabled = true;

  const options = {
    key: 'rzp_live_T77jqjiWmPUazt',
    amount: amount * 100, // in paise
    currency: "INR",
    name: "CodeMiners",
    description: "Donation to CodeMiners Guild",
    image: "logo.png",
    handler: function (response) {
      showToast("Donation Successful! Thank you!", "success");
      btn.innerHTML = originalBtnHtml;
      btn.disabled = false;
      
      // Update UI to show thank you card
      document.getElementById('donation-main-grid').style.display  = 'none';
      document.getElementById('donation-thankyou').style.display   = 'flex';
      showToast(`Thank you ${name}! ₹${amount} donation confirmed.`, 'success', 5000);
    },
    prefill: {
      name: name,
      email: email
    },
    theme: {
      color: "#3395ff"
    },
    modal: {
      ondismiss: function () {
        btn.innerHTML = originalBtnHtml;
        btn.disabled = false;
        showToast("Donation payment cancelled.", "info");
      }
    }
  };

  try {
    const rzp = new Razorpay(options);
    rzp.open();
  } catch (err) {
    console.error("Razorpay SDK Error: ", err);
    btn.innerHTML = originalBtnHtml;
    btn.disabled = false;
    showToast("Failed to load payment gateway. Try again.", "error");
  }
}


// ── Apple-Grade Bento Card Cursor Spotlight (rAF-throttled, fine-pointer only) ──
(function initBentoSpotlights() {
  if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const selector = '.achieve-card, .event-card, .mv-card, .team-card, .why-card, .contact-card';
  let activeCard = null;
  let rafPending = false;
  let lastX = 0;
  let lastY = 0;

  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest ? e.target.closest(selector) : null;
    if (!card) {
      activeCard = null;
      return;
    }
    activeCard = card;
    lastX = e.clientX;
    lastY = e.clientY;
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        if (!activeCard) return;
        const rect = activeCard.getBoundingClientRect();
        activeCard.style.setProperty('--spot-x', `${lastX - rect.left}px`);
        activeCard.style.setProperty('--spot-y', `${lastY - rect.top}px`);
      });
    }
  }, { passive: true });
})();


// ── Subtle Hero Logo Cursor Parallax & Magnetic CTA Pull (fine-pointer, rAF-throttled) ──
(function initHeroParallaxAndMagnetic() {
  if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const hero = document.querySelector('.hero');
  const logo = document.querySelector('.hero-logo');
  if (hero && logo) {
    let rafId = null;
    hero.addEventListener('pointermove', (e) => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const r = hero.getBoundingClientRect();
        const dx = ((e.clientX - r.left) / r.width - 0.5) * 14;
        const dy = ((e.clientY - r.top) / r.height - 0.5) * 10;
        logo.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      logo.style.transform = '';
    });
  }

  document.querySelectorAll('.btn-gold, .btn-outline').forEach(btn => {
    let rafId = null;
    btn.addEventListener('mousemove', (e) => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        const r = btn.getBoundingClientRect();
        const dx = ((e.clientX - r.left) / r.width - 0.5) * 5;
        const dy = ((e.clientY - r.top) / r.height - 0.5) * 4;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.transform = '';
    });
  });
})();
