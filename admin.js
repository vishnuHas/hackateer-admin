/**
 * AETHER Admin Hub Controls
 * Handles cohort creation, real-time sandbox preview syncing, input validators, and localStorage.
 * Admin auth is standalone — uses username/password, no Firebase dependency.
 */

/* ==========================================================================
   ADMIN CREDENTIAL GUARD
   Credentials: vishnu / 123  (stored in sessionStorage for this tab only)
   ========================================================================== */
(function injectAdminLoginOverlay() {
  // If already authenticated this session, skip overlay entirely
  if (sessionStorage.getItem('aether_admin_session') === 'true') return;

  // Hide admin panel content until credentials are verified
  document.documentElement.style.setProperty('--admin-content-display', 'none');
  const hideStyle = document.createElement('style');
  hideStyle.id = 'admin-content-hide';
  hideStyle.textContent = 'header, main { visibility: hidden !important; }';
  document.head.appendChild(hideStyle);

  // Inject overlay styles
  const s = document.createElement('style');
  s.textContent = `
    #admin-login-overlay {
      position: fixed; inset: 0; z-index: 99999;
      background: linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #0d0d1f 100%);
      display: flex; align-items: center; justify-content: center;
      font-family: 'Plus Jakarta Sans', sans-serif;
    }
    #admin-login-overlay .al-card {
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 20px;
      padding: 44px 40px 36px;
      width: 100%; max-width: 380px;
      backdrop-filter: blur(20px);
      box-shadow: 0 30px 80px rgba(0,0,0,0.5);
    }
    #admin-login-overlay .al-logo {
      display: flex; align-items: center; gap: 10px;
      margin-bottom: 28px;
    }
    #admin-login-overlay .al-logo-icon {
      font-size: 1.6rem; color: #a78bfa;
    }
    #admin-login-overlay .al-logo-text {
      font-size: 1.3rem; font-weight: 800; color: #f1f5f9; letter-spacing: 2px;
    }
    #admin-login-overlay .al-logo-badge {
      font-size: 0.6rem; font-weight: 700; color: #a78bfa;
      background: rgba(167,139,250,0.15); border: 1px solid rgba(167,139,250,0.3);
      border-radius: 4px; padding: 2px 6px; letter-spacing: 1px;
    }
    #admin-login-overlay h2 {
      color: #f1f5f9; font-size: 1.4rem; font-weight: 700; margin: 0 0 6px;
    }
    #admin-login-overlay p {
      color: #94a3b8; font-size: 0.82rem; margin: 0 0 28px;
    }
    #admin-login-overlay .al-field {
      position: relative; margin-bottom: 16px;
    }
    #admin-login-overlay .al-field i {
      position: absolute; left: 14px; top: 50%; transform: translateY(-50%);
      color: #64748b; font-size: 0.85rem;
    }
    #admin-login-overlay input {
      width: 100%; padding: 12px 14px 12px 38px;
      background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1);
      border-radius: 10px; color: #f1f5f9; font-size: 0.9rem;
      font-family: inherit; outline: none; box-sizing: border-box;
      transition: border-color 0.2s;
    }
    #admin-login-overlay input::placeholder { color: #475569; }
    #admin-login-overlay input:focus { border-color: #a78bfa; }
    #admin-login-overlay .al-error {
      color: #f87171; font-size: 0.78rem; margin: -8px 0 12px 2px; display: none;
    }
    #admin-login-overlay .al-btn {
      width: 100%; padding: 13px;
      background: linear-gradient(135deg, #7c3aed, #a78bfa);
      border: none; border-radius: 10px; color: #fff;
      font-size: 0.95rem; font-weight: 700; font-family: inherit;
      cursor: pointer; margin-top: 8px;
      transition: opacity 0.2s, transform 0.1s;
    }
    #admin-login-overlay .al-btn:hover { opacity: 0.9; transform: translateY(-1px); }
    #admin-login-overlay .al-btn:active { transform: translateY(0); }
  `;
  document.head.appendChild(s);

  // Build overlay HTML
  const overlay = document.createElement('div');
  overlay.id = 'admin-login-overlay';
  overlay.innerHTML = `
    <div class="al-card">
      <div class="al-logo">
        <span class="al-logo-icon">▲</span>
        <span class="al-logo-text">AETHER</span>
        <span class="al-logo-badge">ADMIN</span>
      </div>
      <h2>Admin Access</h2>
      <p>Enter your administrator credentials to continue</p>
      <div class="al-field">
        <i class="fa-solid fa-user"></i>
        <input type="text" id="al-username" placeholder="Username" autocomplete="off">
      </div>
      <div class="al-field">
        <i class="fa-solid fa-lock"></i>
        <input type="password" id="al-password" placeholder="Password" autocomplete="off">
      </div>
      <div class="al-error" id="al-error">Invalid username or password</div>
      <button class="al-btn" id="al-submit">Sign in to Admin Panel</button>
    </div>
  `;
  document.body.appendChild(overlay);

  function attemptLogin() {
    const user = document.getElementById('al-username').value.trim();
    const pass = document.getElementById('al-password').value;
    const errEl = document.getElementById('al-error');

    if (user === 'vishnu' && pass === '123') {
      sessionStorage.setItem('aether_admin_session', 'true');
      overlay.remove();
      // Reveal admin panel content
      const hideStyle = document.getElementById('admin-content-hide');
      if (hideStyle) hideStyle.remove();
      fetchAndRenderManagedCohorts();
    } else {
      errEl.style.display = 'block';
      document.getElementById('al-password').value = '';
      document.getElementById('al-password').focus();
    }
  }

  document.getElementById('al-submit').addEventListener('click', attemptLogin);
  document.getElementById('al-password').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') attemptLogin();
  });
  document.getElementById('al-username').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('al-password').focus();
  });
})();

