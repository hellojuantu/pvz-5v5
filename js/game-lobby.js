let selectedMode = 2;
let currentRoomId = null;
let myName = localStorage.getItem('pvz_name') || '';
let myTeam = null;
let _socket = null;

function showLobby() {
  $('lobby').style.display = 'block';
  $('main-wrapper').style.display = 'none';
  $('waiting-room').style.display = 'none';
  $('create-section').style.display = 'block';
  $('display-name').textContent = myName;
  refreshRooms();
}

function refreshRooms() {
  if (_socket) {
    _socket.emit('listRooms');
    _socket.emit('getLeaderboard');
  }
}

function renderRoomList(rooms) {
  $('room-list').innerHTML =
    rooms.length === 0
      ? '<div class="no-rooms">No rooms available</div>'
      : rooms
          .map(
            (r) =>
              `<div class="room-card" onclick="GameLobby.openRoom('${r.id}',${r.mode},${r.plants},${r.zombies})"><div class="room-header"><span class="room-name">${r.hostName}</span><span class="room-mode">${r.mode}v${r.mode}</span></div><div class="room-players">🌻${r.plants} 🧟${r.zombies}</div></div>`
          )
          .join('');
}

function renderLeaderboard(data) {
  if (!data || data.length === 0) {
    $('leaderboard-list').innerHTML = '<div class="no-rooms">No results yet</div>';
    return;
  }
  $('leaderboard-list').innerHTML = data
    .map((g) => {
      const d = new Date(g.date);
      const time = `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
      const plantNames = g.plantPlayers || 'AI';
      const zombieNames = g.zombiePlayers || 'AI';
      const winnerNames = g.winner === 'plants' ? plantNames : zombieNames;
      return `<div class="lb-item"><span class="lb-winner ${g.winner}">${g.winner === 'plants' ? '🌻' : '🧟'} ${winnerNames} won</span><span class="lb-info">Wave ${g.waveNumber} ${g.mode}v${g.mode} ${time}</span></div>`;
    })
    .join('');
}

function openRoom(id) {
  _socket.emit('getRoomInfo', { roomId: id }, (res) => {
    if (res.success) {
      currentRoomId = id;
      openTeamModal(res.info.mode, res.info.plants, res.info.zombies);
    } else {
      alert(res.error);
      refreshRooms();
    }
  });
}

function openTeamModal(mode, plants, zombies) {
  $('modal-plants-count').textContent = `${plants}/${mode}`;
  $('modal-zombies-count').textContent = `${zombies}/${mode}`;
  $('team-modal').classList.add('active');
}

function joinTeam(team, callback) {
  _socket.emit('joinRoom', { roomId: currentRoomId, team }, (res) => {
    if (res.success) {
      myTeam = team;
      $('team-modal').classList.remove('active');
      showWaitingRoom(res.mode, res.playerList);
      if (callback) callback(res);
    } else {
      alert(res.error);
    }
  });
}

function showWaitingRoom(mode, list) {
  $('create-section').style.display = 'none';
  $('waiting-room').style.display = 'block';
  updateSlots(mode, list);
}

function updateSlots(mode, list) {
  $('plant-slots').innerHTML = Array(mode)
    .fill()
    .map((_, i) => {
      const p = list.plants[i];
      return `<div class="player-slot ${p ? (p.isBot ? 'bot' : '') : 'empty'}">${p ? (p.isBot ? '🤖' : '👤') + p.name : 'Open'}</div>`;
    })
    .join('');
  $('zombie-slots').innerHTML = Array(mode)
    .fill()
    .map((_, i) => {
      const p = list.zombies[i];
      return `<div class="player-slot ${p ? (p.isBot ? 'bot' : '') : 'empty'}">${p ? (p.isBot ? '🤖' : '👤') + p.name : 'Open'}</div>`;
    })
    .join('');
}

function editName() {
  const name = prompt('Enter a new name or leave it blank to reset it.', myName);
  if (name !== null) {
    myName = name.trim() || 'Player';
    localStorage.setItem('pvz_name', myName);
    $('display-name').textContent = myName;
    _socket.emit('setName', myName);
  }
}

function initLobbyEvents(socket) {
  _socket = socket;

  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedMode = parseInt(btn.dataset.mode);
    };
  });

  $('refresh-btn').onclick = () => refreshRooms();

  $('create-btn').onclick = () => {
    const maxWaves = parseInt($('max-waves').value) || 15;
    _socket.emit('createRoom', { mode: selectedMode, maxWaves }, (res) => {
      if (res.success) {
        currentRoomId = res.roomId;
        openTeamModal(res.mode, 0, 0);
      }
    });
  };

  $('modal-close').onclick = () => $('team-modal').classList.remove('active');

  $('select-plants').onclick = () => joinTeam('plants');
  $('select-zombies').onclick = () => joinTeam('zombies');

  $('add-plant-bot').onclick = () => _socket.emit('addBot', { team: 'plants' }, () => {});
  $('add-zombie-bot').onclick = () => _socket.emit('addBot', { team: 'zombies' }, () => {});

  $('leave-btn').onclick = () => {
    _socket.emit('leaveRoom');
    $('waiting-room').style.display = 'none';
    $('create-section').style.display = 'block';
    refreshRooms();
  };

  _socket.on('roomList', renderRoomList);
  _socket.on('leaderboard', renderLeaderboard);
  _socket.on('playerUpdate', (data) => updateSlots(data.info.mode, data.playerList));
}

function getMyName() {
  return myName;
}
function setMyName(name) {
  myName = name;
}
function getMyTeam() {
  return myTeam;
}
function setMyTeam(team) {
  myTeam = team;
}
function getCurrentRoomId() {
  return currentRoomId;
}
function getSelectedMode() {
  return selectedMode;
}

window.GameLobby = {
  showLobby,
  refreshRooms,
  renderRoomList,
  renderLeaderboard,
  openRoom,
  openTeamModal,
  joinTeam,
  showWaitingRoom,
  updateSlots,
  editName,
  initLobbyEvents,
  getMyName,
  setMyName,
  getMyTeam,
  setMyTeam,
  getCurrentRoomId,
  getSelectedMode
};
