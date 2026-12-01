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
- AUTOPLAY IN THE LIBRARY'S MENU (the owner 2026-12-01 19:44: "autoplay
  is a good idea though - that wants to be added to the rest"): the
  Delphi reader's library menu and the Apple TV's (ReaderTVOS's
  LibraryMenu - a ReaderTVOS zip, its own session) get an Autoplay row
  (On / Off, kept) as ReaderVega's zip 41 - 42.
- EpubUnum zip 542 (2026-12-01 17:45, made at the owner's word while the
  work is here: notes/OtherPlatforms.md - Vega, LG webOS, Samsung Tizen,
  one web reader for both, the CORS BookManager and the Public library's
  bucket would need, a Worker /slice for the Public library's sound)
  changed no CLAUDE.md and no VERSION_BUILD: zips 539 - 541 were not
  pushed, so their copies could not be seen. Owed: CLAUDE.md's "Last
  number used" and VERSION_BUILD to 542 (or the end zip's own number),
  and a line under Next pointing at notes/OtherPlatforms.md (its section
  7: after the Vega work - BookManager's CORS, then a web reader for LG
  and Samsung).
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
1. The library as the Apple TV's (ReaderTVOS): covers (ZIPS 33 - 34
   - shown by /slice), Select Library and Public (ZIP 35 - its sound
   waits for the Worker: an EpubUnum zip), Recent, the library's menu (OK held = the menu).
2. The 5311-clip chapter (Project Hail Mary, 4.2 s) timed in parts:
   inflate, XML, blocks, clips - ZIP 44 logs every chapter's parts (and
   reads them in slices, a faster inflate - zip 43's crash).
3. Later: a Keys row in the page's menu (the foot's key line went in
   zip 29), the highlight's settings, Vega Media Controls, the Public
   library, the icon and the Appstore.
4. At the end of the Vega work: the ONE EpubUnum zip of "Owed to
   Epubunum".

WORKING NOTES: code is checked here against stand-in types for the
Vega libraries (a tsc project in /tmp) - gone in a new session; make
them again if wanted. Nothing is ever built here.

- 17:32 - 17:51 the owner: would an LG TV version work? (he has an LG
  TV and an LG developer account; a Samsung test set ~GBP 160) - written
  up in Epubunum's notes/OtherPlatforms.md (EpubUnum zip 542; above,
  under Owed to Epubunum); "OK - Vega - continue".

