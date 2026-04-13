
    /* ─── Page Load Animations ─────────────────────────────────── */
    document.addEventListener('DOMContentLoaded', function () {

      // Animate panels in
      const brandPanel = document.getElementById('panel-brand');
      const formPanel = document.getElementById('panel-form');
      brandPanel.classList.add('panel-left-anim');
      formPanel.classList.add('panel-right-anim');

      // Stagger-animate individual form fields
      const staggerTargets = document.querySelectorAll(
        '.form-section-label, .form-title, .form-subtitle, .field-group, #btn-submit, .divider, #btn-google, .trust-line'
      );
      staggerTargets.forEach(function (el, i) {
        el.style.opacity = '0';
        el.style.animationDelay = (300 + i * 80) + 'ms';
        el.classList.add('animate-in');
        // Reset opacity via animation fill-mode
        el.style.animationFillMode = 'forwards';
      });

      /* ─── Vortex Decoration Canvas ──────────────────────────── */
      var canvas = document.getElementById('vortex-deco');
      if (canvas && canvas.getContext) {
        var ctx = canvas.getContext('2d');
        var cx = 100, cy = 100; // center of 200×200 canvas

        // Ring definitions: [radius, strokeColor]
        var rings = [
          [90, 'rgba(192,57,43,0.20)'],
          [70, 'rgba(192,57,43,0.18)'],
          [50, 'rgba(192,57,43,0.15)'],
          [32, 'rgba(192,57,43,0.25)'],
          [14, 'rgba(192,57,43,0.50)'],
        ];

        rings.forEach(function (r) {
          ctx.beginPath();
          ctx.arc(cx, cy, r[0], 0, Math.PI * 2);
          ctx.strokeStyle = r[1];
          ctx.lineWidth = 0.8;
          ctx.stroke();
        });

        // Center dot
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(192,57,43,0.7)';
        ctx.fill();
      }

      /* ─── Eye Toggle ─────────────────────────────────────────── */
      var eyeBtn = document.getElementById('eye-toggle');
      var pwdInput = document.getElementById('field-password');
      var eyeOpen = document.getElementById('eye-icon-open');
      var eyeClosed = document.getElementById('eye-icon-closed');
      var pwdVisible = false;

      eyeBtn.addEventListener('click', function () {
        pwdVisible = !pwdVisible;
        pwdInput.type = pwdVisible ? 'text' : 'password';
        eyeOpen.style.display = pwdVisible ? 'none' : 'block';
        eyeClosed.style.display = pwdVisible ? 'block' : 'none';
        eyeBtn.setAttribute('aria-label', pwdVisible ? 'Hide password' : 'Show password');
      });

      /* ─── Validation Helpers ─────────────────────────────────── */
      var emailInput = document.getElementById('field-email');
      var emailError = document.getElementById('error-email');
      var emailErrorText = document.getElementById('error-email-text');

      var passwordInput = document.getElementById('field-password');
      var passwordError = document.getElementById('error-password');
      var passwordErrorText = document.getElementById('error-password-text');

      // Show error for a field
      function showError(input, errorEl, textEl, msg) {
        input.classList.add('has-error');
        errorEl.classList.add('visible');
        if (textEl) textEl.textContent = msg;
        errorEl.style.animation = 'none';
        // Trigger reflow to restart animation
        void errorEl.offsetWidth;
        errorEl.style.animation = '';
      }

      // Clear error for a field
      function clearError(input, errorEl) {
        input.classList.remove('has-error');
        errorEl.classList.remove('visible');
      }

      // Email validation
      function validateEmail() {
        var val = emailInput.value.trim();
        if (!val) {
          showError(emailInput, emailError, emailErrorText, 'This field is required');
          return false;
        }
        var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRe.test(val)) {
          showError(emailInput, emailError, emailErrorText, 'Enter a valid email address');
          return false;
        }
        if (!val.includes('@') || val.split('@')[1].indexOf('.') < 1) {
          showError(emailInput, emailError, emailErrorText, 'Use your work email');
          return false;
        }
        clearError(emailInput, emailError);
        return true;
      }

      // Password validation
      function validatePassword() {
        var val = passwordInput.value;
        if (!val) {
          showError(passwordInput, passwordError, passwordErrorText, 'Password is required');
          return false;
        }
        if (val.length < 8) {
          showError(passwordInput, passwordError, passwordErrorText, 'Password must be at least 8 characters');
          return false;
        }
        clearError(passwordInput, passwordError);
        return true;
      }

      // Clear errors on input (live fix)
      emailInput.addEventListener('input', function () {
        if (emailInput.classList.contains('has-error') && emailInput.value.trim()) {
          clearError(emailInput, emailError);
        }
      });
      passwordInput.addEventListener('input', function () {
        if (passwordInput.classList.contains('has-error') && passwordInput.value) {
          clearError(passwordInput, passwordError);
        }
      });

      // Blur validation
      emailInput.addEventListener('blur', validateEmail);
      passwordInput.addEventListener('blur', validatePassword);

      /* ─── Form Submit ────────────────────────────────────────── */
      var btnSubmit = document.getElementById('btn-submit');
      var form = document.getElementById('signin-form');

      form.addEventListener('submit', function (e) {
        e.preventDefault();

        var emailOk = validateEmail();
        var pwdOk = validatePassword();

        if (!emailOk || !pwdOk) {
          // Shake button on validation failure
          btnSubmit.classList.remove('btn-shake');
          void btnSubmit.offsetWidth; // reflow
          btnSubmit.classList.add('btn-shake');
          btnSubmit.addEventListener('animationend', function () {
            btnSubmit.classList.remove('btn-shake');
          }, { once: true });
          return;
        }

        // ── Loading state ──
        btnSubmit.disabled = true;
        btnSubmit.innerHTML = '<div class="loading-dots"><span></span><span></span><span></span></div>';

        // ── Real API call to backend ──
        var email = (document.getElementById('field-email') || document.querySelector('input[type="email"]')).value.trim();
        var password = (document.getElementById('field-password') || document.querySelector('input[type="password"]')).value;

        fetch('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email, password: password })
        })
          .then(function (res) { return res.json().then(function (d) { return { ok: res.ok, data: d }; }); })
          .then(function (result) {
            if (result.ok) {
              // Store auth data in localStorage
              localStorage.setItem('nh_token', result.data.access_token);
              localStorage.setItem('nh_company', result.data.company_name || '');
              localStorage.setItem('nh_email', result.data.email || email);
              localStorage.setItem('nh_company_id', result.data.company_id || '');
              // Show success + redirect
              btnSubmit.classList.add('btn-success');
              btnSubmit.innerHTML = '&#10003; Signed in &mdash; redirecting...';
              setTimeout(function () { window.location.href = '/dashboard'; }, 800);
            } else {
              btnSubmit.disabled = false;
              btnSubmit.innerHTML = 'Sign In &rarr;';
              var errEl = document.getElementById('login-api-error');
              if (!errEl) {
                errEl = document.createElement('p');
                errEl.id = 'login-api-error';
                errEl.style.cssText = 'color:#EF4444;font-size:13px;margin-top:10px;font-family:DM Sans,sans-serif;text-align:center;';
                btnSubmit.parentNode.insertBefore(errEl, btnSubmit.nextSibling);
              }
              errEl.textContent = result.data.detail || 'Login failed. Check your credentials.';
            }
          })
          .catch(function () {
            btnSubmit.disabled = false;
            btnSubmit.innerHTML = 'Sign In &rarr;';
            alert('Network error — is the server running?');
          });
      });

      /* ─── Google SSO (placeholder) ──────────────────────────── */
      document.getElementById('btn-google').addEventListener('click', function () {
        console.log('[NeuralHire] Google Workspace SSO initiated.');
      });

      /* ─── Forgot password (placeholder) ─────────────────────── */
      document.getElementById('link-forgot').addEventListener('click', function (e) {
        e.preventDefault();
        console.log('[NeuralHire] Forgot password flow.');
      });

      /* ─── Register link (placeholder) ───────────────────────── */
      document.getElementById('link-register').addEventListener('click', function (e) {
        e.preventDefault();
        console.log('[NeuralHire] Navigate to registration.');
      });

    }); // end DOMContentLoaded



    // ── NeuralHire Backend Integration ──────────────────────────────────────────
    // Overrides the mock form submission with real /api/v1/auth/login calls.

    (function () {
      const form = document.querySelector('form') || document.getElementById('signinForm');
      const submitBtn = document.querySelector('button[type="submit"]') || document.querySelector('.btn-primary');

      function getEmailInput() {
        return document.getElementById('email') || document.querySelector('input[type="email"]');
      }
      function getPasswordInput() {
        return document.getElementById('password') || document.querySelector('input[type="password"]');
      }
      function showFormError(msg) {
        let err = document.getElementById('formError');
        if (!err) {
          err = document.createElement('div');
          err.id = 'formError';
          err.style.cssText = 'color:#E8563A;font-size:13px;margin-top:12px;font-family:DM Sans,sans-serif;';
          const btn = document.querySelector('.btn-primary') || submitBtn;
          if (btn) btn.parentNode.insertBefore(err, btn.nextSibling);
        }
        err.textContent = msg;
      }
      function clearFormError() {
        const err = document.getElementById('formError');
        if (err) err.textContent = '';
      }

      async function handleSignin(e) {
        if (e) e.preventDefault();
        clearFormError();

        const emailEl = getEmailInput();
        const passEl = getPasswordInput();
        if (!emailEl || !passEl) return;

        const email = emailEl.value.trim();
        const password = passEl.value;
        if (!email || !password) { showFormError('Please enter email and password.'); return; }

        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Signing in…'; }

        try {
          const res = await fetch('/api/v1/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
          });
          const data = await res.json();
          if (res.ok) {
            localStorage.setItem('nh_token', data.access_token);
            localStorage.setItem('nh_company', data.company_name);
            localStorage.setItem('nh_email', data.email);
            localStorage.setItem('nh_company_id', data.company_id);
            window.location.href = '/dashboard';
          } else {
            showFormError(data.detail || 'Login failed. Check your credentials.');
          }
        } catch (err) {
          showFormError('Network error. Is the server running?');
          console.error('[NeuralHire] Login error:', err);
        } finally {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Sign In →'; }
        }
      }

      // Attach to form submit and any primary button click
      if (form) form.addEventListener('submit', handleSignin);
      if (submitBtn && !form) submitBtn.addEventListener('click', handleSignin);

      // If page has a custom handleSubmit/submitForm, override it
      window.handleSubmit = handleSignin;
      window.submitLoginForm = handleSignin;
    })();
