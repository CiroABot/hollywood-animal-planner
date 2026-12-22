# Hollywood Animal Planner

Script calculator for [Hollywood Animal](https://store.steampowered.com/app/2680550). Fork of [ProHolmes/hollywood-animal-planner](https://github.com/ProHolmes/hollywood-animal-planner), itself based on [userbig/hollywood-animal-planner](https://github.com/userbig/hollywood-animal-planner).

It reads the numbers, texts, saves and installed mods straight from the game on this computer, and refreshes when a new save is written. The score follows the game's own code (`MovieProcessor`, 0.8.74EA); `tests/data/scores.txt` holds 600 scripts rated by the game itself.

The number next to each element is how much the script's rating changes with it.

## Mac

    npm ci
    zsh mac/build.sh

Builds `mac/build/Hollywood Animal Planner.app`. Needs Node 20+ and Xcode or its Command Line Tools. macOS 12 or later.

## Windows, Linux or browser

    npm ci
    npm run build
    npm start

Then open http://localhost:5173. `HA_GAME` and `HA_USERDATA` point to the game and to its user data when they are not in the usual place.

`dist/` also works on any static host. There it uses the numbers in `public/snapshot` and loads a save by hand.

## After a game or mod update

`npm run snapshot` refreshes `public/snapshot`. The Mac app and `npm start` don't need it.
