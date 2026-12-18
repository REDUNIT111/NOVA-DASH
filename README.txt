NOVA DASH - CrazyGames Upload Package
====================================

Files included:
- index.html  (main entry point)
- style.css   (styles & responsive UI)
- game.js     (game engine, audio, difficulties, medals, shop, CrazyGames bridge)

How to upload to CrazyGames:
1. Go to the CrazyGames Developer Portal (https://developer.crazygames.com/).
2. Create a new HTML5 game submission.
3. Upload nova_dash_crazygames.zip directly (or upload index.html, style.css, and game.js together with index.html at the root).
4. Optional CrazyGames SDK activation:
   Add this tag inside <head> of index.html if you want live CrazyGames SDK events:
   <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
   The included PlatformBridge automatically detects it and triggers gameplayStart(), gameplayStop(), and happytime().
