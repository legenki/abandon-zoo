# The map of Buenos Aires

`buenos-aires.json` is made from [OpenStreetMap](https://www.openstreetmap.org/copyright)
data, © OpenStreetMap contributors, by `tools/build_city_map.py`. Unlike the rest
of this repository, which is MIT, this file is a derived database and is available
under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

The game places 2048 windows on it: eight districts of sixteen streets of sixteen
houses, one for each word of the BIP-39 list. Each window is the outline of a real
building near its street, but its number is the game's and not an address, and the
districts are the game's too, drawn on the city's own.

The order of the districts and streets is the address of every word. Do not
reorder them.
