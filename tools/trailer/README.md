# Трейлърът

Едноминутният трейлър на играта (16:9 и 9:16), сниман от самата игра кадър по кадър. Нищо оттук не влиза в играта.

```
node tools/trailer/build.mjs                       # играта за снимане -> /tmp/tr/game
node tools/trailer/capture.mjs wide full           # кадрите (или tall); продължава, откъдето е спряло
node tools/trailer/music.mjs                       # музиката -> /tmp/tr/music.wav
node tools/trailer/cut.mjs wide make 0 3600        # монтаж с надписите
node tools/trailer/cut.mjs wide film trailer.mp4   # филмът
node tools/trailer/cover.mjs bg cover.jpg          # корицата за Reels (bg или en)
```

Сцените са в `shots.mjs`, надписите в `words.mjs`, а `director.js` води героите и камерата.
