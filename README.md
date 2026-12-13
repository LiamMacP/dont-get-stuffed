# Don't Get Stuffed!

Outrun the chef, duck under the laundry and grab as many star biscuits as you can. Every run has a course code. Give a friend the same code and see who lasts longer.

**[Play the game](https://stuffed.northernsoftware.co.uk/)** · **[Download the self-hosting ZIP](https://github.com/LiamMacP/dont-get-stuffed/releases/latest/download/Dont-Get-Stuffed-web.zip)**

Jump with ↑, W or Space. Slide with ↓ or S. On a phone, swipe up or down, or use the on-screen buttons.

Use the full-screen button to hide the browser controls where supported. On iPhone, save your Star pass from the shop first. In Safari, tap **Share → Add to Home Screen**, enable **Open as Web App** if shown and tap **Add**. Launch the game from its star icon. If your biscuits and outfits are missing, import your Star pass.

## Host your own copy

1. Download and extract the ZIP above.
2. Upload the contents together to a static web host. Keep `index.html` at the top of your game folder, alongside the images, fonts, scripts and licence notices.
3. Open that folder's URL. The game works at the root of a domain or in a subdirectory.

To try it locally, run this in the extracted folder with Python 3 installed.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost](http://127.0.0.1:8000/). The game runs in the browser. It needs no account, database or application server. Saves and high scores belong to the browser and site where you play.

For GitHub Pages, use the self-hosting ZIP in your own repository. It omits our custom domain, the Motiv promotion and Cloudflare Web Analytics. Only the official site loads the promotion and analytics. If you use a fork, remove `docs/CNAME` before enabling Pages and configure your own address.

## Edit the game

The [src](src/) folder contains the readable single-player game. It shares the [images and fonts](docs/) with the optimised build. Run the same Python command from the repository root and open [the editable game](http://127.0.0.1:8000/src/). Edit `src/game.js`, `src/styles.css` or `src/index.html` and reload. No build step is needed.

To share a modified game, keep `src/` and `docs/` side by side and link to `src/`. The optimised version in `docs/` stays unchanged. This release covers single-player play. The separate LAN lobby server is outside its scope.

## Contributing

Keep each commit focused on one change. Use [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) for new commits. Start with a type, an optional scope and a short summary, such as `feat(menu): link to GitHub` or `fix: restore saved scores`. Mark breaking changes with `!` before the colon.

To check commit headers locally, review [the hook](.githooks/commit-msg) and run `git config --local core.hooksPath .githooks` in your clone. This selects the project's hooks for that checkout.

The official site publishes from `/docs` on `gh-pages`. Merging to `main` does not deploy. A maintainer advances `gh-pages` to the tested release commit.

## Licences

- Northern Software Limited releases the single-player code under the [MIT licence](LICENSE).
- The five illustrations and game icon have [separate terms](docs/licences.txt). You can host them with the game, including a modified version. Keep the notices with your copy.
- Lilita One and Nunito retain their [SIL Open Font Licences](docs/licences.txt).
- The GitHub logo is a trademark of GitHub, Inc. The festive Motiv logo is separate from the MIT-licensed game code and the game artwork.
