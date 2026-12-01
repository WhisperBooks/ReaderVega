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

- 08:28 THE OWNER'S RUN OF ZIP 02 (0.0.2): AsyncStorage works (the
  token kept between runs); 1 /info by http works; 2 PAIRED (BookManager
  showed the code, typed with Up / Down - slow but fine); the nested Text
  works (the lit word moves); keys arrive as "down" / "select", action 0
  at the press and 1 at the release; Back kept. Public by https:
  library.json 200 in 181 ms, Range 0-0 = 206 with "bytes
  0-0/27390464" in 119 ms, the ZIP directory (18 entries) by https
  ranges in 155 ms - XHR arraybuffer and ranges WORK. THE SOUND by http
  /slice DID NOT PLAY: the player made, no event, 0 timeupdates,
  "Pipeline is not ready yet" (W3CMEDIA) at playbackRate; Amazon's
  "Binder: Unable connect to 'com.amazon.audio.system'. Missing the
  permissions" at every key. Only 8 buttons fitted; the screen's log
  (8 lines, large) scrolled away under the 5 s lines.

## Zip 03 (on top of zip 02): http or https for the sound, a log that can be read
manifest.toml changed (a reinstall). Files: src/App.tsx,
src/ProbeConfig.ts, src/Version.ts (3), manifest.toml, CLAUDE.md.
- manifest: wants com.amazon.audio.system (the service the log said the
  app had no permission for).
- 10 plays https://public.libunum.com/test.m4a (PROBE_HTTPS_AUDIO - the
  owner puts any .m4a there): http vs https told apart.
- The player's events: also loadstart, durationchange, loadeddata,
  canplaythrough, suspend, abort, emptied; the 5 s line adds readyState
  and error.code and comes only when something changed.
- The screen: smaller buttons (all ten fit), the log 44 lines of 14 pt,
  the newest at the foot.
- TO SEE: 4 (http /slice) and 10 (https) - "loadstart", "loadedmetadata
  ... duration", "playing", timeupdates, or "ERROR code N"; then 6 / 7 /
  8 on the one that plays (the speed line ~1.25?); whether the
  audio.system lines are gone from the Mac's log.

- 08:48 THE OWNER'S RUN OF ZIP 03 (0.0.3), the stick's log followed
  live: /info 8 ms, paired true; a 523.9 MB book (its .m4b stored at
  2561868, 521.5 MB): the ZIP's 80 entries by /book in 26 ms; the
  player initialized in 48 ms, src = /slice, "loadstart", "waiting" -
  then Amazon's MEDIA_PLAYERV2: "isUriSchemeSecure HTTP URI detected,
  checking cleartext policy for host" / "MEDIA_UTILS: Cleartext check:
  no cleartext policy configured, blocking HTTP" / "Invalid or insecure
  URI scheme" - THE PLAYER BLOCKS http UNLESS THE MANIFEST HAS A
  CLEARTEXT POLICY (XHR is not blocked). No error event reached the
  app (readyState 0, error -). Also: "Legacy AsyncStorage is on a
  deprecation path. Please migrate to @amzn/react-native-async-storage__async-storage"
  (react-native-kepler's AsyncStorage - to move later);
  test.m4a is not in the bucket yet.

## Zip 04 (on top of zip 03): the cleartext policy
manifest.toml changed (a reinstall). Files: manifest.toml,
src/Version.ts (4), src/App.tsx (the first log line), CLAUDE.md.
- manifest: `[network-traffic-policy.cleartext] allowed-domains =
  ["*"]` (Amazon's "Build Web Apps with WebView" page, 2.0: with no
  such section all http is blocked; its example for "allow all"). A
  top-level table at the end of manifest.toml. Whether an IP address
  can be listed instead of "*" is not in Amazon's page - "*" until it
  plays, narrowing later (a third party's forum post, Oct 2026: "*"
  did NOT help VideoPlayer on http there - on an older OS's player,
  whose log line differed from ours).
- TO SEE: 1, 3, 4 with the log followed - "Cleartext check" now
  allowing, "loadedmetadata ... duration", "playing", timeupdates; then
  6 (seek), 7 (1.25), 8 (pause).

- 08:58 - 09:17 THE OWNER'S RUNS OF ZIP 04 (0.0.4) - THE PROBES ANSWERED:
  - http /slice PLAYS: "Cleartext check: host is permitted by allowed
    list"; src set -> "playing" in ~0.6 s (Foundation, a 489 MB book, its
    .m4b by /slice, duration 32206 s read from it); qtdemux on
    BookManager's ranges. timeupdate every 250 ms; the measured speed
    1.00.
  - SEEK works (currentTime +30: 80 - 200 ms; the voice jumped ahead -
    the owner 09:16). Amazon's GstPipelineImpl line "Successful to
    <the old time> (Requested: <the new>)" is wrong: the player's
    currentTime and the sound are right - trust currentTime.
  - SPEED works, against Amazon's README ("playbackRate not supported"):
    1.25 taken at once ("instant-rate-change"), measured 1.24 - 1.25,
    the voice natural (SoundTouch - the owner 09:15).
  - PAUSE works. PLAYING IN THE BACKGROUND (Home) goes on.
  - THE SCREEN SAVER: ~3:45 after the last key while PAUSED (owner
    09:17); while PLAYING - being timed.
  - THE PAIRING IS LOST AT A RESTART: the reader id and the token in
    react-native-kepler's AsyncStorage ("Legacy ... deprecation path",
    "Application data root path is not set") did not survive the app
    being started again (09:17 "Needs another pair") - zip 05 moves to
    Amazon's AsyncStorage library.

