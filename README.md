# Don't Get Stuffed!

Outrun the chef, duck under the laundry and grab as many star biscuits as you can.

**[Play solo](https://stuffed.northernsoftware.co.uk/)** · **[Download both modes](https://github.com/LiamMacP/dont-get-stuffed/releases/latest/download/Dont-Get-Stuffed.zip)**

The website is single-player. To host your own game, download **`Dont-Get-Stuffed.zip`** from the [latest release](https://github.com/LiamMacP/dont-get-stuffed/releases/latest) and extract it. Open `START HERE.txt` or choose a folder below. GitHub’s automatic source archives omit the bundled multiplayer host.

| I want to… | Open | What I need |
| --- | --- | --- |
| [Put the solo game on a website](#host-single-player) | `Single Player` | A static web host |
| [Race together on home Wi-Fi](#host-a-family-race) | `Family Race` | One computer with Node.js 20 or newer and a browser per player |

Each folder works independently. Both omit the official site's custom domain, Motiv promotion and Cloudflare Web Analytics.

## Host single-player

1. Upload **only the contents of `Single Player`** to your static web host. Keep `index.html`, the images, fonts, scripts, stylesheet, manifest and licence notices together.
2. Open your site's game address. The game works at the domain root or in a subdirectory such as `/games/stuffed/`. No build, database or Node.js installation is needed.
3. To update, replace the folder contents together so the new page can find its matching files.

For **GitHub Pages**, put those files in the root of your own repository. In **Settings → Pages**, select **Deploy from a branch**, choose the branch and `/(root)`, then save. See [GitHub's publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). If you fork this repository instead, remove `docs/CNAME` before enabling Pages.

To preview the game on this computer, open a terminal in `Single Player` and run this command with [Python 3](https://docs.python.org/3/library/http.server.html).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local game](http://127.0.0.1:8000/). Press **Ctrl+C** in the terminal to stop the preview.

## Host a Family Race

Up to **12 runners** chase the same course at the same time. One computer runs the lobby and live leaderboard. Only the host needs [Node.js](https://nodejs.org/en/download) 20 or newer. Dependencies are bundled.

1. Connect the computer and players to the same trusted home network. Open a terminal in `Family Race` and run `make host`. Without Make, use `node host.cjs --open`.
2. In the host browser, choose **Host only** to run the scoreboard or **Host & race** to play on that computer too. If the browser stays closed, open the host address printed in the terminal.
3. On each phone, scan the QR code or open the player address. Pick a unique name, choose **Join race** and tap **I’m ready**.
4. Choose **Start race** on the host. For a separate TV scoreboard, open the player address with `/live` at the end. The terminal also prints this address.
5. Keep the terminal open between rounds. Press **Ctrl+C** to close the lobby.

**Keep the lobby on your private network.** Anyone who can reach the player address can join or watch. Use nicknames and leave port forwarding off. If a phone cannot connect, check that Wi-Fi allows devices to reach one another. See `Family Race/How to play.txt` for more help.

## Play the same course

Jump with ↑, W or Space. Slide with ↓ or S. On a phone, swipe up or down, or use the on-screen buttons.

For a solo challenge, both players choose **Play** and enter the same **Course code**, such as `SPROUT`. Use up to eight letters or numbers. On the same version, you get the same obstacles and route choices. Your scores stay on your own devices. In Family Race, the host chooses for everyone. Players join with the QR code or address.

Leave the field blank for a random course. After a solo run, share the code shown on **Replay**, tap it to try again, or choose **New run** for a fresh course.

### Bring your biscuits and outfits

Saves belong to the browser and site. To take your biscuits and outfit into a race, open **Shop → Star pass → Join lobby** in your usual game. Enter the player address and keep the original tab open. For a different browser or device, choose **Copy & save → Save file**, then **Load file** in the other game. Scores and medals stay local.

Use the full-screen button to hide the browser controls where supported. On iPhone, save your Star pass from the shop first. In Safari, tap **Share → Add to Home Screen**, enable **Open as Web App** if shown and tap **Add**. Launch the game from its star icon. If your biscuits and outfits are missing, import your Star pass.

## Edit the game

The [src](src/) folder contains the readable single-player game. It shares the [images and fonts](docs/) with the optimised build. Run the same Python command from the repository root and open [the editable game](http://127.0.0.1:8000/src/). Edit `src/game.js`, `src/styles.css` or `src/index.html` and reload. No build step is needed.

To share a modified game, keep `src/` and `docs/` side by side and link to `src/`. The optimised version in `docs/` stays unchanged. The release ZIP includes Family Race as a ready-to-run host. Its development files are separate from this repository.

## Contributing

Keep each commit focused on one change. Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) for new commits. Start with a type, an optional scope and a short summary, such as `feat(menu): link to GitHub` or `fix: restore saved scores`. Mark breaking changes with `!` before the colon.

To check commit headers locally, review [the hook](.githooks/commit-msg) and run `git config --local core.hooksPath .githooks` in your clone. This selects the project's hooks for that checkout.

The official site publishes from `/docs` on `gh-pages`. Merging to `main` does not deploy. A maintainer advances `gh-pages` to the tested release commit.

## Licences

- Northern Software Limited releases the game code under the [MIT licence](LICENSE).
- The Family Race download includes the notices for ws, uqr and fflate in `Family Race/Licences.txt`.
- The five illustrations and game icon have [separate terms](docs/licences.txt). You can host them with the game, including a modified version. Keep the notices with your copy.
- Lilita One and Nunito retain their [SIL Open Font Licences](docs/licences.txt).
- The GitHub logo is a trademark of GitHub, Inc. The festive Motiv logo is separate from the MIT-licensed game code and the game artwork.