## Zip 33 (on top of 5d9fdf5 "AutoPlay handover"): the library as covers
NO PACKAGE CHANGE. Files: src/Covers.ts (new), src/Epub.ts, src/App.tsx,
src/Version.ts (33), README.md, CLAUDE.md.
- Next 1's first part (the library as the Apple TV's): the list of file
  names replaced by a grid of covers, 6 a row (the Apple TV's 5, one
  more - the log keeps the foot), the cover's width from the screen's;
  the title (dc:title, else the file name) and author under each; a
  yellow frame on the focused one; the book opened last's title amber
  and focused first; faint + "Unavailable" while BookManager is away
  (the books kept from the last /books), "Cannot be read here" for a
  copy-protected book (not opened: "library: chose ... - <why>").
  Pair / BookManager's address / Speed moved to the top row. The
  status: "<BookManager> - N books" (+ " (unavailable)"; "away,
  looking at <address>" while it does not answer).
- Epub.ts: EpubPackage.coverPath - the item marked cover-image, else
  EPUB 2's meta "cover", else a picture whose id or path says cover
  (ReaderTVOS's findCover).
- Covers.ts (CoverStore, as ReaderTVOS's): each book's package read once,
  one book at a time, in the library's order, while BookManager answers
  and is paired; kept in AsyncStorage "bookMeta" (path -> size, title,
  author, dc:identifier, problem, the cover's place: offset, length,
  size, method, type) - a book listed with another size is read again;
  a read that fails is tried again after 60 s. A STORED cover (method 0)
  is shown by its /slice address (type = its media type) - nothing read
  here, and from the next run not even the package; a DEFLATED one is
  read (one /book call where it lies) and inflated each run, shown as a
  data: address (base64 of our own). Log: "cover: <file> - stored - by
  /slice" / "deflated - N KB inflated, data:" (+ "(package read)") in N
  ms; "cover: N books' titles kept from before"; the first picture
  shown each way ("cover: the first picture by /slice shown") and
  EVERY picture not shown ("... NOT shown - <why>") - the Image's own
  answer; a cover not shown falls back to its title.
- The log's second line: "screen: W x H" (the layout's units).
- Simulated here (made-up EPUBs: a stored cover, a deflated one, EPUB
  2's meta cover, a copy-protected book): the right bytes by both ways,
  the titles and authors, the refusal; a second run 1 read in all (the
  deflated cover).
- TO SEE: which way the covers come and whether Vega's Image shows them
  (an http /slice uri with the cleartext policy; a data: uri) - THE LOG
  of the library's first showing; the screen's units ("screen:"); the
  grid's size and focus (Up / Down / Left / Right between covers, Up to
  the buttons); memory with many large covers (not measured); the time
  to the last cover on the first run, and on the next.

- 18:19 ZIP 33's RUN (the owner's screenshot): THE COVERS SHOW BY
  /slice (stored covers; Vega's Image takes the http address). THE
  STICK LAYS OUT ON 960 x 540 (the covers ~108 units wide, the fonts
  twice the size meant - "Unavaila / ble"). The header broke when the
  status was long ("away, looking at ..."): the buttons squeezed to a
  letter's width and grew tall, the covers pushed down to a strip. The
  owner: what is Speed doing on the library? (a probe's leftover). The
  log: BookManager not answering /info in 3 s at 234.6 and 290.6, back
  at 267.6 - THE OWNER CLOSED BOOKMANAGER ON PURPOSE (18:27): the faint
  covers, "Unavailable" and the reconnection were the test, as meant.

## Zip 34 (on top of zip 33): the library's header and sizes for 960 x 540
NO PACKAGE CHANGE. Files: src/App.tsx, src/Version.ts (34), CLAUDE.md.
- The library's Speed button gone (Speed is in the page's menu; the
  library's menu will have it, as the Apple TV's).
- The header: the status one line, cut to fit (flex 1), the buttons never
  shrunk; centred in the row.
- Sized for 960 x 540: 6 covers a row, 16 between (a cover ~120 x 180);
  the title one line 13, the author 11, the plain cover's title and
  "Unavailable" / "Cannot be read here" 13; thinner frame.
- TO SEE: the header with BookManager away and back; the covers' row
  and a half on the screen; the text readable from the sofa. "screen:"
  in the log should say 960 x 540.

- 18:35 ZIP 34's RUN (the owner's screenshot): "Much nicer" - the
  header holds with BookManager away, a row and a half of covers.
  Stored covers by /slice; DEFLATED COVERS BY data: SHOWN TOO (The Dark
  Forest 91 KB 554 ms, The Three-Body Problem 385 KB 1269 ms, PROJECT
  HAIL MARY 619 KB 4807 ms - inflate in JS, every run: covers kept on
  the stick would end it, later). One book's cover is a "Microsoft Word
  2000" picture - the wrong image found (which book: asked).
- 18:35 - 18:42 the owner: "Where's public?" - not in ReaderVega yet.
  Its reading works by HTTPS ranges (zip 02); ITS SOUND needs a /slice -
  the proposal (Epubunum's notes/OtherPlatforms.md 6a): A CLOUDFLARE
  WORKER beside the bucket answering /slice as BookManager does - no
  native code. Costs (Cloudflare's pages, read 18:37 - 18:41): Workers
  Free = 100,000 requests a day, 10 ms CPU each, no bill (past the
  limit it stops answering until the next day); Workers Paid = $5 a
  month minimum, 10 M requests included, $0.30 / M after; R2 free 10 M
  Class B a month, $0.36 / M after, egress free through Workers. Spend
  limits (beta, 2026-11-13) cap Workers only, not R2 (R2: budget
  alerts, email only). The owner: "OK" - Public's list and reading now
  (zip 35), the Worker next (an EpubUnum zip: web/, the owner deploys
  it), then Public's sound here. Free plan to start; a budget alert for
  R2; later the Worker as the Public library's only way in (the bucket's
  public access off) so a Worker cap caps R2 too - the Apple TV and the
  Delphi reader would then need the new address.

## Zip 35 (on top of zip 34): Select Library - Public's books, read by HTTPS ranges
NO PACKAGE CHANGE. Files: src/Libraries.ts (new), src/App.tsx,
src/Covers.ts, src/Book.ts, src/Settings.ts, src/Version.ts (35),
README.md, CLAUDE.md.
- Libraries.ts (ReaderTVOS's Libraries + StreamLibrary's web part +
  RemoteFile's ranges): LIBRARIES = BookManager, Public
  (https://public.libunum.com/library.json), the Apple TV's words.
  WebLibraries: a list asked for only while its library is shown, again
  every minute until it answers (10 s timer, 60 s apart); kept in
  AsyncStorage "webLists" (faint until it answers this run); a book's
  address beside the list (or its own https one - http ones left out);
  a book without a size asked "Range: bytes=0-0" once (the size kept
  with the list). readRange: GET + Range, 206 (or 200 from 0).
- Select Library (a button at the top of the library): a panel, a row
  a library ("(shown)" on the one shown), the focused row's description
  under them; OK chooses (kept: AsyncStorage "library"), Back closes. A
  press within 0.6 s of it opening is not taken (the OK that opened it
  - zip 23's release). BookManager chosen with no address typed: the
  address panel.
- THE START: the library kept; none - BookManager when an address was
  typed, else PUBLIC (a new install shows Public's books at once, no
  address asked). Public shown: no address panel at the start.
- The library: the books of the library shown (BookManager's while
  paired; Public's list); the status "Public - N books" / "asking for
  its books..." / "not reached (why)"; the address and Pair buttons
  only with BookManager shown. A web book opens by its ranges.
- Covers.ts: a book with no /slice (web): a STORED cover read where it
  lies and shown as data: (a deflated one as before).
- Book.ts: no /slice address for a chapter's audio = "no sound from
  this library on this TV yet" ("sound: ... cannot be played - ..." in
  the log at Play; the page stays paused).
- Covers and places are kept by key: BookManager's path (as zip 33), a
  web book's address. A book's PLACE is by its identity (dc:identifier
  | title) - the same book in both libraries shares its place.
- Simulated here (a stand-in server: list, ranges, a book without a
  size, a copy-protected one, an http address): the list, the sizes
  asked once, the covers' bytes right; a second run 3 calls (the list,
  two covers).
- TO SEE: Select Library both ways; Public's list and its covers (the
  log: "library: Public's list - N book(s) in N ms", the covers'
  lines); a Public book opened - its text, its place; Play = no sound
  (the log's line); BookManager chosen again - its books back.

- 18:59 - 19:09 THE COVER CACHE (the owner): none yet - only "bookMeta";
  deflated and Public covers read every run. The owner: "dont base64
  encode images - extremly wasteful" (zips 33 - 35's data: covers do).
  Amazon's expo-file-system for RN 0.83 is ~3.0.0 = upstream 15.8.0, THE
  LEGACY API: bytes made in JS can only be written as base64 text - but
  downloadAsync writes an address's body to a file NATIVELY (http or
  https, headers allowed): stored covers from BookManager's /slice and
  from Public's book with a Range header, never through JS. DEFLATED
  covers cannot avoid base64 in the reader: to be fixed at the source -
  BookManager's /slice inflating a deflated entry when asked
  ("&inflate=1", an EpubUnum zip + notes/Link-protocol.md) and
  EpubBuilder storing pictures (JPEG / PNG gain nothing from deflate).
  Agreed ("ok", 19:09): a probe first (zip 36).
- 19:02 the "Microsoft Word 2000" cover = THE SWORD OF SHANNARA (stored,
  by /slice) - which rule found it to be logged (cover-image / meta
  cover / by name): with the cache zip.

## Zip 36 (on top of zip 35): PROBE - files on the stick (expo-file-system)
PACKAGE CHANGE: package.json gets @amazon-devices/expo-file-system
(~3.0.0 for RN 0.83) and expo (~50.0.0) - Amazon's page asks for both.
manifest.toml: none (Amazon's page names none). Files:
src/ProbeFiles.ts (new), src/App.tsx, src/Version.ts (36), CLAUDE.md.
The commands (as zip 02's w3cmedia), in the repository's folder:

    vega project install @amazon-devices/expo-file-system
    npm install

and, if package.json then has no "expo": `npm install expo@~50.0.0`.
- At the start ("probe:" lines): cacheDirectory and documentDirectory;
  getFreeDiskStorageAsync (THE 1 GiB RULE needs it) and
  getTotalDiskCapacityAsync (Amazon: always 0); the cache's probe/
  folder emptied and made (deleteAsync, makeDirectoryAsync,
  getInfoAsync).
- BookManager shown, paired and answering: the first book with a STORED
  cover - downloadAsync(its /slice address -> probe/slice.jpg): the
  answer's status, the file's size against the cover's ("RIGHT" /
  "WRONG SIZE"), the time.
- Public shown, its list answered: the first book with a stored cover -
  downloadAsync(the book's address, Range: bytes=<the cover's> ->
  probe/range.jpg): 206 and the cover's size = the Range header taken;
  the book's whole size = ignored (the file deleted).
- Each file downloaded is shown small (24 x 36) at the right of the
  library's status, in BOTH address forms - "file://<path>" and the
  bare path: "probe: the Image shows ..." / "does NOT show ... - why".
- Nothing else changes (covers still by /slice and data:).
- TO SEE (THE LOG of: a start with BookManager shown; Select Library >
  Public; back): every "probe:" line; the small pictures. Then the
  cache is written to what works - or the plan changes.

- 19:15 the owner: `npm install "@amazon-devices/expo-file-system@~3.0.0"
  "expo@~50.0.0"` (vega project install had not put it in node_modules -
  the build failed "Unable to resolve module"): 312 packages added
  (expo 50's tools - deprecation and audit warnings: build-time only,
  NOT `npm audit fix --force`).
- 19:18 ZIP 36'S RUN (0.0.36, the log):
  - cacheDirectory "/cache/", documentDirectory "/data/".
  - getFreeDiskStorageAsync WORKS: 2782748672 bytes (2.59 GiB) - the
    1 GiB rule can be kept on Vega. Total 0 (as Amazon says).
  - makeDirectoryAsync("/cache/probe/", intermediates) threw - Vega's
    "[ExponentFileSystem] directory creation failed, message: Success";
    our log said "[object Object]" (errorText did not read a native
    error object). The downloads into it worked all the same.
  - downloadAsync = "native streaming download via libcurl":
    BookManager's /slice -> HTTP 200 in 463 ms; PUBLIC WITH A RANGE
    HEADER -> HTTP 206 "bytes 353-63246/91894940" = exactly the cover
    (62,894 bytes), not the 92 MB book, in 931 ms.
  - getInfoAsync gave NO size ("undefined") - the probe took it as the
    wrong size, deleted both files and showed nothing: the Image test
    did not run (the probe's own fault).

## Zip 37 (on top of zip 36): the file probe again
NO PACKAGE CHANGE. Files: src/ProbeFiles.ts, src/Log.ts, src/Version.ts
(37), CLAUDE.md.
- getInfoAsync(path, {size: true}) and its whole answer logged; a file
  downloaded (2xx) is shown whatever the size says ("SIZE NOT KNOWN" /
  "N bytes, RIGHT" / "WRONG").
- The probe's folder: deleteAsync, getInfoAsync logged; makeDirectoryAsync
  without the trailing "/" (its answer logged); getInfoAsync again.
- Log.errorText: a native error object's message (and code), else its
  JSON - no more "[object Object]".
- TO SEE (the same run as 36's: BookManager, Select Library > Public,
  back): "probe: the Image shows / does NOT show" for "file://" and the
  bare path, both downloads; the getInfoAsync answers; the folder lines.

- 19:21 ZIP 37'S RUN (0.0.37, the log) - THE FILE PROBE ANSWERED:
  - AN IMAGE SHOWS "file:///cache/probe/slice.jpg" and ".../range.jpg";
    the BARE PATH is refused ("URL rejected: No host part in the URL").
  - getInfoAsync's size is a STRING ("size":"702882") - exactly right for
    both files (the slice 702,882, the range 62,894); zip 37 read only a
    number ("SIZE NOT KNOWN").
  - deleteAsync on a FOLDER fails ("resource is not a regular file!"):
    files only. (Zip 36's makeDirectoryAsync "Success" throw: the folder
    was there all the same.)
  - The Range download from Public: 206, the cover's bytes, 964 ms.

## Zip 38 (on top of zip 37): covers kept as files
NO PACKAGE CHANGE (expo-file-system from zip 36). Files: src/Files.ts
(new), src/Covers.ts, src/Epub.ts, src/App.tsx, src/Version.ts (38),
README.md, CLAUDE.md. src/ProbeFiles.ts IS GONE - delete it.
- Files.ts: the stick's files as the probe found them - fileUri
  ("file://" + path), fileSize (the string size read), ensureFolder
  (getInfoAsync decides, not makeDirectoryAsync's throw), freeBytes /
  roomFor (KEEP_FREE = 1 GiB always left - checked before every write),
  downloadTo (native; a wrong size deleted), writeBase64To, removeFile,
  emptyFolder (files only - Vega deletes no folders).
- Covers.ts: every cover KEPT in /cache/covers/<hash>.<ext> (the hash of
  the book's key and size - never a name from inside the book; a book
  made again gets a new file) and shown by "file://":
  - kept already (the right size): shown at once - NO REQUEST AT ALL;
  - STORED: downloaded natively - BookManager's /slice, Public's book
    with a Range header - the bytes never in JavaScript;
  - DEFLATED: read, inflated, written ONCE (base64 only for that write -
    the legacy API's only way to write bytes; never kept as text);
  - not kept (no room with 1 GiB left, a failed write): as before -
    /slice for BookManager's stored, data: for deflated, nothing for a
    web book's stored.
  The log: "cover: <file> - kept" / "stored - downloaded and kept (N KB)"
  / "deflated - inflated and kept (N KB)" / "NOT kept, ..."; the first
  picture shown "by file://".
- Each book's package is read again once (meta without coverHow): the
  log then names the cover's path in the book and WHICH RULE found it -
  "(cover-image)", "(meta cover)" or "(by name)": THE SWORD OF SHANNARA's
  Word 2000 picture answered.
- Epub.ts: EpubPackage.coverHow. App.tsx: the probe gone; downloadFor
  (BookManager's /slice, no headers; a web book's address + Range).
- The probe's files deleted at the start (/cache/probe/ left empty).
- Simulated here (a stand-in file system as the probe found it - string
  sizes, the "Success" throw, no folder deletes): stored and deflated,
  BookManager and web - the right bytes in every file; a second run
  NO downloads; 1 GiB + 5 KB free: nothing written, /slice shown.
- TO SEE: the first run - the covers' lines, the time to the last cover
  (Project Hail Mary's ~5 s once more, then never); A SECOND RUN - every
  cover "kept", the library full at once; Public the same; Sword of
  Shannara's rule.

- 19:26 ZIP 38'S RUN (0.0.38, the log):
  - STORED covers downloaded natively and kept (Prelude 686 KB 319 ms,
    Death's End, Sword of Shannara, A Christmas Carol by Range), shown
    "by file://".
  - DEFLATED covers NOT kept: writeAsStringAsync(encoding "base64")
    WROTE THE TEXT BASE64-ENCODED AGAIN (Foundation: 226,819 bytes
    expected, 403,241 written = 4/3 of the base64 text) - Vega's legacy
    API cannot write bytes made in JavaScript. Every such file deleted
    by the size check; shown as data: as before.
  - Some books read TWICE (Second Foundation, Foundation's Edge,
    Foundation and Earth, The Dark Forest, Prelude): the book being
    read was queued again by the next want() (the link's state every
    2 s).
  - THE SWORD OF SHANNARA: "OEBPS/images/image00001.jpg (cover-image)" -
    THE BOOK ITSELF marks the Word 2000 picture as its cover (EPUB 3's
    rule followed): the book (or EpubBuilder's copy) to be mended, not
    the reader. The other rules seen: most books "meta cover", Project
    Hail Mary / Christmas Carol / Scandal "cover-image".

## Zip 39 (on top of zip 38): deflated covers by data: again; no book read twice
NO PACKAGE CHANGE. Files: src/Covers.ts, src/Files.ts, src/Version.ts
(39), CLAUDE.md.
- A deflated cover: read, inflated, shown as data: each run (no write
  tried - Files.writeBase64To gone). Until its source inflates it:
  BOOKMANAGER'S /slice "&inflate=1" (an EpubUnum zip - uLink +
  notes/Link-protocol.md) - then it downloads and is kept as a stored
  one; Public's deflated covers (A Scandal in Bohemia) by the Worker the
  same way, or EpubBuilder storing pictures.
- CoverStore.reading: the book being read is not queued again.
- TO SEE: a run - each cover read once; stored ones "kept"; deflated
  ones "data:".

- 19:28 THE OWNER: "The plan is for BookManager to correct covers" -
  BookManager will rewrite a book's cover as Prelude to Foundation's is
  (OEBPS/epubunum-cover.jpg, STORED, marked cover-image): then the stick
  downloads and keeps it natively, nothing more needed here. NO
  "/slice ... &inflate=1" (dropped). A corrected book has a new size: its
  package read again, its cover kept under a new name (the hash takes
  the size). Public's A Scandal in Bohemia (deflated, in the bucket):
  when the Public books are next made, their covers stored.
- 19:29 ZIP 39'S RUN (the log): each cover read ONCE; stored ones "kept"
  (Prelude 5 ms, Death's End 93, Sword of Shannara 16, A Christmas Carol
  1); deflated ones data:; switching libraries read nothing again.

## Zip 40 (on top of zip 39): the library's order - Recent
NO PACKAGE CHANGE. Files: src/Book.ts, src/App.tsx, src/Version.ts (40),
CLAUDE.md.
- As the Apple TV's Recent (its default): the books opened here last
  first, the others after by title (numbers in titles in their order).
  By the book's IDENTITY (dc:identifier | title - Book.identityOf, now
  exported), so a book opened from either library counts.
- Book: AsyncStorage "opened" (identity -> ms), written at each open
  once the identity is known; loadOpened at the start; openedAt(id).
- A book whose package is not read yet (no title known) or cannot be
  read counts as never opened.
- The other orders (Title, Author) come with the library's menu.
- TO SEE: open a book, Back - it is first and focused; another, Back -
  that one first; a restart keeps the order.

- 19:36 the owner: "ok, next".

## Zip 41 (on top of zip 40): the library's menu
NO PACKAGE CHANGE. Files: src/LibraryMenu.tsx (new), src/App.tsx,
src/Settings.ts, src/Version.ts (41), CLAUDE.md.
- As ReaderTVOS's LibraryMenu: OK HELD 0.5 s on a cover = that book's
  menu - its title ("... - unavailable" when it cannot be opened now),
  Open book (only when it can be), Select Library. THE REMOTE'S MENU KEY
  (or the new Menu button at the top) = the library's own: Library
  order (Recent / Title / Author - kept, AsyncStorage "librarySort"),
  Text size (pt, the page's), Speed, Autoplay, Book storage (the free
  space - Files.freeBytes), About ("epubunum 0.0.41"), Select Library.
  No faded rows: a row that can do nothing is left out.
- The menu is a panel of focusable rows (as Select Library - the covers
  are not drawn under it, so they cannot take a press): Up / Down move,
  Left / Right change a value, OK chooses (on a value: the next one),
  Back, Menu or Play/Pause closes. Closing a book's menu gives the focus
  back to its cover.
- The hold: OK's press starts a 0.5 s timer (the focused cover kept);
  still down when it fires = the menu; OK let go before = an ordinary
  press (the book opens as before). OK's release after the hold is not
  a choice in the menu (let pass 0.3 s after the release); a press
  within 0.6 s of the menu opening is not taken either (the Menu
  button's release - zip 23's lesson).
- Library order: Title (numbers in order), Author (then title; a book
  with no author known after the others), Recent (zip 40).
- TO SEE: OK held on a cover - its menu, Open book opens it; OK held on
  a faint cover (BookManager away) - "unavailable", Select Library only;
  the Menu key - the library's menu, each row's Left / Right; the order
  changing the grid at once; Back - the focus on the cover it was on;
  a short OK still opens a book. Whether the Menu key arrives as
  "menu" in the library (it does on the page - zip 22).

- 19:41 - 19:43 ZIP 41'S RUN (0.0.41, the log): THE MENU KEY ARRIVES IN
  THE LIBRARY (XF86MenuKB -> "menu": "library: its menu"); the order
  Title -> Author -> Recent changed the grid; OK HELD on Prelude to
  Foundation -> "the menu of ..." and "OK's release after the hold -
  not a choice" (the guard worked). Menu pressed again and again: open /
  close each press. While OK is held Vega logs "Client returned invalid
  evtId=17 ... mixing async and sync handler" (the held key's repeats) -
  harmless.
- 19:44 THE OWNER: "Text size + speed only belong in book menu (autoplay
  is a good idea though - that wants to be added to the rest)" - the
  Autoplay row in the library's menu is OWED TO THE OTHER READERS (the
  Apple TV's LibraryMenu, the Delphi reader's library menu): listed
  under Owed to Epubunum.

## Zip 42 (on top of zip 41): Text size and Speed out of the library's menu
NO PACKAGE CHANGE. Files: src/LibraryMenu.tsx, src/App.tsx,
src/Version.ts (42), CLAUDE.md.
- The library's own menu: Library order, Autoplay, Book storage, About,
  Select Library. Text size and Speed: the book's menu only.
- TO SEE: the Menu key's rows.

- 19:46 - 20:11 THE WORKER (Epubunum's web/public-slice - EpubUnum zips
  543 (not used), 544, 545): GET /slice?path=P&offset=N&length=L&type=T
  for the public library, as BookManager's /slice. The owner deployed it
  from the Mac (npx wrangler deploy): https://epubunum-public-slice.libunum.workers.dev
  and, after zip 545 (the route before the bucket's table),
  https://public.libunum.com/slice - curl 20:11: HTTP 200, audio/mp4,
  1000 bytes, accept-ranges, the CORS header, the body "PK...mimetype
  application/epub+zip". (The route needed a minute: the first curl, at
  the deploy's end, had the bucket's own 404.) The redeploy turned the
  workers.dev address off ("workers_dev" not set) - `workers_dev = true`
  for the next EpubUnum zip.

## Zip 43 (on top of zip 42): Public's sound - the Worker's /slice
NO PACKAGE CHANGE. Files: src/Libraries.ts, src/App.tsx, src/Book.ts,
src/Version.ts (43), README.md, CLAUDE.md.
- LibraryInfo.sliceUrl: Public's = https://public.libunum.com/slice
  (BookManager's: '' - its own /slice by its address and token).
- webSliceUrl: <sliceUrl>?path=<the book's path in the list>&offset&
  length&type - a web book's chapter audio played from there, exactly as
  BookManager's books (the player, the seeks, the speed - nothing else
  changes). A book with an https address of its own (not the list's):
  no /slice ("sound: ... cannot be played - its library has no /slice
  for this book").
- TO SEE: a Public book opened - "sound: <audio> at <offset>, N MB" and
  the voice; seek (Left / Right, Up / Down), speed, pause - as with
  BookManager's; THE FIRST HTTPS ADDRESS THE STICK'S PLAYER IS GIVEN
  (zip 03's https probe was never answered in these notes): if it does
  not play, the log's W3CMEDIA / MEDIA_PLAYERV2 lines say why. The
  Worker's CPU time on its Metrics page after a few plays (free plan:
  10 ms a request).

- 20:21 ZIP 43'S RUN - A CRASH (0.0.43, the log): Public's A Christmas
  Carol opened (29 entries, 4 chapters, 3 narrated; the contents read
  at 5.3 s), then nothing - no chapter line, no "sound:" - and at
  20:21:51 Vega's watchdog: "Thread 'JSReactThread' (19) detected to be
  unresponsive ... Requesting application termination" (8 s). THE
  CAUSE, from the log and the code: one synchronous stretch in
  Book.show - the chapter's XHTML and SMIL inflated (our inflate read a
  bit at a time: ~130 KB/s on the stick - the covers' times), decoded
  (a string built a character at a time) and parsed, none giving the
  thread back. A Christmas Carol is one long chapter read word by word:
  a SMIL of MBs. (The sound itself never started - not the Worker.)
  Measured here without a JIT (closest to Hermes): the old inflate 13
  MB/s, the stick ~0.13 - the stick ~50 - 100 times slower; a 4.3 MB
  SMIL: inflate 332 ms old / 84 new, the text 408 ms, the parse 435.

## Zip 44 (on top of zip 43): a chapter read in slices, faster, each step timed
NO PACKAGE CHANGE. Files: src/Slice.ts (new), src/Inflate.ts,
src/Zip.ts, src/Xml.ts, src/Epub.ts, src/Book.ts, src/Covers.ts,
src/Version.ts (44), CLAUDE.md.
- Slice.ts (Slicer): the JavaScript thread given back every 40 ms
  (await a setTimeout 0) - the screen and the remote stay alive, the
  watchdog never fires; due() reads the clock every 64 calls (hot
  loops), dueNow() at once (coarse loops).
- Inflate.ts: TABLE-DRIVEN (each Huffman table a lookup of all its
  codes: one look a symbol; the bit buffer local; copyWithin for long
  copies) and async in slices. 4 - 5 x the old here (more on Hermes
  expected - no JIT there). Checked against zlib: 98 streams (stored,
  fixed, dynamic, Huffman-only, RLE; text, random, repeats, empty) all
  right; truncated input refused, never a loop.
- Zip.ts: utf8Long - the text decoded into UTF-16 code units, the
  string made 4096 at a time, in slices (utf8 kept for short names).
- Xml.ts: readXml async; with a slicer it gives the thread back as it
  goes. Epub: chapterBlocks / overlayClips async with a slicer;
  EpubArchive.data / text take one; every readXml awaited.
- Book.show: "book: chapter N timed - XHTML <size> (<deflated>) read A
  ms, inflated B, text C, N blocks D; SMIL ... read, inflated, text, N
  clips E; the thread given back N times" - Next 2's "timed in parts",
  for every chapter.
- Checked here on a made-up book like A Christmas Carol (one chapter,
  659 paragraphs, 29,655 word clips: XHTML 1.4 MB, SMIL 3.6 MB): the
  same text, blocks and clips as the old code; no stretch over 45 ms
  without the thread given back (with and without a JIT).
- TO SEE: A Christmas Carol (Public) opened - no crash; THE TIMED LINE
  (how long each step takes on the stick - the next work goes where the
  time is); then its sound (zip 43's test); Project Hail Mary's 5311-
  clip chapter's timed line (4.2 s before).

- 20:31 ZIP 44'S RUN (0.0.44, the owner: "Slow start"): NO CRASH. PUBLIC'S
  SOUND PLAYS - the stick's player takes the Worker's https address (A
  Christmas Carol "loadedmetadata ... the player plays at 28.14 s"; A
  Scandal in Bohemia the same); places kept (reopened at eu-w326, then
  eu-w416). THE TIMED LINE (A Christmas Carol, chapter 2 - one chapter
  of 689 blocks, 26011 word clips; ~15 s, the same at every open):
  XHTML 883 KB (152 deflated): read 195 ms, inflated 573, text 760,
  blocks 2317; SMIL 4232 KB (248 deflated): read 139, inflated 887,
  TEXT 3818, CLIPS 5876; the thread given back 330 times. A Scandal in
  Bohemia (8530 clips): ~5.8 s. The time is the SMIL's text and parse.

## Zip 45 (on top of zip 44): the SMIL read from its bytes
NO PACKAGE CHANGE. Files: src/Epub.ts, src/Book.ts, src/Version.ts (45),
CLAUDE.md.
- Epub.overlayClipsFromBytes: the same rules as overlayClips (a <par>'s
  <text src="...#id"> and its <audio src clipBegin clipEnd>; tags in any
  case, any prefix) but on the BYTES: no text of the whole file, no
  general XML parse - tags found with the bytes' indexOf, only par /
  text / audio looked into, only src / clipBegin / clipEnd made into
  strings (UTF-8 and entities as before); comments, <!...>, <?...?>
  passed over; a UTF-16 SMIL read the old way. In slices.
- Book.show uses it: the timed line now "SMIL ... read, inflated, N clips
  from the bytes".
- Checked here: the same clips as the old parser in 12 cases (prefixes,
  capitals, comments holding tags, entities, both quotes, spaces around
  "=", attribute order, UTF-8 ids, a text outside a par, a self-closing
  par, no "#", a DOCTYPE, two audios in a par, newlines in tags) and on
  a 4.3 MB SMIL of 40,000 clips. Without a JIT: 716 ms (text + parse) ->
  297 (from the bytes) - ~2.4 x; the stick's 9.7 s should be ~4.
  (A native-regex reader was tried: no faster - the per-clip work is
  what is left.)
- NEXT (its own zip): each chapter's blocks and clips KEPT on the stick
  (a JSON file in /cache, the 1 GiB rule) - a reopen without parsing.
- TO SEE: A Christmas Carol's timed line - "clips from the bytes" ms.

- RUN (2026-12-01 20:37, 0.0.45): A Christmas Carol chapter 2, twice,
  11.05 s and 11.4 s: XHTML read 135, inflated 610, text 751, blocks
  2423; SMIL read 156, inflated 872, 26011 clips from the bytes 5205
  (was 9.7 s: text 3818 + parse 5876); ~0.9 s after (sentences, ids).
  A Scandal in Bohemia chapter 3: 4.25 s (8530 clips 1996). Sound plays.

## Zip 46 (on top of zip 45): the SMIL the quick way
NO PACKAGE CHANGE. Files: src/Epub.ts, src/Book.ts, src/Version.ts (46),
CLAUDE.md.
- Epub.quickClips, tried first by overlayClipsFromBytes: the bytes made
  a string natively (String.fromCharCode.apply, 8 KB at a time), then
  ONE regular expression per clip for the plain shape - <par ...>
  <text src="...#id"/> <audio src="..." clipBegin="..." clipEnd="..."/>
  </par>, double quotes, no prefix, spaces only between - the engine's
  own loop doing the scanning the byte reader did in the reader's code.
  (Zip 45's "native regex: no faster" was a regex per TAG; this is one
  per PAR.)
- Null - and zip 45's byte reader reads it, unchanged - whenever the two
  could differ: a byte over 0x7F (a UTF-8 BOM passed over first), "&",
  "<!--", "<![", "<?" after the first, a DOCTYPE with a subset, a
  prefixed tag, or an <audio> (any case) the expression did not take
  (counted with /<audio\b/gi).
- Epub.lastClipsWay: 'quick' | 'bytes' | 'text'; the timed line now
  "N clips (quick) ms".
- Checked here: 24 cases (both ways chosen) and 20,000 random mixes of
  plain and odd pars - the same clips as zip 45's reader every time
  (8447 of them the quick way); Carol-like 26,011-clip SMILs (seconds
  and clock forms) the same. Without a JIT: ~250 ms -> ~95 (~2.7 x);
  the stick's 5.2 s should be ~2.
- STILL ~4 s of XHTML (inflate 0.6, text 0.75, blocks 2.4) and ~0.9 s
  after. NEXT, own zips: each chapter's blocks and clips KEPT on the
  stick (JSON in /cache, the 1 GiB rule) - a reopen without parsing;
  then the page shown before the clips are read.
- TO SEE: Carol's timed line - "26011 clips (quick) ... ms".

Last number used: 46