## Zip 05 (on top of zip 04): the reader starts - address, pairing, library, sound
package.json CHANGED BY COMMAND (not in the zip), then a build:

    npm install "@react-native-async-storage/async-storage@npm:@amazon-devices/react-native-async-storage__async-storage@~2.1.0"

(Amazon's react-native-async-storage page, RN 0.83 - it also lists an
"overrides" entry of the same; added if npm warns.) The probes and the
template's leftovers deleted by the owner: src/ProbeConfig.ts,
src/components, src/data, src/assets, test. Files: src/App.tsx (the
probes replaced), src/Storage.ts (new), src/Settings.ts (new),
src/LinkWatcher.ts (new), src/Sound.ts (new), src/Link.ts (Storage),
src/Version.ts (5), CLAUDE.md.
- Storage.ts: every kept value through Amazon's AsyncStorage
  (@react-native-async-storage/async-storage). The first log lines say
  "storage: reader id KEPT from before" or "made new" - the test.
- Settings.ts: BookManager's typed address ("managerHost"), cleanHost.
- LinkWatcher.ts: GET /info every 2 s on the typed address (the ten
  ports until one answers; three misses = gone, the port forgotten),
  the token kept for its name, /books every 20 s while paired.
- Sound.ts: one AudioPlayer: play(url, rate), toggle, skip(+-s),
  setRate, stop; its state (time, duration, playing, rate) to the screen.
