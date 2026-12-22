# Spindizzy
This is a remake of old atari 800 game spindizzy.  
To find more info about original game take a look [here](https://en.wikipedia.org/wiki/Spindizzy_(video_game)).

![output](https://user-images.githubusercontent.com/10416254/111779480-7b5c3d00-88b6-11eb-9ebb-af8d35d2f011.gif)

## Controls
- **Keyboard:** `WASD` or arrow keys
- **Gamepad:** left analog stick (screen-relative) or D-pad (grid-aligned)

## Development
```sh
npm install
npm run dev
npm run build
npm run generate:maps
```

Maps live in `static/resources/maps`. The generated levels complete the 7x7 world grid; `npm run generate:maps` only creates missing maps and leaves existing ones untouched.
