# Carve Open Mountain

A skiing and snowboarding game for the browser, set on the real slopes of Les Arcs and La Plagne. Nothing to install: open the page and play on a phone, tablet or computer.

- Two whole mountains, 350 km of real pistes and 123 lifts, joined by the Vanoise Express as they are in life
- 28 races against four rivals, a cup, a new course every day, and a course maker for setting your friends one
- A 1.8 km zipline and the Olympic speed-skiing track, both where they really are, and the Olympic bob run at La Roche
- A big ski-jumping hill on each mountain
- Mass starts: thirty-two skiers at once
- A ski cross track on each mountain, with rollers, tables and banked bends
- An airbag to throw yourself at, and a pond to skim across
- Skis, snowboards, or a wooden sledge
- An avalanche run on each mountain: how far down can you get?
- A yeti, and a couple of hundred snowmen to ski through
- A snow park with jumps, rails, a halfpipe and a contest
- Jumps, speed traps and landing targets all over the mountain, 49 challenges, and 25 golden marmots to find
- Points are money: skis, boards, outfits, paragliders, a wingsuit, a snowmobile, a dog or a chalet
- Jobs, snow bars, helicopter rides, torchlit descents, powder days, snow machines, piste bashers and avalanches
- The real sun for the end of December, and the real weather if you want it
- Three things to do each day, and twenty-two new trails of coins
- Yeti tag, snowball fights, trick battles and dashes with friends
- Ski with up to three friends: swap a five-letter code and you are on the same mountain, phone to phone, or through a public relay (encrypted) where a network won't allow that
- Works with no signal once it has loaded, and can go on your Home Screen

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

The game is `index.html`, `game.js`, `plagne.js` and `fonts/`. The code it is built from is in `source/`.

## Credits and licences

- Pistes, lifts, buildings and place names: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The map data inside the game is a database derived from OpenStreetMap and is available under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/) as `source/mountain.bin.gz` and `source/plagne.bin.gz`, with the script that made them in `source/tools/bake.py`.
- Heights: NASA Shuttle Radar Topography Mission.
- Forests: © ESA WorldCover project 2021, contains modified Copernicus Sentinel data, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Live weather, if you turn it on: [Open-Meteo](https://open-meteo.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Rock, masonry and cliff textures are made from public-domain (CC0) photographs by [ambientCG](https://ambientcg.com) and [Poly Haven](https://polyhaven.com). The other textures were made for the game.
- The people start from the public-domain (CC0) human body of [MakeHuman](http://www.makehumancommunity.org). Their jackets, packs and trousers are adapted from the public-domain (CC0) [Hiker by Grab3D](https://grab3d.com/models/characters/hiker/). Their boots, helmets, gloves, skis and bindings were made for the game: the scripts are in `source/body`.
- [three.js](https://threejs.org) and [Trystero](https://github.com/dmotz/trystero), MIT licence. Barlow typeface, SIL Open Font License.

A game made for fun, with no link to the resort. Not for navigation or avalanche safety.