- App.tsx: the header (epubunum, BookManager's state); no address yet =
  the address panel (a TextInput - Vega's keyboard, untried); pairing
  (6a, the code by Up / Down / Left / Right as in zip 02); the library =
  BookManager's books (FlatList, focusable rows); a book chosen = its
  ZIP directory, its audio by /slice; the player box (Pause / Play, Back
  30 s, On 30 s, Speed 0.75 - 1.5); the remote's Play/Pause and skip
  keys anywhere; Back never leaves the app (closes a panel); the log's
  last 8 lines at the foot.
- TO SEE: the address typed with Vega's keyboard (does a TextInput open
  it?); paired once, then the app STOPPED and started again - "KEPT from
  before" and paired without a code; the library's rows by the remote; a
  book plays, the buttons and the remote's keys work.

- 09:18 - 09:40 THE SCREEN SAVER (zip 04's build, the owner timing):
  PLAYING keeps it away (11 minutes, none); PAUSED it comes at 5:00
  after the last key (09:29:32 pause -> 09:34:32; woken 09:35:26 ->
  09:40:26). So: no keep-awake needed while the sound plays; paused, the
  saver may come (as Fire TV's own players).
- 09:45 ZIP 05's RUN: "No keyboard" - the TextInput opened none.

## Zip 06 (on top of zip 05): the on-screen keyboard
manifest.toml changed (a reinstall). Files: manifest.toml, src/App.tsx,
src/Version.ts (6), CLAUDE.md.
- manifest: wants com.amazon.inputmethod.service (Amazon's "On-Screen
  Keyboard Not Available" / "Enable a Virtual Keyboard" pages: without
  it a TextInput opens no keyboard).
- App.tsx: the address TextInput gives the keyboard a title
  (auxOptions "title:BookManager's address" - Vega's TextInput prop).
- TO SEE: OK on the address box opens Vega's keyboard; the address
  typed, OK - BookManager found; then zip 05's TO SEE (pairing kept
  across a restart).

- 09:52 ZIP 06's RUN: the keyboard opened, the address typed,
  BookManager found, paired, a book played. 09:56: the app stopped
  (`vega device terminate-app --appName com.epubunum.reader.main`; in
  the stick's shell `vlcm terminate-app --pkg-id com.epubunum.reader`)
  and started again - no address asked, no pairing: Amazon's
  AsyncStorage keeps them. The owner: Vega is STREAM ONLY, as tvOS.

## Zip 07 (on top of zip 06): the book's page - the words lit
NO PACKAGE CHANGE. Files: src/Inflate.ts (new), src/Xml.ts (new),
src/Epub.ts (new), src/Book.ts (new), src/Page.tsx (new), src/Sound.ts,
src/App.tsx, src/Version.ts (7), README.md, CLAUDE.md.
- Inflate.ts: raw DEFLATE, our own (tested here against zlib, every
  level, 0 B - 300 KB, random bytes). Xml.ts: a lenient tokenizer
  (comments, CDATA, PIs, DOCTYPE passed; XML's and HTML's named
  entities; an unknown one kept as written).
- Epub.ts (ReaderTVOS's ZipArchive + EpubPackage + XHTMLText +
  MediaOverlay): EpubArchive reads an entry with ONE /book range (its
  local header + 1 KiB + its data); container.xml, the OPF (title,
  author, the unique dc:identifier, the spine's XHTML with their
  overlays); rights.xml or a non-font encryption refused; a chapter's
  XHTML as blocks of segments with their ids; the SMIL's clips.
- Book.ts (ReaderTVOS's BookModel, without places / settings yet): the
  first chapter with an overlay shown; Play from the lit word or the
  cursor's block; the clip lit from the sound's time (straight through
  one file, a seek only for another file or backwards); a chapter's end
  = the next read while the sound plays on; Up / Down a block (playing:
  from there), Left / Right a sentence, chapters by Rewind / Fast
  forward.
- Sound.ts: playFrom(url, at, rate) - the file loaded = a seek, else a
  new player sought at its loadedmetadata; "settled" false until
  currentTime is where it was asked (or 8 s), so a stale time lights
  nothing.
- Page.tsx: the dark page (ReaderTVOS's colours), a FlatList of
  memoized blocks (only the blocks the highlight enters or leaves drawn
  again), scrolled by scrollToIndex, nothing focusable on it.
- App.tsx: a book chosen opens its page; Back closes it (the sound
  stops); OK and Play/Pause play / pause (OK ignored 0.6 s after the
  page opens - the press that chose the book); a held key is one press
  except Up / Down; the library's player box gone (Speed kept there).
- TO SEE: "book: ..." lines (entries, chapters with overlays, ms) and
  "chapter N - blocks, clips (found in the text)"; the page drawn; OK
  plays from the cursor's block and the word lit follows the voice;
  the page scrolls with it; Up / Down, Left / Right, Rewind / Fast
  forward; the next chapter carried on; Back to the library. Whether
  the remote's keys still reach the app with nothing focusable on the
  page; whether Up / Down repeat when held; scrolling speed in a long
  chapter.

- 10:36 - 10:40 ZIP 07's RUN: the page drawn, the sound played - NO
  HIGHLIGHT AT ALL (nor the cursor's bar). The stick's remote has no
  Rewind / Fast forward (the Ember's to be checked).

## Zip 08 (on top of zip 07): the highlight drawn
NO PACKAGE CHANGE. Files: src/Page.tsx, src/Version.ts (8), CLAUDE.md.
- The cause (found in the code, the log not needed): FlatList draws its
  rows again only when `data` changes - the blocks stay the same while
  the lit word moves, so no row was ever drawn again. `extraData` = the
  lit block, the lit id, the cursor, playing: a change draws the rows
  again (each a memoized BlockView - only those whose props change).
- The page's key line: Rewind / Fast forward left out (the keys still
  work on a remote that has them); Left / Right past a chapter's ends
  go to the next / the one before.
- TO SEE: zip 07's TO SEE - the word lit following the voice, the
  cursor's bar when paused, Up / Down, Left / Right.

- 10:55 ZIP 08's RUN (0.0.8), the log read: "Foundation" - 129
  entries, 60 chapters (53 with overlays), 202 ms; chapter 5 - 2 blocks,
  4 clips (4 found), 50 ms; played from clip 1 (9.63 s, the file's
  first seek); at its end chapter 6 read while the sound played on (24
  blocks, 971 clips, all found, 794 ms) - "read on without a seek". The
  page FOLLOWS the words (it scrolls with them) but NOTHING IS LIT: the
  lit id reaches the blocks, the nested span's style shows nothing.

## Zip 09 (on top of zip 08): the lit word drawn as the probe drew it
NO PACKAGE CHANGE. Files: src/Page.tsx, src/Version.ts (9), CLAUDE.md.
- The lit span: gold (#FFD700) behind black text - zip 02's probe's
  style, seen on the stick - instead of a dark amber background alone.
  If the background of a nested span is not drawn on Vega, the black
  text alone will show it is the lit one.
- Rule added: no build / install / launch commands with a delivery.
- TO SEE: the word lit following the voice; whether the gold background
  shows, or only the text's colour.

- 11:04 THE REMOTES (owner): Vega's remote has no Rewind / Fast forward
  (the Android sticks' and the Ember's have them) - nothing may depend
  on them; they stay as extras.
- 11:07 ZIP 09's RUN: the lit word FOLLOWS the voice, drawn as BLACK
  text on the dark page, no gold behind it: VEGA DRAWS A NESTED Text
  SPAN'S COLOUR BUT NOT ITS backgroundColor (zip 02's probe was the
  same - only its colour changed).

## Zip 10 (on top of zip 09): the lit word as gold text
NO PACKAGE CHANGE. Files: src/Page.tsx, src/Version.ts (10), CLAUDE.md.
- The lit span: color gold (#FFD700) + textDecorationLine underline
  (whether Vega draws a nested span's underline: to see). Neither
  changes the word's width - no line reflows as the highlight moves. A
  true background behind the word would need its place measured
  (onTextLayout's lines) and a box drawn under the text - later, if
  wanted.
- TO SEE: the gold word following the voice; underlined or not.

- 11:11 ZIP 10's RUN: the gold word reads better; NO underline (the
  other readers have none); the owner wants the sentence's blue
  background as the other readers.

## Zip 11 (on top of zip 10): the sentence's blue, the word's amber
NO PACKAGE CHANGE. Files: src/Page.tsx, src/Book.ts, src/Version.ts
(11), CLAUDE.md.
- A block is drawn as its WORDS, each a top-level Text in a wrapping
  row (flexDirection row, flexWrap wrap) - a top-level Text's
  backgroundColor should be drawn where a nested span's is not. A word
  = its parts (the word's span, a comma after it) with the space after
  it; a br = a full-width line break. Made once per block (WeakMap).
- Book.ts: litUnit = the ids of the lit clip's sentence (the sentences
  Left / Right use). Colours as the other readers' dark mode: the
  sentence on DARK_UNIT_HIGHLIGHT #2A3850, the word on DARK_HIGHLIGHT
  #6B5310 - and the word's text gold, in case the backgrounds are not
  drawn either. A note's shade moved to its block's View.
- TO SEE: the blue sentence and the amber word following the voice;
  the lines wrapping as before (a comma never alone at a line's start);
  scrolling and memory in a long chapter (more views per block).

- 11:14 ZIP 11's RUN: "sometimes the line-height goes 2x or even more".

## Zip 12 (on top of zip 11): every word one line tall
NO PACKAGE CHANGE. Files: src/Page.tsx, src/Version.ts (12), CLAUDE.md.
- The likely causes, from the code (no log can show a layout): a br's
  "\n" joined into a segment's text (chapterBlocks joins neighbours with
  the same ids) went INSIDE a word's Text - that word two lines tall,
  its whole row with it; and a word Text could wrap inside itself.
  Now: every "\n" is a line break of its own, never in a word; words
  split on plain spaces only (a no-break space keeps "Chapter One"
  together); each word's Text has numberOfLines={1}.
- TO SEE: the lines evenly spaced; where it still happens, what the
  text there is (a poem's lines, a heading, a quote).

- 11:15 - 11:23 ZIP 12's RUN, a screenshot (`vega exec vda shell
  gwsi-tool-screenshooter /tmp/page.png`, `vega exec vda pull
  /tmp/page.png` - Amazon's VDA tools page; it lands in the current
  folder): THE BLUE SENTENCE AND THE AMBER WORD ARE DRAWN (top-level
  Text backgrounds work), the lines even. But: much wasted space (the
  app's header, the 8-line log and the key line take ~45% of the
  screen); the page scrolls by BLOCKS, so in a paragraph taller than
  the screen the lit word runs off the bottom until the next block.

## Zip 13 (on top of zip 12): the page fills the screen, scrolled by the lit word's line
NO PACKAGE CHANGE. Files: src/Page.tsx, src/App.tsx, src/Version.ts
(13), CLAUDE.md.
- In a book the app's header and its log are not shown (the log still
  goes to loggingctl); the page has the whole screen (72 px sides), the
  title line smaller, the key line one line of 14 pt.
- Every word's Text reports its line (onLayout y in its block) by its
  ids; while a word is lit, the page scrolls (scrollToIndex of its
  block, viewOffset = 35 % of the height - the word's y) only when the
  lit word's line changes - one smooth scroll a line. No word lit (moving
  by Up / Down): the cursor's block 20 % down. The list's foot is 70 %
  of the height, so the last lines can come up to the reading line.
- TO SEE: the lit line staying about a third down the screen through a
  long paragraph; the scroll a line at a time; no jumps when a chapter
  carries on.

- 11:27 - 11:31 THE HOME SCREEN: no Top Shelf on Vega for a book app
  (noted above, under what Amazon's pages say); the Android TV shelf is
  Epubunum's Next 2 (EpubUnum zip 540, made at the owner's word while
  the work is here).
- 11:33 - 11:35 ZIP 13's RUN (0.0.13): "getting better"; the library
  screen wastes space too (to be replaced by the Apple TV's library);
  THE AMBER COVERS THE PUNCTUATION AFTER THE WORD (and its space) - the
  other readers light the word only.

## Zip 14 (on top of zip 13): the word lit without its punctuation
NO PACKAGE CHANGE. Files: src/Page.tsx, src/Version.ts (14), CLAUDE.md
(also the home-screen note above).
- A word's Text holds the word's span AND the comma / full stop after it
  and the space (so a line never starts with a comma) - its background
  covered them all. Now only the LIT word is drawn differently: a row
  View (the sentence's blue behind it) of top-level Texts - the lit
  part's text (its spaces split off) on amber, the punctuation and the
  space plain. Every other word stays one Text.
- TO SEE: the amber on the word alone; the blue sentence unchanged; no
  shift of the line as the lit word moves (the row and the Text should
  measure the same).

- 11:42 ZIP 14's RUN: "looking good now" - the word alone in amber, the
  sentence in blue, the page following. THE FIRST MILESTONE REACHED.
  11:43 the owner agreed: places and the page's menu next, then the
  library as the Apple TV's.

## Zip 15 (on top of zip 14): a book reopens where it was left
NO PACKAGE CHANGE. Files: src/Book.ts, src/Version.ts (15), CLAUDE.md.
- Places as ReaderTVOS's: AsyncStorage "places" = a JSON object, the
  book's identity (dc:identifier + '|' + title - the other readers'
  rule; the file's name when it has neither) -> {chapter, id}. The id =
  the text lit, else the first clip on the cursor's block, else that
  block's first id. Kept at most every 2 s while reading, and at once at
  a pause, an Up / Down while paused, a chapter shown and a close.
- An open with a place: "book: its place kept - chapter N, at <id>";
  that chapter shown with the word lit (paused) - OK plays from it.
- Simulated here (a made-up book, a stand-in player and storage):
  paused at w12, closed, opened again - w12 lit, play from 4.80 s.
- TO SEE: a book read a while, Back, opened again (and after the app is
  stopped and started) - the same word lit, OK goes on from there; a
  book never opened starts at its first chapter with an overlay.

- 12:04 - 12:07 ZIP 15's RUN (the log ~/Downloads/Vega.log): PLACES
  WORK - Back and opened again: "its place kept - chapter 6, at
  eu-w14", then eu-w31; the app restarted (0.0.15): at eu-w64; each
  time played on from that word. Times: the book's directory + package
  ~1.4 s, chapter 6 read ~1.8 s (971 clips), OK -> the voice ~1.1 s (a
  new player each time). The owner's `vlog` script (his, not in this
  repository): the log in a process group of its own, Ctrl+C stops it
  with SIGTERM - no KeyboardInterrupt tracebacks from vega's Python
  wrapper.
- 12:19 the owner: "some twirly thing so the user doesn't think it's
  died".

## Zip 16 (on top of zip 15): a spinner while waiting
NO PACKAGE CHANGE. Files: src/Page.tsx, src/App.tsx, src/Version.ts
(16), CLAUDE.md.
- React Native's ActivityIndicator (gold, large) in a dark box in the
  page's middle, with what it waits for: the book's busy text
  ("Opening...", "Reading chapter N...") or "Starting the sound..." -
  from Play until the player plays, its seek settled and its time past
  0. Shown only after 0.4 s of waiting (no flash at a seek in the file
  playing). App.tsx follows the sound for that one boolean.
- TO SEE: the spinner while a book opens, while a chapter is read and
  between OK and the voice; none at a sentence move. Whether Vega's
  ActivityIndicator spins at all (not tried before).
- NEXT: the player loaded when the book opens (OK then plays at once),
  the page's menu (contents, speed), the chapter's read timed in parts.

- 12:21 the owner: the spinner stays useful once things are faster.

## Zip 17 (on top of zip 16): the player loaded at the open - Play at once
NO PACKAGE CHANGE. Files: src/Sound.ts, src/Book.ts, src/Version.ts
(17), CLAUDE.md.
- Sound.prepare(url, at, rate): a new player, initialize(), autoplay
  false, src set, NOT played; at its loadedmetadata sought to `at`
  ("sound: prepared at N s", then "sound: to N s"). playFrom on the same
  address then waits for the load if it is still going, seeks (or leaves
  the seek pending until the metadata comes) and plays - no new player.
- Book: when a chapter is shown and nothing plays (an open, a chapter
  changed while paused), the player is prepared at the clip Play will
  start from (the kept word, else the cursor's block's first clip) -
  only when its file is not the one loaded.
- Simulated here: opened at a kept place (w12) - one player, paused at
  4.80 s; Play - the same player, played on from w12.
- TO SEE: "sound: prepared at ...", "to ...", "loadedmetadata" soon
  after a book opens (without playing - NOT KNOWN: whether Vega's player
  loads its metadata before play(); if not, Play does it as before); OK
  -> the voice in well under a second, the spinner seldom.

- 12:24 - 12:25 the owner: "Reading chapter 6..." not enlightening - the
  dots read as a line cut off (a smaller font would show the rest).

## Zip 18 (on top of zip 17): the waiting texts without dots
NO PACKAGE CHANGE. Files: src/Book.ts, src/Page.tsx, src/Version.ts
(18), CLAUDE.md.
- "Opening <the book's name>", "Reading chapter N of M", "Starting the
  sound" - no "..." (it looked like text cut off).
- TO SEE: the spinner's line in full.

- 12:26 the owner: "6 of 60 is actually chapter 1" - the number was the
  spine document's (cover, title page, contents ... before it), never the
  book's chapter; the page's header ("Chapter 6 of 60") the same.

## Zip 19 (on top of zip 18): the chapter's name from the book's contents
NO PACKAGE CHANGE. Files: src/Epub.ts, src/Book.ts, src/Page.tsx,
src/Version.ts (19), CLAUDE.md.
- Epub.ts: the package's nav document (properties "nav") and NCX (the
  spine's toc, else the NCX media type); readContents = ReaderTVOS's
  BookContents - EPUB 3's nav of epub:type toc (its a elements, the
  depth by the ol around them; landmarks and other navs passed over),
  else EPUB 2's NCX (navPoint labels and content src). Tested here on a
  made-up book: nav read, landmarks left out; the NCX when no nav.
- Book.ts: the contents placed in the spine documents (state.contents -
  for the page's menu next); a document's name = its first entry, else
  the last entry before it (a chapter in several documents); none = ''.
  "book: N in the contents (M read)" at an open.
- The header shows the chapter's name (no number); the spinner "Reading
  <name>", else "Reading the book".
- TO SEE: the header and the spinner naming the chapter as the book's
  contents do; the contents line in the log.

- 12:29 - 12:32 ZIP 19's RUN (0.0.19), six books opened in turn:
  "this causes problems with chapterless books". The log: contents read
  in every book (60, 37, 37, 121, 91, 38 entries); ZIP 17's PREPARE
  WORKS - "prepared at N s", "to N s", "loadedmetadata" 1 - 2.5 s after
  each open, without play. Project Hail Mary's chapter 7 = ONE file of
  252 blocks / 5311 clips, read in 4.2 s. The problem (from the code,
  not said in the log): a book whose chapters share one file (its
  contents point at #fragments in it) kept the file's FIRST name in the
  header however far the reading went.

## Zip 20 (on top of zip 19): the chapter's name follows the reading in one file
NO PACKAGE CHANGE. Files: src/Book.ts, src/Version.ts (20), CLAUDE.md.
- When a chapter is shown, its contents entries are placed at the block
  each starts at (fragment -> block; no fragment = block 0); the name
  shown = the last entry starting at or before the cursor's block, else
  the last entry before the file. Worked out again whenever the cursor
  moves (a lit word moves it) - a state change only when the name does.
- Tested here: a made-up one-file book with "Start", "Chapter 1",
  "Chapter 2" - Down through its blocks: Start, Chapter 1 x3, Chapter 2.
- TO SEE: the header's name changing as the reading passes a chapter in
  a one-file book. STILL SLOW: a 5311-clip file read in 4.2 s - to be
  timed in parts (inflate, XML, blocks, clips) next.

- 12:51 - 12:55 the owner sent Death's End's EPUB (copyrighted: looked
  at here for its structure only, nothing kept or quoted; it is NOT the
  read-along copy - no audio, no overlays). 68 files, the NCX's 91
  entries all found in them. The owner: no title on the spinner; the
  text before the first narrated chapter (title, epigraph ...) can never
  be reached - the Apple TV the same.

## Zip 21 (on top of zip 20): every page reachable; Play on a page without a voice
NO PACKAGE CHANGE. Files: src/Book.ts, src/Version.ts (21), CLAUDE.md.
- Up at a chapter's first block = the file before, shown at its LAST
  block; Down at its last block = the next file, at its start (playing,
  the sound goes on there as with a chapter change). Before, Up / Down
  stopped at a file's ends and only Left at the very first sentence
  reached the files before - none would find the title page.
- Play on a file with no media overlay = the next file that has one,
  from its start ("sound: chapter N has no media overlay - playing from
  chapter M"); before: "nothing to play".
- The spinner: "Reading <the chapter's name>", else "Reading <the
  book's title>" (never nameless).
- Simulated here (a made-up book: a title page, then two narrated
  files): opened at file 2; Up = file 1 at its last block; Play there =
  file 2 played from its first word; Down past file 2's end = file 3.
- TO SEE: Up from the first narrated page of Death's End to its title
  pages; Play there; Down back.
- THE APPLE TV has the same gap (owner 12:55): ReaderTVOS's move() and
  sentence() as zip 20's here - to be told to ReaderTVOS's next session
  (Owed to Epubunum: noted there at the end of the Vega work).

- 13:00 the owner: "every page reachable" to go in Epubunum too -
  EpubUnum zip 541 (its Next 3). 13:01: "21 is good now - I can fully
  navigate. Next".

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

Last number used: 31
