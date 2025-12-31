/* assets/js/app.js
   Shared frontend logic: mock APIs (localStorage), auth, fleet, tracking simulation,
   Chart.js integration and utility functions.
*/

(() => {
  'use strict';

  /********************
   * Utilities & state
   ********************/
  const STORAGE_KEYS = {
    USERS: 'qq_users_v1',
    VEHICLES: 'qq_vehicles_v1',
    DELIVERIES: 'qq_deliveries_v1',
    SESSION: 'qq_session_v1',
    ACTIVITIES: 'qq_activities_v1'
  };

  const byId = id => document.getElementById(id);
  const qs = sel => document.querySelector(sel);
  const qsa = sel => Array.from(document.querySelectorAll(sel));

  // Initialize data sets if empty
  function ensureInit() {
    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      const admin = {
        id: 'user-admin',
        name: 'Super Admin',
        email: 'admin@qubit.com',
        role: 'admin',
        // NOTE: this is a demo-only encoding: never use btoa for production hashing
        passwordHash: btoa('admin123'),
        adminPass: btoa('adminsecret'),
        avatar: '',
      };
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify([admin]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.VEHICLES)) {
      const vehicles = [
        { id: 'veh-1', name: 'Q-Car-1', driverId: '', status: 'idle', src: [12.9716,77.5946], dst: [12.9750,77.5990], live: [12.9716,77.5946], maintenanceDue: null, type:'van' },
        { id: 'veh-2', name: 'Q-Bike-2', driverId: '', status: 'active', src: [12.9690,77.5900], dst: [12.9612,77.6011], live: [12.9690,77.5900], maintenanceDue: null, type:'bike' }
      ];
      localStorage.setItem(STORAGE_KEYS.VEHICLES, JSON.stringify(vehicles));
    }
    if (!localStorage.getItem(STORAGE_KEYS.DELIVERIES)) {
      localStorage.setItem(STORAGE_KEYS.DELIVERIES, JSON.stringify([]));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ACTIVITIES)) {
      localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify([]));
    }
  }

  ensureInit();

  /********************
   * Mock API functions
   ********************/
  const mockAPI = {
    getUsers() { return JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]'); },
    saveUsers(u){ localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(u)); },
    getVehicles(){ return JSON.parse(localStorage.getItem(STORAGE_KEYS.VEHICLES) || '[]'); },
    saveVehicles(v){ localStorage.setItem(STORAGE_KEYS.VEHICLES, JSON.stringify(v)); },
    getDeliveries(){ return JSON.parse(localStorage.getItem(STORAGE_KEYS.DELIVERIES) || '[]'); },
    saveDeliveries(d){ localStorage.setItem(STORAGE_KEYS.DELIVERIES, JSON.stringify(d)); },
    getActivities(){ return JSON.parse(localStorage.getItem(STORAGE_KEYS.ACTIVITIES) || '[]'); },
    saveActivities(a){ localStorage.setItem(STORAGE_KEYS.ACTIVITIES, JSON.stringify(a)); },

    async register({name,email,password,role,adminPass}) {
      const users = this.getUsers();
      if (users.find(u => u.email === email)) throw new Error('Email already registered');
      const newUser = {
        id: 'user-' + Date.now(),
        name, email, role, passwordHash: btoa(password),
        adminPass: adminPass ? btoa(adminPass) : '',
        avatar: ''
      };
      users.push(newUser);
      this.saveUsers(users);
      this._pushActivity(`${role} registered: ${name} (${email})`);
      return newUser;
    },

    async login({email,password,role,adminPass}) {
      const users = this.getUsers();
      const u = users.find(s => s.email === email && s.role === role);
      if (!u) throw new Error('No user with that email & role');
      if (u.passwordHash !== btoa(password)) throw new Error('Invalid password');
      if (role === 'admin') {
        if (!adminPass || u.adminPass !== btoa(adminPass)) throw new Error('Invalid admin password');
      }
      const token = btoa(`${email}:${Date.now()}`);
      const session = { token, user: { id: u.id, name: u.name, email: u.email, role: u.role, avatar: u.avatar } };
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
      this._pushActivity(`Login: ${u.name} (${role})`);
      return session;
    },

    async logout() {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      this._pushActivity('Logout');
      return true;
    },

    getSession() {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSION) || 'null');
    },

    async addVehicle(vehicle) {
      const v = this.getVehicles();
      vehicle.id = 'veh-' + Date.now();
      v.push(vehicle);
      this.saveVehicles(v);
      this._pushActivity(`Vehicle added: ${vehicle.name}`);
      return vehicle;
    },

    async addDelivery(delivery) {
      const d = this.getDeliveries();
      delivery.id = 'del-' + Date.now();
      d.push(delivery);
      this.saveDeliveries(d);
      this._pushActivity(`Delivery added: ${delivery.type} from ${delivery.sourceName || 'src'} to ${delivery.destinationName || 'dst'}`);
      return delivery;
    },

    async runOptimization({vehicleIds, mode='quantum'}) {
      // Simulated optimization: returns per-vehicle metrics
      const v = this.getVehicles().filter(x => vehicleIds.includes(x.id));
      const results = v.map(veh => {
        // simulate numeric improvements
        const baseDistance = Math.floor(Math.random()*30)+10; // km
        const classical = { distance: baseDistance, fuel: +(baseDistance*0.08).toFixed(2), co2: +(baseDistance*0.22).toFixed(2), time: baseDistance*2 };
        // quantum reduces distance by 10-35%
        const qFactor = mode === 'quantum' ? (1 - (Math.random()*0.25 + 0.10)) : 1;
        const optimized = { distance: +(classical.distance * qFactor).toFixed(2), fuel: +(classical.fuel * qFactor).toFixed(2), co2: +(classical.co2 * qFactor).toFixed(2), time: +(classical.time * qFactor).toFixed(2) };
        const savings = { distance: +(classical.distance - optimized.distance).toFixed(2), fuel: +(classical.fuel - optimized.fuel).toFixed(2), co2: +(classical.co2 - optimized.co2).toFixed(2), costSaved: +((classical.distance - optimized.distance) * 12).toFixed(2) }; // ₹12/km estimate
        return { vehicleId: veh.id, classical, optimized, savings, optimizationRate: Math.round((savings.distance / classical.distance)*100) };
      });
      this._pushActivity(`Ran ${mode} optimization on ${vehicleIds.length} vehicle(s)`);
      return results;
    },

    _pushActivity(text) {
      const act = this.getActivities();
      act.unshift({ id: 'act-'+Date.now(), text, ts: new Date().toISOString() });
      if (act.length>80) act.pop();
      this.saveActivities(act);
    }
  };

  /********************
   * UI helpers
   ********************/
  function showToast(message, type='info') {
    // very simple ephemeral toast
    const el = document.createElement('div');
    el.style.position='fixed';
    el.style.right='18px';
    el.style.bottom='18px';
    el.style.padding='10px 14px';
    el.style.borderRadius='10px';
    el.style.zIndex=9999;
    el.style.background = type==='err' ? 'linear-gradient(90deg,#ff7b7b,#ff3b3b)' : 'linear-gradient(90deg,#9b59ff,#35f0ff)';
    el.style.color='#041220';
    el.style.fontWeight='700';
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(()=> el.remove(), 3200);
  }

  function formatMoney(x){ return '₹' + (Number(x)||0).toFixed(2); }

  /********************
   * Authentication UI Logic
   ********************/
  async function handleRegister(e) {
    e.preventDefault();
    const form = e.target;
    const name = form.fullname.value.trim();
    const email = form.email.value.trim();
    const password = form.password.value;
    const confirm = form.confirm.value;
    const role = form.role.value;
    const adminPass = form.adminPass ? form.adminPass.value : '';
    if (!name || !email || !password) return showToast('Please fill required fields', 'err');
    if (password !== confirm) return showToast('Passwords do not match', 'err');
    try {
      await mockAPI.register({name,email,password,role,adminPass});
      showToast('Registered successfully. You can log in now.');
      form.reset();
    } catch (err) {
      showToast(err.message, 'err');
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    const form = e.target;
    const email = form.email.value.trim();
    const password = form.password.value;
    const role = form.role.value;
    const adminPass = form.adminPassLogin ? form.adminPassLogin.value : '';
    try {
      const session = await mockAPI.login({email,password,role,adminPass});
      showToast(`Welcome ${session.user.name}`);
      // Redirect to role landing
      switch(session.user.role) {
        case 'admin': window.location.href = 'admin.html'; break;
        case 'driver': window.location.href = 'driver.html'; break;
        case 'customer': window.location.href = 'customer.html'; break;
        default: window.location.href = 'index.html'; break;
      }
    } catch (err) {
      showToast(err.message, 'err');
    }
  }

  function setupAuthForms() {
    const regForm = qs('#form-register');
    if (regForm) {
      regForm.addEventListener('submit', handleRegister);
      const roleSelect = regForm.querySelector('[name="role"]');
      const adminPassRow = regForm.querySelector('.admin-row');
      roleSelect.addEventListener('change', ()=> {
        if (roleSelect.value === 'admin') adminPassRow.style.display='block'; else adminPassRow.style.display='none';
      });
    }

    const loginForm = qs('#form-login');
    if (loginForm) {
      loginForm.addEventListener('submit', handleLogin);
      const roleSelect = loginForm.querySelector('[name="role"]');
      const adminRow = loginForm.querySelector('.adminlogin-row');
      roleSelect.addEventListener('change', ()=> {
        if (roleSelect.value === 'admin') adminRow.style.display='block'; else adminRow.style.display='none';
      });
    }

    const logoutBtn = qs('#btn-logout');
    if (logoutBtn) logoutBtn.addEventListener('click', async () => { await mockAPI.logout(); showToast('Logged out'); window.location.href = 'index.html'; });
  }

  /********************
   * Settings & Profile
   ********************/
  function setupProfileSettings() {
    const saveProfileBtn = qs('#save-profile');
    if (!saveProfileBtn) return;
    const session = mockAPI.getSession();
    const users = mockAPI.getUsers();
    const me = users.find(u => u.email === (session?.user.email || '')) || null;
    if(!me) return;

    // Pre-fill
    qs('#profile-name').value = me.name || '';
    qs('#profile-email').value = me.email || '';
    qs('#profile-phone').value = me.phone || '';

    // avatar preview
    const avatarIn = qs('#profile-avatar');
    const preview = qs('#avatar-preview');
    if (me.avatar) preview.src = me.avatar;
    avatarIn.addEventListener('change', (ev) => {
      const file = ev.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        preview.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

    saveProfileBtn.addEventListener('click', () => {
      // update user object
      me.name = qs('#profile-name').value;
      me.phone = qs('#profile-phone').value;
      if (preview.src) me.avatar = preview.src;
      const users = mockAPI.getUsers();
      const idx = users.findIndex(x => x.email === me.email);
      if (idx !== -1) { users[idx] = me; mockAPI.saveUsers(users); showToast('Profile saved'); mockAPI._pushActivity('Profile updated'); }
    });

    // Two-step toggle
    const twoStep = qs('#two-step');
    const tp = me.twoStep || false;
    twoStep.checked = tp;
    twoStep.addEventListener('change', () => {
      me.twoStep = twoStep.checked;
      const users = mockAPI.getUsers();
      const idx = users.findIndex(x => x.email === me.email);
      users[idx] = me;
      mockAPI.saveUsers(users);
      showToast('Two-step verification toggled');
    });

    // Save password
    const savePwd = qs('#save-password');
    if (savePwd) savePwd.addEventListener('click', () => {
      const current = qs('#cur-password').value;
      const newp = qs('#new-password').value;
      const confirm = qs('#new-password-confirm').value;
      if (btoa(current) !== me.passwordHash) return showToast('Current password incorrect', 'err');
      if (newp !== confirm) return showToast('New passwords do not match', 'err');
      me.passwordHash = btoa(newp);
      const users = mockAPI.getUsers();
      const idx = users.findIndex(x => x.email === me.email);
      users[idx] = me;
      mockAPI.saveUsers(users);
      showToast('Password changed');
    });
  }

  /********************
   * Fleet management page
   ********************/
  async function setupFleetPage() {
    const vehiclesWrap = qs('#vehicles-list');
    const addVehicleForm = qs('#form-add-vehicle');
    const runOptimizeBtn = qs('#run-optimize');

    function renderVehicles(){
      const vehicles = mockAPI.getVehicles();
      vehiclesWrap.innerHTML = '';
      vehicles.forEach(v => {
        const div = document.createElement('div');
        div.className = 'item card';
        div.innerHTML = `
          <div class="meta">
            <div class="avatar">${v.name[0] || 'V'}</div>
            <div>
              <div style="font-weight:700">${v.name} <span style="font-size:12px;color:var(--muted);margin-left:8px">(${v.type})</span></div>
              <div style="font-size:12px;color:var(--muted)">Status: ${v.status} • Driver: ${v.driverId || '—'}</div>
            </div>
          </div>
          <div>
            <button class="small btn ghost view-details" data-id="${v.id}">View</button>
            <button class="small btn" data-id="${v.id}" onclick="window.location='tracking.html?veh=${v.id}'">Track</button>
          </div>
        `;
        vehiclesWrap.appendChild(div);
      });

      qsa('.view-details').forEach(b => b.addEventListener('click', (ev)=> {
        const id = ev.currentTarget.dataset.id;
        const v = mockAPI.getVehicles().find(x=>x.id===id);
        if (!v) return;
        showVehicleModal(v);
      }));
    }

    function showVehicleModal(v) {
      const w = window.open('', 'veh', 'width=520,height=400');
      w.document.body.style.background = '#041225';
      w.document.body.style.color = '#fff';
      w.document.title = v.name;
      w.document.body.innerHTML = `<div style="padding:18px;font-family:Inter">
        <h2>${v.name}</h2>
        <p>Type: ${v.type}</p>
        <p>Status: ${v.status}</p>
        <p>Source: ${v.src}</p>
        <p>Destination: ${v.dst}</p>
        <button id="run">Run Optimization (quantum)</button>
      </div>`;
      w.document.getElementById('run').addEventListener('click', async () => {
        const res = await mockAPI.runOptimization({ vehicleIds: [v.id], mode: 'quantum' });
        alert('Optimization result:\\n' + JSON.stringify(res[0], null, 2));
        w.close();
      });
    }

    addVehicleForm?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const form = ev.target;
      const name = form.vname.value.trim();
      const type = form.vtype.value;
      const srcLat = parseFloat(form.srcLat.value) || 12.9716;
      const srcLng = parseFloat(form.srcLng.value) || 77.5946;
      const dstLat = parseFloat(form.dstLat.value) || 12.9750;
      const dstLng = parseFloat(form.dstLng.value) || 77.5990;
      if (!name) return showToast('Vehicle name required', 'err');
      const created = await mockAPI.addVehicle({ name, type, status: 'idle', src:[srcLat,srcLng], dst:[dstLat,dstLng], live:[srcLat,srcLng], maintenanceDue: null });
      showToast('Vehicle added');
      form.reset();
      renderVehicles();
    });

    runOptimizeBtn?.addEventListener('click', async () => {
      const vehicles = mockAPI.getVehicles();
      const ids = vehicles.map(v=>v.id);
      const res = await mockAPI.runOptimization({vehicleIds: ids, mode: 'quantum'});
      // show aggregated savings
      const totalCo2 = res.reduce((s,r)=>s + r.savings.co2,0);
      const totalCost = res.reduce((s,r)=>s + r.savings.costSaved,0);
      showToast(`Quantum optimization complete. CO₂ saved: ${totalCo2.toFixed(2)} kg. Cost saved ${formatMoney(totalCost)}`);
      renderVehicles();
      renderActivities();
    });

    function renderActivities(){
      const actWrap = qs('#recent-activities');
      if(!actWrap) return;
      const acts = mockAPI.getActivities();
      actWrap.innerHTML = acts.slice(0,10).map(a => `<div class="item">${a.text} <div style="font-size:12px;color:var(--muted)">${new Date(a.ts).toLocaleString()}</div></div>`).join('');
    }

    renderVehicles();
    renderActivities();
  }

  /********************
   * Analytics page (charts)
   ********************/
  function setupAnalyticsPage(){
    const ctx = qs('#chart-co2');
    if(!ctx) return;
    // Chart.js line with neon gradient
    const ChartJS = window.Chart;
    const data = {
      labels: ['Week1','Week2','Week3','Week4'],
      datasets: [
        { label: 'Classical Route', data: [90,80,70,60], fill:false, tension:0.3, borderWidth:3 },
        { label: 'Quantum Optimized', data: [60,50,40,30], fill:false, tension:0.3, borderWidth:3 }
      ]
    };

    const myChart = new ChartJS(ctx.getContext('2d'), {
      type: 'line',
      data,
      options: {
        responsive:true,
        plugins:{
          legend:{labels:{color:'#cfeeff'}},
          title:{display:true,text:'Carbon Emissions Reduction with Quantum Optimization',color:'#fff'}
        },
        interaction:{mode:'index',intersect:false},
        scales:{
          y:{beginAtZero:true,ticks:{color:'#cfeeff'}},
          x:{ticks:{color:'#cfeeff'}}
        }
      }
    });

    // run quantum sim button
    qs('#btn-run-quantum')?.addEventListener('click', async () => {
      // simulate new quantum values and update chart
      const quantum = [60 - Math.random()*12,50 - Math.random()*10,40 - Math.random()*8,30 - Math.random()*6].map(n=>Math.max(15,Math.round(n)));
      myChart.data.datasets[1].data = quantum;
      myChart.update();
      showToast('Quantum optimization simulated. Chart updated.');
    });

    // small performance chart
    const ctx2 = qs('#chart-perf');
    if (ctx2) {
      new ChartJS(ctx2.getContext('2d'), {
        type:'bar',
        data:{
          labels: ['Speed','Optimization Rate','Cost Savings (%)'],
          datasets:[{label:'Classical', data:[60,30,20]}, {label:'Quantum', data:[80,75,55]}]
        },
        options:{responsive:true, plugins:{legend:{position:'top',labels:{color:'#cfeeff'}}}, scales:{x:{ticks:{color:'#cfeeff'}}, y:{ticks:{color:'#cfeeff'}}}}
      });
    }
  }

  /********************
   * Tracking page (Leaflet simulation)
   ********************/
  function setupTrackingPage() {
    const mapEl = qs('#map');
    if (!mapEl) return;
    // load vehicles
    const vehicles = mockAPI.getVehicles();

    // load leaflet
    const L = window.L;
    const map = L.map('map').setView([12.9716,77.5946], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom:19 }).addTo(map);

    // marker animation
    const markers = {};
    vehicles.forEach(v => {
      const m = L.circleMarker(v.live, { radius:8, color:'#9b59ff', fillColor:'#35f0ff', fillOpacity:0.9 }).addTo(map).bindPopup(`${v.name}`);
      markers[v.id] = { marker: m, idx: 0, path: buildPath(v.src, v.dst) };
    });

    function buildPath(src, dst, steps = 120){
      const lat1 = src[0], lng1 = src[1];
      const lat2 = dst[0], lng2 = dst[1];
      const path = [];
      for(let i=0;i<=steps;i++){
        const t = i/steps;
        path.push([ lat1 + (lat2-lat1)*t, lng1 + (lng2-lng1)*t ]);
      }
      return path;
    }

    setInterval(()=>{
      Object.keys(markers).forEach(k => {
        const obj = markers[k];
        obj.idx = (obj.idx + 1) % obj.path.length;
        obj.marker.setLatLng(obj.path[obj.idx]);
      });
    }, 600); // move every 600ms to simulate
  }

  /********************
   * Admin quick actions & export
   ********************/
  function setupAdminActions(){
    const formAddDriver = qs('#form-add-driver');
    if (formAddDriver) formAddDriver.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const name = formAddDriver.dname.value.trim();
      const email = formAddDriver.demail.value.trim();
      if(!name || !email) return showToast('Provide name and email for driver','err');
      // create user with role driver, default password 'driver123'
      mockAPI.register({name,email,password:'driver123',role:'driver'}).then(()=> {
        showToast('Driver added');
        renderActivities();
        formAddDriver.reset();
      }).catch(err=>showToast(err.message,'err'));
    });

    const formAddDelivery = qs('#form-add-delivery');
    if (formAddDelivery) formAddDelivery.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const type = formAddDelivery.dtype.value;
      const srcName = formAddDelivery.srcName.value;
      const dstName = formAddDelivery.dstName.value;
      const d = { type, sourceName: srcName, destinationName: dstName, status: 'pending', ETA: new Date().toISOString() };
      mockAPI.addDelivery(d).then(()=> { showToast('Delivery added'); renderActivities(); formAddDelivery.reset(); renderDeliveryList(); });
    });

    qs('#export-csv')?.addEventListener('click', () => {
      const vehicles = mockAPI.getVehicles();
      const deliveries = mockAPI.getDeliveries();
      // merge for CSV
      const rows = [['type','id','name','status','extra']];
      vehicles.forEach(v => rows.push(['vehicle', v.id, v.name, v.status, JSON.stringify({src:v.src,dst:v.dst})]));
      deliveries.forEach(d => rows.push(['delivery', d.id, d.type, d.status, `${d.sourceName || ''}->${d.destinationName || ''}`]));
      const csv = rows.map(r => r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], {type:'text/csv'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'qq_data_export.csv'; a.click();
      URL.revokeObjectURL(url);
      showToast('Export started');
    });

    function renderActivities(){
      const wrap = qs('#recent-activities');
      if (!wrap) return;
      const acts = mockAPI.getActivities();
      wrap.innerHTML = acts.slice(0,10).map(a=>`<div class="item">${a.text}<div style="font-size:12px;color:var(--muted)">${new Date(a.ts).toLocaleString()}</div></div>`).join('');
    }

    function renderDeliveryList(){
      const dl = qs('#deliveries-list');
      if(!dl) return;
      const deliveries = mockAPI.getDeliveries();
      dl.innerHTML = deliveries.map(d => `<div class="item card"><div>${d.type} • ${d.sourceName || '—'} → ${d.destinationName || '—'}</div><div style="color:var(--muted)">${d.status}</div></div>`).join('');
    }

    renderActivities();
    renderDeliveryList();
  }

  /********************
   * Generic page init
   ********************/
  function initPage() {
    setupAuthForms();
    const page = document.body.getAttribute('data-page');
    // display session user in nav
    const session = mockAPI.getSession();
    if (session) {
      qsa('.nav-user').forEach(el => el.textContent = session.user.email);
    }
    if (page === 'fleet') setupFleetPage();
    if (page === 'analytics') setupAnalyticsPage();
    if (page === 'tracking') setupTrackingPage();
    if (page === 'admin') { setupAdminActions(); setupProfileSettings(); }
    if (page === 'settings') setupProfileSettings();
  }

  window.addEventListener('DOMContentLoaded', initPage);

  // expose some helpers for inline usage (like track button)
  window.qq = { mockAPI, showToast, formatMoney };

})();
