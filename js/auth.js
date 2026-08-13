/* 登录 / 注册 / 用户状态 */

(function () {
  const App = window.App;

  const modal = App.$('#authModal');
  const loginForm = App.$('#loginForm');
  const registerForm = App.$('#registerForm');
  const loginBtn = App.$('#loginBtn');
  const registerBtn = App.$('#registerBtn');
  const authModalTitle = App.$('#authModalTitle');

  function setUserUI(user) {
    App.state.user = user;
    if (user) {
      App.$('#sideNavUser .nav-user-btn').classList.add('hidden');
      App.$('#navUserLogged').classList.remove('hidden');
      App.$('#navUsername').textContent = user.username;
      App.$('#navAvatar').textContent = (user.username || 'U').slice(0, 1).toUpperCase();
      App.$('#bottomNavLoginText').textContent = user.username;
      App.$('#bottomNavLogin').setAttribute('aria-label', `当前用户：${user.username}`);
    } else {
      App.$('#sideNavUser .nav-user-btn').classList.remove('hidden');
      App.$('#navUserLogged').classList.add('hidden');
      App.$('#bottomNavLoginText').textContent = '登录';
      App.$('#bottomNavLogin').setAttribute('aria-label', '登录或注册');
    }
    App.Submit && App.Submit.refresh();
  }

  function showError(container, message) {
    container.textContent = message;
    container.hidden = false;
  }

  function clearError(container) {
    container.hidden = true;
    container.textContent = '';
  }

  function setBusy(btn, busy, label) {
    if (busy) {
      btn.dataset.original = btn.textContent;
      btn.textContent = '处理中…';
      btn.disabled = true;
    } else {
      btn.textContent = btn.dataset.original || label;
      btn.disabled = false;
    }
  }

  function openModal(mode) {
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    switchMode(mode || 'login');
    setTimeout(() => {
      const input = mode === 'register' ? App.$('#regUsername') : App.$('#loginAccount');
      if (input) input.focus();
    }, 60);
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
    clearError(App.$('#loginError'));
    clearError(App.$('#registerError'));
  }

  function switchMode(mode) {
    const isLogin = mode === 'login';
    loginForm.hidden = !isLogin;
    registerForm.hidden = isLogin;
    authModalTitle.textContent = isLogin ? '登录' : '注册';
  }

  async function login(account, password) {
    return App.api('/api/auth/login', {
      method: 'POST',
      body: { account, password }
    });
  }

  async function register(username, email, password, confirm) {
    return App.api('/api/auth/register', {
      method: 'POST',
      body: { username, email, password, confirmPassword: confirm }
    });
  }

  async function checkSession() {
    if (!App.state.token) return null;
    try {
      const data = await App.api(`/api/auth/me?token=${encodeURIComponent(App.state.token)}`);
      if (data && data.authenticated) {
        setUserUI(data.user);
        return data.user;
      }
      App.state.token = '';
      localStorage.removeItem('vn_token');
      setUserUI(null);
      return null;
    } catch (e) {
      App.state.token = '';
      localStorage.removeItem('vn_token');
      setUserUI(null);
      return null;
    }
  }

  async function logout() {
    try {
      if (App.state.token) {
        await App.api('/api/auth/logout', { method: 'POST' });
      }
    } catch (e) {
      /* ignore */
    }
    App.state.token = '';
    localStorage.removeItem('vn_token');
    setUserUI(null);
    App.showToast('已退出登录', 'info');
    App.navigate('home');
  }

  /* 事件绑定 */
  App.$('#authModalClose').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });

  App.$('#toRegister').addEventListener('click', () => switchMode('register'));
  App.$('#toLogin').addEventListener('click', () => switchMode('login'));

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const account = App.$('#loginAccount').value.trim();
    const password = App.$('#loginPassword').value;
    clearError(App.$('#loginError'));
    if (!account || !password) {
      showError(App.$('#loginError'), '请输入账号和密码');
      return;
    }
    setBusy(loginBtn, true, '登录');
    try {
      const data = await login(account, password);
      App.state.token = data.token;
      localStorage.setItem('vn_token', data.token);
      setUserUI(data.user);
      closeModal();
      App.showToast(`欢迎回来，${data.user.username}`, 'success');
      App.navigate(App.state.currentPage === 'submit' ? 'submit' : 'home');
    } catch (err) {
      showError(App.$('#loginError'), err.message);
    } finally {
      setBusy(loginBtn, false, '登录');
    }
  });

  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = App.$('#regUsername').value.trim();
    const email = App.$('#regEmail').value.trim();
    const password = App.$('#regPassword').value;
    const confirm = App.$('#regConfirm').value;
    clearError(App.$('#registerError'));

    if (!username) return showError(App.$('#registerError'), '请输入用户名');
    if (!/^[\w\u4e00-\u9fa5]{2,20}$/.test(username)) {
      return showError(App.$('#registerError'), '用户名需为 2-20 位字母、数字、下划线或中文');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return showError(App.$('#registerError'), '邮箱格式不正确');
    }
    if (password.length < 8) return showError(App.$('#registerError'), '密码至少 8 位');
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return showError(App.$('#registerError'), '密码需同时包含字母和数字');
    }
    if (password !== confirm) return showError(App.$('#registerError'), '两次输入的密码不一致');

    setBusy(registerBtn, true, '注册');
    try {
      const data = await register(username, email, password, confirm);
      App.state.token = data.token;
      localStorage.setItem('vn_token', data.token);
      setUserUI(data.user);
      closeModal();
      App.showToast('注册成功，欢迎加入！', 'success');
      App.navigate('submit');
    } catch (err) {
      showError(App.$('#registerError'), err.message);
    } finally {
      setBusy(registerBtn, false, '注册');
    }
  });

  App.$('#navLogoutBtn').addEventListener('click', logout);

  /* 初始化 */
  document.addEventListener('DOMContentLoaded', () => {
    checkSession();
  });

  window.App.Auth = { openModal, closeModal, switchMode, logout, checkSession, setUserUI };
})();