document.addEventListener('DOMContentLoaded', () => {
  let editingCohortId = null;
  const btnCancelEdit = document.getElementById('btn-cancel-edit');

  // If already authenticated this session, load data directly
  if (sessionStorage.getItem('aether_admin_session') === 'true') {
    fetchAndRenderManagedCohorts();
  }

  /* ==========================================================================
     1. CUSTOM CURSOR TRACKING
     ========================================================================== */
  const cursor = document.querySelector('.custom-cursor');
  const follower = document.querySelector('.custom-cursor-follower');
  
  let mouseX = 0, mouseY = 0;
  let followerX = 0, followerY = 0;
  
  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    
    if (cursor) {
      cursor.style.left = `${mouseX}px`;
      cursor.style.top = `${mouseY}px`;
    }
  });
  
  function updateFollower() {
    followerX += (mouseX - followerX) * 0.15;
    followerY += (mouseY - followerY) * 0.15;
    
    if (follower) {
      follower.style.left = `${followerX}px`;
      follower.style.top = `${followerY}px`;
    }
    requestAnimationFrame(updateFollower);
  }
  updateFollower();
  
  // Custom cursor hover listeners
  function attachCursorHover(elements) {
    elements.forEach(el => {
      el.addEventListener('mouseenter', () => {
        cursor?.classList.add('hovered');
        follower?.classList.add('hovered');
      });
      el.addEventListener('mouseleave', () => {
        cursor?.classList.remove('hovered');
        follower?.classList.remove('hovered');
      });
    });
  }
  
  // Attach cursor hovering to all interactive items on load
  function refreshCursorHover() {
    attachCursorHover(document.querySelectorAll('a, button, input, select, textarea, .cohort-row, .row-btn-delete, .row-btn-view, .tab-label, .fee-tab, .file-upload-zone'));
  }
  refreshCursorHover();

  /* ==========================================================================
     2. LIVE CLOCK
     ========================================================================== */
  const clockElement = document.getElementById('live-clock');
  
  function updateClock() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    if (clockElement) {
      clockElement.textContent = `${hours}:${minutes}`;
    }
  }
  updateClock();
  setInterval(updateClock, 1000);

  /* ==========================================================================
     3. LIVE SANDBOX PREVIEW BINDING
     ========================================================================== */
  const form = document.getElementById('hackathon-form');
  const hackName = document.getElementById('hack-name');
  const hackDesc = document.getElementById('hack-desc');
  const teamMin = document.getElementById('team-min');
  const teamMax = document.getElementById('team-max');
  const hackPrice = document.getElementById('hack-price');
  const hackPrizePool = document.getElementById('hack-prize-pool');
  const hackStart = document.getElementById('hack-start');
  const hackEnd = document.getElementById('hack-end');
  const hackRegEnd = document.getElementById('hack-reg-end');
  const hackSubmitEnd = document.getElementById('hack-submit-end');
  const hackWinnerDate = document.getElementById('hack-winner-date');
  const hackPreset = document.getElementById('hack-preset');
  const customImgGroup = document.getElementById('custom-image-url-group');
  const hackImgUrl = document.getElementById('hack-image-url');

  // Registration fee toggles
  const feeTypeRadios = document.querySelectorAll('input[name="feeType"]');
  const feeTabs = document.querySelectorAll('.fee-tab');
  const paidPriceWrapper = document.getElementById('paid-price-input-wrapper');
  let activeFeeType = 'free'; // 'free' or 'paid'

  // Dynamic tags input elements
  const tagsInputContainer = document.getElementById('tags-input-container');
  const tagsWrapper = document.getElementById('tags-wrapper');
  const hackTagsInput = document.getElementById('hack-tags-input');
  let themesList = [];

  // Image Source tabs select & file inputs
  const imageSourceRadios = document.querySelectorAll('input[name="imageSource"]');
  const tabLabels = document.querySelectorAll('.tab-label');
  const presetSelectGroup = document.getElementById('preset-select-group');
  const uploadFileGroup = document.getElementById('upload-file-group');
  const hackImageFile = document.getElementById('hack-image-file');
  const fileUploadZone = document.getElementById('file-upload-zone');
  const uploadFileName = document.getElementById('upload-file-name');

  let activeImageSource = 'preset';
  let uploadedBase64 = '';

  // Preview elements
  const prevTitle = document.getElementById('preview-title');
  const prevDesc = document.getElementById('preview-desc');
  const prevPrice = document.getElementById('preview-price');
  const prevPrizePool = document.getElementById('preview-prize-pool');
  const prevDates = document.getElementById('preview-dates');
  const prevLogo = document.getElementById('preview-logo');
  const prevBg = document.getElementById('preview-bg');

  // Unsplash Image Presets matching tracks
  const presets = {
    'preset-ai': 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500&h=300&fit=crop',
    'preset-web': 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=500&h=300&fit=crop',
    'preset-design': 'https://images.unsplash.com/photo-1618005198143-d366746924c5?w=500&h=300&fit=crop',
    'preset-open': 'https://images.unsplash.com/photo-1607799279861-4dd421887fb3?w=500&h=300&fit=crop'
  };

  // Dynamic tags listeners
  if (hackTagsInput) {
    tagsInputContainer.addEventListener('click', (e) => {
      if (e.target === tagsInputContainer || e.target === tagsWrapper) {
        hackTagsInput.focus();
      }
    });

    hackTagsInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        const value = hackTagsInput.value.trim().replace(/,/g, '');
        if (value) {
          addThemeTag(value);
        }
      }
    });

    hackTagsInput.addEventListener('blur', () => {
      const value = hackTagsInput.value.trim().replace(/,/g, '');
      if (value) {
        addThemeTag(value);
      }
    });
  }

  function addThemeTag(tagText) {
    const sanitized = tagText.trim();
    if (!sanitized) return;
    
    // Check duplicates
    const exists = themesList.some(t => t.toLowerCase() === sanitized.toLowerCase());
    if (!exists) {
      themesList.push(sanitized);
      renderThemeTags();
      updatePreview();
      tagsInputContainer.classList.remove('invalid');
    }
    hackTagsInput.value = '';
  }

  function removeThemeTag(index) {
    themesList.splice(index, 1);
    renderThemeTags();
    updatePreview();
  }

  function renderThemeTags() {
    if (!tagsWrapper) return;
    tagsWrapper.innerHTML = '';
    
    themesList.forEach((tag, idx) => {
      const tagEl = document.createElement('span');
      tagEl.className = 'tag-pill';
      tagEl.innerHTML = `
        <span>${tag}</span>
        <i class="fa-solid fa-xmark" data-index="${idx}"></i>
      `;
      tagEl.querySelector('i').addEventListener('click', (e) => {
        e.stopPropagation();
        removeThemeTag(idx);
      });
      tagsWrapper.appendChild(tagEl);
    });
  }

  // Registration Fee Selector
  feeTypeRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      activeFeeType = e.target.value;
      
      feeTabs.forEach(tab => {
        if (tab.getAttribute('data-fee') === activeFeeType) {
          tab.classList.add('active');
        } else {
          tab.classList.remove('active');
        }
      });
      
      if (activeFeeType === 'free') {
        paidPriceWrapper.classList.add('hidden');
        hackPrice.value = 0;
      } else {
        paidPriceWrapper.classList.remove('hidden');
        hackPrice.value = 0;
        hackPrice.focus();
      }
      
      updatePreview();
    });
  });

  // Image source picker tabs toggler
  imageSourceRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
      activeImageSource = e.target.value;
      
      tabLabels.forEach(label => {
        if (label.getAttribute('data-source') === activeImageSource) {
          label.classList.add('active');
        } else {
          label.classList.remove('active');
        }
      });
      
      if (activeImageSource === 'preset') {
        presetSelectGroup.classList.remove('hidden');
        uploadFileGroup.classList.add('hidden');
        customImgGroup.classList.add('hidden');
      } else if (activeImageSource === 'upload') {
        presetSelectGroup.classList.add('hidden');
        uploadFileGroup.classList.remove('hidden');
        customImgGroup.classList.add('hidden');
      } else if (activeImageSource === 'url') {
        presetSelectGroup.classList.add('hidden');
        uploadFileGroup.classList.add('hidden');
        customImgGroup.classList.remove('hidden');
      }
      
      updatePreview();
    });
  });

  // Click file selector
  if (fileUploadZone) {
    fileUploadZone.addEventListener('click', () => {
      hackImageFile.click();
    });
  }

  // Change file selection
  if (hackImageFile) {
    hackImageFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        handleImageFile(file);
      }
    });
  }

  // Drag & drop file area events
  if (fileUploadZone) {
    ['dragenter', 'dragover'].forEach(eventName => {
      fileUploadZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        fileUploadZone.classList.add('dragover');
      }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      fileUploadZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        e.stopPropagation();
        fileUploadZone.classList.remove('dragover');
      }, false);
    });

    fileUploadZone.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const file = dt.files[0];
      if (file) {
        handleImageFile(file);
      }
    }, false);
  }

  function handleImageFile(file) {
    if (!file.type.startsWith('image/')) {
      alert('Please upload an image file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      alert('File size exceeds 2MB limit.');
      return;
    }
    
    const reader = new FileReader();
    reader.onload = (e) => {
      uploadedBase64 = e.target.result;
      if (uploadFileName) {
        uploadFileName.textContent = `Selected: ${file.name}`;
        uploadFileName.classList.remove('hidden');
      }
      // Remove any invalid styles
      uploadFileGroup.classList.remove('invalid');
      updatePreview();
    };
    reader.readAsDataURL(file);
  }

  function updatePreview() {
    // Title
    prevTitle.textContent = hackName.value.trim() || 'Hackathon Title';
    
    // Description
    prevDesc.textContent = hackDesc.value.trim() || 'Workspace description abstract will dynamically render here when you type in the form.';
    
    // Price
    const priceVal = parseInt(hackPrice.value) || 0;
    prevPrice.textContent = priceVal > 0 ? `₹${priceVal}` : 'Free';

    // Prize Pool
    const prizeVal = parseInt(hackPrizePool.value) || 0;
    prevPrizePool.textContent = prizeVal > 0 ? `₹${prizeVal.toLocaleString('en-IN')}` : '₹0';
    
    // Dates
    const startVal = hackStart.value ? formatDate(hackStart.value) : 'Start';
    const endVal = hackEnd.value ? formatDate(hackEnd.value) : 'End';
    prevDates.textContent = `• ${startVal} - ${endVal}`;
    
    // Builders
    const prevBuilders = document.getElementById('preview-builders');
    if (prevBuilders) {
      prevBuilders.innerHTML = `<i class="fa-solid fa-user-group"></i> ${teamMin.value}-${teamMax.value}`;
    }
    
    // Dynamic Theme Logo Selection
    if (prevLogo) {
      prevLogo.className = '';
      if (themesList.length > 0) {
        const primaryTag = themesList[0].toLowerCase();
        
        // Match tag keywords
        if (primaryTag.includes('ai') || primaryTag.includes('agent') || primaryTag.includes('neural') || primaryTag.includes('learn') || primaryTag.includes('auto')) {
          prevLogo.className = 'fa-solid fa-robot';
        } else if (primaryTag.includes('web3') || primaryTag.includes('key') || primaryTag.includes('crypto') || primaryTag.includes('zk') || primaryTag.includes('solana') || primaryTag.includes('eth') || primaryTag.includes('chain')) {
          prevLogo.className = 'fa-solid fa-key';
        } else if (primaryTag.includes('design') || primaryTag.includes('ui') || primaryTag.includes('ux') || primaryTag.includes('visual') || primaryTag.includes('canvas') || primaryTag.includes('front')) {
          prevLogo.className = 'fa-solid fa-bezier-curve';
        } else if (primaryTag.includes('open') || primaryTag.includes('github') || primaryTag.includes('git') || primaryTag.includes('oss')) {
          prevLogo.className = 'fa-brands fa-github';
        } else {
          prevLogo.className = 'fa-solid fa-code'; // generic fallback
        }
      } else {
        prevLogo.className = 'fa-solid fa-circle-question';
      }
    }

    // Image URL preset/custom/upload
    if (activeImageSource === 'preset') {
      prevBg.src = presets[hackPreset.value] || presets['preset-ai'];
    } else if (activeImageSource === 'upload') {
      prevBg.src = uploadedBase64 || presets['preset-ai'];
    } else if (activeImageSource === 'url') {
      prevBg.src = hackImgUrl.value.trim() || presets['preset-ai'];
    }
  }

  // Format YYYY-MM-DD to "MMM DD" (e.g. "Jun 10")
  function formatDate(dateString) {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[d.getMonth()]} ${d.getDate()}`;
  }

  // Bind input listeners
  [hackName, hackDesc, hackPrice, hackPrizePool, hackStart, hackEnd, hackRegEnd, hackSubmitEnd, hackWinnerDate, hackPreset, hackImgUrl].forEach(input => {
    if (input) {
      input.addEventListener('input', updatePreview);
      input.addEventListener('change', updatePreview);
    }
  });

  // Init Date Fields to sensible defaults
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  const submitDeadline = new Date(today);
  submitDeadline.setDate(submitDeadline.getDate() + 6);
  
  const nextWeek = new Date(today);
  nextWeek.setDate(nextWeek.getDate() + 7);
  
  const winnerDate = new Date(today);
  winnerDate.setDate(winnerDate.getDate() + 8);

  hackRegEnd.value = today.toISOString().split('T')[0];
  hackStart.value = tomorrow.toISOString().split('T')[0];
  hackSubmitEnd.value = submitDeadline.toISOString().split('T')[0];
  hackEnd.value = nextWeek.toISOString().split('T')[0];
  hackWinnerDate.value = winnerDate.toISOString().split('T')[0];
  updatePreview();

  /* ==========================================================================
     4. FORM VALIDATION & PERSISTENCE (CRUD)
     ========================================================================== */
  const toastSuccess = document.getElementById('toast-success');
  const emptyState = document.getElementById('empty-state');
  const cohortsListContainer = document.getElementById('cohorts-active-list');
  const managedCount = document.getElementById('managed-count');
  const rosterModal = document.getElementById('cohort-details-modal');
  const btnCloseRoster = document.getElementById('btn-close-roster');
  const btnCloseRosterX = document.getElementById('btn-close-roster-x');

  // Fetch and render managed cohorts from Supabase
  async function fetchAndRenderManagedCohorts() {
    const { data: cohorts, error } = await supabaseClient
      .from('hackathons')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching cohorts:', error);
      return;
    }
    
    // Update count labels
    managedCount.textContent = `${cohorts.length} cohort${cohorts.length !== 1 ? 's' : ''} active`;
    
    if (cohorts.length === 0) {
      emptyState.classList.remove('hidden');
      cohortsListContainer.classList.add('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    cohortsListContainer.classList.remove('hidden');
    cohortsListContainer.innerHTML = '';

    cohorts.forEach((cohort) => {
      const row = document.createElement('div');
      row.className = 'cohort-row';
      
      let themeLabel = 'AI';
      let themeClass = 'ai';
      let themeIcon = 'fa-solid fa-robot';

      // Pick icon and display based on fallback/primary tag
      const primaryTag = (cohort.themes && cohort.themes.length > 0) ? cohort.themes[0].toLowerCase() : (cohort.theme || 'ai');
      
      if (primaryTag.includes('web3') || primaryTag.includes('key') || primaryTag.includes('crypto') || primaryTag.includes('zk') || primaryTag.includes('solana') || primaryTag.includes('eth') || primaryTag.includes('chain')) {
        themeLabel = 'Web3';
        themeClass = 'web';
        themeIcon = 'fa-solid fa-key';
      } else if (primaryTag.includes('design') || primaryTag.includes('ui') || primaryTag.includes('ux') || primaryTag.includes('visual') || primaryTag.includes('canvas') || primaryTag.includes('front')) {
        themeLabel = 'Design';
        themeClass = 'design';
        themeIcon = 'fa-solid fa-bezier-curve';
      } else if (primaryTag.includes('open') || primaryTag.includes('github') || primaryTag.includes('git') || primaryTag.includes('oss')) {
        themeLabel = 'Open';
        themeClass = 'open';
        themeIcon = 'fa-brands fa-github';
      } else if (primaryTag.includes('ai') || primaryTag.includes('agent') || primaryTag.includes('neural') || primaryTag.includes('learn') || primaryTag.includes('auto')) {
        themeLabel = 'AI';
        themeClass = 'ai';
        themeIcon = 'fa-solid fa-robot';
      } else {
        themeLabel = (cohort.themes && cohort.themes.length > 0) ? cohort.themes[0] : 'General';
        themeClass = 'open';
        themeIcon = 'fa-solid fa-code';
      }

      const formattedPrice = cohort.price > 0 ? `₹${cohort.price}` : 'Free';
      const formattedPrize = cohort.prize_pool > 0 ? `₹${Number(cohort.prize_pool).toLocaleString('en-IN')}` : '₹0';
      const buildersCount = cohort.total_registrations_count || (cohort.registrations ? cohort.registrations.totalBuilders : 0);
      
      row.innerHTML = `
        <div class="row-left">
          <div class="row-track-icon ${themeClass}" title="${themeLabel} Track">
            <i class="${themeIcon}"></i>
          </div>
          <div class="row-info">
            <div class="row-title">${cohort.name}</div>
            <div class="row-meta">
              <span><i class="fa-solid fa-user-group"></i> ${buildersCount} registered</span>
              <span><i class="fa-solid fa-tag"></i> Entry: ${formattedPrice}</span>
              <span><i class="fa-solid fa-trophy"></i> Prize: ${formattedPrize}</span>
              <span><i class="fa-regular fa-calendar"></i> ${formatDate(cohort.start_date)} - ${formatDate(cohort.end_date)}</span>
            </div>
          </div>
        </div>
        <div class="row-actions-group">
          <button class="row-btn-view" data-id="${cohort.id}" title="View Registrants Roster">
            <i class="fa-solid fa-users"></i>
          </button>
          <button class="row-btn-edit" data-id="${cohort.id}" title="Edit Hackathon Workspace">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
          <button class="row-btn-delete" data-id="${cohort.id}" title="Remove Hackathon Workspace">
            <i class="fa-regular fa-trash-can"></i>
          </button>
        </div>
      `;
      cohortsListContainer.appendChild(row);
    });

    // Attach view roster details listeners
    const viewButtons = document.querySelectorAll('.row-btn-view');
    viewButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(btn.getAttribute('data-id'));
        openRosterModal(id);
      });
    });

    // Attach edit listeners
    const editButtons = document.querySelectorAll('.row-btn-edit');
    editButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(btn.getAttribute('data-id'));
        startEditCohort(id);
      });
    });

    // Attach delete listeners
    const deleteButtons = document.querySelectorAll('.row-btn-delete');
    deleteButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(btn.getAttribute('data-id'));
        deleteCohort(id);
      });
    });

    refreshCursorHover();

    // Auto-open roster modal if set in sessionStorage (after page reload)
    const rosterCohortIdToOpen = sessionStorage.getItem('open_roster_cohort_id');
    if (rosterCohortIdToOpen) {
      sessionStorage.removeItem('open_roster_cohort_id');
      openRosterModal(parseInt(rosterCohortIdToOpen));
    }
  }

  // Open Details Modal and show registrants roster from `registrations` table
  async function openRosterModal(cohortId) {
    if (rosterModal) rosterModal.setAttribute('data-cohort-id', cohortId);

    const { data: cohortData, error: cohortErr } = await supabaseClient
      .from('hackathons')
      .select('name, price')
      .eq('id', cohortId)
      .single();

    if (rosterModal && cohortData) {
      rosterModal.setAttribute('data-cohort-price', cohortData.price || 0);
    }

    if (cohortErr || !cohortData) {
      console.error('Error fetching cohort:', cohortErr);
      return;
    }

    document.getElementById('modal-cohort-title').textContent = `${cohortData.name} - Team Registrations`;

    const { data: registrations, error: regErr } = await supabaseClient
      .from('registrations')
      .select('*')
      .eq('hackathon_id', cohortId)
      .order('created_at', { ascending: false });

    if (regErr) {
      console.error('Error fetching registrations:', regErr);
      return;
    }

    const regs = registrations || [];
    const totalTeams   = regs.length;
    const totalMembers = regs.reduce((sum, r) => sum + (r.members ? r.members.length : 0), 0);
    const avgSize      = totalTeams > 0 ? (totalMembers / totalTeams).toFixed(1) : '0.0';

    document.getElementById('stat-total-teams').textContent   = totalTeams;
    document.getElementById('stat-total-members').textContent = totalMembers;
    document.getElementById('stat-avg-size').textContent      = avgSize;

    const teamsList = document.getElementById('roster-teams-list');
    teamsList.innerHTML = '';

    if (regs.length === 0) {
      teamsList.innerHTML = `
        <div class="empty-cohorts" style="margin-top:20px;width:100%;display:flex;flex-direction:column;align-items:center;gap:12px;opacity:0.7;">
          <i class="fa-regular fa-folder-open" style="font-size:2.5rem;color:var(--text-tertiary);"></i>
          <p style="font-size:0.9rem;color:var(--text-secondary);font-weight:500;">No teams registered yet.</p>
        </div>
      `;
    } else {
      regs.forEach(reg => {
        const card = document.createElement('div');
        card.className = 'team-details-card';
        card.setAttribute('data-reg-id', reg.id);

        let memberRowsHTML = '';
        (reg.members || []).forEach(member => {
          const initial = (member.name || '?').charAt(0).toUpperCase();
          memberRowsHTML += `
            <div class="team-member-row">
              <div class="member-avatar-initial">${initial}</div>
              <div class="member-info">
                <span class="member-name">${member.name}</span>
                <span class="member-email">${member.email}</span>
              </div>
              <span class="member-role-tag">${member.role}</span>
            </div>
          `;
        });

        // Determine Status Badge, Actions, and Info Panels
        let statusBadgeClass = '';
        let statusBadgeText = '';
        let actionButtonsHTML = '';
        let paymentInfoHTML = '';
        let projectInfoHTML = '';

        if (reg.status === 'pending') {
          statusBadgeClass = 'pending';
          statusBadgeText = '⏳ Pending Idea Approval';
          actionButtonsHTML = `
            <button class="btn-approve btn-approve-idea" data-reg-id="${reg.id}"><i class="fa-solid fa-circle-check"></i> Approve Idea</button>
            <button class="btn-reject btn-reject-idea" data-reg-id="${reg.id}"><i class="fa-solid fa-circle-xmark"></i> Reject Idea</button>
          `;
        } else if (reg.status === 'rejected') {
          statusBadgeClass = 'rejected';
          statusBadgeText = '❌ Idea Rejected';
          actionButtonsHTML = `
            <button class="btn-approve btn-approve-idea" data-reg-id="${reg.id}"><i class="fa-solid fa-circle-check"></i> Approve Idea</button>
          `;
        } else if (reg.status === 'approved') {
          statusBadgeClass = 'pending';
          statusBadgeText = '💳 Awaiting Payment Details';
          actionButtonsHTML = `
            <button class="btn-reject btn-reject-idea" data-reg-id="${reg.id}"><i class="fa-solid fa-circle-xmark"></i> Reject Idea</button>
          `;
        } else if (reg.status === 'payment_submitted') {
          statusBadgeClass = 'pending';
          statusBadgeText = '⏳ Payment Verification Pending';
          paymentInfoHTML = `
            <div class="payment-verification-box" style="margin-top: 12px; padding: 12px; background: rgba(37,99,235,0.06); border: 1px solid rgba(37,99,235,0.2); border-radius: 10px;">
              <div style="font-size: 0.75rem; font-weight: 700; color: var(--accent-blue); text-transform: uppercase; margin-bottom: 4px;"><i class="fa-solid fa-receipt"></i> Submitted Payment</div>
              <div style="font-size: 0.85rem; color: var(--text-primary);">
                <strong>Amount Paid:</strong> ₹${reg.amount_paid} 
                <span style="margin: 0 8px; color: var(--text-tertiary);">|</span>
                <strong>UTR/Ref ID:</strong> <code style="background: rgba(255,255,255,0.2); padding: 2px 4px; border-radius: 4px; font-family: var(--font-mono); font-size: 0.8rem;">${reg.transaction_ref}</code>
              </div>
            </div>
          `;
          actionButtonsHTML = `
            <button class="btn-approve btn-approve-payment" data-reg-id="${reg.id}" style="background: linear-gradient(135deg, #059669, #10b981) !important;"><i class="fa-solid fa-circle-check"></i> Approve Payment</button>
            <button class="btn-reject btn-reject-payment" data-reg-id="${reg.id}"><i class="fa-solid fa-circle-xmark"></i> Reject Payment</button>
          `;
        } else if (reg.status === 'registered') {
          statusBadgeClass = 'approved';
          statusBadgeText = '✅ Registered';
          paymentInfoHTML = `
            <div class="payment-verification-box" style="margin-top: 12px; padding: 12px; background: rgba(16,185,129,0.06); border: 1px solid rgba(16,185,129,0.2); border-radius: 10px;">
              <div style="font-size: 0.75rem; font-weight: 700; color: var(--accent-green); text-transform: uppercase; margin-bottom: 4px;"><i class="fa-solid fa-receipt"></i> Verified Payment</div>
              <div style="font-size: 0.85rem; color: var(--text-primary);">
                <strong>Amount Paid:</strong> ₹${reg.amount_paid || 0} 
                <span style="margin: 0 8px; color: var(--text-tertiary);">|</span>
                <strong>UTR/Ref ID:</strong> <code style="background: rgba(255,255,255,0.2); padding: 2px 4px; border-radius: 4px; font-family: var(--font-mono); font-size: 0.8rem;">${reg.transaction_ref || 'N/A'}</code>
              </div>
            </div>
          `;
        }

        if (reg.project_submitted) {
          let liveUrlHTML = '';
          if (reg.project_live) {
            liveUrlHTML = `<div style="margin-top: 4px;"><strong>Live Demo:</strong> <a href="${reg.project_live}" target="_blank" style="color: var(--accent-blue); text-decoration: none;">${reg.project_live} <i class="fa-solid fa-external-link" style="font-size:0.75rem;"></i></a></div>`;
          }
          projectInfoHTML = `
            <div class="project-submission-box" style="margin-top: 14px; padding: 14px; background: var(--bg-secondary); border: 1.5px solid var(--border-color); border-radius: 12px;">
              <div style="font-size: 0.78rem; font-weight: 800; color: var(--accent-purple); text-transform: uppercase; margin-bottom: 8px; letter-spacing: 0.05em;"><i class="fa-solid fa-rocket"></i> Submitted Project Build</div>
              <div style="font-size: 0.9rem; font-weight: 700; color: var(--text-primary); margin-bottom: 4px;">${reg.project_name}</div>
              <div style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.4; margin-bottom: 10px; white-space: pre-line;">${reg.project_description}</div>
              <div style="font-size: 0.82rem; color: var(--text-primary);">
                <div><strong>GitHub Link:</strong> <a href="${reg.project_github}" target="_blank" style="color: var(--accent-blue); text-decoration: none;">${reg.project_github} <i class="fa-brands fa-github"></i></a></div>
                ${liveUrlHTML}
              </div>
            </div>
          `;
        }

        card.innerHTML = `
          <div class="team-card-header">
            <div class="team-card-title-group">
              <h4>${reg.team_name}</h4>
              <span class="team-member-count">${(reg.members || []).length} dev${(reg.members || []).length !== 1 ? 's' : ''}</span>
            </div>
            <span class="reg-status-badge ${statusBadgeClass}" id="status-badge-${reg.id}">${statusBadgeText}</span>
          </div>
          <div class="idea-section">
            <div class="idea-label"><i class="fa-solid fa-lightbulb"></i> Project Idea</div>
            <div class="idea-title">${reg.idea_title}</div>
            <div class="idea-desc">${reg.idea_description}</div>
          </div>
          ${paymentInfoHTML}
          ${projectInfoHTML}
          <div class="team-members-wrapper">${memberRowsHTML}</div>
          <div class="roster-action-row" id="action-row-${reg.id}">
            ${actionButtonsHTML}
          </div>
        `;

        teamsList.appendChild(card);
      });

      teamsList.querySelectorAll('.btn-approve-idea').forEach(btn => {
        btn.addEventListener('click', () => updateRegistrationStatus(btn.getAttribute('data-reg-id'), 'approved'));
      });
      teamsList.querySelectorAll('.btn-reject-idea').forEach(btn => {
        btn.addEventListener('click', () => updateRegistrationStatus(btn.getAttribute('data-reg-id'), 'rejected'));
      });
      teamsList.querySelectorAll('.btn-approve-payment').forEach(btn => {
        btn.addEventListener('click', () => verifyPayment(btn.getAttribute('data-reg-id'), true));
      });
      teamsList.querySelectorAll('.btn-reject-payment').forEach(btn => {
        btn.addEventListener('click', () => verifyPayment(btn.getAttribute('data-reg-id'), false));
      });
    }

    if (rosterModal) rosterModal.classList.add('active');
  }

  // Update a registration's status and refresh UI
  async function updateRegistrationStatus(regId, newStatus) {
    let updatePayload = { status: newStatus };
    if (newStatus === 'approved') {
      const price = parseInt(rosterModal?.getAttribute('data-cohort-price')) || 0;
      if (price === 0) {
        updatePayload = { status: 'registered', fee_paid: true };
      }
    }

    const { error } = await supabaseClient
      .from('registrations')
      .update(updatePayload)
      .eq('id', regId);

    if (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status.');
      return;
    }

    const currentCohortId = rosterModal.getAttribute('data-cohort-id');
    if (currentCohortId) {
      sessionStorage.setItem('open_roster_cohort_id', currentCohortId);
      window.location.reload();
    }
  }

  // Verify a registration's payment and refresh UI
  async function verifyPayment(regId, isApproved) {
    const updatePayload = isApproved 
      ? { fee_paid: true, status: 'registered' }
      : { fee_paid: false, status: 'approved', amount_paid: null, transaction_ref: null };

    const { error } = await supabaseClient
      .from('registrations')
      .update(updatePayload)
      .eq('id', regId);

    if (error) {
      console.error('Error verifying payment:', error);
      alert('Failed to update payment verification status.');
      return;
    }

    const currentCohortId = rosterModal.getAttribute('data-cohort-id');
    if (currentCohortId) {
      sessionStorage.setItem('open_roster_cohort_id', currentCohortId);
      window.location.reload();
    }
  }

  // Roster details close triggers
  [btnCloseRoster, btnCloseRosterX].forEach(btn => {
    if (btn) {
      btn.addEventListener('click', () => {
        rosterModal.classList.remove('active');
      });
    }
  });

  if (rosterModal) {
    rosterModal.addEventListener('click', (e) => {
      if (e.target === rosterModal) {
        rosterModal.classList.remove('active');
      }
    });
  }


  // Delete handler
  async function deleteCohort(cohortId) {
    if (!confirm('Are you sure you want to remove this hackathon workspace?')) return;
    
    const { error } = await supabaseClient
      .from('hackathons')
      .delete()
      .eq('id', cohortId);

    if (error) {
      console.error('Error deleting cohort from Supabase:', error);
      alert('Failed to delete cohort from Supabase.');
      return;
    }
    
    // If deleted the cohort that is currently being edited, cancel edit mode
    if (editingCohortId === cohortId) {
      cancelEdit();
    }

    fetchAndRenderManagedCohorts();
  }

  // Edit & Update handlers
  async function startEditCohort(cohortId) {
    const { data: cohort, error } = await supabaseClient
      .from('hackathons')
      .select('*')
      .eq('id', cohortId)
      .single();

    if (error || !cohort) {
      console.error('Error fetching cohort for edit:', error);
      alert('Failed to fetch cohort details.');
      return;
    }

    // Populate inputs
    hackName.value = cohort.name || '';
    hackDesc.value = cohort.description || '';
    teamMin.value = cohort.team_min || 1;
    teamMax.value = cohort.team_max || 4;
    hackPrizePool.value = cohort.prize_pool || 0;
    hackStart.value = cohort.start_date || '';
    hackEnd.value = cohort.end_date || '';
    hackRegEnd.value = cohort.registration_end_date || cohort.start_date || '';
    hackSubmitEnd.value = cohort.submission_end_date || cohort.end_date || '';
    hackWinnerDate.value = cohort.winner_announcement_date || cohort.end_date || '';

    // Themes List
    themesList = cohort.themes || (cohort.theme ? [cohort.theme] : []);
    renderThemeTags();

    // Fee Toggle & Amount
    const priceVal = cohort.price || 0;
    if (priceVal > 0) {
      activeFeeType = 'paid';
      hackPrice.value = priceVal;
      paidPriceWrapper.classList.remove('hidden');
    } else {
      activeFeeType = 'free';
      hackPrice.value = 0;
      paidPriceWrapper.classList.add('hidden');
    }

    // Select active fee tab
    feeTabs.forEach(tab => {
      if (tab.getAttribute('data-fee') === activeFeeType) {
        tab.classList.add('active');
        const input = tab.querySelector('input');
        if (input) input.checked = true;
      } else {
        tab.classList.remove('active');
      }
    });

    // Image Source & Cover
    const imgUrl = cohort.image_url || '';
    // Reset defaults first
    uploadedBase64 = '';
    hackImgUrl.value = '';
    if (uploadFileName) {
      uploadFileName.textContent = '';
      uploadFileName.classList.add('hidden');
    }

    if (presets[imgUrl] || Object.values(presets).includes(imgUrl)) {
      activeImageSource = 'preset';
      // Find preset key
      const key = Object.keys(presets).find(k => presets[k] === imgUrl) || 'preset-ai';
      hackPreset.value = key;
    } else if (imgUrl.startsWith('data:image/')) {
      activeImageSource = 'upload';
      uploadedBase64 = imgUrl;
      if (uploadFileName) {
        uploadFileName.textContent = 'Selected: Existing Uploaded Image';
        uploadFileName.classList.remove('hidden');
      }
    } else {
      activeImageSource = 'url';
      hackImgUrl.value = imgUrl;
    }

    // Select active image tab
    tabLabels.forEach(label => {
      if (label.getAttribute('data-source') === activeImageSource) {
        label.classList.add('active');
        const input = label.querySelector('input');
        if (input) input.checked = true;
      } else {
        label.classList.remove('active');
      }
    });

    // Toggle groups visibility
    if (activeImageSource === 'preset') {
      presetSelectGroup.classList.remove('hidden');
      uploadFileGroup.classList.add('hidden');
      customImgGroup.classList.add('hidden');
    } else if (activeImageSource === 'upload') {
      presetSelectGroup.classList.add('hidden');
      uploadFileGroup.classList.remove('hidden');
      customImgGroup.classList.add('hidden');
    } else if (activeImageSource === 'url') {
      presetSelectGroup.classList.add('hidden');
      uploadFileGroup.classList.add('hidden');
      customImgGroup.classList.remove('hidden');
    }

    // Update Header labels
    const formHeaderTitle = document.querySelector('.form-container .card-glass-header h2');
    const formHeaderDesc = document.querySelector('.form-container .card-glass-header p');
    if (formHeaderTitle) {
      formHeaderTitle.innerHTML = `<i class="fa-solid fa-pen-to-square"></i> Update Specs`;
    }
    if (formHeaderDesc) {
      formHeaderDesc.textContent = `Modify specifications for "${cohort.name}".`;
    }

    // Update Submit button labels
    const btnText = document.querySelector('#btn-deploy-hack .btn-text');
    const btnIcon = document.querySelector('#btn-deploy-hack .btn-icon');
    if (btnText) btnText.textContent = 'Update Specs';
    if (btnIcon) btnIcon.innerHTML = '<i class="fa-solid fa-circle-check"></i>';

    // Show cancel button
    if (btnCancelEdit) btnCancelEdit.classList.remove('hidden');

    editingCohortId = cohortId;

    // Scroll to form
    const formContainer = document.querySelector('.form-container');
    if (formContainer) {
      formContainer.scrollIntoView({ behavior: 'smooth' });
    }

    updatePreview();
  }

  function cancelEdit() {
    editingCohortId = null;

    // Reset Form Fields
    form.reset();
    activeImageSource = 'preset';
    uploadedBase64 = '';
    themesList = [];
    renderThemeTags();
    if (uploadFileName) {
      uploadFileName.textContent = '';
      uploadFileName.classList.add('hidden');
    }
    
    // Reset image sources tabs in DOM
    tabLabels.forEach(label => {
      if (label.getAttribute('data-source') === 'preset') {
        label.classList.add('active');
        const input = label.querySelector('input');
        if (input) input.checked = true;
      } else {
        label.classList.remove('active');
      }
    });
    presetSelectGroup.classList.remove('hidden');
    uploadFileGroup.classList.add('hidden');
    customImgGroup.classList.add('hidden');

    // Reset fee picker states
    activeFeeType = 'free';
    paidPriceWrapper.classList.add('hidden');
    hackPrice.value = 0;
    hackPrizePool.value = 50000;
    
    // Reset fee tabs active state
    feeTabs.forEach(tab => {
      if (tab.getAttribute('data-fee') === 'free') {
        tab.classList.add('active');
        const input = tab.querySelector('input');
        if (input) input.checked = true;
      } else {
        tab.classList.remove('active');
      }
    });

    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const submitDeadline = new Date(today);
    submitDeadline.setDate(submitDeadline.getDate() + 6);
    
    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 7);
    
    const winnerDate = new Date(today);
    winnerDate.setDate(winnerDate.getDate() + 8);

    hackRegEnd.value = today.toISOString().split('T')[0];
    hackStart.value = tomorrow.toISOString().split('T')[0];
    hackSubmitEnd.value = submitDeadline.toISOString().split('T')[0];
    hackEnd.value = nextWeek.toISOString().split('T')[0];
    hackWinnerDate.value = winnerDate.toISOString().split('T')[0];

    // Restore Header labels
    const formHeaderTitle = document.querySelector('.form-container .card-glass-header h2');
    const formHeaderDesc = document.querySelector('.form-container .card-glass-header p');
    if (formHeaderTitle) {
      formHeaderTitle.innerHTML = `<i class="fa-solid fa-circle-plus"></i> Launch Cohort`;
    }
    if (formHeaderDesc) {
      formHeaderDesc.textContent = `Deploy a live hackathon with automated verification checkpoints.`;
    }

    // Restore Submit button labels
    const btnText = document.querySelector('#btn-deploy-hack .btn-text');
    const btnIcon = document.querySelector('#btn-deploy-hack .btn-icon');
    if (btnText) btnText.textContent = 'Deploy Cohort Card';
    if (btnIcon) btnIcon.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i>';

    // Hide cancel button
    if (btnCancelEdit) btnCancelEdit.classList.add('hidden');

    updatePreview();
  }

  if (btnCancelEdit) {
    btnCancelEdit.addEventListener('click', cancelEdit);
  }

  // Mock Registrants Generator
  function generateMockRegistrations(minTeam, maxTeam) {
    const teamNames = [
      "Alpha Coders", "Quantum Devs", "Decentralized Force", "Synthetix Labs", 
      "Pixel Architects", "Aether-Nexus", "Byte Sentinels", "Cognitive Builders", 
      "Hyperdrive Engineers", "Solidity Wizards", "Neural Net Crawlers"
    ];
    
    const builderNames = [
      "Aarav Sharma", "Neha Patel", "Vikram Singh", "Aditi Rao", "Rohan Gupta", 
      "Priya Nair", "Kabir Mehta", "Ananya Reddy", "Alice Johnson", "Bob Smith", 
      "Charlie Brown", "David Miller", "Emily Watson", "Frank Harris", "Grace Hopper",
      "Ada Lovelace", "Alan Turing", "John von Neumann", "Linus Torvalds", "Guido van Rossum"
    ];
    
    const roles = [
      "Lead Developer", "Frontend Architect", "Backend Developer", 
      "UI/UX Designer", "AI Engineer", "Cryptographic Auditor"
    ];

    const numTeams = Math.floor(Math.random() * 5) + 3; // 3 to 7 teams
    let totalBuilders = 0;
    const teams = [];

    const shuffledTeams = [...teamNames].sort(() => 0.5 - Math.random());
    
    for (let i = 0; i < numTeams; i++) {
      const teamName = shuffledTeams[i % shuffledTeams.length] + " #" + (Math.floor(Math.random() * 90) + 10);
      const teamSize = Math.floor(Math.random() * (maxTeam - minTeam + 1)) + minTeam;
      
      const members = [];
      const shuffledBuilders = [...builderNames].sort(() => 0.5 - Math.random());
      
      for (let j = 0; j < teamSize; j++) {
        const name = shuffledBuilders[j % shuffledBuilders.length];
        const role = roles[Math.floor(Math.random() * roles.length)];
        const email = name.toLowerCase().replace(/ /g, '.') + "@aether.build";
        members.push({ name, role, email });
        totalBuilders++;
      }
      
      teams.push({
        name: teamName,
        membersCount: teamSize,
        members: members
      });
    }

    return {
      totalTeams: numTeams,
      totalBuilders: totalBuilders,
      avgTeamSize: (totalBuilders / numTeams).toFixed(1),
      teams: teams
    };
  }

  // Input Field validation checker
  function validateForm() {
    let isValid = true;
    
    // Clear previous error classes
    document.querySelectorAll('.form-group').forEach(group => group.classList.remove('invalid'));
    tagsInputContainer.classList.remove('invalid');

    // Validate Name
    if (!hackName.value.trim()) {
      hackName.closest('.form-group').classList.add('invalid');
      isValid = false;
    }

    // Validate Description
    if (!hackDesc.value.trim()) {
      hackDesc.closest('.form-group').classList.add('invalid');
      isValid = false;
    }

    // Validate Team Limits
    const minTeam = parseInt(teamMin.value) || 0;
    const maxTeam = parseInt(teamMax.value) || 0;
    if (minTeam < 1 || maxTeam < minTeam) {
      teamMin.closest('.form-group').classList.add('invalid');
      isValid = false;
    }

    // Validate Registration Fee Price
    const priceVal = parseInt(hackPrice.value);
    if (activeFeeType === 'paid' && (isNaN(priceVal) || priceVal <= 0)) {
      hackPrice.closest('.form-group').classList.add('invalid');
      isValid = false;
    }

    // Validate Custom Themes tags array
    if (themesList.length === 0) {
      tagsInputContainer.classList.add('invalid');
      isValid = false;
    }

    // Validate Prize Pool Price
    const prizeVal = parseInt(hackPrizePool.value);
    if (isNaN(prizeVal) || prizeVal < 0) {
      hackPrizePool.closest('.form-group').classList.add('invalid');
      isValid = false;
    }

    // Validate Dates
    const regEndStr = hackRegEnd.value;
    const startStr = hackStart.value;
    const submitEndStr = hackSubmitEnd.value;
    const endStr = hackEnd.value;
    const winnerStr = hackWinnerDate.value;

    if (!regEndStr) {
      hackRegEnd.closest('.form-group').classList.add('invalid');
      isValid = false;
    }
    if (!startStr || (regEndStr && new Date(startStr) < new Date(regEndStr))) {
      hackStart.closest('.form-group').classList.add('invalid');
      isValid = false;
    }
    if (!submitEndStr || (startStr && new Date(submitEndStr) < new Date(startStr))) {
      hackSubmitEnd.closest('.form-group').classList.add('invalid');
      isValid = false;
    }
    if (!endStr || (submitEndStr && new Date(endStr) < new Date(submitEndStr))) {
      hackEnd.closest('.form-group').classList.add('invalid');
      isValid = false;
    }
    if (!winnerStr || (endStr && new Date(winnerStr) < new Date(endStr))) {
      hackWinnerDate.closest('.form-group').classList.add('invalid');
      isValid = false;
    }

    // Validate Custom Image URL
    if (activeImageSource === 'url' && !hackImgUrl.value.trim()) {
      hackImgUrl.closest('.form-group').classList.add('invalid');
      isValid = false;
    }

    // Validate Device File Upload
    if (activeImageSource === 'upload' && !uploadedBase64) {
      uploadFileGroup.classList.add('invalid');
      isValid = false;
    }

    return isValid;
  }

  // Form submission submit listener
  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    const wasEditing = editingCohortId !== null;

    // Compile new cohort object
    const name = hackName.value.trim();
    const description = hackDesc.value.trim();
    const minT = parseInt(teamMin.value);
    const maxT = parseInt(teamMax.value);
    const price = activeFeeType === 'free' ? 0 : parseInt(hackPrice.value);
    const prizePool = parseInt(hackPrizePool.value) || 0;
    const startDate = hackStart.value;
    const endDate = hackEnd.value;
    const registrationEndDate = hackRegEnd.value;
    const submissionEndDate = hackSubmitEnd.value;
    const winnerAnnouncementDate = hackWinnerDate.value;
    
    // Pick core theme fallback for backwards compatibility
    const theme = themesList.length > 0 ? themesList[0].toLowerCase() : 'ai';
    
    let imageUrl = presets[hackPreset.value];
    if (activeImageSource === 'url') {
      imageUrl = hackImgUrl.value.trim();
    } else if (activeImageSource === 'upload') {
      imageUrl = uploadedBase64;
    }

    if (editingCohortId !== null) {
      const updatedCohort = {
        name,
        description,
        team_min: minT,
        team_max: maxT,
        price,
        prize_pool: prizePool,
        start_date: startDate,
        end_date: endDate,
        registration_end_date: registrationEndDate,
        submission_end_date: submissionEndDate,
        winner_announcement_date: winnerAnnouncementDate,
        theme,
        themes: themesList,
        image_url: imageUrl
      };

      const { error } = await supabaseClient
        .from('hackathons')
        .update(updatedCohort)
        .eq('id', editingCohortId);

      if (error) {
        console.error('Error updating cohort in Supabase:', error);
        alert('Failed to update cohort in Supabase.');
        return;
      }

      editingCohortId = null;

      // Restore Header labels
      const formHeaderTitle = document.querySelector('.form-container .card-glass-header h2');
      const formHeaderDesc = document.querySelector('.form-container .card-glass-header p');
      if (formHeaderTitle) {
        formHeaderTitle.innerHTML = `<i class="fa-solid fa-circle-plus"></i> Launch Cohort`;
      }
      if (formHeaderDesc) {
        formHeaderDesc.textContent = `Deploy a live hackathon with automated verification checkpoints.`;
      }

      // Restore Submit button labels
      const btnText = document.querySelector('#btn-deploy-hack .btn-text');
      const btnIcon = document.querySelector('#btn-deploy-hack .btn-icon');
      if (btnText) btnText.textContent = 'Deploy Cohort Card';
      if (btnIcon) btnIcon.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i>';

      // Hide cancel button
      if (btnCancelEdit) btnCancelEdit.classList.add('hidden');
    } else {
      const newCohort = {
        name,
        description,
        team_min: minT,
        team_max: maxT,
        price,
        prize_pool: prizePool,
        start_date: startDate,
        end_date: endDate,
        registration_end_date: registrationEndDate,
        submission_end_date: submissionEndDate,
        winner_announcement_date: winnerAnnouncementDate,
        theme,
        themes: themesList,
        image_url: imageUrl,
        registrations: {
          totalTeams: 0,
          totalBuilders: 0,
          avgTeamSize: "0.0",
          teams: []
        },
        total_registrations_count: 0,
        host: 'Admin Managed'
      };

      // Save to Supabase
      const { error } = await supabaseClient
        .from('hackathons')
        .insert([newCohort]);

      if (error) {
        console.error('Error deploying cohort to Supabase:', error);
        alert('Failed to deploy cohort to Supabase.');
        return;
      }
    }

    // Reset Form Fields and file picker
    form.reset();
    activeImageSource = 'preset';
    uploadedBase64 = '';
    themesList = [];
    renderThemeTags();
    if (uploadFileName) {
      uploadFileName.textContent = '';
      uploadFileName.classList.add('hidden');
    }
    
    // Reset image sources tabs in DOM
    tabLabels.forEach(label => {
      if (label.getAttribute('data-source') === 'preset') {
        label.classList.add('active');
        const input = label.querySelector('input');
        if (input) input.checked = true;
      } else {
        label.classList.remove('active');
      }
    });
    presetSelectGroup.classList.remove('hidden');
    uploadFileGroup.classList.add('hidden');
    customImgGroup.classList.add('hidden');

    // Reset fee picker states
    activeFeeType = 'free';
    paidPriceWrapper.classList.add('hidden');
    hackPrice.value = 0;
    hackPrizePool.value = 50000;
    
    // Reset fee tabs active state
    feeTabs.forEach(tab => {
      if (tab.getAttribute('data-fee') === 'free') {
        tab.classList.add('active');
        const input = tab.querySelector('input');
        if (input) input.checked = true;
      } else {
        tab.classList.remove('active');
      }
    });

    hackStart.value = tomorrow.toISOString().split('T')[0];
    hackEnd.value = nextWeek.toISOString().split('T')[0];
    
    // Update preview and cohorts list
    updatePreview();
    fetchAndRenderManagedCohorts();

    // Show Success Toast
    if (toastSuccess) {
      const toastTitle = document.querySelector('#toast-success h4');
      const toastText = document.querySelector('#toast-success p');
      if (toastTitle) toastTitle.textContent = wasEditing ? 'Specs Updated!' : 'Deployment Success!';
      if (toastText) toastText.textContent = wasEditing ? 'Cohort specifications updated and synced across all directories.' : 'Cohort workspace card was compiled and pushed to explore index.';

      toastSuccess.classList.add('active');
      setTimeout(() => {
        toastSuccess.classList.remove('active');
      }, 4000);
    }
  });

  // Tab Switching Logic
  const tabBtnCohorts = document.getElementById('tab-btn-cohorts');
  const tabBtnPayments = document.getElementById('tab-btn-payments');
  const tabBtnSubmissions = document.getElementById('tab-btn-submissions');
  const tabContentCohorts = document.getElementById('tab-content-cohorts');
  const tabContentPayments = document.getElementById('tab-content-payments');
  const tabContentSubmissions = document.getElementById('tab-content-submissions');

  function switchAdminTab(targetTab) {
    // Reset all tabs active states
    [tabBtnCohorts, tabBtnPayments, tabBtnSubmissions].forEach(btn => btn?.classList.remove('active'));
    [tabContentCohorts, tabContentPayments, tabContentSubmissions].forEach(content => content?.classList.add('hidden'));

    if (targetTab === 'cohorts') {
      tabBtnCohorts?.classList.add('active');
      tabContentCohorts?.classList.remove('hidden');
      sessionStorage.setItem('active_admin_tab', 'cohorts');
    } else if (targetTab === 'payments') {
      tabBtnPayments?.classList.add('active');
      tabContentPayments?.classList.remove('hidden');
      sessionStorage.setItem('active_admin_tab', 'payments');
      if (typeof window.loadAllPendingPaymentVerifications === 'function') {
        window.loadAllPendingPaymentVerifications();
      }
    } else if (targetTab === 'submissions') {
      tabBtnSubmissions?.classList.add('active');
      tabContentSubmissions?.classList.remove('hidden');
      sessionStorage.setItem('active_admin_tab', 'submissions');
      if (typeof window.loadAllProjectSubmissions === 'function') {
        window.loadAllProjectSubmissions();
      }
    }
  }

  tabBtnCohorts?.addEventListener('click', () => switchAdminTab('cohorts'));
  tabBtnPayments?.addEventListener('click', () => switchAdminTab('payments'));
  tabBtnSubmissions?.addEventListener('click', () => switchAdminTab('submissions'));

  // Restore tab on reload
  const savedTab = sessionStorage.getItem('active_admin_tab');
  if (savedTab) {
    setTimeout(() => {
      switchAdminTab(savedTab);
    }, 100);
  }

  // Render on load: initiated by Auth Guard check
});

/* ==========================================================================
   PAYMENT GATEWAY SETTINGS — UPI Config, QR Code, Stats
   Stored in Supabase `admin_settings` table (id = 1, singleton row).
   Falls back to localStorage if table doesn't exist yet.
   ========================================================================== */
(function initPaymentSettings() {

  const upiInput      = document.getElementById('ps-upi-id');
  const noteInput     = document.getElementById('ps-payment-note');
  const qrUrlInput    = document.getElementById('ps-qr-url');
  const qrFileInput   = document.getElementById('ps-qr-file');
  const fileDrop      = document.getElementById('ps-file-drop');
  const saveBtn       = document.getElementById('btn-save-payment-settings');
  const statusText    = document.getElementById('ps-status-text');
  const tabUrl        = document.getElementById('ps-tab-url');
  const tabUpload     = document.getElementById('ps-tab-upload');
  const urlGroup      = document.getElementById('ps-url-group');
  const uploadGroup   = document.getElementById('ps-upload-group');
  const previewUpi    = document.getElementById('ps-preview-upi-text');
  const previewQrImg  = document.getElementById('ps-preview-qr-img');
  const qrPlaceholder = document.getElementById('ps-qr-placeholder');
  const previewNote   = document.getElementById('ps-preview-note-area');
  const previewNoteText = document.getElementById('ps-preview-note-text');
  const toastSettings = document.getElementById('toast-settings');

  let currentQrDataUrl = ''; // holds base64 data when file uploaded
  let currentTab = 'url';

  /* --- Helpers --- */
  function setStatus(text, saved = false) {
    if (!statusText) return;
    statusText.textContent = text;
    const dot = document.querySelector('#ps-save-status i');
    if (dot) {
      dot.style.color = saved ? 'var(--accent-green)' : 'var(--accent-blue)';
    }
  }

  function showQrPreview(src) {
    if (src && src.length > 0) {
      if (previewQrImg) { previewQrImg.src = src; previewQrImg.classList.remove('hidden'); }
      if (qrPlaceholder) qrPlaceholder.classList.add('hidden');
    } else {
      if (previewQrImg) { previewQrImg.classList.add('hidden'); previewQrImg.src = ''; }
      if (qrPlaceholder) qrPlaceholder.classList.remove('hidden');
    }
  }

  function syncPreview() {
    if (previewUpi) previewUpi.textContent = upiInput?.value?.trim() || 'your-upi@bank';
    const note = noteInput?.value?.trim();
    if (previewNote) previewNote.style.display = note ? 'flex' : 'none';
    if (previewNoteText) previewNoteText.textContent = note || '';
    const qrSrc = currentTab === 'upload' ? currentQrDataUrl : (qrUrlInput?.value?.trim() || '');
    showQrPreview(qrSrc);
  }

  /* --- Tab switching --- */
  function switchTab(tab) {
    currentTab = tab;
    if (tab === 'url') {
      tabUrl?.classList.add('active'); tabUpload?.classList.remove('active');
      urlGroup?.classList.remove('hidden'); uploadGroup?.classList.add('hidden');
    } else {
      tabUpload?.classList.add('active'); tabUrl?.classList.remove('active');
      uploadGroup?.classList.remove('hidden'); urlGroup?.classList.add('hidden');
    }
    syncPreview();
  }

  tabUrl?.addEventListener('click', () => switchTab('url'));
  tabUpload?.addEventListener('click', () => switchTab('upload'));

  /* --- Live input sync --- */
  upiInput?.addEventListener('input', syncPreview);
  noteInput?.addEventListener('input', syncPreview);
  qrUrlInput?.addEventListener('input', syncPreview);

  /* --- File drop / upload --- */
  fileDrop?.addEventListener('click', () => qrFileInput?.click());
  fileDrop?.addEventListener('dragover', e => { e.preventDefault(); fileDrop.classList.add('drag-over'); });
  fileDrop?.addEventListener('dragleave', () => fileDrop.classList.remove('drag-over'));
  fileDrop?.addEventListener('drop', e => {
    e.preventDefault();
    fileDrop.classList.remove('drag-over');
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileUpload(file);
  });

  qrFileInput?.addEventListener('change', () => {
    const file = qrFileInput.files?.[0];
    if (file) handleFileUpload(file);
  });

  function handleFileUpload(file) {
    if (!file.type.startsWith('image/')) { alert('Please upload an image file.'); return; }
    if (file.size > 2 * 1024 * 1024) { alert('Image must be under 2MB.'); return; }
    const reader = new FileReader();
    reader.onload = e => {
      currentQrDataUrl = e.target.result;
      if (fileDrop) {
        fileDrop.innerHTML = `
          <i class="fa-solid fa-circle-check" style="color:var(--accent-green);"></i>
          <p>${file.name}</p>
          <span>Click to change</span>
          <input type="file" id="ps-qr-file" accept="image/*" style="display:none;">
        `;
        fileDrop.querySelector('input')?.addEventListener('change', ev => {
          const f = ev.target.files?.[0];
          if (f) handleFileUpload(f);
        });
        fileDrop.querySelector('input') && (fileDrop.querySelector('input').onclick = e => e.stopPropagation());
      }
      setStatus('Unsaved changes');
      syncPreview();
    };
    reader.readAsDataURL(file);
  }

  /* --- Load settings from Supabase or localStorage --- */
  async function loadSettings() {
    // Try Supabase first
    try {
      const { data, error } = await supabaseClient
        .from('admin_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (!error && data) {
        if (upiInput) upiInput.value = data.upi_id || '';
        if (noteInput) noteInput.value = data.payment_note || '';

        const qrSrc = data.qr_code_url || '';
        if (qrSrc.startsWith('data:')) {
          // Was a file upload stored as base64
          currentQrDataUrl = qrSrc;
          switchTab('upload');
          if (fileDrop) {
            fileDrop.innerHTML = `<i class="fa-solid fa-circle-check" style="color:var(--accent-green);"></i><p>Uploaded QR Code</p><span>Click to change</span><input type="file" id="ps-qr-file" accept="image/*" style="display:none;">`;
            fileDrop.querySelector('input')?.addEventListener('change', ev => { const f = ev.target.files?.[0]; if (f) handleFileUpload(f); });
          }
        } else if (qrSrc) {
          if (qrUrlInput) qrUrlInput.value = qrSrc;
          switchTab('url');
        }

        syncPreview();
        setStatus('Settings loaded ✓', true);

        // Also cache to localStorage as fallback
        localStorage.setItem('admin_upi_id', data.upi_id || '');
        localStorage.setItem('admin_qr_url', qrSrc);
        localStorage.setItem('admin_payment_note', data.payment_note || '');
        return;
      }
    } catch(e) { /* fall through to localStorage */ }

    // Fallback: localStorage
    const cachedUpi = localStorage.getItem('admin_upi_id') || '';
    const cachedQr  = localStorage.getItem('admin_qr_url') || '';
    const cachedNote = localStorage.getItem('admin_payment_note') || '';
    if (upiInput) upiInput.value = cachedUpi;
    if (noteInput) noteInput.value = cachedNote;
    if (cachedQr) {
      if (cachedQr.startsWith('data:')) {
        currentQrDataUrl = cachedQr;
        switchTab('upload');
      } else {
        if (qrUrlInput) qrUrlInput.value = cachedQr;
        switchTab('url');
      }
    }
    syncPreview();
    setStatus(cachedUpi ? 'Loaded from cache' : 'Not configured yet');
  }

  /* --- Save settings --- */
  saveBtn?.addEventListener('click', async () => {
    const upiId = upiInput?.value?.trim() || '';
    const qrSrc = currentTab === 'upload'
      ? currentQrDataUrl
      : (qrUrlInput?.value?.trim() || '');
    const note = noteInput?.value?.trim() || '';

    if (!upiId && !qrSrc) {
      if (upiInput) upiInput.focus();
      setStatus('⚠ Either UPI ID or QR Code is required');
      return;
    }

    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

    // Cache to localStorage immediately (works even without Supabase table)
    localStorage.setItem('admin_upi_id', upiId);
    localStorage.setItem('admin_qr_url', qrSrc);
    localStorage.setItem('admin_payment_note', note);

    // Try saving to Supabase
    let savedToDb = false;
    try {
      const { error } = await supabaseClient
        .from('admin_settings')
        .upsert({
          id: 1,
          upi_id: upiId,
          qr_code_url: qrSrc,
          payment_note: note,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });

      if (!error) savedToDb = true;
    } catch(e) { /* table may not exist yet — localStorage fallback used */ }

    saveBtn.disabled = false;
    saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save Payment Settings';

    setStatus(savedToDb ? 'Saved to database ✓' : 'Saved locally (DB not set up)', true);

    // Show toast
    if (toastSettings) {
      const toastTitle = toastSettings.querySelector('h4');
      const toastMsg = toastSettings.querySelector('p');
      if (toastTitle) toastTitle.textContent = 'Settings Saved!';
      if (toastMsg) toastMsg.textContent = savedToDb
        ? 'Payment configuration synced to database.'
        : 'Saved locally. Set up admin_settings table in Supabase for full persistence.';
      toastSettings.classList.add('active');
      setTimeout(() => toastSettings.classList.remove('active'), 4000);
    }
  });

  /* --- Payment Stats --- */
  async function loadPaymentStats() {
    const statPending  = document.getElementById('ps-stat-pending');
    const statVerified = document.getElementById('ps-stat-verified');
    const statRevenue  = document.getElementById('ps-stat-revenue');

    try {
      // Count payment_submitted (pending verification)
      const { count: pendingCount } = await supabaseClient
        .from('registrations')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'payment_submitted');

      // Count registered (verified payments)
      const { count: verifiedCount } = await supabaseClient
        .from('registrations')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'registered');

      // Sum of amount_paid for verified
      const { data: revenueData } = await supabaseClient
        .from('registrations')
        .select('amount_paid')
        .in('status', ['registered', 'payment_submitted', 'project_submitted'])
        .not('amount_paid', 'is', null);

      const totalRevenue = (revenueData || []).reduce((sum, r) => sum + (parseFloat(r.amount_paid) || 0), 0);

      if (statPending) statPending.textContent = pendingCount ?? 0;
      if (statVerified) statVerified.textContent = verifiedCount ?? 0;
      if (statRevenue) statRevenue.textContent = `₹${totalRevenue.toLocaleString('en-IN')}`;
    } catch(e) {
      if (statPending) statPending.textContent = '—';
      if (statVerified) statVerified.textContent = '—';
      if (statRevenue) statRevenue.textContent = '—';
    }
  }

  /* --- Pending Payment Verifications --- */
  async function loadAllPendingPaymentVerifications() {
    const tableBody = document.getElementById('pending-verifications-table-body');
    const badgeCount = document.getElementById('pending-verifications-count');
    const navBadge = document.getElementById('nav-pending-payments-count');
    if (!tableBody) return;

    try {
      const { data: regs, error: regError } = await supabaseClient
        .from('registrations')
        .select('*')
        .eq('status', 'payment_submitted')
        .order('created_at', { ascending: false });

      if (regError) throw regError;

      const { data: hacks, error: hackError } = await supabaseClient
        .from('hackathons')
        .select('id, name');

      if (hackError) throw hackError;

      const hackMap = {};
      (hacks || []).forEach(h => { hackMap[h.id] = h.name; });

      const pendingCount = (regs || []).length;
      if (badgeCount) badgeCount.textContent = `${pendingCount} pending`;
      if (navBadge) {
        if (pendingCount > 0) {
          navBadge.textContent = pendingCount;
          navBadge.style.display = 'inline-block';
        } else {
          navBadge.style.display = 'none';
        }
      }

      if (pendingCount === 0) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="6" style="padding: 40px; text-align: center; color: var(--text-tertiary);">
              <i class="fa-solid fa-circle-check" style="font-size: 2.2rem; margin-bottom: 12px; display: block; color: var(--accent-green);"></i>
              All payments verified! No pending reviews.
            </td>
          </tr>
        `;
        return;
      }

      tableBody.innerHTML = '';
      regs.forEach(reg => {
        const tr = document.createElement('tr');
        const formattedDate = new Date(reg.created_at).toLocaleString('en-IN', {
          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });
        const hackName = hackMap[reg.hackathon_id] || 'Unknown Cohort';

        tr.innerHTML = `
          <td style="padding: 14px 16px;"><span class="ps-table-team-name">${reg.team_name}</span></td>
          <td style="padding: 14px 16px;"><span class="ps-table-hack-name">${hackName}</span></td>
          <td style="padding: 14px 16px;"><span class="ps-table-amount">₹${reg.amount_paid}</span></td>
          <td style="padding: 14px 16px;"><span class="ps-table-utr">${reg.transaction_ref}</span></td>
          <td style="padding: 14px 16px;"><span class="ps-table-time">${formattedDate}</span></td>
          <td style="padding: 14px 16px; text-align: right;">
            <div class="ps-action-btns">
              <button class="ps-action-btn-approve" data-reg-id="${reg.id}"><i class="fa-solid fa-circle-check"></i> Verify</button>
              <button class="ps-action-btn-reject" data-reg-id="${reg.id}"><i class="fa-solid fa-circle-xmark"></i> Reject</button>
            </div>
          </td>
        `;
        tableBody.appendChild(tr);
      });

      // Bind actions
      tableBody.querySelectorAll('.ps-action-btn-approve').forEach(btn => {
        btn.addEventListener('click', async () => {
          const regId = btn.getAttribute('data-reg-id');
          btn.disabled = true;
          btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verifying';
          await verifyPaymentHub(regId, true);
        });
      });

      tableBody.querySelectorAll('.ps-action-btn-reject').forEach(btn => {
        btn.addEventListener('click', async () => {
          const regId = btn.getAttribute('data-reg-id');
          btn.disabled = true;
          btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Rejecting';
          await verifyPaymentHub(regId, false);
        });
      });

    } catch(e) {
      console.error(e);
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" style="padding: 30px; text-align: center; color: var(--accent-red); font-weight: 600;">
            <i class="fa-solid fa-triangle-exclamation" style="font-size: 2rem; margin-bottom: 10px; display: block;"></i>
            Error loading pending verifications.
          </td>
        </tr>
      `;
    }
  }

  async function verifyPaymentHub(regId, isApproved) {
    const updatePayload = isApproved 
      ? { fee_paid: true, status: 'registered' }
      : { fee_paid: false, status: 'approved', amount_paid: null, transaction_ref: null };

    try {
      const { error } = await supabaseClient
        .from('registrations')
        .update(updatePayload)
        .eq('id', regId);

      if (error) throw error;
      
      // Update statistics and reload table
      loadPaymentStats();
      loadAllPendingPaymentVerifications();
      
      // If we have managed cohorts renderer, sync that too
      if (typeof fetchAndRenderManagedCohorts === 'function') {
        fetchAndRenderManagedCohorts();
      }
    } catch(e) {
      console.error(e);
      alert('Failed to update payment status.');
      loadAllPendingPaymentVerifications();
    }
  }

  /* --- Project Submissions --- */
  let cachedSubmissionsRegs = [];
  let cachedSubmissionsHacksMap = {};

  async function loadAllProjectSubmissions() {
    const grid = document.getElementById('all-submissions-grid');
    const countEl = document.getElementById('submissions-count');
    const filterSelect = document.getElementById('submissions-hackathon-filter');
    if (!grid) return;

    try {
      // Fetch registrations where project is submitted
      const { data: regs, error: regError } = await supabaseClient
        .from('registrations')
        .select('*')
        .eq('project_submitted', true)
        .order('project_submitted_at', { ascending: false });

      if (regError) throw regError;

      // Fetch all hackathons to map name
      const { data: hacks, error: hackError } = await supabaseClient
        .from('hackathons')
        .select('id, name');

      if (hackError) throw hackError;

      cachedSubmissionsRegs = regs || [];
      
      const hackMap = {};
      (hacks || []).forEach(h => { hackMap[h.id] = h.name; });
      cachedSubmissionsHacksMap = hackMap;

      // Populate filter select options dynamically (preserve selected)
      if (filterSelect) {
        const selectedValue = filterSelect.value;
        filterSelect.innerHTML = '<option value="all">All Hackathons</option>';
        (hacks || []).forEach(h => {
          const opt = document.createElement('option');
          opt.value = h.id;
          opt.textContent = h.name;
          filterSelect.appendChild(opt);
        });
        if ([...filterSelect.options].some(o => o.value === selectedValue)) {
          filterSelect.value = selectedValue;
        }
        
        // Remove old listeners to avoid multiple binding
        filterSelect.onchange = null;
        filterSelect.addEventListener('change', () => {
          renderFilteredSubmissions();
        });
      }

      renderFilteredSubmissions();

    } catch(e) {
      console.error(e);
      grid.innerHTML = `
        <div class="empty-cohorts" style="grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 40px 0; color: var(--accent-red); font-weight: 600;">
          <i class="fa-solid fa-triangle-exclamation" style="font-size: 3rem;"></i>
          <p>Error loading project submissions.</p>
        </div>
      `;
    }
  }

  function renderFilteredSubmissions() {
    const grid = document.getElementById('all-submissions-grid');
    const countEl = document.getElementById('submissions-count');
    const filterSelect = document.getElementById('submissions-hackathon-filter');
    if (!grid) return;

    const filterVal = filterSelect ? filterSelect.value : 'all';
    
    // Filter
    const displayRegs = filterVal === 'all'
      ? cachedSubmissionsRegs
      : cachedSubmissionsRegs.filter(r => String(r.hackathon_id) === String(filterVal));

    const submittedCount = displayRegs.length;
    if (countEl) {
      if (filterVal === 'all') {
        countEl.textContent = `${submittedCount} project${submittedCount !== 1 ? 's' : ''} submitted`;
      } else {
        const hackName = cachedSubmissionsHacksMap[filterVal] || 'Cohort';
        countEl.textContent = `${submittedCount} project${submittedCount !== 1 ? 's' : ''} submitted for ${hackName}`;
      }
    }

    if (submittedCount === 0) {
      grid.innerHTML = `
        <div class="empty-cohorts" style="grid-column: 1 / -1; display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 40px 0; opacity: 0.7;">
          <i class="fa-regular fa-folder-open" style="font-size: 3rem; color: var(--text-tertiary);"></i>
          <p style="font-size: 0.95rem; color: var(--text-secondary); font-weight: 500;">No project submissions found${filterVal === 'all' ? '' : ' for this hackathon'}.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = '';
    displayRegs.forEach(reg => {
      const card = document.createElement('div');
      card.className = 'submission-project-card';
      card.style.cssText = `
        background: var(--bg-primary); 
        border: 1px solid var(--border-color); 
        border-radius: 16px; 
        padding: 24px; 
        display: flex; 
        flex-direction: column; 
        justify-content: space-between; 
        gap: 15px; 
        box-shadow: var(--box-shadow-sm);
      `;

      const formattedDate = new Date(reg.project_submitted_at).toLocaleString('en-IN', {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });
      const hackName = cachedSubmissionsHacksMap[reg.hackathon_id] || 'Unknown Cohort';

      let liveBtnHTML = '';
      if (reg.project_live) {
        liveBtnHTML = `<a href="${reg.project_live}" target="_blank" style="flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; background: var(--bg-secondary); color: var(--text-secondary); border: 1px solid var(--border-color); padding: 10px; border-radius: 10px; font-size: 0.82rem; font-weight: 700; text-decoration: none;"><i class="fa-solid fa-external-link"></i> Live Demo</a>`;
      }

      card.innerHTML = `
        <div>
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 4px; gap: 10px;">
            <span style="font-size: 1rem; color: var(--text-primary); font-weight: 800; font-family: var(--font-sans);">${reg.team_name}</span>
            <span style="font-size: 0.72rem; background: var(--accent-blue-dim); color: var(--accent-blue); padding: 3px 8px; border-radius: 6px; font-weight: 700; text-transform: uppercase; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; max-width: 140px;" title="${hackName}">${hackName}</span>
          </div>
          <div style="font-size: 0.72rem; color: var(--text-tertiary); margin-bottom: 14px;">Submitted: ${formattedDate}</div>
          
          <h4 style="font-size: 0.95rem; font-weight: 700; color: var(--text-primary); margin-bottom: 8px;">${reg.project_name}</h4>
          <p style="font-size: 0.82rem; color: var(--text-secondary); line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden; white-space: pre-line; margin-bottom: 10px;">${reg.project_description}</p>
        </div>
        
        <div style="display: flex; gap: 10px; border-top: 1px solid var(--border-color); padding-top: 14px; margin-top: auto;">
          <a href="${reg.project_github}" target="_blank" style="flex: 1; display: flex; align-items: center; justify-content: center; gap: 6px; background: var(--text-primary); color: var(--bg-primary); padding: 10px; border-radius: 10px; font-size: 0.82rem; font-weight: 700; text-decoration: none;"><i class="fa-brands fa-github"></i> Repository</a>
          ${liveBtnHTML}
        </div>
      `;
      grid.appendChild(card);
    });
  }

  // Expose globally
  window.loadAllPendingPaymentVerifications = loadAllPendingPaymentVerifications;
  window.loadAllProjectSubmissions = loadAllProjectSubmissions;

  // Boot
  loadSettings();
  loadPaymentStats();
  loadAllPendingPaymentVerifications();
  loadAllProjectSubmissions();

})();
