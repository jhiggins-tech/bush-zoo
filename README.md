# Bush zoo

A painted Australian bush zoo for the TV. The kids answer questions together, and every five answers unlock the next piece of the zoo: 26 upgrades, from bare ground to a full zoo with animals, babies, visitors and a grand gate. There are no points and no wrong answers.

It is a plain static site. There is no server and nothing to build. Questions, pictures, sounds and progress stay in the browser on the computer it runs on.

## Playing

1. Set the TV up as an extended display and open `host.html` in Chrome.
2. Press **Open the TV window**, drag that window to the TV, and press **Start the zoo** on it. That turns on sound and full screen.
3. Run everything from the host window. The big button (or the space bar) is always the next step: show the categories, *Found it!*, next question, unlock the zoo.

Both windows must be in the same browser and the same profile. Either can be closed or reloaded without losing anything.

| Page | For |
|---|---|
| `host.html` | The adult: pick categories, advance questions, pause or slow a reveal, undo |
| `tv.html` | The kids: the zoo, the categories and the questions |
| `builder.html` | Writing question sets |

## Questions

A question is any mix of a few plain parts: text, a picture (which can start zoomed in and slowly pull back), a word whose letters arrive one by one, and a sound. `js/card.js` measures them and picks the arrangement that shows them largest, so there are no layouts to choose. For special typography, make it elsewhere and add it as a picture.

The builder saves as you type, in this browser. **Export JSON** makes a file to archive or move to another computer. The file is Jepoody's format (`schemaVersion` 4), so sets open in both. In that format `answer` is what is shown first and `question` is the reply. The zoo adds two things that Jepoody ignores: `animal` on a category, and more than one of picture, word and sound on a card (Jepoody shows one). Map reveals are not shown here.

## Running it on your own computer

The pages use modules, so they need to come from a web address rather than a double-clicked file:

    python3 -m http.server

Then open http://localhost:8000. Each address has its own storage, so move sets across with Export and Import.

## Where things are

- `js/state.js` what the windows share: the host owns it, `localStorage` keeps it, a `BroadcastChannel` carries it
- `js/sets.js` the question format, and storage in IndexedDB
- `js/card.js` the self-arranging card, used by the TV, the host and the builder
- `js/scene.js` and `zoo/` the painted zoo, drawn in one WebGL 2 canvas
- `sets/starter.json` 25 questions to begin with

## Other people's work

- [lamejs](https://github.com/zhuker/lamejs) 1.2.1, LGPL-3.0, unmodified, in `vendor/`
- Chango and Nunito fonts, SIL Open Font License, in `fonts/`
