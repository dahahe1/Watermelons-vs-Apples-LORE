# Watermelons vs Apples LORE
## claude assisted with singlefile support

The lore archive for the war between the apples and the watermelons, set up as a fake Windows 7 desktop. You dig through folders, read letters, field reports, propaganda, maps and a timeline, and some folders are locked until you work out the password.

**Live site: https://fruitwars.c0rbin.fun**

This repo is a fully static copy of that site, so you can put it on pretty much any static host.

## Screenshots

![Explorer](screenshots/01-explorer.png)

![A document in the Archive Reader](screenshots/02-reader.png)

![A letter in Notepad](screenshots/03-notepad.png)

![The world map](screenshots/04-map.png)

![The timeline](screenshots/05-timeline.png)

![A locked folder](screenshots/06-locked.png)

## Hosting it yourself

There's no build step. Upload the whole folder as is to GitHub Pages, Netlify, Cloudflare Pages, Vercel, Neocities or whatever you use, and point it at `index.html`.

To run it on your own machine it has to be served over http (opening `index.html` straight from disk won't work in most browsers). Either of these is fine:

```
npx serve .
```

```
python -m http.server 8000
```

Then open the address it prints.

There's also `singlefile.html`, which is the whole site in one small file. It loads everything else from jsDelivr, so you can drop just that one file anywhere, or even open it straight from your computer.

## About the locked folders

The locked stuff isn't sitting in the page in plain text. Every locked folder is encrypted inside `js/data.js` and only gets decrypted in your browser once you type the right password, so opening the source won't spoil anything. Your unlocked folders are remembered in local storage. If you want to lock everything again, clear the site data.

## Layout

```
index.html        the page
css/              styles (site.css plus 7.css)
js/               the desktop, windows and apps
js/data.js        all the lore, locked folders encrypted
js/local.js       reads data.js so the site works without a server
assets/           icons, cursors, wallpaper, sounds, font
screenshots/      the images above
```

## Credits

- Window styling is [7.css](https://github.com/khang-nd/7.css) by Khang Nguyen, MIT license.
- Icons, cursors, sounds and the wallpaper came from [Win7 Simu](https://win7simu.visnalize.com) by Visnalize. The Windows 7 look and the original assets belong to Microsoft.
- Everything about the fruit, the war and the people in it is ours.
