const GAME_WIDTH = 990;
const GAME_HEIGHT = 610;

let currentGameScale = 1;

const isMobileDevice = () => /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
const isTouchDevice = () => 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const isLandscape = () => window.innerWidth > window.innerHeight;

function getEventCoordinates(e) {
  const touch = e.touches?.[0] || e.changedTouches?.[0];
  return {
    clientX: touch ? touch.clientX : e.clientX,
    clientY: touch ? touch.clientY : e.clientY
  };
}

function getGameScale() {
  return currentGameScale;
}

function getTopBarHeight() {
  if (window.innerHeight <= 500 && isLandscape()) return 50;
  return 65;
}

function resizeGame() {
  const container = document.getElementById('game-container');
  const wrapper = document.getElementById('main-wrapper');
  if (!container) return;

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  if (viewportWidth > viewportHeight) {
    const scaleX = viewportWidth / GAME_WIDTH;
    const scaleY = viewportHeight / GAME_HEIGHT;
    const scale = Math.min(scaleX, scaleY);

    currentGameScale = scale;

    if (wrapper) {
      wrapper.style.position = 'fixed';
      wrapper.style.inset = '0';
      wrapper.style.display = 'block';
      wrapper.style.overflow = 'hidden';
    }

    container.style.position = 'fixed';
    container.style.left = '50%';
    container.style.top = '50%';
    container.style.transform = `translate(-50%, -50%) scale(${scale})`;
    container.style.transformOrigin = 'center center';
    container.style.width = GAME_WIDTH + 'px';
    container.style.height = GAME_HEIGHT + 'px';
    container.style.margin = '0';
  } else {
    currentGameScale = 1;
    if (wrapper) {
      wrapper.style.position = '';
      wrapper.style.inset = '';
      wrapper.style.display = '';
      wrapper.style.overflow = '';
    }
    container.style.position = '';
    container.style.left = '';
    container.style.top = '';
    container.style.transform = '';
    container.style.width = '';
    container.style.height = '';
    container.style.margin = '';
  }
}

async function tryLockOrientation() {
  try {
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock('landscape');
    }
  } catch (e) {
    console.log('Screen orientation lock is unavailable.');
  }
}

function toggleFullscreen() {
  const elem = document.documentElement;
  if (!document.fullscreenElement && !document.webkitFullscreenElement) {
    const request = elem.requestFullscreen || elem.webkitRequestFullscreen;
    if (request) {
      request
        .call(elem)
        .then(() => {
          tryLockOrientation();
          setTimeout(resizeGame, 100);
        })
        .catch((err) => console.log('Could not enter full screen:', err));
    }
  } else {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (exit) exit.call(document);
  }
}

function setupMobilePanel(socket) {
  const panelBtn = document.getElementById('mobile-panel-btn');
  const panel = document.getElementById('mobile-panel');
  const closeBtn = document.getElementById('mobile-panel-close');
  const chatInputMobile = document.getElementById('chat-input-mobile');

  if (panelBtn) {
    panelBtn.onclick = () => panel?.classList.add('active');
  }
  if (closeBtn) {
    closeBtn.onclick = () => panel?.classList.remove('active');
  }
  if (panel) {
    panel.onclick = (e) => {
      if (e.target === panel) panel.classList.remove('active');
    };
  }
  if (chatInputMobile) {
    chatInputMobile.onkeydown = (e) => {
      if (e.key === 'Enter' && chatInputMobile.value.trim()) {
        socket.emit('chat', { message: chatInputMobile.value.trim() });
        chatInputMobile.value = '';
      }
    };
  }
}

function syncToMobilePanel(type) {
  const mobileEl = document.getElementById(type === 'log' ? 'action-log-mobile' : 'chat-messages-mobile');
  const desktopEl = document.getElementById(type === 'log' ? 'action-log' : 'chat-messages');
  if (mobileEl && desktopEl) {
    mobileEl.innerHTML = desktopEl.innerHTML;
  }
}

function debounce(fn, delay) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

function initMobileSupport(socket) {
  setupMobilePanel(socket);

  const debouncedResize = debounce(resizeGame, 100);
  window.addEventListener('resize', debouncedResize);
  window.addEventListener('orientationchange', () => {
    setTimeout(resizeGame, 200);
  });

  document.addEventListener('fullscreenchange', () => {
    setTimeout(resizeGame, 100);
  });
  document.addEventListener('webkitfullscreenchange', () => {
    setTimeout(resizeGame, 100);
  });

  resizeGame();
}

window.GameMobile = {
  GAME_WIDTH,
  GAME_HEIGHT,
  getEventCoordinates,
  getGameScale,
  getTopBarHeight,
  resizeGame,
  toggleFullscreen,
  syncToMobilePanel,
  initMobileSupport,
  isMobileDevice,
  isTouchDevice,
  isLandscape
};
