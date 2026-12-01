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
  real folders - but no `cd` to the folder he works in already (owner
  2026-12-01 08:46: he is in /Volumes/SN770/src/ReaderVega). This repository on the Mac: /Volumes/SN770/src/ReaderVega
  (confirmed 2026-12-01). Epubunum on Windows: C:\src\epubunum. A
  folder not known is asked for.
- Ask one precise question where a wrong guess would cost a zip.
- NO UNZIP COMMANDS with a delivery - name the zip, what it goes on top
  of, nothing more. NOR the build / install / launch commands: the owner
  knows them (2026-12-01 10:48) - only a command that is new or changed.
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
  the OS's versions in step) THEN `npm install`: the first only writes
  package.json (zip 02: w3cmedia "~2.3.0" written, the build could not
  find it until npm install).
- Validate the manifest: `vega exec vpt validate <absolute path>/manifest.toml`.
- THE LOG (Amazon's loggingctl page): console.log lines, ours prefixed
  "epubunum:", read on the Mac by the stick's shell -

      vega exec vda shell
      loggingctl log -v "com.epubunum.reader" -f

  started BEFORE the buttons are pressed, Ctrl+C to end, the lines
  copied from the Terminal (the owner's way: an SSH session - a pipe to
  tee through `vega exec` caught nothing). Without -f only a short
  window is kept (~15 s in zip 02's run). Amazon's own lines (W3CMEDIA,
  MEDIA_PLAYERV2) say why the player fails - the screen's log cannot.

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
   skip_forward, page_up / down / left / right, info, more (ON THE STICK
   2026-12-01: the Play/Pause button arrives as "play"); a held key =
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
- THE HOME SCREEN (a Top Shelf as tvOS's): NONE for a book app (read
  2026-12-01) - Vega 2.0's only home-screen tie-ins are Content
  Personalization (Continue Watching / Next Up, for movies and TV shows)
  and Live TV (channels; the Recent and On Now rows). Fire OS's shared
  "Recommended By Your Apps" row is Android's - Epubunum's Next 2 (EpubUnum
  zip 540, the owner 11:31: the next Epubunum task).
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
- The Apple TV reader cannot reach the files before the first narrated
  chapter (title, epigraph) - the owner 2026-12-01 12:55; ReaderVega
  zip 21's Up / Down past a file's ends and Play on a silent page are
  the fix to copy (a ReaderTVOS zip, its own session).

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

## Zips 01 - 21: in archive/CLAUDE.001
The probes (02 - 04: http /slice plays with the cleartext policy, seek
and speed work, the screen saver), the reader's start (05 - 06: typed
address, pairing kept, the keyboard), the page (07 - 14: the words lit -
a nested span's background is not drawn on Vega, so every word is a
top-level Text), places (15), the spinner (16), the player prepared at
the open (17), the chapter's name from the contents (19 - 20), every
page reachable (21).

## Zip 22 (on top of zip 21): the page's menu - contents, speed, text size
NO PACKAGE CHANGE. Files: src/PageMenu.tsx (new), src/App.tsx,
src/Page.tsx, src/Book.ts, src/Settings.ts, src/Version.ts (22),
CLAUDE.md.
- As ReaderTVOS's PageMenu: OK (or the remote's Menu key) on the page
  opens a panel on the right - Play / Pause, Back to the book, Contents,
  Speed, Text size, Library (the highlight's rows later). Up / Down
  choose, Left / Right change Speed (0.75 - 2.0) and Text size (75 -
  150 %), OK chooses, Back or Menu closes; Play/Pause plays anywhere.
  OK NO LONGER PLAYS on the page - Play/Pause does (the Apple TV's
  keys).
- Contents: the book's entries (indented by level), the one the reading
  is in chosen; OK goes there (Book.goTo: in the file shown, the cursor
  moves; another file is read; playing, the sound goes on from there);
  Back / Left / Menu back to the rows. "book: contents - "<title>"" in
  the log.
- Speed and Text size kept (AsyncStorage "speed", "textSize") and set at
  the start; the library's Speed button uses the same list.
- Page: the fonts are the base sizes x the text size (heading 40 / 52,
  smaller heading 34 / 44, paragraph 32 / 46, note 26 / 38).
- Simulated here (a made-up two-file book with three entries): the
  entry chosen follows the reading; "A two" moved the cursor in the file
  shown; "B" read the next file; "A" while playing played from its first
  word.
- TO SEE: OK / Menu opens it, every row; the contents scrolled to the
  entry the reading is in; the text size's look; Speed heard at once.

- 16:30 ZIP 22's RUN (the owner): Library from the menu "ends up back in
  the book anyway"; Play at the start of a book does nothing (once
  started it works); Pause shows the spinner "Starting the sound".

