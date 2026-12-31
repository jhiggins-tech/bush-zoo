# Bush zoo

A painted Australian bush zoo for the TV. The kids answer questions together, and every round of five changes the zoo. First the animals arrive, one at a time, and each opens its own category. Then their homes grow: 26 upgrades in all, from bare ground to a full zoo with babies, visitors and a grand gate. There are no points and no wrong answers.

It is a plain static site. There is no server and nothing to build. Questions, pictures, sounds and progress stay in the browser on the computer it runs on.

## Playing

1. Set the TV up as an extended display and open `host.html` in Chrome.
2. Press **Open the TV window**, drag that window to the TV, and press **Start the zoo** on it. That turns on sound and full screen.
3. Run everything from the host window. The big button (or the space bar) is always the next step: bring in an animal, show the categories, *Found it!*, next question, grow the zoo.

Both windows must be in the same browser and the same profile. Either can be closed or reloaded without losing anything.

| Page | For |
|---|---|
| `host.html` | The adult: pick categories, advance questions, pause or slow a reveal, undo |
| `tv.html` | The kids: the zoo, the categories and the questions |
| `builder.html` | Writing question sets |

## How a session runs

1. **Meet an animal.** The camera flies to an empty patch, the animal walks on with its name, its home is built, and its category opens. Each beat waits for the host, who has a cue card to read out. The order is kangaroo, koala, crocodile, lorikeet, wombat, echidna.
2. **A round.** The kids pick a category. Five questions are dealt from that category, ones never used first and then the ones used longest ago, so a category can hold as many questions as you like and never runs dry.
3. **The zoo changes.** Finishing the round brings the next animal, or an upgrade once all six are in.

A category with fewer than five questions has shorter rounds. A set can have up to six categories, one for each animal. Filling the zoo takes 25 rounds.

## The map view

The host can put the map on the TV at any time except while a new animal is arriving, from **Map view** on the host window: the whole map, a close look at any home that has been built, or **Auto scroll**, where the camera slowly wanders from place to place by itself. A round that is under way waits, and the big button carries on with it.

## Questions

A question is any mix of a few plain parts: text, a picture (which can start zoomed in and slowly pull back), a word whose letters arrive one by one, and a sound. `js/card.js` measures them and picks the arrangement that shows them largest, so there are no layouts to choose. For special typography, make it elsewhere and add it as a picture.

The builder saves as you type, in this browser. **Export JSON** makes a file to archive or move to another computer. The file is Jepoody's format (`schemaVersion` 4), so sets open in both. In that format `answer` is what is shown first and `question` is the reply. The zoo adds a few things that Jepoody ignores: `animal` on a category, `cues` for the host to read out, and more than one of picture, word and sound on a card (Jepoody shows one). Map reveals are not shown here.

## Running it on your own computer

The pages use modules, so they need to come from a web address rather than a double-clicked file:

    python3 -m http.server

Then open http://localhost:8000. Each address has its own storage, so move sets across with Export and Import.

## Where things are

- `js/state.js` what the windows share: the host owns it, `localStorage` keeps it, a `BroadcastChannel` carries it
- `js/sets.js` the question format, and storage in IndexedDB
- `js/card.js` the self-arranging card, used by the TV, the host and the builder
- `js/loudness.js` plays every sound clip equally loud, whoever recorded it
- `js/scene.js` and `zoo/` the painted zoo, drawn in one WebGL 2 canvas; `js/roam.js` is the path auto scroll follows
- `sets/starter.json` 120 questions to begin with, twenty for each animal

## Other people's work

- [lamejs](https://github.com/zhuker/lamejs) 1.2.1, LGPL-3.0, unmodified, in `vendor/`
- Chango and Nunito fonts, SIL Open Font License, in `fonts/`
