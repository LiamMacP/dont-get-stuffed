# Don't Get Stuffed!

Outrun the chef, dodge the laundry and grab as many star biscuits as you can.

**[Play solo in your browser](https://stuffed.northernsoftware.co.uk/)** · **[Download both modes](https://github.com/LiamMacP/dont-get-stuffed/releases/latest/download/Dont-Get-Stuffed.zip)**

<details>
<summary>For grown-ups · Unlock Classic mode</summary>

Choose **Play → Classic** and enter `2512` (Christmas Day, 25/12) on the keypad. The **Course code** field is for sharing a route.

The game starts in **Kids mode**. Both modes run at the same speed. In Classic, the chef serves roast turkey instead of sharing a carrot.

</details>

The website is single-player. For multiplayer or self-hosting, download and extract **`Dont-Get-Stuffed.zip`** from the [latest release](https://github.com/LiamMacP/dont-get-stuffed/releases/latest). If you downloaded the source instead, [build the host](#build-family-race) first.

You can move or rename either folder. Keep its files together.

| To play | Find the folder containing | What you need |
| --- | --- | --- |
| [Family Race](#host-a-family-race) | `host.cjs` and `Makefile` | One computer on your home Wi-Fi with [Node.js](https://nodejs.org/en/download) (26 LTS recommended) |
| [Single Player](#host-single-player) | `index.html` and the game assets | A static web host, or Python 3 for a local preview |

Both folders work independently. Only the official site uses the Motiv promotion, Cloudflare Web Analytics and our custom domain.

## Host a Family Race

Race up to **12 turkeys** on one course with a live leaderboard. Connect everyone to the same trusted home network. Players just need a browser.

### Start the lobby

1. On the computer with Node.js, find **`host.cjs`**. It comes in the `Family Race` folder beside `Makefile`.
2. Open a terminal in **the folder containing `host.cjs`**. If your terminal is elsewhere, type `cd` and a space, paste the folder’s full path in quotes and press Enter.
3. Run **`make host`**. If you don’t have Make, run **`node host.cjs --open`** instead. No package installation is needed.

You can also launch from anywhere by giving Node the full path to **the file**. Replace this example path with yours and keep the quotes.

```sh
node "/Users/Shared/Games/Snow Day/host.cjs" --open
```

If you see “Cannot find module” or “No rule to make target”, check the path to `host.cjs` and make sure you extracted the ZIP.

### Join and play

The browser opens automatically. The terminal lists three addresses.

| Terminal label | Who uses it |
| --- | --- |
| **Host on this computer** | Open this on the host if the browser stays closed. Choose **Host only** for the scoreboard or **Host & race** to play too. |
| **Players on your Wi-Fi** | Players scan the QR code or open this address. Pick a unique name, choose **Join race** and tap **I’m ready**. |
| **TV leaderboard** | Open this optional address on a TV to watch without taking a player slot. It ends in `/live`. |

You need at least one guest. When everyone is ready, choose **Start race** on the host. Keep the terminal open between rounds. Press **Ctrl+C** to close the lobby.

Anyone who can reach the lobby can join or watch. **Keep it on private Wi-Fi** and leave port forwarding off. For connection help, see `How to play.txt` beside `host.cjs`.

## Host single-player

Use the extracted `Single Player` folder or the [built game](docs/) from this repository. Upload **only the contents of that folder** to your static host. Keep the `assets/` directory and licence notices with the game. Open the site root or the subdirectory you chose, such as `/games/stuffed/`.

For **[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)**, put the files at the root of your own repository. In **Settings → Pages**, choose **Deploy from a branch**, select your branch and `/(root)`, then save. Leave out the official `CNAME` when copying the site. If building a fork, remove or replace `public/CNAME` before rebuilding.

### Preview locally

Open a terminal in the extracted `Single Player` folder or in `docs/` and start [Python’s local web server](https://docs.python.org/3/library/http.server.html).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the game on this computer](http://127.0.0.1:8000/). Press **Ctrl+C** to stop the preview.

## Play the same course

In solo play, choose **Endless** (the default) or **Escape** in Kids or Classic. In Escape, the farm gate is 5 km away. The countdown starts with 150 m to go. Survive to the last 40 m and your turkey takes over for the sprint through the gate. Each goal has separate Kids and Classic leaderboards. Biscuits, outfits and medals carry across all four.

Jump with ↑, W or Space. Slide with ↓ or S. On a phone, swipe up or down, or tap the buttons. Hold Slide for longer obstacles.

Jump onto a bridge or stay low to choose a reward. A shield blocks one hit. If you already have a shield, its route offers **×2 biscuits** for 8 seconds and you keep your shield. The other route offers a magnet that pulls in small stars for 8 seconds.

Every minute, jump for a flying reward. With three hearts, catch the **×5 star** for five biscuits (50 points), or ten biscuits (100 points) while ×2 is active. If you're missing a heart, catch the carrot to win one back. A magnet can collect the two low biscuits, but you still need to jump for the flying reward.

After losing a heart, the gold ring protects you for one second. Another hit during that second still breaks your streak. You can keep collecting biscuits.

The game draws up to 60 frames per second during a chase. The countdown and tutorial prompts use up to 30 while the runner is standing still. The game still handles jumps and slides as soon as you press the controls. After a freeze, solo play catches up gradually so obstacles don't suddenly rush past. Family Race stays on the host's clock.

If the chase stutters, the game lowers its drawing resolution. If frames keep dropping, it can also switch on **Performance mode** for this visit. The scenery stays still and there are fewer effects. The chase speed and scoring stay the same. In solo play, choose **Pause → Performance mode** to turn it on or off yourself. Your browser remembers that choice.

For a solo challenge, use the same version, choose the same goal under **Play** and enter a shared **Course code** such as `SPROUT` (up to eight letters or numbers). You’ll get the same obstacles and route choices. In Family Race, the host chooses for everyone.

Leave the code blank for a random course. After a solo run, share the code on **Replay**, tap it for a rematch or choose **New run** for a fresh course.

### Bring your biscuits and outfits

Saves belong to the browser and site where you play. Scores and medals stay there.

- **Joining another lobby** — In your usual game, choose **Shop → Star pass → Join lobby**. Enter the player address, tap **Join** and keep the original tab open while racing.
- **Changing browsers or devices** — Choose **Shop → Star pass → Copy & save → Save file**. Open the same menu in the other game, choose **Load file** and select `Star-pass.json`.

### Play full screen

Use the full-screen button where supported. On iPhone, save your Star pass first. In Safari, choose **Share → Add to Home Screen**, enable **Open as Web App** if offered and tap **Add**. Tap the star icon on your Home Screen and load your pass if needed.

## Edit the game

Both games use TypeScript, Canvas and Vite. Use the Node.js version in [`.node-version`](.node-version) and run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Changes reload as you edit. This previews the solo game. To test multiplayer, [build and start the Family Race host](#build-family-race).

| To change | Start here |
| --- | --- |
| Page markup, startup and the animation loop | [index.html](index.html), [main.ts](src/main.ts), [loop.ts](src/loop.ts) |
| Course codes, obstacles and the 120 Hz simulation | [src/engine/](src/engine/) |
| Starting a round, handling hits and saving the result | [round.ts](src/round.ts), [play.ts](src/play.ts) |
| Outfits, medals, scores and Star passes | [src/progression/](src/progression/) |
| Canvas drawings, camera layout and HUD | [src/rendering/](src/rendering/) |
| Family Race host, input replay, lobby, TV and packaging | [src/family/](src/family/), [build-family.mjs](scripts/build-family.mjs) |
| Menus, controls, audio and styles | [src/ui/](src/ui/), [src/controls/](src/controls/), [src/audio/](src/audio/), [src/styles/](src/styles/) |
| Illustrations, fonts, manifest and licence notices | [public/](public/) |

Run `npm run build` to type-check the game and build **both modes** from the same source. It produces the solo site in `docs/` and the complete download in `dist/Dont-Get-Stuffed.zip`. The download includes the same solo JavaScript and CSS as the website, plus the standalone Family Race host. Run `npm run preview` to play the solo build locally. Treat `docs/` as generated output and include its updated files with your source changes, including any removed bundles.

### Build Family Race

The build creates **`dist/Family-Race.zip`** and an unpacked copy in **`dist/Family Race/`**. To rebuild just these files, run `npm run build:family`. After `npm ci`, the build works offline. It compiles the browser game and [Node host](src/family/host/) from this checkout and embeds the game, artwork and dependencies in `host.cjs`.

Start the updated host with `node "dist/Family Race/host.cjs" --open`. The host, players and TV share a snowy starting line with each turkey’s outfit, name and ready status. The host and TV show the join QR code while places are available. To change your outfit, choose **Unready** if necessary, then **Change turkey → Dress up**. Choose **Done → Save changes** to show everyone your new look.

Open the printed TV address (`/live` or `/dashboard`) on a separate screen. During a race the two leaders appear with their hearts and points gap. When three or more turkeys share first, the full table stays together. The results show biscuit totals and shared places.

Solo and Family Race start from [main.ts](src/main.ts) and share [the game loop](src/play.ts), [renderer](src/rendering/) and [score saving](src/round.ts). The host runs the same [120 Hz simulation](src/engine/chase.ts) as each player. It [replays timed inputs](src/family/replay.ts) to confirm the results. Reconnecting players rebuild their runs from the same inputs. Both modes give one second of protection after losing a heart and offer a flying reward each minute. Family Race uses Endless. Escape is solo only.

To update a running lobby, stop the old host, start the rebuilt `host.cjs` and refresh the players’ tabs.

## Contributing

Run `npm run check` before opening a pull request. [CI](.github/workflows/ci.yml) runs the same checks and tests both builds in Chromium on pull requests, pushes to `main` and before each Pages release.

GitHub requires **Check PR into main** on the current base before merging a change. To promote `main` to `gh-pages`, both **Check main** and **Check PR into gh-pages** must pass on the commit being released. Keep these names in sync with the repository rulesets. The two checks have distinct names so a successful push cannot mask a failed release PR.

If a check times out, inspect the logs and rerun it manually in GitHub Actions. The merge stays blocked until the required checks pass.

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Check the TypeScript source and Vite configuration in strict mode. |
| `npm run lint` | Run ESLint on source, tests and configuration. |
| `npm run format` | Apply Prettier. Use `npm run format:check` to check without writing. |
| `npm test` | Run the Node tests and compare every file in `docs/` with a fresh in-memory production build. |
| `npm run test:browser` | Play a local build under a subdirectory in Chromium and test how the release check handles stale or missing files. |
| `npm run test:family` | Build Family Race, compare the host’s result with solo Endless and check hit recovery, the starting line, host controls and spectator screens in Chromium. |
| `npm run test:stress` | Run a local 12-player race with slow Wi-Fi, a throttled phone, a disconnect and a rematch lobby. Report frame gaps during menu changes and play. |
| `npm run test:live` | Compare the official site with `docs/`, play both modes and check that a score from the previous release still loads. |

For a quick rules check while editing, run `node --test test/game.test.mjs test/motion.test.mjs test/progression.test.mjs`. These tests import the TypeScript directly. They cover both fork choices, hit recovery, frame timing, medals, leaderboards, saved outfits and Star pass transfers.

To run the local browser tests, install Chromium once with `npx playwright install --only-shell chromium`. Repeat after updating Playwright. The tests start and stop their own preview servers and use temporary browser profiles.

The optional stress test opens 12 isolated Chromium pages on one computer. It slows one guest’s CPU by 6×. Set `STRESS_ALL=1` to slow all 12 browsers by 4×, including the host’s screen. It delays guest WebSocket traffic by 75–169 ms each way, with spikes of 500 ms to 2 seconds on four guests’ moves. The test fails on lost moves, unexpected resyncs, mismatched standings, browser errors or an incomplete race.

All 11 guests tap Ready, Unready and Ready together. Each time, the test checks the count on all 12 screens and whether the host can start. The lobby traffic total counts full rosters and lists of ready player IDs sent to guests before the race. The host sends just the IDs when only readiness changes. Older clients still receive the full roster.

Compare the 95th percentile, worst gap and share of frames at least 50 ms apart across runs on the same machine. The report also shows the largest gap after each menu click. Check the host’s 10 ms timer and worst move delay alongside the frame gaps. Running 12 browsers on one computer can add delays beyond the simulated Wi-Fi.

Local controls respond immediately. The host normally follows 320 ms behind, allowing up to 640 ms on slow links. For a move arriving up to 2.5 seconds late, the host can replay just that runner from a recent checkpoint. Standings can change as delayed moves arrive. After a short disconnect the browser can resend up to 32 missing moves from the same race. A confirmed finish stays final.

Keep each commit focused on one change. Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) such as `fix(menu): keep icons visible on hover`. To check commit titles locally, review [the hook](.githooks/commit-msg) and run `git config --local core.hooksPath .githooks` in your clone.

### Release the official site and download

Open [Actions → Release latest game](https://github.com/LiamMacP/dont-get-stuffed/actions/workflows/release.yml), leave **main** selected and choose **Run workflow**. No version or other inputs are needed. Follow the run summary for links to the release PR, Pages deployment and published download.

The [release workflow](.github/workflows/release.yml) opens or reuses the PR from `main` into `gh-pages`. It runs the [same checks as CI](.github/actions/check-game/action.yml) on the proposed merge, requires both checks above and merges only the selected commit. If either branch changes during testing, start a fresh run. Releasing an already published commit reports the existing download.

This uses the built-in token with **Allow GitHub Actions to create and approve pull requests** enabled under **Settings → Actions → General**. The workflow never submits a review. It runs its own PR checks because GitHub can hold a bot-created PR's automatic CI run for approval. It starts Pages explicitly after the merge and waits for the verified download.

For a manual release, merge a PR from `main` into `gh-pages`. [Deploy to GitHub Pages](.github/workflows/pages.yml) reruns the [CI checks](.github/workflows/ci.yml) on the release commit and publishes only `docs/`. If the merge succeeded but deployment did not start, run **Deploy to GitHub Pages** on **gh-pages**.

The deployment keeps the exact `Dont-Get-Stuffed.zip` that passed the browser tests. After **Verify the live game** succeeds, **Publish the verified game download** uploads that ZIP to a draft GitHub release for the deployed commit. It checks the file size and SHA-256, publishes the release and checks that [Download both modes](https://github.com/LiamMacP/dont-get-stuffed/releases/latest/download/Dont-Get-Stuffed.zip) points to it. Only this job in the Pages workflow has permission to write releases. Pull requests and pushes to `main` run tests only.

Each new deployment gets the next available patch version in the current series, such as `v0.5.1` after `v0.5.0`. Redeploying the same commit verifies the existing download. If the upload fails, the previous release stays available. Rerun the failed publishing job within seven days to reuse the tested ZIP, or rerun the full deployment to rebuild it. A newer `gh-pages` commit prevents an old run from publishing.

Before publishing, the workflow [finds the last successful Pages run](scripts/pages-baseline.mjs) that passed both **Deploy the site** and **Verify the live game**. It packages that commit's original `docs/` as a separate rollback artifact. If it cannot prepare a verified fallback, publication stops and the current site stays live.

After publication, **Verify the live game** runs with read-only access. It waits for the homepage and public files at the domain in `docs/CNAME` to match the release byte for byte. It plays SPROUT in Kids mode on desktop Chromium and Classic mode in WebKit with iPhone emulation. The checks cover touch practice, pause and resume, the 119-point score after a reload, browser errors and failed requests. The upgrade check plays the last verified build locally and loads that player's saved score on the live leaderboard. The tests use isolated profiles and block the analytics beacon.

#### Automatic rollback

If the live test command fails or times out, **Restore the last verified site** republishes the fallback once. **Verify the restored game** then checks the restored files and runs that release's browser tests. The original workflow stays red so the failed release is visible. Check the run summary for the restored commit and confirm both recovery jobs passed.

Rollback leaves `main` and `gh-pages` unchanged. Fix the problem on `main` and promote a new release. If recovery fails, inspect the live site and both job logs before redeploying. Cancelling a run, failing during setup or rerunning only the failed checks does not trigger a rollback.

#### Repeat the live checks locally

To repeat the checks locally, use a checkout whose `docs/` matches the live release. Git and `tar` are needed for the previous build. After `npm ci`, run

```sh
git fetch origin gh-pages
npx playwright install --only-shell chromium webkit
npm run test:live
```

The local command defaults to `origin/gh-pages^1` for the save check. To reproduce a specific deployment after a rollback, check out the live revision and set `PREVIOUS_RELEASE` to the verified predecessor identified in its workflow summary.

Keep **Settings → Pages → Source** set to **GitHub Actions** and restrict the `github-pages` environment to the `gh-pages` branch. Only the publish and restore jobs can write to Pages and request an identity token. Pin external actions to full commit SHAs.

### Maintenance

[Dependabot](.github/dependabot.yml) checks npm packages and GitHub Actions weekly. Routine releases become eligible after seven days. [GitHub excludes security updates from this cooldown](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference#cooldown). Dependabot skips TypeScript 7.x until the installed `typescript-eslint` supports it. Remove the `typescript` ignore rule when that support lands.

If a tooling update changes the production output, run `npm ci` and `npm run build` on the update branch and include the regenerated `docs/` files.

Use [Issues](https://github.com/LiamMacP/dont-get-stuffed/issues) for gameplay bugs. Please [report security issues privately](SECURITY.md).

## Licences

- Northern Software Limited releases the game code under the [MIT licence](LICENSE).
- The six illustrations and game icon have [separate terms](public/licences.txt). You may host them with the game, including a modified version. Keep the notices with your copy.
- Lilita One and Nunito retain their [SIL Open Font Licences](public/licences.txt).
- `Licences.txt` beside `host.cjs` includes the notices for ws, uqr and fflate.
- The GitHub logo is a trademark of GitHub, Inc. The festive Motiv logo is separate from the MIT-licensed game code and the game artwork.
