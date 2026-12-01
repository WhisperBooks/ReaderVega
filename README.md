# ReaderVega

epubunum's reader for the Fire TV Sticks that run Vega OS: read-along
books (EPUB 3 with media overlays) streamed from BookManager on your
computer, or from a library on the web (Public: free LibriVox read-along
books), read aloud with each word lit as it is spoken.

The other readers are one Delphi program in
[WhisperBooks/Epubunum](https://github.com/WhisperBooks/Epubunum)
(Windows, macOS, Linux, Steam Deck, Android - Fire OS TVs and sticks
included - iPhone and iPad), and the Apple TV's is Swift in
[WhisperBooks/ReaderTVOS](https://github.com/WhisperBooks/ReaderTVOS).
Vega OS is not Android, so this one is React Native for Vega
(TypeScript). It does the same things, and talks to BookManager the same
way: see Epubunum's `notes/Link-protocol.md`.

## Status

Started 2026-11-30, made from Amazon's helloWorld template (Vega SDK 2.0,
React Native 0.83). Today: BookManager by a typed address, pairing, its
books shown as covers with their titles and authors, and a book opened
on its page at its kept place - streamed (nothing is kept on the stick
but the places, the titles and the settings), read aloud with the words
lit; the page's menu (contents, speed, text size, autoplay); Select
Library - BookManager or Public (its books read over HTTPS; their sound
not yet); the covers kept on the stick (never leaving it less than 1 GiB
free). The library's menu (OK held on a cover; the Menu key) and its order
(Recent, Title, Author). Not yet: Public's sound. `CLAUDE.md` has the
plan and where it stands.

To stop the app fully (Back never leaves it): `vega device terminate-app
--appName com.epubunum.reader.main` from the Mac, or `vlcm terminate-app
--pkg-id com.epubunum.reader` in the stick's shell.

## Building

On a Mac with Amazon's Vega SDK and CLI, in this folder:

    npm install
    npm run build:app

then, with a Vega Fire TV Stick in Developer Mode connected
(`vega device list`):

    vega device install-app --packagePath "build/private/kepler/@amazon-devices/readervega/0.1/vega/armv7/Release/@amazon-devices/readervega_armv7.vpkg"
    vega device launch-app --appName com.epubunum.reader.main
