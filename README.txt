NOVA DASH - CrazyGames SDK v3 Ready Package
==========================================

Files included:
- index.html  (loads official CrazyGames SDK v3 + style.css + game.js)
- style.css   (responsive UI, difficulty selector, ad buttons, touch controls)
- game.js     (game engine + full CrazyGames SDK v3 PlatformBridge)

CrazyGames SDK v3 features integrated:
- Loads https://sdk.crazygames.com/crazygames-sdk-v3.js in <head>
- Async initialization: await window.CrazyGames.SDK.init()
- Environment guard: activates only on 'local' or 'crazygames' environments
  (safely disabled on other domains so it never throws errors)
- Lifecycle events: loadingStart(), loadingStop(), gameplayStart(),
  gameplayStop(), and happytime() (on New Best Score, Boss Defeat, 2x Gems)
- Midgame interstitial ad every 2nd Play Again click (auto-pauses & mutes)
- Rewarded video ads on Game Over:
    * Revive with Shield (once per run)
    * 2x Gems bonus (once per run)
  (Buttons automatically appear when running in CrazyGames or local SDK mode)
- Prevents unwanted Arrow/Space/Wheel scrolling inside the CrazyGames iframe

How to upload to CrazyGames:
1. Go to https://developer.crazygames.com/ and create a new HTML5 game.
2. Upload nova_dash_crazygames.zip directly (index.html is at the root).
3. Test SDK events & ads in the CrazyGames QA Tool / sandbox before submitting.
