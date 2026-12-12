const gameState = {
  plants: new Map(),
  zombies: new Map(),
  projectiles: new Map(),
  activeLawnmowers: new Map(),
  pendingRemovals: new Set()
};

let selectedEntity = null;
let isShovelMode = false;
let dragGhost = null;
let isDragging = false;
let dragStartTime = 0;
let dragStartX = 0;
let dragStartY = 0;
let maxDragDistance = 0;
let lastValidCell = null;

let globalMoveHandler = null;
let globalEndHandler = null;
let boardTouchStartHandler = null;
let boardTouchMoveHandler = null;
let boardTouchEndHandler = null;

function getOderId() {
  let id = localStorage.getItem('pvz_oder_id');
  if (!id) {
    id = 'u_' + Date.now() + Math.random().toString(36).substr(2, 8);
    localStorage.setItem('pvz_oder_id', id);
  }
  return id;
}

function log(msg) {
  $('action-log').innerHTML = `<div class="log-entry">${msg}</div>` + $('action-log').innerHTML;
  if ($('action-log').children.length > 12) $('action-log').lastChild.remove();
}

function addChatMessage(sender, message) {
  const el = document.createElement('div');
  el.className = 'chat-msg';
  el.innerHTML = `<span class="sender">${sender}:</span> ${message}`;
  $('chat-messages').appendChild(el);
  $('chat-messages').scrollTop = $('chat-messages').scrollHeight;
}