## Zip 23 (on top of zip 22): the Library loop; the play / pause keys logged
NO PACKAGE CHANGE. Files: src/App.tsx, src/Sound.ts, src/Book.ts,
src/Version.ts (23), CLAUDE.md.
- The loop (from the code): the menu's Library acts on OK's press; the
  library comes back with a row focused; OK's RELEASE then presses that
  row - the book opened again. Now a row's press within 0.6 s of the
  library coming back is not taken ("book: a press on the library just
  after it came back - not taken").
- Play / Pause NOT changed - a guess would cost a zip: one cause would
  fit both (the system's media session acting on the player at the
  Play/Pause key as well as the reader: two toggles cancel; at Pause the
  player stops while the reader still plays = the spinner). Logged now:
  every page key but Up / Down ("key: <name>", "(menu)" when the menu
  is open); the player's own "pause" / "playing" events ("sound: the
  player paused / plays at N s"); the reader's own pause ("sound:
  paused (the reader)").
- TO SEE: Library from the menu stays in the library; THE LOG of: a book
  opened, Play/Pause, Play/Pause again.

- 16:39 - 16:43 ZIP 23's RUN (0.0.23, the log): LIBRARY from the menu
  now stays in the library. THE PLAY/PAUSE BUTTON ARRIVES AS "play"
  ("key: play" at every press, playing or not) - the reader listened for
  "playpause" only, so the button did nothing at all; the system did not
  touch the player either (no "the player paused" at those presses). The
  menu's Play / Pause worked ("the player plays / paused" each time).
  Times: Foundation's place found and chapter 13 (867 clips) read in
  0.7 s; the player prepared at the kept word ~2.3 s after.

## Zip 24 (on top of zip 23): the Play/Pause button
NO PACKAGE CHANGE. Files: src/App.tsx, src/Version.ts (24), CLAUDE.md.
- PLAY_KEYS = play, pause, playpause, play_pause: each toggles play on
  the page and in its menu (a held button is one press).
- TO SEE: Play/Pause at a book's start plays from the kept word; again
  pauses; again plays.

- 16:46 ZIP 24's RUN (0.0.24, the log): at a book's start "a very brief
  sound, then play switches between spinner and nothing". THE CAUSE (the
  log): Vega's media session (KMC, built into w3cmedia) ALSO acts on the
  Play/Pause button - "Player Session is performing pause operation on
  Media Player" ~60 ms after the reader's own play, and "play operation"
  after the reader's own pause: two toggles, the player always the
  opposite of the reader. (Zip 23's run: the session only reported its
  state - it acts once the player has played, it seems.)

## Zip 25 (on top of zip 24): the Play/Pause button shared with Vega's media session
NO PACKAGE CHANGE. Files: src/App.tsx, src/Book.ts, src/Version.ts
(25), CLAUDE.md.
- App.tsx: at the Play/Pause button the reader waits 400 ms
  (PLAY_KEY_WAIT_MS): the player changed by then = the system did it
  ("key: play - done by the system"); not changed = the reader toggles.
  No player loaded = the reader at once. The menu's Play / Pause row is
  the reader's alone, as before.
- Book.ts: followPlayer - the player played or paused without the reader
  asking ("sound: played / paused by the system at N s - the reader
  follows"): playing = the reading goes on from the word lit (a seek
  only if the player is not there); paused = the reader paused, the
  place kept. The same covers Alexa's "pause" and anything else the
  session does.
