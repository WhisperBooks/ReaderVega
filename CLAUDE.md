# CLAUDE.md - working rules for ReaderVega

ReaderVega is epubunum's reader for the Fire TV Sticks that run Vega OS
(Amazon's Linux-based system, not Android), in React Native for Vega
(TypeScript). Read README.md first, then this file. Keep both up to date
with every change.

It does what the Apple TV reader (WhisperBooks/ReaderTVOS) does: it
STREAMS read-along books from BookManager and from the Public library and
lights each word as it is read. The behaviour's reference is ReaderTVOS
and Epubunum's demos/EpubReader; the wire's reference is Epubunum's
notes/Link-protocol.md; Vega itself is Epubunum's notes/Vega.md. The
Delphi rules of Epubunum do NOT apply here. The owner's working rules do,
and they are copied below.

Zip sections go at the end of THIS file; when it grows past ~60 KB, move
the older ones to archive/CLAUDE.001.

## Standing rules - the owner's (from Epubunum's CLAUDE.md)

### Working with the owner
- NEVER commit or push, and never offer to. The owner applies the zips,
  builds, runs and pushes.
- NOTHING IS BUILT HERE: no Vega SDK, and npm installs are refused in the
  session's workspace. The owner builds with the vega CLI on the Mac mini
  and runs on the Vega stick, often within minutes. Small zips, one thing
  each. Say in the delivery what is not known until it runs.
- THE LOG FIRST: never guess a cause before the log is read. The log's
  first line says which build ran (version 0.0.N). A stale build looks
  like a bug: ask which build ran.
- Answer simple questions directly and briefly first. A message that
  arrives mid-task is answered in the same turn.
- A COMMAND GIVEN TO THE OWNER IS GIVEN IN FULL: every argument, with his
  real folders. This repository on the Mac: /Volumes/SN770/src/ReaderVega
  (confirmed 2026-12-01). Epubunum on Windows: C:\src\epubunum. A
  folder not known is asked for.
- Ask one precise question where a wrong guess would cost a zip.
- NO UNZIP COMMANDS with a delivery - name the zip, what it goes on top
  of, nothing more.
- ONE REPOSITORY'S ZIPS AT A TIME: while the work is in ReaderVega, only
  ReaderVega zips. What Epubunum's notes must get is listed under "Owed
  to Epubunum" below and goes in ONE EpubUnum zip at the end of the Vega
  work - unless BookManager or the link must change (then an EpubUnum zip
  of its own, under Epubunum's CLAUDE.md, with its own number), or an
  Android log needs a fix.

### Deliveries
- Zips: ReaderVega-NN-topic.zip, numbered from 01. Each holds only the
  files changed since the previous zip, with paths from the repository
  root, and says what it goes on top of. A number is never reused (a
  corrected zip gets the next).
- THE SUMMARY'S FIRST LINE says "NO PACKAGE CHANGE", or names what
  changed in package.json (dependencies: `npm install` before the build)
  or manifest.toml (a reinstall of the app may be needed).
- PULL BEFORE CHANGING a file the vega CLI or npm made (package.json,
  manifest.toml, babel / metro / tsconfig, package-lock.json): change
  the repository's own copy, only what is needed.
- VERSIONS 0.0.N: every zip with code sets the build number in
  src/Version.ts to its own number, and "Last number used" at the end of
  this file. The log's first line shows it. manifest.toml's own version
  fields stay as the template made them until a store build.

### Code
- TypeScript, React Native for Vega 0.83 (the SDK's helloWorld template).
  Dependencies: only what Amazon ships for Vega (@amazon-devices/...,
  the libraries on Amazon's "Supported Libraries and Services" page) -
  until the owner says otherwise. The ZIP reader, inflate and the XML
  reader are our own (as in ReaderTVOS), small and tested on real books.
- ASCII-only sources. A doc comment (`/** */`) on every exported type,
  function, class and its members.
- A file's first line is `// ReaderVega - epubunum's reader for Vega
  Fire TV.`
- Never build a file name on disk from a path inside a book.
- No absolute paths, user names, machine names or e-mail addresses in
  tracked files (the stick's and the Mac's addresses live in this file
  only as the owner's LAN addresses already in Epubunum's notes).

### Product and content
- THE READER needs no Whisper, models or GPU. Its books are standard EPUB
  3 with media overlays (EpubBuilder - "Creator" - makes them).
- Copy-protected books are refused with a clear message. Never offer DRM
  removal, never hint how.
- Copyrighted test books stay local: never committed, uploaded or
  quoted. The owner sends logs only.
- THE NAME is written "epubunum" wherever the public reads it.
- No account, no outside service: BookManager on the home network, and
  the Public library by plain HTTPS reads. Never run the device out of
  storage: 1 GiB always left (STREAM_KEEP_FREE).
- A TV: Back never leaves the app (the menu's Exit does), held keys are
  one press, OK held = the menu in the library (Epubunum's TV rule).

## The devices and the Mac (from Epubunum's notes/Vega.md 5 - 7)

- THE STICK: Fire TV Stick 4K 3rd gen (2026, AFTCR001, Vega OS 2.0),
  Developer Mode on, reached by TCP/IP at 192.168.1.225:5555.
- THE MAC MINI (M4): Vega CLI 1.4.9, SDK 2.0.15159 (main channel, the
  components on the SN770 volume), the Vega Virtual Device. No VS Code /
  Vega Studio - the CLI does everything. No adb on the Mac.
- Connect (again after the stick restarts or is unplugged):

      vega exec vda connect 192.168.1.225:5555
      vega device list

- Build, install, start (Amazon's "Build Your App" and "Run your apps",
  Vega 2.0; the stick is armv7, the Virtual Device on an M-series Mac
  aarch64), from the repository folder:

      cd /Volumes/SN770/src/ReaderVega
      npm install
      npm run build:app
      vega device install-app --packagePath "build/private/kepler/@amazon-devices/readervega/0.1/vega/armv7/Release/@amazon-devices/readervega_armv7.vpkg"
      vega device launch-app --appName com.epubunum.reader.main

  (the .vpkg is where the build put it on 2026-12-01 - not Amazon's
  page's build/armv7-release/; the "0.1" follows manifest.toml's
  version; buildinfo.json, written by the build, names every .vpkg - it
  is git-ignored since zip 02). The build makes armv7, aarch64 and
  x86_64 (package.json's kepler targets). A library added with `vega
  project install <name>` (the SDK's way - it keeps package.json and
  the OS's versions in step).
- Validate the manifest: `vega exec vpt validate <absolute path>/manifest.toml`.
- THE LOG: not found yet in Amazon's pages ("Debug App Crashes" /
  "Monitor App Performance" to read) - console.log and a log of our own
  on screen until then.

## What Amazon's Vega 2.0 pages say (read 2026-11-30, session 1)

Nothing below is from memory: each item is from Amazon's pages (Sources
at the end) or marked as a third party's or as NOT FOUND - to be tried.

1. THE APP: `vega project generate --template helloWorld --name <name>
   --packageId <id> --outputDir <folder>` (helloWorld = React Native
   0.83; helloWorld-rn72 = 0.72); `vega project update-manifest --os-min
   2.0 --os-version 2.0` (the build fails without [os.version]); `npm
   install`, `npm run build:app` (Metro bundles; release .vpkg per arch
   in build/<arch>-release/). manifest.toml: schema-version = 1,
   [package] id / title / icon, [components] (an interactive component
   with categories = ["com.amazon.category.main"] - REQUIRED for the
   Appstore and for the Fire TV launcher), [needs] / [wants] modules,
   services and privileges.
   PACKAGE ID com.epubunum.reader: the same as the Android (Fire OS)
   reader - Amazon: a Fire OS and a Vega binary can share ONE Appstore
   listing only when their package names are the same.
2. THE NETWORK: fetch, XMLHttpRequest and WebSocket are supported
   (redirect:manual and credentials:omit do not work). NOT FOUND: any
   word on cleartext http:// (no ATS / usesCleartextTraffic equivalent
   documented), a network manifest entry for fetch, XHR's
   responseType = 'arraybuffer', a Range header's 206. A third party
   (vega-pair's README): plain ws:// works on a LAN, but "media playback
   is the thing that insists on HTTPS" - NOT confirmed by Amazon: the
   first probe (zip 02).
3. FINDING BOOKMANAGER: no UDP, mDNS or zeroconf library for JavaScript
   on Amazon's list. A third party (HamClock's Vega port) does UDP
   multicast and an HTTP server on the LAN from a C++ Turbo Module (its
   own mDNS responder: "avahi's D-Bus isn't reachable from the app") -
   so native code can, JavaScript cannot. FIRST: a TYPED ADDRESS (as the
   iPad's Address...) watched by GET /info every 2 s on 47821 - 47830.
   Later, if wanted: a small C++ Turbo Module listening on UDP 47820.
4. PAIRING NEEDS A DECISION: today BookManager POSTs /pair and
   /pair/confirm TO THE READER'S HTTP server (notes/Link-protocol.md 6).
   A React Native app cannot listen. Either (a) a C++ Turbo Module with
   an HTTP server in the app (a lot of native code, built only on the
   Mac), or (b) THE OTHER DIRECTION: the reader POSTs /pair to
   BookManager, BookManager shows the 6-digit code, it is typed on the TV
   with the remote, the reader POSTs /pair/confirm and gets the token.
   uLink's TLinkServer already answers /pair and /pair/confirm (the
   builder's pairing), but BookManager sets no OnPairCode and keys its
   readers by id: (b) is an EpubUnum zip (BookManager shows the code,
   keeps the reader) + notes/Link-protocol.md. DECIDED (b) (owner
   2026-12-01 07:31) - DONE in EpubUnum zip 539 (BookManager shows the
   code; notes/Link-protocol.md 6a); tried by curl from the Mac 08:04:
   the code shown, the token given.
5. THE BOOK: no zlib / pako / XML library on Amazon's list; "a pure
   JavaScript package that works with regular React Native will likely
   work". Hermes runs the JS; a Uint8Array global method support is
   listed among Vega's APIs. Our own ZIP reader over 512 KiB ranges, our
   own inflate (raw DEFLATE) and a small XML tokenizer (OPF, NCX / nav,
   SMIL, XHTML) - as ReaderTVOS does with Apple's pieces.
6. THE AUDIO: @amazon-devices/react-native-w3cmedia (~2.3.2 on SDK 2.0;
   babel.config.js gets the automatic JSX runtime, else "Property
   'React' doesn't exist"). AudioPlayer / Audio: initialize() first,
   then src = a URL ("URL mode"); containers include MP4, codecs AAC;
   currentTime, duration, paused, volume; events timeupdate, ended,
   error, loadedmetadata. playbackRate / defaultPlaybackRate are listed
   as NOT SUPPORTED - the reader's speed may not be possible (to try).
   Manifest [[wants.service]]: com.amazon.mediametrics.service,
   com.amazon.media.server, com.amazon.gipc.uuid.*,
   com.amazon.media.playersession.service, com.amazon.mediabuffer.service,
   com.amazon.mediatransform.service, com.amazon.audio.stream,
   com.amazon.audio.control; [[offers.service]] com.amazon.gipc.uuid.*.
   NOT FOUND: http vs https, Range requests by the player, background
   audio. Vega Media Controls ("W3C Media Integration with Vega Media
   Controls") - the Now Playing equivalent, later.
   The Public library has no /slice: if the player takes http://, an
   app-own 127.0.0.1 slice server needs native code (as 3); if it takes
   https:// only, BookManager's /slice (http) cannot play at all - the
   probe decides the design.
7. THE PAGE: React Native's Text with nested Text spans (the lit word a
   span restyled), FlatList / ScrollView for the chapter's blocks,
   onTextLayout / onLayout for measuring. Only the blocks the highlight
   is in are re-rendered (ReaderTVOS zip 39's rule: A Christmas Carol is
   ONE chapter of 659 paragraphs). Speed on the stick: to be measured.
8. THE REMOTE: TVEventHandler / useTVEventHandler - Fire TV remote keys
   up, down, left, right, select, back, menu, playpause, skip_backward,
   skip_forward, page_up / down / left / right, info, more; a held key =
   events with eventKeyAction 0 then one 1 at release. The default focus
   moves cannot be overridden. BackHandler 'hardwareBackPress': a handler
   that returns true keeps the app (Back never leaves it); none = the app
   exits. Manifest [[wants.service]] com.amazon.inputd.service (RN 0.72
   page; HamClock declares it too). Game pads: useGamepadEventHandler.
9. STORAGE: AsyncStorage (SQLite on Vega; AsyncStorageWithKeyScope) for
   settings, pairings, places; expo-file-system and react-native-mmkv
   ported. NOT FOUND: a quota, or a free-space call. Streaming only to
   begin with - no copies kept until free space can be read.
10. THE STORE: a .vpkg (release, armv7); the main category registered;
   "Vega" not named in the listing's fields; the same listing as the
   Fire OS app when the package names match. NOT FOUND: any cost for
   apps that only use the LAN or HTTPS.
- THE SCREEN SAVER: NOT FOUND in Amazon's pages. A third party
  (HamClock) plays an audio tone to hold it off - so playing audio
  probably holds it off; paused on a page, the saver may come (to see).
- A third party's report: a Vega stick's Wi-Fi can stop answering LAN
  traffic after a long idle (Amazon's forum, Stick HD, Vega OS 1.2) -
  device-started traffic kept it answering. The reader calls BookManager
  every 2 s / 20 s anyway.

## The plan (proposed 2026-11-30, not yet agreed)

0. THE OWNER: the template into the repository (commands under "The
   first steps on the Mac" in the delivery), built and run once on the
   stick ("Hello World" seen), pushed - so every zip sits on Amazon's own
   files.
1. ZIP 01 (this): README.md and CLAUDE.md - notes only.
2. ZIP 02 - PROBES, one screen of results, each logged: the remote's
   keys (every eventType and action, Back kept by BackHandler); GET /info
   from a typed BookManager address (http); a Range read of a Public book
   (https, XHR arraybuffer: status 206, bytes); AudioPlayer on an https
   address and on an http address (the Mac serving a file:
   `python3 -m http.server 8000` in a folder with an .m4a) - plays?
   seeks (currentTime)? timeupdate how often? playbackRate 1.25 taken?;
   the screen saver while playing and while paused. Answers 2, 6 and 8.
3. ZIP 03 - THE LINK: the typed address kept, /info every 2 s on 47821
   - 47830, pairing (the direction the owner chooses - an EpubUnum zip
   first if (b)), /books every 20 s, the library's list (names only).
4. ZIP 04 - THE BOOK: the ZIP reader over /book blocks, inflate, the OPF
   (title, author, dc:identifier, cover) - covers in the library.
5. ZIP 05 - THE PAGE: a chapter's XHTML as blocks, the SMIL clips, the
   page drawn, the remote moving the cursor.
6. ZIP 06 - THE SOUND: /slice by URL (or what the probe allows), the
   highlight following the time.
   = THE FIRST MILESTONE (Epubunum's Next 1d): a typed BookManager
   address, pairing, /books listed, a book opened and its audio played
   with the words lit.
7. Then as the Apple TV's: the menus (page, library), Select Library and
   Public, places and Recent kept by dc:identifier, settings (text size,
   highlight unit), autoplay, Vega Media Controls, the icon and the
   Appstore.

## Owed to Epubunum (one EpubUnum zip at the end of the Vega work)
- CLAUDE.md "Where it stands" / Next 1: ReaderVega started, its zips.
- notes/Vega.md section 8: answered by this file's "What Amazon's Vega
  2.0 pages say" - copy the answers, the sources, and what the probes
  find.
- (notes/Link-protocol.md 6a, the reader-started pairing: done in
  EpubUnum zip 539.)

## Sources (Amazon Developer, Vega 2.0 unless said)
- Build Your App: developer.amazon.com/docs/vega/2.0/build-an-app.html
- Run your apps: /docs/vega/2.0/run-apps.html
- App manifest: /docs/vega/2.0/app-manifest
- App submission: /docs/vega/2.0/app-submission
- W3C Media: /docs/vega/2.0/media-player, /docs/vega/2.0/media-player-select-playback,
  /docs/vega-api/2.0/README.amazon-devices_react-native-w3cmedia
- Supported libraries: /docs/vega-api/2.0/supported-libraries.html
- Networking (RN 0.83): /docs/react-native-vega/0.83/network
- TVEventHandler, HWEvent, BackHandler, AsyncStorage (RN 0.83):
  /docs/react-native-vega/0.83/tvEventHandler.html, .../HWEvent,
  .../backhandler.html, .../asyncstorage.html;
  com.amazon.inputd.service: /docs/react-native-vega/0.72/using_tveventhandler.html
- Third parties (NOT Amazon - to be confirmed by the probes):
  github.com/Huzzzaif/vega-pair (ws:// on a LAN; media "insists on
  HTTPS"), github.com/openhamclock/hamclock pull 522 (a C++ Turbo Module
  with a LAN HTTP server, UDP multicast mDNS, an audio tone against the
  screen saver), community.amazondeveloper.com (a Vega stick's Wi-Fi
  going deaf when idle).

## Zip 01 (on top of the push bd9c25d "Push #1"): notes only - the rules, what Amazon's pages say, the plan
NO PACKAGE CHANGE. Files: README.md, CLAUDE.md. No code, no version
file yet (src/Version.ts comes with the first code, zip 02).

## The template (pushed 2026-12-01 as 64bce9d "Hello Vega")
- Made by `vega project generate --template helloWorld --name ReaderVega
  --packageId com.epubunum.reader --outputDir ReaderVega-template`, then
  `vega project update-manifest --os-min 2.0 --os-version 2.0` (it took
  the OS modules out of manifest.toml: `vega build` inserts them). React
  19.2, react-native 0.83.0, @amazon-devices/react-native-kepler ~4.0.0.
  npm's deprecation warnings and audit's "vulnerabilities" are the
  template's build tools on the Mac: left alone (never `npm audit fix`).
- index.js has the template's `LogBox.ignoreAllLogs()` with Amazon's
  comment "problem with nested text not working currently" - the page
  (nested Text spans for the lit word) is probed in zip 02.
- Left from the template, unused since zip 02: src/components/Tile.tsx,
  src/data/tiles.tsx, src/assets/*.png, test/*.spec.tsx (`npm test`
  fails on them; the build does not run it) - to go in a later zip.

## Zip 02 (on top of 64bce9d "Hello Vega"): the probes
manifest.toml changed (a reinstall); a LIBRARY ADDED by command, not in
the zip: `vega project install @amazon-devices/react-native-w3cmedia`
AFTER the zip is on (it may add to manifest.toml and package.json).
Files: src/App.tsx (the template's screen replaced), src/Version.ts,
src/Log.ts, src/Http.ts, src/Link.ts, src/Zip.ts, src/ProbeConfig.ts,
manifest.toml, .gitignore (buildinfo.json), CLAUDE.md.
- One screen: buttons 1 - 9 down the left; on the right the nested-Text
  probe (a word lit every 400 ms) and the log (also console.log,
  "epubunum:"). 1 /info on BookManager (ProbeConfig's address, the ten
  ports; the token kept for its name checked); 2 pair (6a: the code
  shown on BookManager, typed here with Up / Down / Left / Right, OK);
  3 /books, each press the next book; 4 the book's ZIP directory over
  /book (XHR arraybuffer) and its largest stored audio entry played by
  /slice (http) in w3cmedia's AudioPlayer, every event logged; 5 the
  Public library by https (list, Range 0-0, the ZIP directory by
  ranges); 6 seek +30 s; 7 playbackRate 1.25; 8 play / pause; 9 stop.
  Every remote key logged ("key: <type> action <0/1>"); Back kept
  (returns true). A "sound:" line every 5 s while a player exists
  (time, timeupdates in 5 s, the speed measured).
- Link.ts: the reader id (32 hex, AsyncStorage "readerId"), the tokens
  by BookManager's name ("linkTokens"), /info, /pair, /pair/confirm,
  /books, /book, the /slice address. Zip.ts: ReaderTVOS's ZipArchive's
  directory and local header in TypeScript.
- Manifest: wants com.amazon.inputd.service, com.amazon.network.service
  + the privilege com.amazon.network.privilege.net-info (from a third
  party's working manifest - not in Amazon's pages read), the eight
  media services and offers com.amazon.gipc.uuid.* (Amazon's w3cmedia
  README).
- TO SEE (the answers for CLAUDE.md's points 2, 6, 7, 8): does
  AsyncStorage load (the reader id line); 1's line (http to the LAN);
  2 paired; 4 "zip: N entries" (XHR arraybuffer) and whether the sound
  PLAYS from http /slice (or "ERROR code"), seeks (6), takes 1.25 (7:
  the 5 s line's speed ~1.25 or ~1.00), how often timeupdate comes;
  5's lines (https ranges, 206); which keys arrive (menu? playpause?
  back?) and their actions when held; the lit word moving in the
  sample (nested Text); the screen saver while playing / paused.
- NOT KNOWN until it runs: the whole of it - nothing here was compiled
  against the real libraries (checked only with stand-in types here).

Last number used: 02
