(function () {
  const { GameMobile, GameUI, GameLobby, GameCore } = window;

  const socket = io(window.BACKEND_URL || undefined, {
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 10
  });

  window.toggleBox = (type) => {
    const c = $(type === 'log' ? 'action-log' : 'chat-messages');
    const t = $(type + '-toggle');
    c.classList.toggle('collapsed');
    t.textContent = c.classList.contains('collapsed') ? '+' : '−';
  };

  window.editName = () => GameLobby.editName();
  window.openRoom = GameLobby.openRoom;

  socket.on('connect', () => {
    $('reconnecting').classList.remove('active');

    socket.emit('restore', { oderId: GameCore.getOderId(), name: GameLobby.getMyName() }, (res) => {
      $('loading-overlay').style.display = 'none';

      if (res.restored) {
        GameLobby.setMyTeam(res.team);
        if (res.state === 'playing') {
          $('welcome-screen').style.display = 'none';
          $('lobby').style.display = 'none';
          $('main-wrapper').style.display = 'flex';
          GameCore.initGame(socket, res, res.team, GameLobby.getMyName());
          GameCore.restoreGameState(res.gameState);
          if (res.chatHistory) res.chatHistory.forEach((m) => GameCore.addChatMessage(m.sender, m.message));
        } else if (res.state === 'waiting') {
          GameLobby.showLobby();
          GameLobby.showWaitingRoom(res.mode, res.playerList);
        } else {
          GameLobby.showLobby();
        }
      } else if (GameLobby.getMyName()) {
        GameLobby.showLobby();
      } else {
        $('welcome-screen').style.display = 'flex';
      }
    });
  });

  socket.on('disconnect', () => {
    $('reconnecting').classList.add('active');
  });

  $('enter-btn').onclick = () => {
    const name = $('name-input').value.trim();
    if (!name) return alert('Enter your name.');
    GameLobby.setMyName(name);
    localStorage.setItem('pvz_name', name);
    socket.emit('setName', name);
    $('welcome-screen').style.display = 'none';
    GameLobby.showLobby();
  };

  $('restart-game-btn').onclick = () => {
    socket.emit('leaveRoom');
    $('game-end-modal').classList.remove('active');
    $('main-wrapper').style.display = 'none';
    GameLobby.showLobby();
  };

  $('name-input').onkeydown = (e) => {
    if (e.key === 'Enter') $('enter-btn').click();
  };

  $('chat-input').onkeydown = (e) => {
    if (e.key === 'Enter' && $('chat-input').value.trim()) {
      socket.emit('chat', { message: $('chat-input').value.trim() });
      $('chat-input').value = '';
    }
  };

  socket.on('chat', (msg) => GameCore.addChatMessage(msg.sender, msg.message));

  socket.on('gameStart', (data) => {
    $('lobby').style.display = 'none';
    $('main-wrapper').style.display = 'flex';
    GameCore.initGame(socket, data, GameLobby.getMyTeam(), GameLobby.getMyName());
  });

  GameLobby.initLobbyEvents(socket);

  GameMobile.initMobileSupport(socket);

  if (GameLobby.getMyName()) {
    $('name-input').value = GameLobby.getMyName();
  }
})();
