# Puzzle Cube

A 3×3 puzzle cube to turn on the page. It can also show how to solve it, or how to solve your own, one turn at a time: a quick way, or the beginner's way with the reasons, so you can learn to do it yourself.

1. Go here: https://bracketdash.github.io/puzzle-cube/
2. Tap **Scramble**, then drag a sticker to turn its side, use the buttons, or press the letters (with Shift for the other way). Drag beside the cube to look around the back. Turn off **Show hints** to solve it on your own.
3. Got a cube of your own? Hold your cube with the white middle on top and the green middle toward you, and tap **Enter colors**. Pick a color, then tap everywhere it goes. The picture is the cube unfolded. If something can't be right, it says what and where.
4. Tap **Solve this cube**. The blue button makes the next turn, and the line under the cube says it in words. Copy it on yours. **Back** takes a turn back, and tapping a move in the list goes straight to it.
5. **Quick** is about 20 moves. **Beginner's way** goes in stages (white cross, white corners, middle layer, and so on) and says what each part is for. You hold the cube with yellow on top for that one.
6. Tap **Auto** to have it make the turns by itself. The arrow at the top right makes it go faster. Turn on **Auto scrambles another** and it keeps going.

With a keyboard, the arrow keys move around the unfolded cube, and W, R, G, Y, O and B put in a color. Your cube is saved in your browser.

## How it works

The quick way is Herbert Kociemba's two-phase method. It first gets the cube to where turns of the top and bottom, and half turns of the other sides, are enough to finish, then finishes with only those. Tables made when the page opens say how far off each part is, so it only looks where the answer could still be short. It keeps looking for a shorter one for a fifth of a second. No cube needs more than 20 moves, and this usually finds 19 to 22, so it's short but not always the shortest.

The beginner's way is the layer-by-layer method most people learn. It picks the piece that takes the fewest moves next, and takes about 120 moves in all.

Every set of stickers is checked before it's solved: nine of each color, every piece a real one and used once, and then whether turning could ever get there. A cube that was taken apart and put back together wrong can't be solved, and it says which kind of wrong.

It expects the usual colors: white across from yellow, red across from orange, green across from blue.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the Auto button, the help window and the light / dark / system switch. Its utils plugin saves the cube and moves around it with the arrow keys. Both load from jsDelivr, and the switch for how fast it turns comes from [Hatchlings](https://github.com/bracketdash/hatchlings). The rest of the folder is the page, `app.js` (the page's code), `cube.js` (the cube and both ways to solve it) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm test` (there's nothing to install). `tests/cube.test.js` checks the turns against numbers known for real cubes, the messages about wrong colors, and both ways to solve it on random cubes. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one.
