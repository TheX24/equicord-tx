# equicord-tx

[Equicord](https://github.com/Equicord/Equicord) plus two extra plugins, rebuilt automatically:

- **BetterForums** by iPixelGalaxy: oldest-first sort, hide closed posts, inverse tag filter, open-thread badges.
- **ForumScrollMemory** by TX24: forums remember where you scrolled to.

Both are on by default.

## Install

1. Install Equicord with its [official installer](https://equicord.org).
2. Windows, in PowerShell:

   ```powershell
   irm https://raw.githubusercontent.com/TheX24/equicord-tx/release/install.ps1 | iex
   ```

   Linux or macOS:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/TheX24/equicord-tx/release/install.sh | bash
   ```

## Updates

Discord checks on launch and shows "Equicord has been updated!". Click Restart.

Don't press **Install**, **Repair** or **Update** in the official installer again: each one puts stock Equicord back and the updates from here stop. If that happens, run step 2 again. To check which one you're on, Equicord's Updater settings page should point at `TheX24/equicord-tx`.

## Maintaining

Change a plugin in the local Equicord checkout, then run `./sync.sh`. Upstream updates are picked up every 3 hours. If a build fails, the last good release stays up.

`release` **must be the default branch**: the updater compares against it. Never push to it by hand. Setting up the repo again:

```bash
gh repo create TheX24/equicord-tx --public
git remote add origin https://github.com/TheX24/equicord-tx
git push origin release
gh repo edit TheX24/equicord-tx --default-branch release
git push -u origin main   # this push runs the first release
```

GPL-3.0-or-later, same as Equicord.
