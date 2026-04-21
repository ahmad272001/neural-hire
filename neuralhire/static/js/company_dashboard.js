
    const PAGE_TITLES = {
      'dashboard': 'Dashboard',
      'interviews': 'Interviews',
      'api-webhooks': 'API & Webhooks',
      'settings': 'Settings'
    };

    // Populated dynamically from /api/v1/dashboard/api-key
    let API_KEYS = {
      dash: { masked: 'Loading…', real: '', shown: false },
      api1: { masked: 'Loading…', real: '', shown: false },
      api2: { masked: '—',        real: '', shown: false }
    };

    /* ââ PAGE SWITCHING âââââââââââââââââââââââââââââââââââ */
    function showPage(pageId) {
      // Hide all pages
      document.querySelectorAll('.page').forEach(p => {
        p.style.display = 'none';
        p.classList.remove('active');
      });
      // Show target
      const target = document.getElementById('page-' + pageId);
      if (!target) return;
      target.style.display = 'flex';
      target.classList.add('active');
      // Update title
      document.getElementById('topbarTitle').textContent = PAGE_TITLES[pageId] || pageId;
      // Update nav active states
      document.querySelectorAll('.nav-item[data-page]').forEach(item => {
        item.classList.toggle('nav-active', item.dataset.page === pageId);
      });
      // Default settings sub-tab
      if (pageId === 'settings') showSettingsTab('profile', document.querySelector('.stab'));
      // Close sidebar on mobile
      closeSidebar();
    }

    /* ââ SETTINGS SUB-TABS ââââââââââââââââââââââââââââââââ */
    function showSettingsTab(tab, el) {
      document.querySelectorAll('.settings-panel').forEach(p => p.classList.remove('active'));
      const panel = document.getElementById('stab-' + tab);
      if (panel) panel.classList.add('active');
      document.querySelectorAll('.stab').forEach(t => t.classList.remove('active'));
      if (el) el.classList.add('active');
    }

    /* ââ SIDEBAR MOBILE âââââââââââââââââââââââââââââââââââ */
    function toggleSidebar() {
      const sb = document.getElementById('sidebar');
      const ov = document.getElementById('mobileOverlay');
      sb.classList.toggle('open');
      ov.classList.toggle('open');
    }
    function closeSidebar() {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('mobileOverlay').classList.remove('open');
    }

    /* ââ API KEY REVEAL âââââââââââââââââââââââââââââââââââ */
    function toggleApiKey(id) {
      const k = API_KEYS[id];
      if (!k) return;
      k.shown = !k.shown;
      const ids = { dash: 'dashApiKey', api1: 'apiKey1', api2: 'apiKey2' };
      const inp = document.getElementById(ids[id]);
      if (inp) inp.value = k.shown ? k.real : k.masked;
    }
    function toggleWHSecret() {
      const inp = document.getElementById('whSecret');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    }
    function regenWhSecret() {
      if (!confirm('Regenerate webhook secret? Old signatures will stop validating.')) return;
      const inp = document.getElementById('whSecret');
      inp.value = 'whs_new_' + Math.random().toString(36).substr(2, 16);
      showToast('Webhook secret regenerated!');
    }

    /* ââ COPY TO CLIPBOARD ââââââââââââââââââââââââââââââââ */
    function copyText(text) {
      navigator.clipboard.writeText(text).then(() => showToast('Copied to clipboard!')).catch(() => showToast('Copy failed'));
    }

    /* ââ REGEN API KEY ââââââââââââââââââââââââââââââââââââ */
    function regenKey() {
      if (!confirm('Regenerate API key? The old key will stop working immediately.')) return;
      const newKey = 'nh_live_sk_' + Math.random().toString(36).substr(2, 12);
      API_KEYS.dash.real = newKey;
      API_KEYS.dash.shown = false;
      const inp = document.getElementById('dashApiKey');
      if (inp) inp.value = newKey.replace(/./g, 'â¢').slice(0, -4) + newKey.slice(-4);
      showToast('API key regenerated!');
    }

    /* ââ TOAST ââââââââââââââââââââââââââââââââââââââââââââ */
    let toastTimer;
    function showToast(msg) {
      const t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
    }

    /* ââ DASHBOARD TABLE FILTER âââââââââââââââââââââââââââ */
    function filterDash(btn, status) {
      document.querySelectorAll('#dashTable .ftab, .filter-tabs .ftab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('#dashTable tbody tr').forEach(row => {
        row.style.display = (status === 'all' || row.dataset.status === status) ? '' : 'none';
      });
    }

    /* ââ INTERVIEWS TABLE FILTER ââââââââââââââââââââââââââ */
    function filterInt(btn, status) {
      document.querySelectorAll('#page-interviews .filter-tabs .ftab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('#intTable tbody tr').forEach(row => {
        row.style.display = (status === 'all' || row.dataset.status === status) ? '' : 'none';
      });
    }

    /* ââ INTERVIEWS SEARCH ââââââââââââââââââââââââââââââââ */
    function searchInt(q) {
      const val = q.toLowerCase();
      document.querySelectorAll('#intTable tbody tr').forEach(row => {
        const name = row.dataset.name || '';
        row.style.display = name.includes(val) ? '' : 'none';
      });
    }

    /* ââ CLOSE INVITE OVERLAY âââââââââââââââââââââââââââââ */
    function closeInviteOverlay(e) {
      if (e.target === document.getElementById('inviteOverlay'))
        document.getElementById('inviteOverlay').classList.remove('open');
    }

    /* ââ TEST WEBHOOK âââââââââââââââââââââââââââââââââââââ */
    function sendTestWebhook() {
      const r = document.getElementById('webhookResponse');
      r.innerHTML = '<span style="color:var(--text-dim)">Sending&#8230;</span>';
      setTimeout(() => {
        r.innerHTML = '<span class="syn-str">HTTP 200 OK</span> &middot; <span class="syn-val">112ms</span><br><span class="syn-dim">{ </span><span class="syn-key">"received"</span><span class="syn-dim">: </span><span class="syn-str">true</span><span class="syn-dim">, </span><span class="syn-key">"event_id"</span><span class="syn-dim">: </span><span class="syn-str">"evt_' + Math.random().toString(36).substr(2, 8) + '&#8230;"</span><span class="syn-dim"> }</span>';
        showToast('Test webhook sent!');
      }, 900);
    }

    /* ââ TAG EMAIL ââââââââââââââââââââââââââââââââââââââââ */
    function addTag(e) {
      if (e.key !== 'Enter') return;
      const inp = document.getElementById('tagInput');
      const val = inp.value.trim();
      if (!val) return;
      const tag = document.createElement('div');
      tag.className = 'email-tag';
      tag.innerHTML = val + ' <button class="tag-remove" onclick="removeTag(this)">&#215;</button>';
      document.getElementById('tagWrap').insertBefore(tag, inp);
      inp.value = '';
    }
    function removeTag(btn) { btn.parentElement.remove(); }

    /* ââ BRANDING PREVIEW âââââââââââââââââââââââââââââââââ */
    function updatePreview() {
      const name = document.getElementById('brandName').value || 'Your Company';
      const el = document.getElementById('previewName');
      if (el) el.textContent = name;
    }
    function syncColor(type, hex) {
      const sw = document.getElementById(type === 'primary' ? 'primarySwatch' : 'accentSwatch');
      const pi = document.getElementById(type === 'primary' ? 'primaryColorPicker' : 'accentColorPicker');
      if (sw) sw.style.background = hex;
      if (pi) pi.value = hex;
      if (type === 'primary') { const btn = document.getElementById('previewBtn'); if (btn) btn.style.background = hex; }
    }
    function syncColorPicker(type, hex) {
      const hi = document.getElementById(type === 'primary' ? 'primaryColorHex' : 'accentColorHex');
      if (hi) hi.value = hex;
      syncColor(type, hex);
    }

    /* ââ SECURITY PASSWORD STRENGTH âââââââââââââââââââââââ */
    function updateSecStrength(val) {
      const fill = document.getElementById('secStrengthFill');
      if (!fill) return;
      let score = 0, color = 'var(--error-red)', pct = 0;
      if (val.length > 5) score++;
      if (/[A-Z]/.test(val)) score++;
      if (/[0-9]/.test(val)) score++;
      if (/[^A-Za-z0-9]/.test(val)) score++;
      if (val.length > 11) score++;
      const levels = [[0, 'var(--error-red)'], [25, 'var(--accent-amber)'], [50, 'var(--accent-amber)'], [75, 'var(--accent-green)'], [100, 'var(--accent-green)']];
      pct = Math.min(100, score * 20);
      color = score >= 4 ? 'var(--accent-green)' : score >= 2 ? 'var(--accent-amber)' : 'var(--error-red)';
      fill.style.width = pct + '%';
      fill.style.background = color;
    }

    /* ââ TOGGLE UTIL âââââââââââââââââââââââââââââââââââââââ */
    function updateToggle(cb) {/* visual handled by CSS */ }

    /* ââ INIT ââââââââââââââââââââââââââââââââââââââââââââââ */
    document.addEventListener('DOMContentLoaded', () => {
      // Wire nav items
      document.querySelectorAll('.nav-item[data-page]').forEach(item => {
        item.addEventListener('click', () => {
          const p = item.dataset.page;
          if (p) showPage(p);
        });
      });
      // Show dashboard first
      showPage('dashboard');
      // Wire settings tabs dynamically
      document.querySelectorAll('.stab').forEach((tab, i) => {
        const ids = ['profile', 'notifications', 'branding', 'security', 'billing', 'team'];
        tab.addEventListener('click', () => showSettingsTab(ids[i], tab));
      });
    });

    // ── NeuralHire Backend Integration ──────────────────────────────────────────
    // Auth guard, real stats, table data, and API key panel wired to backend.

    (function () {
      const token = localStorage.getItem('nh_token');
      if (!token) { window.location.href = '/signin'; return; }

      const authHeaders = { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' };
      let lastInterviewItems = [];

      function latestPerEmail(items) {
        const map = new Map();
        for (const item of items || []) {
          const key = (item.email || item._id || Math.random().toString(36)).toLowerCase();
          const old = map.get(key);
          const oldTs = old && old.created_at ? new Date(old.created_at).getTime() : 0;
          const nextTs = item && item.created_at ? new Date(item.created_at).getTime() : 0;
          if (!old || nextTs >= oldTs) map.set(key, item);
        }
        return Array.from(map.values()).sort((a, b) => {
          const ta = a && a.created_at ? new Date(a.created_at).getTime() : 0;
          const tb = b && b.created_at ? new Date(b.created_at).getTime() : 0;
          return tb - ta;
        });
      }

      function handleUnauthorized(res) {
        if (res.status === 401) {
          localStorage.removeItem('nh_token');
          window.location.href = '/signin';
          return true;
        }
        return false;
      }

      function setText(id, val) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      }

      function setValue(id, val) {
        const el = document.getElementById(id);
        if (el) el.value = val ?? '';
      }

      function applyCompanyUI(companyName, email) {
        const initials = (companyName || 'NH').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
        setText('sidebar-company-name', companyName || 'NeuralHire');
        setText('sidebar-avatar', initials || 'NH');
        setText('footer-avatar', initials || 'NH');
        setText('footer-email', email || localStorage.getItem('nh_email') || '');
      }

      async function loadStats() {
        try {
          const res = await fetch('/api/v1/dashboard/stats', { headers: authHeaders });
          if (handleUnauthorized(res)) return;
          const data = await res.json();

          setText('stat-applicants', data.total_applicants ?? 0);
          setText('stat-interviews', data.in_progress ?? 0);
          setText('stat-reports', data.completed ?? 0);
          setText('stat-score', data.avg_score != null ? Math.round(data.avg_score) : '—');

          localStorage.setItem('nh_company', data.company_name || '');
          if (data.email) localStorage.setItem('nh_email', data.email);
          applyCompanyUI(data.company_name, data.email);

          setValue('profile-company-name', data.company_name);
          setValue('profile-industry', data.industry);
          setValue('profile-company-size', data.company_size);
          setValue('profile-country', data.country);
          setValue('profile-website', data.website);
          setValue('profile-email', data.email);
          setValue('profile-plan', data.plan);

          const count = data.monthly_count ?? 0;
          const limit = data.monthly_limit ?? 0;
          const pct = limit > 0 ? Math.round((count / limit) * 100) : 0;
          setText('usage-count', count);
          setText('usage-limit', ' / ' + limit);
          setText('usage-pct', pct + '% of monthly quota');
          const usageBar = document.getElementById('monthlyUsageBar');
          if (usageBar) usageBar.style.width = Math.min(100, pct) + '%';

          const bannerTitle = document.getElementById('banner-title');
          const bannerSub = document.getElementById('banner-sub');
          const dot = document.getElementById('int-dot-webhook');
          const badge = document.getElementById('int-badge-webhook');
          if (data.webhook_url) {
            if (bannerTitle) bannerTitle.textContent = 'Webhook Active · Receiving applications';
            if (bannerSub) bannerSub.textContent = 'Integration is live. Applicants are flowing in automatically.';
            if (dot) dot.style.background = 'var(--accent-green)';
            if (badge) { badge.textContent = 'Active'; badge.className = 'badge badge-completed'; }
          } else {
            if (bannerTitle) bannerTitle.textContent = 'No webhook configured';
            if (bannerSub) bannerSub.textContent = 'Set up a webhook endpoint to start receiving applicants automatically.';
          }
        } catch (err) { console.error('[NeuralHire] loadStats error:', err); }
      }

      function showInterviewReport(item) {
        const report = item && item.score_report ? item.score_report : null;
        if (!report) {
          alert('No detailed report available yet.');
          return;
        }
        const face = report.face_report || {};
        const voice = report.voice_report || {};
        const samples = (face.sample_images || []).slice(-6);
        const voiceSamples = (voice.per_answer_ser || []).slice(-8);
        const modalId = 'nh-report-modal';
        let modal = document.getElementById(modalId);
        if (!modal) {
          modal = document.createElement('div');
          modal.id = modalId;
          modal.className = 'report-overlay';
          modal.innerHTML = `
            <div class="report-shell">
              <div class="report-head">
                <h3 style="margin:0;font-family:Syne,sans-serif;">Interview Detailed Report</h3>
                <button id="nh-report-close" class="report-close">Close</button>
              </div>
              <div id="nh-report-content"></div>
            </div>`;
          document.body.appendChild(modal);
          modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
          modal.querySelector('#nh-report-close').addEventListener('click', () => { modal.style.display = 'none'; });
        }
        const content = modal.querySelector('#nh-report-content');
        const sampleImgsHtml = samples.length
          ? samples.map((s) => `<img src="${s.image}" class="report-img" />`).join('')
          : '<div class="muted-text">No face image samples captured yet.</div>';
        const voiceSignalHtml = voiceSamples.length
          ? voiceSamples.map((s) => `
              <div style="display:inline-flex;flex-direction:column;gap:6px;margin:4px;padding:6px;border:1px solid var(--border-mid);border-radius:8px">
                ${s.signal_image_url ? `<img src="${s.signal_image_url}" style="width:170px;height:86px;object-fit:cover;border-radius:6px;border:1px solid var(--border-mid)" />` : '<div class="muted-text" style="font-size:11px">No voice image</div>'}
                ${s.audio_url ? `<audio controls preload="none" style="width:170px;height:28px"><source src="${s.audio_url}" type="audio/webm" /></audio>` : '<div class="muted-text" style="font-size:11px">No audio clip</div>'}
                <div class="report-meta">Q${(Number(s.question_index) || 0) + 1} · ${s.predicted_emotion || 'neutral'} · conf ${Number(s.confidence || 0).toFixed(2)}</div>
              </div>
            `).join('')
          : '<div class="muted-text">No voice signal artifacts captured yet.</div>';
        const perAnswer = (report.per_answer_breakdown || []).map((a) => {
          const ser = a.voice_emotion || {};
          return `<div class="report-answer">
            <div class="report-answer-q">Q${(a.question_index || 0) + 1}: ${a.question || ''}</div>
            <div class="report-answer-transcript">Transcript: ${a.transcript || '—'}</div>
            <div class="report-meta">Knowledge: ${a.knowledge_score ?? '—'} | Voice emotion: ${ser.predicted_emotion || '—'} (${ser.confidence != null ? Number(ser.confidence).toFixed(2) : '—'})</div>
            <div class="report-answer-reason">Reasoning: ${a.reasoning || '—'}</div>
          </div>`;
        }).join('');
        content.innerHTML = `
          <div class="report-grid">
            <div><div class="report-k">Final</div><div class="report-v">${report.final_score ?? '—'}</div></div>
            <div><div class="report-k">Knowledge</div><div class="report-v">${report.knowledge_score ?? '—'}</div></div>
            <div><div class="report-k">Face</div><div class="report-v">${report.face_engagement_score ?? '—'}</div></div>
            <div><div class="report-k">Voice</div><div class="report-v">${report.voice_emotion_score ?? '—'}</div></div>
          </div>
          <div class="report-section">Recommendation: <b>${report.recommendation || '—'}</b></div>
          <div class="report-section">
            <h4 style="margin:0 0 8px 0;font-family:Syne,sans-serif;font-size:15px;">Face Emotion Report</h4>
            <div class="report-meta">Timeline points: ${face.timeline_count || 0}</div>
            <div class="report-meta">Distribution: ${JSON.stringify(face.emotion_distribution || {})}</div>
            <div style="margin-top:8px;display:flex;flex-wrap:wrap;">${sampleImgsHtml}</div>
          </div>
          <div class="report-section">
            <h4 style="margin:0 0 8px 0;font-family:Syne,sans-serif;font-size:15px;">Voice Emotion Report</h4>
            <div class="report-meta">Samples: ${voice.samples_count || 0} | Avg confidence: ${voice.avg_confidence ?? 0} | Avg arousal: ${voice.avg_arousal_proxy ?? 0}</div>
            <div class="report-meta">Distribution: ${JSON.stringify(voice.emotion_distribution || {})}</div>
            <div style="margin-top:8px;display:flex;flex-wrap:wrap;">${voiceSignalHtml}</div>
          </div>
          <div class="report-section">
            <h4 style="margin:0 0 8px 0;font-family:Syne,sans-serif;font-size:15px;">Per-answer Breakdown</h4>
            ${perAnswer || '<div class="muted-text">No answer breakdown available.</div>'}
          </div>
        `;
        modal.style.display = 'flex';
      }

      function renderIntervieweeRows(items) {
        const tbody = document.getElementById('dashTableBody');
        if (!tbody) return;
        if (!items.length) {
          tbody.innerHTML = '<tr><td colspan="5" class="empty-state-cell">No applicants yet — send candidates via the API ingest endpoint.</td></tr>';
          return;
        }
        tbody.innerHTML = '';
        for (const item of items) {
          const status = item.status || 'queued';
          const name = item.name || '—';
          const email = item.email || '';
          const initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
          const report = item.score_report || null;
          const score = report && report.final_score != null ? report.final_score : (item.ai_score != null ? item.ai_score : '—');
          const source = item.additional_info || 'API';
          const row = document.createElement('tr');
          row.dataset.status = status;
          row.dataset.name = name.toLowerCase();
          row.innerHTML = `
            <td><div style="display:flex;align-items:center;gap:10px">
              <div class="row-avatar-soft">${initials}</div>
              <div><div style="font-size:13px;font-weight:500">${name}</div><div class="subtle-mail">${email}</div></div>
            </div></td>
            <td>${source}</td>
            <td><span class="badge badge-${status}" style="font-size:10px">${status.replace('_', ' ').toUpperCase()}</span></td>
            <td>${score}</td>
            <td class="action-cell"></td>`;
          const actionCell = row.querySelector('.action-cell');
          if (status === 'completed') {
            const wrap = document.createElement('div');
            wrap.style.display = 'inline-flex';
            wrap.style.gap = '6px';

            const btn = document.createElement('button');
            btn.className = 'btn btn-xs btn-primary';
            btn.textContent = 'View Report';
            btn.addEventListener('click', () => showInterviewReport(item));

            const playback = document.createElement('a');
            playback.className = 'btn btn-xs btn-ghost';
            playback.textContent = 'Playback';
            playback.href = '/playback?id=' + encodeURIComponent(String(item._id || ''));

            wrap.appendChild(btn);
            wrap.appendChild(playback);
            actionCell.appendChild(wrap);
          } else {
            actionCell.innerHTML = `<a href="${item.interview_link || '#'}" style="font-size:11px;color:var(--accent-ice,#4FC3F7)">Interview Link</a>`;
          }
          tbody.appendChild(row);
        }
      }

      async function loadInterviewees(statusFilter) {
        try {
          const url = statusFilter ? `/api/v1/dashboard/interviewees?status=${statusFilter}&limit=50` : '/api/v1/dashboard/interviewees?limit=50';
          const res = await fetch(url, { headers: authHeaders });
          if (handleUnauthorized(res)) return;
          const data = await res.json();
          lastInterviewItems = latestPerEmail(data.interviewees || []);
          renderIntervieweeRows(lastInterviewItems);
          renderInterviewsTable(lastInterviewItems);
        } catch (err) { console.error('[NeuralHire] loadInterviewees error:', err); }
      }

      async function loadRecentActivity() {
        try {
          const res = await fetch('/api/v1/dashboard/activity', { headers: authHeaders });
          if (handleUnauthorized(res)) return;
          const data = await res.json();
          const items = data.activity || [];
          const actEl = document.getElementById('activity-list');
          if (!actEl) return;
          if (!items.length) {
            actEl.innerHTML = '<div class="empty-state-cell" style="padding:20px">No activity yet</div>';
            return;
          }
          actEl.innerHTML = items.slice(0, 10).map(it => `
            <div class="activity-item" style="border-left:2px solid var(--accent-blood)">
              <div class="activity-text">• ${it.name || 'Candidate'} (${it.email || '—'}) — ${it.status || 'queued'}</div>
              <div class="activity-time">${it.created_at ? new Date(it.created_at).toLocaleString() : 'just now'}</div>
            </div>
          `).join('');
        } catch (err) { console.error('[NeuralHire] loadRecentActivity error:', err); }
      }

      async function loadWebhookStatus() {
        try {
          const res = await fetch('/api/v1/dashboard/webhook/status', { headers: authHeaders });
          if (handleUnauthorized(res)) return;
          const data = await res.json();
          setValue('webhook-endpoint-input', data.webhook_url || '');
          const tbody = document.getElementById('webhook-logs-body');
          if (!tbody) return;
          const events = data.recent_events || [];
          if (!events.length) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-dim)">No webhook events yet</td></tr>';
            return;
          }
          tbody.innerHTML = events.slice(0, 12).map(evt => `
            <tr>
              <td><span style="font-family:JetBrains Mono,monospace;font-size:10px">applicant.${evt.status || 'event'}</span></td>
              <td><span style="font-family:JetBrains Mono,monospace;font-size:10px;color:var(--text-dim)">${data.webhook_url || 'not-configured'}</span></td>
              <td><span class="badge badge-completed" style="font-size:8px">200 ✓</span></td>
              <td><span style="font-family:JetBrains Mono,monospace;font-size:10px">--</span></td>
              <td><span style="font-family:JetBrains Mono,monospace;font-size:10px">${evt.created_at ? new Date(evt.created_at).toLocaleString() : '--'}</span></td>
              <td><span style="color:var(--text-dim)">—</span></td>
            </tr>
          `).join('');
        } catch (err) { console.error('[NeuralHire] loadWebhookStatus error:', err); }
      }

      async function loadApiKey() {
        try {
          const res = await fetch('/api/v1/dashboard/api-key', { headers: authHeaders });
          if (handleUnauthorized(res)) return;
          const data = await res.json();
          const key = data.api_key || '';
          window._realApiKey = key;
          const masked = key ? key.slice(0, 8) + '••••••••••••••••' + key.slice(-4) : '—';
          ['dashApiKey', 'apiKey1'].forEach(id => { const el = document.getElementById(id); if (el) el.value = masked; });
          ['apiKey1CopyBtn'].forEach(id => { const btn = document.getElementById(id); if (btn) btn.setAttribute('onclick', `copyText('${key}')`); });
          API_KEYS.dash = { masked, real: key, shown: false };
          API_KEYS.api1 = { masked, real: key, shown: false };
          window.API_KEYS = API_KEYS;
        } catch (err) { console.error('[NeuralHire] loadApiKey error:', err); }
      }

      async function regenKeyFromServer() {
        if (!confirm('Regenerate API key? The old key stops working immediately.')) return;
        try {
          const res = await fetch('/api/v1/dashboard/api-key/regenerate', { method: 'POST', headers: authHeaders });
          if (handleUnauthorized(res)) return;
          const data = await res.json();
          if (data.success) {
            window._realApiKey = data.new_api_key;
            const keyInput = document.getElementById('dashApiKey');
            if (keyInput) keyInput.value = data.new_api_key.slice(0, 8) + '••••••••••••••••' + data.new_api_key.slice(-4);
            if (window.showToast) showToast('API key regenerated!');
          }
        } catch (err) { console.error('[NeuralHire] regenKey error:', err); }
      }
      window.regenKey = regenKeyFromServer;

      window.logout = function () {
        localStorage.removeItem('nh_token');
        localStorage.removeItem('nh_company');
        localStorage.removeItem('nh_email');
        localStorage.removeItem('nh_company_id');
        window.location.href = '/signin';
      };
      const logoutEl = document.querySelector('.footer-icon, .sidebar-footer svg');
      if (logoutEl) logoutEl.addEventListener('click', window.logout);

      function renderInterviewsTable(items) {
        const tbody = document.getElementById('intTableBody');
        const pageInfo = document.getElementById('int-page-info');
        const statTotal = document.getElementById('int-stat-total');
        const statTotalSub = document.getElementById('int-stat-total-sub');
        const statScore = document.getElementById('int-stat-score');
        if (statTotal) statTotal.textContent = items.length;
        if (statTotalSub) statTotalSub.textContent = `${items.filter(i => i.status === 'completed').length} completed · ${items.filter(i => i.status === 'scheduled').length} upcoming`;
        const scores = items.filter(i => i.ai_score != null).map(i => i.ai_score);
        if (statScore) statScore.textContent = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : '—';
        if (pageInfo) pageInfo.textContent = items.length ? `Showing 1–${items.length} of ${items.length} interviews` : 'No interviews yet';
        if (!tbody) return;
        if (!items.length) {
          tbody.innerHTML = '<tr><td colspan="8" class="empty-state-cell">No interviews yet — send candidates via the API ingest endpoint.</td></tr>';
          return;
        }
        tbody.innerHTML = items.map(item => {
          const name = item.name || '—';
          const email = item.email || '';
          const initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
          const status = item.status || 'queued';
          const report = item.score_report || null;
          const score = report && report.final_score != null ? report.final_score : item.ai_score;
          const emotion = report ? `face:${report.face_engagement_score} voice:${report.voice_emotion_score}` : (item.emotion_dominant || '—');
          const badgeMap = { completed: 'badge-completed', scheduled: 'badge-scheduled', in_progress: 'badge-progress', queued: 'badge-queued', failed: 'badge-failed' };
          return `<tr data-status="${status}" data-name="${name.toLowerCase()}">
            <td><div class="td-name"><div class="row-avatar" style="background:rgba(79,195,247,0.18);color:var(--accent-ice)">${initials}</div><div class="name-block"><div class="name">${name}</div><div class="sub">${email}</div></div></div></td>
            <td>${item.additional_info || '—'}</td>
            <td><span style="font-family:JetBrains Mono,monospace;font-size:11px">${item.created_at ? new Date(item.created_at).toLocaleString() : '—'}</span></td>
            <td>—</td>
            <td>${emotion}</td>
            <td>${score != null ? score : '—'}</td>
            <td><span class="badge ${badgeMap[status] || 'badge-queued'}">${status.replace('_', ' ')}</span></td>
            <td>${status === 'completed'
              ? `<div style="display:inline-flex;gap:6px"><button class="btn btn-primary btn-xs view-report-btn" data-interview-id="${item._id}">View Report</button><a class="btn btn-ghost btn-xs" href="/playback?id=${encodeURIComponent(String(item._id || ''))}">Playback</a></div>`
              : '<span style="color:var(--text-dim)">—</span>'}</td>
          </tr>`;
        }).join('');
        tbody.querySelectorAll('.view-report-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const item = items.find((it) => String(it._id) === String(btn.dataset.interviewId));
            showInterviewReport(item);
          });
        });
      }

      window.filterDash = function (btn, status) {
        document.querySelectorAll('#page-dashboard .filter-tabs .ftab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (status === 'all') renderIntervieweeRows(lastInterviewItems);
        else renderIntervieweeRows(lastInterviewItems.filter(i => i.status === status));
      };

      window.filterInt = function (btn, status) {
        document.querySelectorAll('#page-interviews .filter-tabs .ftab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (status === 'all') renderInterviewsTable(lastInterviewItems);
        else renderInterviewsTable(lastInterviewItems.filter(i => i.status === status));
      };

      window.searchInt = function (q) {
        const val = (q || '').toLowerCase();
        renderInterviewsTable(lastInterviewItems.filter(i => (i.name || '').toLowerCase().includes(val)));
      };

      document.querySelectorAll('.nav-item[data-page="interviews"]').forEach(el => {
        el.addEventListener('click', () => renderInterviewsTable(lastInterviewItems));
      });

      loadStats();
      loadInterviewees();
      loadApiKey();
      loadRecentActivity();
      loadWebhookStatus();
      setInterval(() => {
        loadStats();
        loadInterviewees();
        loadRecentActivity();
        loadWebhookStatus();
      }, 15000);
    })();
