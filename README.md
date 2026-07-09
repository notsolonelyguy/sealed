# Sealed

Everyone answers blind, then all at once.

Ask a group anything and get the honest version. Each person answers
without seeing anyone else's, sends back a short sealed code, and you paste
the codes in to reveal every answer at the same moment, in a shuffled
order. No first answer to anchor on, no loudest voice to win the room.

**Live:** https://notsolonelyguy.github.io/sealed/

## Why

The first answer in any group chat sets the anchor, and the fifth person
just agrees with the room. Planning poker solved this for sprint estimates
twenty years ago by making everyone reveal at once, and then nobody applied
it to anything else. Sealed applies it to everything else: which logo, hire
or pass, are we actually ready to ship, Goa or Gokarna.

## How

Three files, zero dependencies, zero backend. The question rides in the URL
hash. Each answer becomes a short base64 code the answerer sends back over
whatever chat you already use. The reveal happens entirely in your browser.

Because there's no server, there's nothing to spin up and nothing to leak.
The trade: the codes are hidden, not encrypted, so Sealed runs on the same
light trust a sealed ballot does. Right for a team or a family, wrong for
state secrets. That caveat is stated in the app, in plain words.

## Run it

Open `index.html`, or serve the folder with any static server.

Part of an open lab of behaviour experiments by
[Sohum Dhar](https://notsolonelyguy.github.io/personal-website/).

MIT.