- TO SEE: THE LOG of a book opened, Play/Pause, again, again - which
  of "done by the system" / the reader's own lines each press gives;
  the voice on at the first press, off at the second; no spinner while
  paused. A press ~0.4 s slower than before when the reader acts itself.

- 16:57 the owner: Text size stops at 75 % - smaller wanted; why not pt?

## Zip 26 (on top of zip 25): text sizes in pt, down to 16
NO PACKAGE CHANGE. Files: src/PageMenu.tsx, src/Version.ts (26),
CLAUDE.md.
- Text size shown as the paragraph's size in pt (32 at the page's own
  scale): 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48 (before:
  75 - 150 %, = 24 - 48 pt). Still kept as a scale ("textSize"), so the
  headings and notes keep their proportion to the paragraph; a size kept
  from before (e.g. 85 % = 27 pt) shows as its pt until stepped.
- TO SEE: 16 pt readable from the sofa or not; the lines and the
  scrolling at the small sizes (more words a line, more Texts drawn).

- 17:01 the owner: "size can go lower - try 8 as min".

## Zip 27 (on top of zip 26): text sizes from 8 pt
NO PACKAGE CHANGE. Files: src/PageMenu.tsx, src/Version.ts (27),
CLAUDE.md.
- TEXT_PTS: 8, 10, 12, 14 added below 16 (a note is then ~6.5 pt).
- TO SEE: the smallest sizes drawn and scrolled; the lit word's line
  still followed (many more words a screen).

- 17:06 the owner (zip 27): Up / Down loses the highlight; at 8 pt the
  gap at a paragraph break is too big; changing the text size is slow;
  and it loses the highlight too.

## Zip 28 (on top of zip 27): Up / Down and the text size keep the highlight
NO PACKAGE CHANGE. Files: src/Book.ts, src/Page.tsx, src/App.tsx,
src/Version.ts (28), CLAUDE.md.
- Book.move paused: the new block's first word is lit (amber, its
  sentence blue) and kept as the place - Play starts there; before, the
  lit word was cleared and only the cursor's bar shown. A block without
  a voice: the bar only, as before. Playing: unchanged (plays from the
  block).
- Page: the gap under a block (18 px) scales with the text size (2 px
  at least) - before, fixed, ~1.5 lines at 8 pt.