function initGame(socket, data, myTeam, myName) {
  const { GameUI, GameMobile } = window;

  gameState.plants.clear();
  gameState.zombies.clear();
  gameState.projectiles.clear();

  const gameBoard = $('game-board');
  gameBoard.innerHTML = '';

  const cellHighlight = document.createElement('div');
  cellHighlight.className = 'cell-highlight';
  gameBoard.appendChild(cellHighlight);

  $('my-team-icon').textContent = myTeam === 'plants' ? '🌻' : '🧟';
  $('my-name-display').textContent = myName;
  $('sun-count').textContent = data.sunCount || 500;
  $('brain-count').textContent = data.brainCount || 500;
  $('wave-num').textContent = data.waveNumber || 1;
  $('sun-box').style.display = myTeam === 'plants' ? 'flex' : 'none';
  $('brain-box').style.display = myTeam === 'zombies' ? 'flex' : 'none';
  $('max-waves-display').textContent = data.maxWaves || 15;
  $('action-log').innerHTML = '';
  $('chat-messages').innerHTML = '';

  $('top-bar').oncontextmenu = (e) => e.preventDefault();

  GameUI.initAnimationLoop(gameState);

  const rowHighlight = document.createElement('div');
  rowHighlight.className = 'row-highlight';
  gameBoard.appendChild(rowHighlight);

  const lawnmowers = data.gameState && data.gameState.lawnmowers ? data.gameState.lawnmowers : data.lawnmowers || [true, true, true, true, true];
  for (let r = 0; r < 5; r++) {
    if (lawnmowers[r]) {
      const lm = document.createElement('div');
      lm.className = 'lawnmower';
      lm.id = `lawnmower-${r}`;
      lm.textContent = '🚜';
      lm.style.left = '-25px';
      lm.style.top = r * 109 + 30 + 'px';
      gameBoard.appendChild(lm);
    }
  }

  const exitBtn = $('exit-game-btn');
  let exitConfirmTimer = null;

  exitBtn.onclick = () => {
    if (exitBtn.classList.contains('confirming')) {
      socket.emit('leaveGame', true);
      window.GameLobby.showLobby();
      clearTimeout(exitConfirmTimer);
      exitBtn.classList.remove('confirming');
      exitBtn.textContent = '🏳️ Surrender';
    } else {
      exitBtn.classList.add('confirming');
      exitBtn.textContent = '❌ Confirm?';

      exitConfirmTimer = setTimeout(() => {
        exitBtn.classList.remove('confirming');
        exitBtn.textContent = '🏳️ Surrender';
      }, 3000);
    }
  };

  const entityMenu = $('entity-menu');
  if (myTeam === 'plants') {
    entityMenu.innerHTML = `
      <div class="entity-card plant-card" data-type="sunflower" data-cost="50"><div class="icon">🌻</div><div class="name">Sunflower</div><div class="cost">50</div></div>
      <div class="entity-card plant-card" data-type="peashooter" data-cost="100"><div class="icon">🌱</div><div class="name">Peashooter</div><div class="cost">100</div></div>
      <div class="entity-card plant-card" data-type="repeater" data-cost="200"><div class="icon">🌿</div><div class="name">Repeater</div><div class="cost">200</div></div>
      <div class="entity-card plant-card" data-type="snowpea" data-cost="175"><div class="icon">❄️</div><div class="name">Snow Pea</div><div class="cost">175</div></div>
      <div class="entity-card plant-card" data-type="torchwood" data-cost="175"><div class="icon">🔥</div><div class="name">Torchwood</div><div class="cost">175</div></div>
      <div class="entity-card plant-card" data-type="wallnut" data-cost="75"><div class="icon">🌰</div><div class="name">Wall-nut</div><div class="cost">75</div></div>
      <div class="entity-card plant-card" data-type="tallnut" data-cost="125"><div class="icon">🥜</div><div class="name">Tall-nut</div><div class="cost">125</div></div>
      <div class="entity-card plant-card" data-type="chomper" data-cost="150"><div class="icon">🐊</div><div class="name">Chomper</div><div class="cost">150</div></div>
      <div class="entity-card plant-card" data-type="potatomine" data-cost="25"><div class="icon">🥔</div><div class="name">Mine</div><div class="cost">25</div></div>
      <div class="entity-card plant-card" data-type="cherrybomb" data-cost="175"><div class="icon">🍒</div><div class="name">Cherry Bomb</div><div class="cost">175</div></div>
      <div class="entity-card shovel-card" data-type="shovel"><div class="icon">🔧</div><div class="name">Shovel</div><div class="cost">-</div></div>
    `;
  } else {
    entityMenu.innerHTML = `
      <div class="entity-card zombie-card" data-type="normal" data-cost="50"><div class="icon">🧟</div><div class="name">Basic</div><div class="cost">50</div></div>
      <div class="entity-card zombie-card" data-type="cone" data-cost="100"><div class="icon">🧟‍♂️</div><div class="name">Conehead</div><div class="cost">100</div></div>
      <div class="entity-card zombie-card" data-type="bucket" data-cost="175"><div class="icon">🪣</div><div class="name">Buckethead</div><div class="cost">175</div></div>
      <div class="entity-card zombie-card" data-type="polevaulter" data-cost="125"><div class="icon">🏃</div><div class="name">Vaulter</div><div class="cost">125</div></div>
      <div class="entity-card zombie-card" data-type="flag" data-cost="75"><div class="icon">🎌</div><div class="name">Flag</div><div class="cost">75</div></div>
      <div class="entity-card zombie-card" data-type="newspaper" data-cost="80"><div class="icon">📰</div><div class="name">Newspaper</div><div class="cost">80</div></div>
      <div class="entity-card zombie-card" data-type="football" data-cost="275"><div class="icon">🏈</div><div class="name">Football</div><div class="cost">275</div></div>
      <div class="entity-card zombie-card" data-type="brain" data-cost="50"><div class="icon">🧠</div><div class="name">Brain</div><div class="cost">50</div></div>
      <div class="entity-card zombie-card" data-type="wave" data-cost="300"><div class="icon">🌊</div><div class="name">Wave</div><div class="cost">300</div></div>
    `;
  }

  function updateDragGhost(x, y, type) {
    if (!dragGhost) {
      dragGhost = document.createElement('div');
      dragGhost.className = 'drag-ghost';
      document.body.appendChild(dragGhost);
    }

    let icon = '🌱';
    if (type === 'shovel') icon = '🔧';
    else if (window.GameUI.plantIcons && window.GameUI.plantIcons[type]) icon = window.GameUI.plantIcons[type];
    else if (window.GameUI.zombieIcons && window.GameUI.zombieIcons[type]) icon = window.GameUI.zombieIcons[type];

    dragGhost.textContent = icon;
    dragGhost.style.left = x + 'px';
    dragGhost.style.top = y + 'px';
    dragGhost.style.display = 'flex';
  }

  function removeDragGhost() {
    if (dragGhost) {
      dragGhost.remove();
      dragGhost = null;
    }
  }

  function startDrag(e, type, card) {
    window.dragStartWasSelected = (selectedEntity === type);

    if (type !== 'shovel') {
      const cost = parseInt(card.dataset.cost);
      const resource = myTeam === 'plants' ? parseInt($('sun-count').textContent) : parseInt($('brain-count').textContent);
      if (resource < cost || card.classList.contains('on-cooldown')) return;
    }

    if (e.cancelable && type !== 'shovel') e.preventDefault();

    isDragging = true;
    selectedEntity = type;
    isShovelMode = type === 'shovel';

    document.querySelectorAll('.entity-card').forEach((c) => c.classList.remove('selected'));
    card.classList.add('selected');
    if (isShovelMode) cellHighlight.classList.add('remove');
    else {
      cellHighlight.classList.remove('remove');
    }

    const coords = GameMobile.getEventCoordinates(e);
    updateDragGhost(coords.clientX, coords.clientY, type);
    dragStartX = coords.clientX;
    dragStartY = coords.clientY;
    dragStartTime = Date.now();
    maxDragDistance = 0;

    const rs = $('row-selector');
    if (rs) rs.style.display = 'none';
  }

  entityMenu.querySelectorAll('.entity-card').forEach((card) => {
    const type = card.dataset.type;

    card.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      startDrag(e, type, card);
    });

    card.addEventListener(
      'touchstart',
      (e) => {
        startDrag(e, type, card);
      },
      { passive: false }
    );
  });

  if (globalMoveHandler) {
    document.removeEventListener('mousemove', globalMoveHandler);
    document.removeEventListener('touchmove', globalMoveHandler);
  }
  if (globalEndHandler) {
    document.removeEventListener('mouseup', globalEndHandler);
    document.removeEventListener('touchend', globalEndHandler);
  }
  if (boardTouchStartHandler) {
    gameBoard.removeEventListener('touchstart', boardTouchStartHandler);
  }
  if (boardTouchMoveHandler) {
    gameBoard.removeEventListener('touchmove', boardTouchMoveHandler);
  }
  if (boardTouchEndHandler) {
    gameBoard.removeEventListener('touchend', boardTouchEndHandler);
  }

  globalMoveHandler = (e) => {
    if (!selectedEntity) return;
    if (!isDragging) return;

    const coords = GameMobile.getEventCoordinates(e);
    if (coords.clientX === undefined) return;

    e.preventDefault();
    const currentDist = Math.hypot(coords.clientX - dragStartX, coords.clientY - dragStartY);
    maxDragDistance = Math.max(maxDragDistance, currentDist);
    
    updateDragGhost(coords.clientX, coords.clientY, selectedEntity);
    showCellHighlight(e);
  };

  globalEndHandler = (e) => {
    if (!isDragging) return;

    const coords = GameMobile.getEventCoordinates(e);
    const dist = Math.hypot(coords.clientX - dragStartX, coords.clientY - dragStartY);
    const time = Date.now() - dragStartTime;

    if (maxDragDistance < 20 && time < 400) {
      isDragging = false;
      removeDragGhost();
      
      if (window.dragStartWasSelected) {
        cancelSelection();
      }
      return;
    }

    const success = handleCellAction(e);
    if (!success) {
      cancelSelection();
      return;
    }

    isDragging = false;
    selectedEntity = null;
    isShovelMode = false;
    removeDragGhost();
    document.querySelectorAll('.entity-card').forEach((c) => c.classList.remove('selected'));
    cellHighlight.style.display = 'none';
    cellHighlight.classList.remove('remove');
    rowHighlight.style.display = 'none';
    lastValidCell = null;
  };

  document.addEventListener('mousemove', globalMoveHandler);
  document.addEventListener('touchmove', globalMoveHandler, { passive: false });
  document.addEventListener('mouseup', globalEndHandler);
  document.addEventListener('touchend', globalEndHandler);

  setupGameEvents(socket, myTeam);

  function getGridPosition(e) {
    const coords = GameMobile.getEventCoordinates(e);
    const rect = gameBoard.getBoundingClientRect();
    const scale = GameMobile.getGameScale();

    const cellWidth = 110 * scale;
    const cellHeight = 109 * scale;

    const col = Math.floor((coords.clientX - rect.left) / cellWidth);
    const row = Math.floor((coords.clientY - rect.top) / cellHeight);

    return { col, row, isValid: col >= 0 && col < 9 && row >= 0 && row < 5 };
  }

  function showCellHighlight(e) {
    const { col, row, isValid } = getGridPosition(e);

    if (selectedEntity && myTeam === 'zombies' && !isShovelMode) {
      if (isValid) {
        rowHighlight.style.display = 'block';
        rowHighlight.style.top = row * 109 + 'px';
        lastValidCell = { col, row };
      } else {
        rowHighlight.style.display = 'none';
      }
      cellHighlight.style.display = 'none';
      return;
    }

    if (!selectedEntity) {
      cellHighlight.style.display = 'none';
      rowHighlight.style.display = 'none';
      return;
    }
    if (isValid) {
      cellHighlight.style.display = 'block';
      cellHighlight.style.left = col * 110 + 'px';
      cellHighlight.style.top = row * 109 + 'px';
      lastValidCell = { col, row };
    } else {
      cellHighlight.style.display = 'none';
    }
  }

  function handleCellAction(e) {
    if (e.target.classList.contains('sun-token') || e.target.classList.contains('brain-token')) return true;
    if (!selectedEntity) return false;

    let { col, row, isValid } = getGridPosition(e);

    if (!isValid && e.type === 'touchend' && lastValidCell) {
      col = lastValidCell.col;
      row = lastValidCell.row;
      isValid = true;
      lastValidCell = null;
    }

    if (!isValid) return false;

    if (isShovelMode) {
      socket.emit('removePlant', { col, row });
      
      const { GameUI } = window;
      GameUI.removePlant(gameState, col, row);
      gameState.pendingRemovals.add(`${col},${row}`);

      selectedEntity = null;
      isShovelMode = false;
      document.querySelectorAll('.entity-card').forEach((c) => c.classList.remove('selected'));
      cellHighlight.style.display = 'none';
      cellHighlight.classList.remove('remove');
      removeDragGhost();
    } else if (myTeam === 'plants') {
      const type = selectedEntity;
      const key = `${col},${row}`;

      if (gameState.plants.has(key)) {
        return false;
      }

      socket.emit('placePlant', { type, col, row });

      GameUI.renderPlant(gameState, { type, col, row, hp: 300, maxHp: 300 });
      const p = gameState.plants.get(`${col},${row}`);
      if (p) {
        p.optimistic = true;
        p.timestamp = Date.now();
      }

      const card = document.querySelector(`.entity-card[data-type="${type}"]`);
      if (card) GameUI.startCardCooldown(card, 2500);

      selectedEntity = null;
      document.querySelectorAll('.entity-card').forEach((c) => c.classList.remove('selected'));
      cellHighlight.style.display = 'none';
      removeDragGhost();
      lastValidCell = null;
    } else if (myTeam === 'zombies') {
      const type = selectedEntity;
      if (type === 'wave') {
        socket.emit('buyWave');
      } else {
        socket.emit('spawnZombie', { type, row });
      }

      const card = document.querySelector(`.entity-card[data-type="${type}"]`);
      if (card) GameUI.startCardCooldown(card, 3000);

      selectedEntity = null;
      document.querySelectorAll('.entity-card').forEach((c) => c.classList.remove('selected'));
      cellHighlight.style.display = 'none';
      rowHighlight.style.display = 'none';
      removeDragGhost();
      lastValidCell = null;
    }
    return true;
  }

  function cancelSelection(e) {
    if (e) e.preventDefault();
    selectedEntity = null;
    isShovelMode = false;
    document.querySelectorAll('.entity-card').forEach((c) => c.classList.remove('selected'));
    cellHighlight.style.display = 'none';
    cellHighlight.classList.remove('remove');
    rowHighlight.style.display = 'none';
    removeDragGhost();
  }

  gameBoard.onmousemove = showCellHighlight;
  gameBoard.onclick = handleCellAction;
  gameBoard.oncontextmenu = cancelSelection;

  boardTouchStartHandler = (e) => {
    if (selectedEntity && !isDragging) {
      e.preventDefault();
      showCellHighlight(e);
    } else if (selectedEntity) {
      e.preventDefault();
      showCellHighlight(e);
    }
  };
  boardTouchMoveHandler = (e) => {
    if (selectedEntity) {
      e.preventDefault();
      showCellHighlight(e);
    }
  };
  boardTouchEndHandler = (e) => {
    if (selectedEntity && !isDragging) {
      e.preventDefault();
      handleCellAction(e);
    }
  };

  gameBoard.addEventListener('touchstart', boardTouchStartHandler, { passive: false });
  gameBoard.addEventListener('touchmove', boardTouchMoveHandler, { passive: false });
  gameBoard.addEventListener('touchend', boardTouchEndHandler, { passive: false });
}

