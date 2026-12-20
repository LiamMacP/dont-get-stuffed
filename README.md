# Don't Get Stuffed!

Outrun the chef, dodge the laundry and grab as many star biscuits as you can.

**[Play solo in your browser](https://stuffed.northernsoftware.co.uk/)** · **[Download both modes](https://github.com/LiamMacP/dont-get-stuffed/releases/latest/download/Dont-Get-Stuffed.zip)**

<details>
<summary>For grown-ups · Unlock Classic mode</summary>

Choose **Play → Classic** and enter `2512` (Christmas Day, 25/12) on the keypad. The **Course code** field is for sharing a route.

The game starts in **Kids mode**. Both modes run at the same speed. In Classic, the chef serves roast turkey instead of sharing a carrot.

</details>

The website is single-player. For multiplayer or self-hosting, download and extract **`Dont-Get-Stuffed.zip`** from the [latest release](https://github.com/LiamMacP/dont-get-stuffed/releases/latest). GitHub’s automatic source archives omit the multiplayer host.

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

Find `index.html` in the extracted `Single Player` folder. Upload **only the contents of that folder** to your static host. Keep all files together, including licence notices. Open the site root or the subdirectory you chose, such as `/games/stuffed/`.

For **[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)**, put the files at the root of your own repository. In **Settings → Pages**, choose **Deploy from a branch**, select your branch and `/(root)`, then save. If publishing a fork from `/docs`, remove `docs/CNAME` first.

### Preview locally

Open a terminal in the folder containing `index.html` and start [Python’s local web server](https://docs.python.org/3/library/http.server.html).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the game on this computer](http://127.0.0.1:8000/). Press **Ctrl+C** to stop the preview.

## Play the same course

Jump with ↑, W or Space. Slide with ↓ or S. On a phone, swipe up or down, or tap the buttons. Hold Slide for longer obstacles.

For a solo challenge, use the same version, choose **Play** and enter a shared **Course code** such as `SPROUT` (up to eight letters or numbers). You’ll get the same obstacles and route choices. In Family Race, the host chooses for everyone.

Leave the code blank for a random course. After a solo run, share the code on **Replay**, tap it for a rematch or choose **New run** for a fresh course.

### Bring your biscuits and outfits

Saves belong to the browser and site where you play. Scores and medals stay there.

- **Joining another lobby** — In your usual game, choose **Shop → Star pass → Join lobby**. Enter the player address, tap **Join** and keep the original tab open while racing.
- **Changing browsers or devices** — Choose **Shop → Star pass → Copy & save → Save file**. Open the same menu in the other game, choose **Load file** and select `Star-pass.json`.

### Play full screen

Use the full-screen button where supported. On iPhone, save your Star pass first. In Safari, choose **Share → Add to Home Screen**, enable **Open as Web App** if offered and tap **Add**. Tap the star icon on your Home Screen and load your pass if needed.

## Edit the game

This repository includes the [single-player source](src/) and [shared assets](docs/). The multiplayer host ships as a ready-to-run bundle in the release ZIP.

1. Clone or extract the repository. In the folder containing both `src/` and `docs/`, run the [local preview command](#preview-locally).
2. Open [the editable game](http://127.0.0.1:8000/src/). Edit `src/game.js`, `src/styles.css` or `src/index.html` and reload. No build step is needed.
3. To share your changes, keep `src/` and `docs/` side by side and link to `src/`. The optimised game in `docs/` stays unchanged.

## Contributing

Run `node --test test/site.test.mjs` from the repository root with the Node.js version in [`.node-version`](.node-version). No npm install is needed. GitHub Actions runs the same checks on pull requests and pushes to `main`, covering JavaScript syntax, local assets and the hashes in published filenames.

Keep each commit focused on one change. Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) such as `fix(menu): keep icons visible on hover`. To check commit titles locally, review [the hook](.githooks/commit-msg) and run `git config --local core.hooksPath .githooks` in your clone.

To release the official site, merge a separate pull request from `main` into `gh-pages`. [Deploy to GitHub Pages](.github/workflows/pages.yml) reruns the [CI checks](.github/workflows/ci.yml) on the release commit and publishes only `docs/`. To redeploy, select **Run workflow** on the same workflow and choose `gh-pages`.

Keep **Settings → Pages → Source** set to **GitHub Actions** and restrict the `github-pages` environment to the `gh-pages` branch. The test and packaging jobs have read-only access. Only the deployment job can publish to Pages and request an identity token. Pin external actions to full commit SHAs. Dependabot checks for updates weekly.

Use [Issues](https://github.com/LiamMacP/dont-get-stuffed/issues) for gameplay bugs. Please [report security issues privately](SECURITY.md).

## Licences

- Northern Software Limited releases the game code under the [MIT licence](LICENSE).
- The five illustrations and game icon have [separate terms](docs/licences.txt). You may host them with the game, including a modified version. Keep the notices with your copy.
- Lilita One and Nunito retain their [SIL Open Font Licences](docs/licences.txt).
- `Licences.txt` beside `host.cjs` includes the notices for ws, uqr and fflate.
- The GitHub logo is a trademark of GitHub, Inc. The festive Motiv logo is separate from the MIT-licensed game code and the game artwork.
