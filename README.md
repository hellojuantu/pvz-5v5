# PvZ 5v5 Multiplayer

[Play online](https://pvz.xbarry.com/) or host a match locally with Node.js and Socket.IO.

![Two open rooms and recent match results](demo/image_01.png)

## Host a match

```sh
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000) in a browser. Set `PORT` to use another port.

1. Enter a name and create a room. Choose a team size from 1v1 to 5v5 and a wave limit.
2. Pick a side. Invite other players or fill empty slots with bots.
3. Use sun or brains to play cards. Each card has its own cost and cooldown.

![A match in progress on the first wave](demo/image_02.png)

## How a match ends

Plants win by clearing the last wave. Zombies win by crossing the lawn. Each lane has one mower. Surrendering gives the other team the win.

Players can reconnect after a network interruption. A room pauses when everyone leaves. Return to the lobby to see recent results or start another match.

![End-of-match results with the option to return to the lobby](demo/image_03.png)

## License

MIT