function restoreGameState(gs) {
  const { GameUI } = window;
  if (!gs) return;
  gs.plants.forEach((p) => GameUI.renderPlant(gameState, { type: p.type, col: p.col, row: p.row, hp: p.hp, maxHp: p.maxHp, armed: p.armed }));
  gs.zombies.forEach((z) => {
    GameUI.renderZombie(gameState, { id: z.id, type: z.type, row: z.row, hp: z.hp, maxHp: z.maxHp });
    const zs = gameState.zombies.get(z.id);
    if (zs) {
      zs.el.style.left = z.x + 'px';
      zs.hpBar.style.left = z.x + 10 + 'px';
      if (z.slowed) zs.el.classList.add('slowed');
    }
  });
  $('sun-count').textContent = gs.sunCount;
  $('brain-count').textContent = gs.brainCount;
  $('wave-num').textContent = gs.waveNumber;
  GameUI.updateCardStates();

  if (gs.activeLawnmowers) {
    gs.activeLawnmowers.forEach((m) => {
      const el = document.createElement('div');
      el.className = 'lawnmower active';
      el.textContent = '🚜';
      el.style.cssText = `position:absolute; top:${m.row * 109 + 40}px; left:${m.x}px; font-size:40px; z-index:90; transition:left 0.1s linear;`;
      $('game-board').appendChild(el);
      gameState.activeLawnmowers.set(m.row, el);
    });
  }
}

