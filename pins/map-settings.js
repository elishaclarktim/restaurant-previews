/* map-settings.js — every setting that makes the map heavier or lighter, in one place.
   Change a value here, save, and reload the app. true = on, false = off.

   Zoom numbers are the app's own (the zoom bar's numbers): about 3 = a whole country,
   10 = a whole city, 15 = a neighborhood, 18 = one street. */
window.PINS_SETTINGS = {

  /* ---------- lighting ---------- */
  // 'dusk', 'dawn', 'day' or 'night' keeps that look all the time.
  // 'auto' follows the real sun wherever you're looking (night in Paris while it's noon here).
  // (Opening someone's old post still lights the map like the moment it was taken.)
  lightPreset: 'dusk',

  /* ---------- the globe ---------- */
  // Zoomed far out, the map is a round globe; zooming in flattens it smoothly into the city.
  // You reach the globe from "World" in the location switcher (Virginia stops at its edges).
  globe: true,

  /* ---------- 3D buildings ---------- */
  // Mapbox's map data only has buildings from zoom 16 in, and they fade in between 16 and 16.3.
  // That's why cityZoom (below) is 16.4: the city is standing when the app opens.
  buildings: true,
  // On a tilted map, Mapbox shrinks far-away buildings into the ground to save work, which looks
  // like the city sinking as you zoom out. true = they stay standing. false = lighter.
  farBuildings: true,
  // Buildings from zoom 14 in, not just 16: between 14 and 16.3 they come from OpenFreeMap's
  // free map data (OpenStreetMap), in the same color. Farther out than 14 no map has buildings.
  zoomedOutBuildings: true,
  landmarks: true,          // famous buildings as detailed 3D models: the heaviest part of the map
  facades: false,           // windows drawn on every building: slow

  /* ---------- 3D trees ---------- */
  trees: false,             // THE switch for 3D trees everywhere. Off = lighter map. (The new look below has its own.)
  treesFromZoom: 17,        // with trees on, they only show this close in (street level)

  /* ---------- the new look (being tried out in Virginia first) ----------
     Inside the regions listed here, the map gets 3D trees, detailed buildings, warmer colors and
     event markers. Everywhere else keeps the usual look. To try it in another region, add that
     region's id (from "regions" below). To turn it off, empty the list: regions: []
     Slower phones (light mode) skip the trees and detailed buildings, the heavy part. */
  newLook: {
    regions: ['virginia'],
    trees: true,                       // 3D trees in the city view (Mapbox has trees from zoom 16 in)
    facades: true,                     // detailed buildings: windows, doors and roof shapes
    landColor: 'hsl(38, 60%, 80%)',    // sandier land            (Mapbox's own: hsl(20, 20%, 95%))
    landGlow: 0.25,                    // how much the land lights itself up, so the sand shows at dusk
                                       // (0 = dark like Mapbox's own; 0.45 starts to look like daytime)
    waterColor: 'hsl(204, 100%, 68%)', // bluer water             (Mapbox's own: hsl(200, 100%, 80%))
    parkColor: 'hsl(122, 55%, 68%)',   // greener parks and trees (Mapbox's own: hsl(115, 60%, 84%))
    eventMarkers: true,                // events show as a shiny icon on a glass label (tap one for its window)
    eventBuildingColor: '#ff3347',     // the building where an event is lights up in this color...
    lightUpEventBuildings: false       // ...but only when this is true (turned off: it didn't look good)
  },

  /* ---------- the camera ---------- */
  cityZoom: 16.4,           // how close the app opens, and where the location button lands (buildings stand from 16.3)
  cityTilt: 60,             // degrees the camera leans back over a city (0 = looking straight down)
  cityFromZoom: 13,         // zooming in past this into a city, a flat camera tilts back to cityTilt
  mostTilt: 85,             // the furthest you can tilt back by hand

  /* ---------- sharpness ---------- */
  // Phones have 2 to 3 times as many pixels as their size. Drawing the map at up to 1.5 times
  // still looks crisp, and is much less work than 3 times. 1 = lightest.
  mostSharpness: 1.5,

  /* ---------- pins ---------- */
  pinsLoadMargin: 200,      // pixels past the screen's edges where pins stay loaded; farther ones come off the map until you get close
  clusterPins: true,        // crowded pins fold into the nearest pin as a count, like "+3". Tap the count to zoom in.
  friendStacksUntilZoom: 16, // zoomed out farther than this, friends near each other share one bubble (faces and
                             // how many). From here in (where the buildings show) everyone has their own pin.
  businessDotsFromZoom: 17, // shops and restaurants show from this zoom in (street level: street names showing)
  hotspots: false,          // red circles where lots of people pinned in this week. Off for now.

  /* ---------- where the map can go ---------- */
  // The map stays inside the region you're in: dragging or flinging it stops at the edges,
  // and it only zooms out a little past the whole region. Zooming out farther than that takes you
  // out to the whole world (the globe). The location switcher (top left)
  // jumps to another region on purpose. Searching for a place, or tapping a friend who's
  // somewhere else, also switches by itself.
  // Edges: [west, south, east, north] in degrees. Add or remove regions here.
  startRegion: 'virginia',
  // The only regions people can get into for now. From the whole world (the globe), zooming in
  // anywhere else stops while the globe is still round, with a message: "You don't have access to
  // Pins in this region yet." The location switcher can't go to the others either.
  // To open a region, add its id. To open everywhere, delete this line.
  openRegions: ['virginia', 'florida'],
  regions: [
    { id: 'virginia', name: 'Virginia', edges: [-83.70, 36.50, -75.20, 39.50] },
    { id: 'florida', name: 'Florida', edges: [-87.65, 24.40, -79.95, 31.05] },
    { id: 'world', name: 'World' }       // no edges: zoom all the way out to the globe
  ],

  /* ---------- extras ---------- */
  skyLife: true,            // birds, clouds and planes over the buildings when zoomed in and tilted
  eventWindows: 8,          // most event windows floating over the map at once

  /* ---------- checking speed ---------- */
  // A small box in the corner with the frame rate and how many pins are drawn.
  // It also turns on by adding ?debug to the end of the web address.
  debugOverlay: false
};