- Page: a new text size clears the words' measured lines and scrolls
  again (the block, then the lit word's line once measured) - before,
  the old lines were kept and the page left where the old size had it,
  the lit word off the screen.
- App: the menu's value follows Left / Right at once; the page takes
  the size only once they rest 0.6 s (PAGE_SIZE_WAIT_MS) - every word
  is drawn again at each size, one redraw instead of one per press.
- TO SEE: Up / Down while paused - the first word lit, Play from it;
  Up / Down while PLAYING - if the highlight still goes, the log; the
  8 pt page's paragraph gaps; text size stepped several times - one
  redraw, the lit word back on screen. How long one redraw takes in a
  long chapter (not measured).

- 17:13 the owner: zip 28 "seems to fix all obvious issues"; the foot's
  key line would be better as progress through the book (the keys will
  be a menu item later).

## Zip 29 (on top of zip 28): progress through the book at the foot
NO PACKAGE CHANGE. Files: src/Book.ts, src/Page.tsx, src/Version.ts
(29), CLAUDE.md.
- Book.state.progress (0 - 1): the spine files before the one shown by
  their uncompressed sizes (the ZIP directory - nothing more read), and
  in the file shown the characters before the cursor's block. Worked
  out when the cursor, the blocks or the chapter change (the cursor
  follows the lit word).
- Page: the key line replaced by a thin bar (amber on dark grey) and
  "N%" at its right. The keys' help is gone from the page until the
  menu has a row for it.
- TO SEE: the bar and the % moving with the reading, 0 % at the cover,
  ~100 % at the last page; a jump at a chapter change only as big as
  that chapter's share of the book.

- 17:20 the owner pushed zips 25 - 29 ("Plays page OK", 2508c27 -
  checked here: every file the same as the zips' but package.json /
  package-lock.json, the owner's own); "one last one - autoplay on
  entry".

## Zip 30 (on top of 2508c27 "Plays page OK"): autoplay on entry
NO PACKAGE CHANGE. Files: src/Book.ts, src/PageMenu.tsx, src/App.tsx,
src/Settings.ts, src/Version.ts (30), CLAUDE.md.
- Book.autoplay: once a book is open and its chapter shown, it plays
  from the kept word (else the first narrated chapter's start; a
  chapter without a voice = the next one that has one) - "sound:
  autoplay" in the log. The player prepared at the open is the one
  played (zip 17).
- The page's menu: an Autoplay row (< On > / < Off >) after Text size -
  Left / Right / OK switch it; kept (AsyncStorage "autoplay", on when
  never set).
- TO SEE: a book chosen - the voice starts by itself from the kept
  word, no spinner for long; Autoplay off, Back, the book again - it
  waits paused for Play/Pause; Play/Pause after an autoplay pauses
  (Vega's media session may take that press - zip 25's lines say which).
- NEXT SESSION: CLAUDE.md is ~59 KB - move the older zip sections to
  archive/CLAUDE.001 first; then the library as the Apple TV's, and the
  5311-clip chapter's 4.2 s timed in parts.

- 17:24 ZIP 30's RUN (the owner): autoplay "plays a very short bit
  from the start of the book then gets it right". The cause, from the
  code: the open's prepared player had its src set but no metadata yet
  when autoplay came; playFrom played at once and the seek waited for
  loadedmetadata - the file's first moments heard. A press of Play
  seconds later never met it; a new player with autoplay (another
  audio file) had the same gap.

## Zip 31 (on top of zip 30): never heard before the seek
NO PACKAGE CHANGE. Files: src/Sound.ts, src/Version.ts (31), CLAUDE.md.
- Sound: a player is never played before its metadata has come and the
  seek is set - playFrom on a player still loading, and every new
  player (autoplay false now), wait (playWhenReady); seekNow sets
  currentTime then plays. A pause or stop meanwhile cancels the wait.
- TO SEE: a book opened with autoplay - the voice starts at the kept
  word with nothing before it; a chapter in another audio file the
  same; whether the wait for the metadata is felt (the spinner).

- 17:27 the owner: zip 31 "that's better"; pushed as 5d60d20 "AutoPlay
  2" (checked here: every file the same as zip 31's).

## Zip 32 (on top of 5d60d20 "AutoPlay 2"): notes only - the archive and the handover
NO PACKAGE CHANGE. Files: CLAUDE.md, archive/CLAUDE.001 (new). No
code, no version change (the build is still 0.0.31).
- Zips 01 - 21 and the template's note moved to archive/CLAUDE.001; a
  short summary of them left here.

## HANDOVER (end of session 2, 2026-12-01 17:28)

WHERE IT STANDS - all working on the stick (0.0.31): BookManager by
typed address, pairing kept across restarts; BookManager's books
listed; a book opens at its kept place and plays by itself (Autoplay,
off in the menu); the lit word amber, its sentence blue, the page
scrolled to keep the lit line a third down; Up / Down a paragraph (every
file reachable, title pages too), Left / Right a sentence; Play/Pause
shared with Vega's media session (zip 25); the page's menu (Play/Pause,
Back to the book, Contents, Speed, Text size 8 - 48 pt, Autoplay,
Library); the spinner; progress through the book at the foot.

NOT YET CONFIRMED BY A LOG OR A LOOK: zip 25's Play/Pause lines (which
presses the system took, which the reader); zip 29's progress figures.

NEXT, in order:
1. The library as the Apple TV's (ReaderTVOS): covers, Recent, the
   library's menu (OK held = the menu).
2. The 5311-clip chapter (Project Hail Mary, 4.2 s) timed in parts:
   inflate, XML, blocks, clips.
3. Later: a Keys row in the page's menu (the foot's key line went in
   zip 29), the highlight's settings, Vega Media Controls, the Public
   library, the icon and the Appstore.
4. At the end of the Vega work: the ONE EpubUnum zip of "Owed to
   Epubunum".

WORKING NOTES: code is checked here against stand-in types for the
Vega libraries (a tsc project in /tmp) - gone in a new session; make
them again if wanted. Nothing is ever built here.

Last number used: 32
