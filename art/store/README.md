# Качване в сайтове за уеб игри

Файлът за качване е `TheClimbway-web.zip`: прави го `npm run portal` или GitHub → Actions →
Web package, отделно от играта за телефон и от нейните издания (`index.html` е най-горе, 41 файла, около 5 MB).
В него играта е без акаунт, класация и външни връзки (`tools/portal/changes.mjs`), а езикът е
този на браузъра: български или английски. Стаите за игра с приятели работят.

| Файл | За какво |
| --- | --- |
| `cover-630x500.jpg` | корица за itch.io |
| `cover-1920x1080.jpg`, `cover-800x1200.jpg`, `cover-800x800.jpg` | корици за CrazyGames |
| `shot-*.jpg` | снимки от играта (1920×1080) |

Новите се правят с `node tools/portal/covers.mjs` (виж началото на файла).

## Текстове

**Title:** The Climbway

**Short description:** Climb, jump and glide through 14 huge 3D worlds. One wrong step and you fall a long way down.

**Description:**

> Run, jump, swing and glide your way to the top in The Climbway, a 3D climbing game with 14 worlds: a sky-high tower, city rooftops, a jungle, a volcano, a giant supermarket, a pop-up book, a night fair, a space station and more.
>
> - 14 worlds, each with its own steps, tricks, hidden finds and music
> - 13 heroes and lots of hats, backpacks and wings to unlock
> - Power-ups: glider, super jump, moon gravity, slow time and others
> - Normal, Hardcore and Practice modes, 153 achievements, new goals every day
> - Multiplayer rooms: make a room, share the code and climb with friends

**Controls (computer):** WASD or arrows: move · Mouse: camera · Space: jump, twice for a double jump (with the glider: hold it to glide) · Esc: pause · F: full screen

**Controls (phone):** left thumb: move · drag on the right: camera · button: jump

**Genre / tags:** platformer, 3D, parkour, climbing, multiplayer, singleplayer, casual

## Настройки в itch.io

- Kind of project: **HTML**; качи .zip и сложи отметка „This file will be played in the browser“
- Embed options: 1280 × 720, **Fullscreen button**, **Mobile friendly** (Landscape)
- Pricing: **$0 or donate**