function setupGameEvents(socket, myTeam) {
  const { GameUI } = window;

  socket.off('plantPlaced').on('plantPlaced', (d) => {
    const key = `${d.col},${d.row}`;
    const existing = gameState.plants.get(key);

    if (existing && existing.optimistic) {
      delete existing.optimistic;
      existing.hp = d.hp;
      existing.maxHp = d.maxHp;
    } else {
      GameUI.renderPlant(gameState, d);
    }

    if (myTeam === 'plants') {
      const card = document.querySelector(`.entity-card[data-type="${d.type}"]`);
      if (card) {
        GameUI.startCardCooldown(card, d.rechargeMs);
      }
    }
    GameUI.updateCardStates();
    log(`🌱 Planted ${d.type} at (${d.col},${d.row})`);
  });

  socket.off('plantRemoved').on('plantRemoved', (d) => {
    GameUI.removePlant(gameState, d.col, d.row);
    log(`🔧 Plant removed at (${d.col},${d.row})`);
  });

  socket.off('plantDamage').on('plantDamage', (d) => {
    GameUI.updatePlantHp(gameState, d.col, d.row, d.hp);
    const p = gameState.plants.get(`${d.col},${d.row}`);
    if (p) {
      p.el.classList.add('hit');
      setTimeout(() => p.el.classList.remove('hit'), 100);
    }
  });

  socket.off('plantDie').on('plantDie', (d) => {
    GameUI.removePlant(gameState, d.col, d.row);
    log(`💀 Plant lost at (${d.col},${d.row})`);
  });

  socket.off('zombieSpawned').on('zombieSpawned', (d) => {
    GameUI.renderZombie(gameState, d);
    if (myTeam === 'zombies') {
      const card = document.querySelector(`.entity-card[data-type="${d.type}"]`);
      if (card) GameUI.startCardCooldown(card, 3000);
    }
    GameUI.updateCardStates();
    log(`🧟 ${d.type} appeared in row ${d.row + 1}`);
  });

  socket.off('zombieDie').on('zombieDie', (d) => {
    GameUI.removeZombie(gameState, d.id);
    log(`💀 Zombie defeated`);
  });

  socket.off('shoot').on('shoot', (d) => {
    GameUI.renderProjectile(gameState, d);
  });

  socket.off('peaHit').on('peaHit', (d) => {
    GameUI.removeProjectile(gameState, d.peaId);
    if (d.zombieId) {
      GameUI.updateZombieHp(gameState, d.zombieId, d.zombieHp);
      GameUI.highlightZombie(gameState, d.zombieId);
      const z = gameState.zombies.get(d.zombieId);
      if (z) {
        if (d.slowed) {
          z.el.classList.add('slowed');
        }
        if (d.fire) {
          z.el.classList.add('burning');
          if (z.burnTimer) {
            clearTimeout(z.burnTimer);
          }
          z.burnTimer = setTimeout(() => {
            if (z.el) {
              z.el.classList.remove('burning');
            }
            z.burnTimer = null;
          }, 1500);
        }
      }
    }
  });

  socket.off('peaMiss').on('peaMiss', (d) => {
    GameUI.removeProjectile(gameState, d.peaId);
  });

  socket.off('peaFire').on('peaFire', (d) => {
    const pea = gameState.projectiles.get(d.peaId);
    if (pea) {
      pea.el.className = 'projectile pea-fire';
    }
  });

  socket.off('chomperEat').on('chomperEat', (d) => {
    const p = gameState.plants.get(`${d.col},${d.row}`);
    if (p) {
      p.el.style.filter = 'brightness(0.6)';
      p.el.style.opacity = '0.7';
    }
    if (d.zombieId) {
      GameUI.removeZombie(gameState, d.zombieId);
    }
    log('🐊 Chomper ate a zombie!');
  });

  socket.off('zombieJump').on('zombieJump', (d) => {
    const z = gameState.zombies.get(d.id);
    if (z) {
      z.el.style.transition = 'left 0.3s ease-out, transform 0.3s ease-out';
      z.el.style.transform = 'translateY(-30px)';
      z.el.style.left = d.toX + 'px';
      z.hpBar.style.left = d.toX + 10 + 'px';
      setTimeout(() => {
        z.el.style.transform = 'translateY(0)';
        z.el.style.transition = 'left 0.05s linear';
      }, 300);
    }
    log('🏃 A pole vaulter jumped over a plant!');
  });

  socket.off('zombieSlowEnd').on('zombieSlowEnd', (d) => {
    const z = gameState.zombies.get(d.id);
    if (z) {
      z.el.classList.remove('slowed');
    }
  });

  socket.off('chomperReady').on('chomperReady', (d) => {
    const p = gameState.plants.get(`${d.col},${d.row}`);
    if (p) {
      p.el.style.filter = '';
      p.el.style.opacity = '1';
      GameUI.createFloatingText('✓', d.col * 110 + 45, d.row * 109 + 25, 'lime');
    }
  });

  socket.off('mineArmed').on('mineArmed', (d) => {
    const p = gameState.plants.get(`${d.col},${d.row}`);
    if (p) {
      p.el.style.opacity = '1';
      GameUI.createFloatingText('!', d.col * 110 + 45, d.row * 109 + 25, 'yellow');
    }
  });

  socket.off('mineExplode').on('mineExplode', (d) => {
    GameUI.createExplosion(d.col * 110 + 45, d.row * 109 + 45, '💥');
    GameUI.removePlant(gameState, d.col, d.row);
    log('💥 Potato Mine exploded!');
  });

  socket.off('cherryExplode').on('cherryExplode', (d) => {
    GameUI.createExplosion(d.col * 110 + 45, d.row * 109 + 45, '💥💥');
    GameUI.removePlant(gameState, d.col, d.row);
  });

  socket.off('plantSun').on('plantSun', (d) => GameUI.createSun(socket, d.col * 110 + 45, d.row * 109 + 45));
  socket.off('skySun').on('skySun', (d) => GameUI.createSun(socket, d.x, d.y));
  socket.off('skyBrain').on('skyBrain', (d) => GameUI.createBrain(socket, d.x, d.y));
  socket.off('zombieBrain').on('zombieBrain', (d) => GameUI.createBrain(socket, d.x, d.row * 109 + 45));

  socket.off('lawnmowerActive').on('lawnmowerActive', (d) => {
    const lm = $(`lawnmower-${d.row}`);
    if (lm) {
      lm.style.display = 'none';
    }
    log('🚜 Lawn mower activated!');
  });

  socket.off('sunUpdate').on('sunUpdate', (d) => {
    $('sun-count').textContent = d.sunCount;
    GameUI.updateCardStates();
  });

  socket.off('brainUpdate').on('brainUpdate', (d) => {
    $('brain-count').textContent = d.brainCount;
    GameUI.updateCardStates();
  });

  socket.off('waveStart').on('waveStart', (d) => {
    $('wave-num').textContent = d.waveNumber;
    if (d.isFinalWave) {
      GameUI.showWaveBanner('Final wave!', d.zombieCount);
      log('⚠️ Final wave! Hold on!');
    } else {
      GameUI.showWaveBanner(`Wave ${d.waveNumber}`, d.zombieCount);
      log(`🌊 Wave ${d.waveNumber} (Zombies: ${d.zombieCount})`);
    }
  });

  socket.off('gameUpdate').on('gameUpdate', (d) => {
    $('sun-count').textContent = d.sunCount;
    $('brain-count').textContent = d.brainCount;
    $('wave-num').textContent = d.waveNumber;
    GameUI.updateCardStates();

    const serverPlantKeys = new Set(d.plants.map((p) => `${p.col},${p.row}`));
    for (const [key, plant] of gameState.plants) {
      if (!serverPlantKeys.has(key)) {
        if (plant.optimistic && Date.now() - plant.timestamp < 2000) continue;

        const [col, row] = key.split(',').map(Number);
        GameUI.removePlant(gameState, col, row);
      }
    }

    d.plants.forEach((p) => {
      GameUI.updatePlantHp(gameState, p.col, p.row, p.hp);
      if (!gameState.plants.has(`${p.col},${p.row}`)) {
        if (gameState.pendingRemovals.has(`${p.col},${p.row}`)) return;
        
        GameUI.renderPlant(gameState, { type: p.type, col: p.col, row: p.row, hp: p.hp, maxHp: p.maxHp, armed: p.armed });
      }
    });

    for (const key of gameState.pendingRemovals) {
      if (!serverPlantKeys.has(key)) {
        gameState.pendingRemovals.delete(key);
      }
    }

    const serverZombieIds = new Set(d.zombies.map((z) => z.id));
    for (const [id] of gameState.zombies) {
      if (!serverZombieIds.has(id)) {
        GameUI.removeZombie(gameState, id);
      }
    }

    d.zombies.forEach((z) => {
      const zs = gameState.zombies.get(z.id);
      if (zs) {
        zs.el.style.left = z.x + 'px';
        zs.hpBar.style.left = z.x + 10 + 'px';
        GameUI.updateZombieHp(gameState, z.id, z.hp);
        if (z.slowed) zs.el.classList.add('slowed');
      }
    });

    if (d.activeLawnmowers) {
      const activeRows = new Set();
      d.activeLawnmowers.forEach((m) => {
        activeRows.add(m.row);
        let el = gameState.activeLawnmowers.get(m.row);
        if (!el) {
          el = document.createElement('div');
          el.className = 'lawnmower active';
          el.textContent = '🚜';
          el.style.cssText = `position:absolute; top:${m.row * 109 + 40}px; left:${m.x}px; font-size:40px; z-index:90; transition:left 0.1s linear;`;
          $('game-board').appendChild(el);
          gameState.activeLawnmowers.set(m.row, el);

          const staticMower = $(`lawnmower-${m.row}`);
          if (staticMower) staticMower.style.display = 'none';
        }
        el.style.left = m.x + 'px';
      });

      for (const [row, el] of gameState.activeLawnmowers) {
        if (!activeRows.has(row)) {
          el.remove();
          gameState.activeLawnmowers.delete(row);
        }
      }
    }
  });

  socket.off('gameEnd').on('gameEnd', (d) => {
    GameUI.stopAnimationLoop();
    const emoji = d.winner === 'plants' ? '🌻' : '🧟';
    const teamName = d.winner === 'plants' ? 'Plants' : 'Zombies';
    const names = d.winnerNames || teamName;
    $('winner-text').textContent = `${emoji} ${names} won!`;
    $('game-end-modal').classList.add('active');
  });

  socket.off('gamePaused').on('gamePaused', (d) => {
    $('pause-overlay').classList.add('active');
  });

  socket.off('gameResumed').on('gameResumed', (d) => {
    $('pause-overlay').classList.remove('active');
  });
}

window.GameCore = {
  gameState,
  getOderId,
  log,
  addChatMessage,
  initGame,
  restoreGameState,
  setupGameEvents
};
