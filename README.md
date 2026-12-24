# Carve Open Mountain

A skiing and snowboarding game for the browser, set on the real slopes of Les Arcs. Nothing to install: open the page and play on a phone, tablet or computer.

- 166 km of real pistes, and everything in between
- 48 lifts to ride
- 14 races against four rivals
- A snow park with jumps, rails and a halfpipe
- 18 challenges, from riding the lifts to skiing 1,900 m down in one go
- Avalanches
- Ski with up to three friends: swap a five-letter code and you are on the same mountain, phone to phone, or through a public relay (encrypted) where a network won't allow that

## Controls

| | Phone | Keyboard | Controller |
|---|---|---|---|
| Steer | Drag anywhere on the left | Left and right arrows | Left stick |
| Tuck, or skate on the flat | Push up | Up | Right trigger |
| Brake | Pull down | Down | Left trigger |
| Jump, then steer to spin | Jump | Space | A |
| Look behind | Curved arrows | Q and E | Bumpers |
| Camera, map, use | On-screen buttons | C, M, Enter | Y, View, X |

## Building it

The game is `index.html`, `game.js` and `fonts/`. The code it is built from is in `source/`.

## Credits and licences

- Pistes, lifts, buildings and place names: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The map data inside the game is a database derived from OpenStreetMap and is available under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/) as `source/mountain.bin.gz`, with the script that made it in `source/tools/bake.py`.
- Heights: NASA Shuttle Radar Topography Mission.
- Forests: © ESA WorldCover project 2021, contains modified Copernicus Sentinel data, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [three.js](https://threejs.org) and [Trystero](https://github.com/dmotz/trystero), MIT licence. Barlow typeface, SIL Open Font License.

A game made for fun, with no link to the resort. Not for navigation or avalanche safety.
