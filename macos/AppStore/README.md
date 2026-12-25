# The Mac App Store edition

The same game as the app on GitHub, built from the same sources by
`macos/AbandonZoo.xcodeproj` and run in the sandbox the store asks for.

```bash
tools/package_app_store.sh --check   # build it, look it over, start it; no Apple account
tools/package_app_store.sh           # sign it and write dist/AppStore/Abandon Zoo.pkg
```

Neither command uploads anything.

## What is in this folder

`metadata/<language>/` holds the texts of the store page, one file for each field in
App Store Connect. `tests/test_app_store.py` keeps them within Apple's limits and checks
that they give no answer away.

The pictures are not in git. They are 2880 × 1800, five for each language, and are laid
out in the Figma brand file on the page «6 · Маркетинг».

## Before the first upload

These steps need the owner's Apple account.

1. Name the team that signs, in a file git does not keep:
   `echo "DEVELOPMENT_TEAM = <team id>" > macos/Signing.local.xcconfig`
2. In Xcode → Settings → Accounts, sign in with the account of the developer membership.
3. Register the bundle id `com.enigmaterminal.app` at developer.apple.com, under
   Identifiers. Keep it as it is: a player who has the app from GitHub keeps their
   progress only under the same id.
4. In App Store Connect, add a new macOS app: name Abandon Zoo, primary language
   English (U.S.), that bundle id, any SKU.
5. Under Business, accept the agreements. A paid app also needs the tax and bank forms.

## Each version

1. The privacy page has to be online: <https://legenki.github.io/abandon-zoo/privacy.html>.
2. Run `tools/package_app_store.sh` and upload the `.pkg` with Transporter, or archive in
   Xcode and choose Distribute App.
3. Fill in the page from `metadata/` and add the pictures.
4. Category: Games, with Puzzle and Adventure under it.
5. App privacy: Data Not Collected. The app has no server, no account and no analytics.
   It asks public explorers about public addresses.
6. Age rating: answer for a detective story told in writing. A death is spoken of and
   never shown. There is no gambling, no chat with other people and no web browser.
7. Export compliance: the app makes HTTPS requests and uses the hashes and the elliptic
   curve that turn a phrase into an address. The answer is a legal statement, so it is
   the owner's to give, and `Info.plist` does not give it for them.
8. In the European Union Apple asks whether the seller is a trader.
9. Paste the notes below into App Review Information and submit.

## Do not run this build beside your own game

The store build has the same bundle id as the app from GitHub. The first time a sandboxed
app with that id starts, macOS moves the saved progress into its container, and the app
from GitHub then starts empty. `--check` tries the build under another id for this reason.

## Two pages that are tools

Randomizer and Nameforge stay in the store edition; the owner decided so on 2026-12-25.
They are the likeliest reason for a refusal: Apple accepts wallet apps only from
organizations (guideline 3.1.5) and asks apps not to load the processor needlessly
(2.4.2). So the notes below and the store page both say what the two pages do, rather
than let a reviewer come upon them. If Apple refuses the app over them, answer in App
Store Connect first; leaving the pages out of this edition is the next step.

## Notes for App Review

> Abandon Zoo is a single-player detective game. The player opens fictional locked wallets by working out the twelve words of a phrase from clues, then reads the papers that came with each and writes down who did what.
>
> HOW TO START
> No account or sign-in is needed. At the first start a short film of six pages explains the game; after it, choose the training folder, which takes about two minutes and shows every part of play. Both can be opened again from the Help menu.
>
> THE NETWORK
> The game's clock is the block height of the Bitcoin network. The app reads it, and public data about public addresses, from mempool.space, blockstream.info and blockchain.info. It only reads.
>
> NO WALLET SERVICES
> The app does not hold cryptocurrency, send it, exchange it or sign transactions, and has no code that could. It does not mine. Phrases are the game's puzzles: typing twelve words derives an address on the Mac to see whether the folder opens. A phrase never leaves the Mac. The app warns the player never to type the phrase of a real wallet.
>
> TWO SIDE TOOLS
> Two pages in the sidebar are tools for the curious. No case needs them.
> - Randomizer makes a new phrase from the system's random generator and shows the addresses and keys it leads to, so a player can see where the twelve words come from. The page says that these are real addresses and must not be funded. The phrase is not saved; the journal keeps a masked line.
> - Nameforge looks for an address that begins with a name the player types. It makes random phrases on the Mac and compares the text of their addresses. This is not mining: it takes no work from a network, sends nothing and earns nothing. It starts only when the player presses Strike, runs at low priority on at most eight threads, keeps one core free, shows an estimate and its progress, and stops with the Stop button or when the app quits. The page warns before a long search.
>
> WITNESSES
> Where Apple's on-device model is available, a player can question a witness in their own words. The model only chooses among lines written by us and shows no text of its own.
>
> There are no purchases, advertising or analytics in the app.
