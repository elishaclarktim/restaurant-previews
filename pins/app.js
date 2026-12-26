/* Pins — prototype. All data lives in this browser (localStorage).
   Sample people, places and posts are seeded in Miami so every feature can be tried.

   GUIDE TO SHORT NAMES USED IN THIS FILE
     S        the whole app state: you (S.me), other people (S.users), posts, friendships.
              Loaded from localStorage at startup and saved back after changes.
     U(id)    looks up a person by id. U('me') is you.
     $(sel)   shortcut for document.querySelector(sel).
     L        the Leaflet map library (loaded in index.html).
     esc(s)   escapes text so it is safe to put inside HTML.
     uid()    makes a short random id for new posts and people.
     ago(ts)  turns a timestamp into "5m ago", "2h ago" and so on.
     rng()    a repeatable random number generator for the demo data.
     jit()    nudges pins that share a place apart so each one can be tapped.
     readableDistance(m)  formats a distance in meters as "350 ft", "2.3 mi" or "1,240 mi".
     fmt(n)   formats a count as "950", "1.2K" or "12K".
     hsh()    turns a string into a number, used to pick stable demo values.
     IC       the app's SVG icons, by name.
     SIL      the grey silhouette shown when someone has no profile photo.
     pop      the profile card that is open next to a pin, if any.
     HOUR, DAY, WEEK   lengths of time in milliseconds.

   SECTIONS, in order (search for "/* ----------" to jump between them)
     sample data, more demo data, model helpers, toast, map, location,
     shared bits, profile card, profile widened view, Explore, direct messages,
     stories, followers, notifications, likes and comments, post viewer,
     panels, signing out, reels, sheet, profile photo, pin in (compose),
     friend requests, events, start, smooth zooming, trackpad, zoom bar. */
(() => {
    'use strict';
    // the longest side a saved photo can have, in pixels: sharp on any phone screen
    // (Instagram uses 1080), without taking up too much of the phone's memory
    const PHOTO_LONGEST_SIDE = 2048;


    const KEY = 'pins.v1'; // where the app saves your data in this browser (not the map key)
    const HOUR = 36e5,
      WEEK = 7 * 24 * HOUR;
    const $ = s => document.querySelector(s);
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    } [c]));
    const uid = () => Math.random().toString(36).slice(2, 10);
    const initials = n => (n || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const ago = ts => {
      const m = Math.round((Date.now() - ts) / 6e4);
      if (m < 1) return 'just now';
      if (m < 60) return m + 'm ago';
      const h = Math.round(m / 60);
      if (h < 24) return h + 'h ago';
      const d = Math.round(h / 24);
      return d < 7 ? d + 'd ago' : new Date(ts).toLocaleDateString();
    };

    /* ---------- sample data ---------- */
    const CENTER = [36.8475, -75.984]; // Virginia Beach oceanfront
    const PLACES = [{
      name: 'South Pointe Park',
      lat: 25.7663,
      lng: -80.1339
    }, {
      name: 'Lummus Park Beach',
      lat: 25.7816,
      lng: -80.1292
    }, {
      name: 'Wynwood Walls',
      lat: 25.8010,
      lng: -80.1994
    }, {
      name: 'Bayside Marketplace',
      lat: 25.7785,
      lng: -80.1868
    }, {
      name: 'Brickell City Centre',
      lat: 25.7671,
      lng: -80.1932
    }, {
      name: 'Calle Ocho',
      lat: 25.7656,
      lng: -80.2190
    }, {
      name: 'Sunset Taco Bar',
      lat: 25.7905,
      lng: -80.1395
    }, {
      name: 'The Lantern Rooftop',
      lat: 25.7712,
      lng: -80.1887
    }, ];
    const GRADS = [
      ['#ffb347', '#ff5e62'],
      ['#4facfe', '#00f2fe'],
      ['#f6d365', '#fda085'],
      ['#fa709a', '#fee140'],
      ['#30cfd0', '#330867'],
      ['#a18cd1', '#fbc2eb'],
      ['#43e97b', '#38f9d7'],
      ['#ff9a9e', '#fecfef'],
      ['#c79081', '#dfa579']
    ];
    const USERS = [{
      id: 'maya',
      name: 'Maya Lopez',
      handle: 'mayalo',
      bio: 'Beach first, questions later.',
      color: '#ff5a5f'
    }, {
      id: 'jordan',
      name: 'Jordan Reed',
      handle: 'jreed',
      bio: 'Taco tourist. Rooftop regular.',
      color: '#3d7cff'
    }, {
      id: 'tasha',
      name: 'Tasha Green',
      handle: 'tashag',
      bio: 'Murals, coffee, repeat.',
      color: '#0a9a62'
    }, {
      id: 'luis',
      name: 'Luis Ortega',
      handle: 'luis.o',
      bio: 'Calle Ocho born and raised.',
      color: '#ff9f1c'
    }, {
      id: 'priya',
      name: 'Priya Shah',
      handle: 'priyas',
      bio: 'Sunset chaser.',
      color: '#9b5de5'
    }, {
      id: 'dre',
      name: 'Dre Williams',
      handle: 'dre.w',
      bio: 'Always outside.',
      color: '#5865f2'
    }, {
      id: 'kenji',
      name: 'Kenji Mori',
      handle: 'kenjim',
      bio: 'Film photos only.',
      color: '#f15bb5'
    }, {
      id: 'sofia',
      name: 'Sofia Russo',
      handle: 'sofiar',
      bio: 'Here for the brunch.',
      color: '#0096c7'
    }, ];
    // [user, place index, caption, hours ago, photo placeholders]
    const SEED = [
      ['maya', 1, 'Beach day, zero regrets', 3, [0, 1]],
      ['maya', 6, 'Best al pastor on the island', 26, [2]],
      ['maya', 0, 'Pier at golden hour', 70, [3]],
      ['jordan', 6, 'Taco Tuesday became taco Thursday', 5, [2]],
      ['jordan', 7, 'View for days up here', 30, [4, 5]],
      ['jordan', 4, 'Shopping damage done', 120, []],
      ['tasha', 2, 'New mural just went up on the north wall', 8, [6, 7]],
      ['tasha', 2, 'Back again, brought friends this time', 60, [6]],
      ['tasha', 3, 'Boat show by the bay', 150, [0]],
      ['luis', 5, 'Domino park regulars', 4, [8]],
      ['luis', 5, 'Cafecito break', 50, [3]],
      ['luis', 1, 'Volleyball pickup game', 90, [1]],
      ['priya', 1, 'Sunset swim', 2, [3, 0]],
      ['priya', 7, 'Birthday drinks', 20, [4]],
      ['priya', 6, 'Late night tacos', 21, [2]],
      ['dre', 1, 'Morning run then straight into the water', 6, [1]],
      ['dre', 7, 'Friday night', 28, [5]],
      ['dre', 6, '', 29, []],
      ['kenji', 2, 'Shot a full roll here', 12, [7]],
      ['kenji', 0, 'Fog over the channel', 100, [3]],
      ['kenji', 5, 'Street portraits', 140, [8]],
      ['sofia', 4, 'Brunch with the girls', 9, []],
      ['sofia', 6, 'They know my order now', 33, [2]],
      ['sofia', 1, 'Beach recovery day', 34, [0, 1]],
      ['sofia', 7, 'Rooftop sunset', 80, [4]],
    ];
    // sample people who have their live pin turned on: they walk these routes
    // Friends who are "live" in this prototype move back and forth along these paths.
    // Each path follows real streets (worked out once with the free OSRM route planner,
    // from OpenStreetMap), so the moving pins stay on the roads instead of cutting through buildings.
    const ROUTES = {
      maya: [
        [25.78451, -80.12986],
        [25.78399, -80.12994],
        [25.78392, -80.12995],
        [25.78393, -80.13],
        [25.78399, -80.13048],
        [25.78401, -80.13064],
        [25.78403, -80.13084],
        [25.78404, -80.1309],
        [25.78406, -80.13102],
        [25.78398, -80.13103],
        [25.78363, -80.13108],
        [25.78357, -80.13109],
        [25.78322, -80.13115],
        [25.78294, -80.1312],
        [25.78283, -80.13121],
        [25.78274, -80.13123],
        [25.7825, -80.13128],
        [25.782, -80.13138],
        [25.78188, -80.13141],
        [25.78178, -80.13143],
        [25.78169, -80.13145],
        [25.7813, -80.13154],
        [25.78093, -80.13162],
        [25.78066, -80.13168],
        [25.78057, -80.1317],
        [25.78048, -80.13172],
        [25.78036, -80.13174],
        [25.78013, -80.1318],
        [25.78004, -80.13182],
        [25.77978, -80.13187],
        [25.77945, -80.13195],
        [25.77936, -80.13196],
        [25.77926, -80.13199],
        [25.77901, -80.13204],
        [25.77893, -80.13206],
        [25.77869, -80.13211],
        [25.77824, -80.1322],
        [25.77814, -80.13223],
        [25.77804, -80.13225],
        [25.77772, -80.13231],
        [25.77751, -80.13236],
        [25.77745, -80.13237],
        [25.7772, -80.13242],
        [25.77702, -80.13247],
        [25.77692, -80.13249],
        [25.77683, -80.13251],
        [25.77645, -80.1326],
        [25.77635, -80.13262],
        [25.77598, -80.1327],
        [25.77591, -80.13272],
        [25.77562, -80.13278],
        [25.77555, -80.1328],
        [25.77541, -80.13283],
        [25.77521, -80.13287],
        [25.77509, -80.13289],
        [25.77475, -80.13296],
        [25.77468, -80.13298],
        [25.77452, -80.13302],
        [25.77442, -80.13304],
        [25.77437, -80.13305],
        [25.77421, -80.13308],
        [25.77415, -80.1331],
        [25.77399, -80.13313],
        [25.77352, -80.13324],
        [25.77344, -80.13326],
        [25.77343, -80.13318],
        [25.77335, -80.13272],
        [25.77329, -80.13236],
        [25.77326, -80.13224],
        [25.7732, -80.13225],
        [25.77285, -80.13233],
        [25.77272, -80.13236],
        [25.77257, -80.13239],
        [25.77215, -80.13248],
        [25.77204, -80.13251],
        [25.77195, -80.13253],
        [25.77089, -80.13275],
        [25.77082, -80.13277],
        [25.77075, -80.13278],
        [25.77058, -80.13282],
        [25.77042, -80.13286],
        [25.77036, -80.13287],
        [25.76966, -80.13303],
        [25.76959, -80.13304],
        [25.76953, -80.13306],
        [25.76948, -80.13307],
        [25.76936, -80.13309],
        [25.76899, -80.13317],
        [25.76883, -80.13321],
        [25.76876, -80.13324],
        [25.76863, -80.13329],
        [25.76854, -80.13332],
        [25.76845, -80.13335],
        [25.76838, -80.13337],
        [25.76838, -80.13347],
        [25.76837, -80.13379]
      ],
      dre: [
        [25.7671, -80.19335],
        [25.76725, -80.19335],
        [25.76738, -80.19334],
        [25.76747, -80.19333],
        [25.7678, -80.19334],
        [25.76786, -80.19335],
        [25.76791, -80.19336],
        [25.76803, -80.1934],
        [25.7681, -80.19342],
        [25.76817, -80.19338],
        [25.76822, -80.19337],
        [25.76829, -80.19338],
        [25.76837, -80.19341],
        [25.76843, -80.19342],
        [25.76848, -80.19342],
        [25.76867, -80.19341],
        [25.76891, -80.19342],
        [25.76937, -80.19344],
        [25.76947, -80.19344],
        [25.76994, -80.19346],
        [25.77005, -80.19346],
        [25.77039, -80.19348],
        [25.77049, -80.19348],
        [25.77059, -80.19348],
        [25.77067, -80.19348],
        [25.77075, -80.19348],
        [25.77089, -80.19347],
        [25.77105, -80.19343],
        [25.7711, -80.19341],
        [25.77118, -80.19336],
        [25.77122, -80.19333],
        [25.77125, -80.19329],
        [25.77129, -80.19325],
        [25.77136, -80.19309],
        [25.77128, -80.19273],
        [25.77126, -80.19258],
        [25.77126, -80.19248],
        [25.77126, -80.19238],
        [25.77126, -80.19229],
        [25.77127, -80.19217],
        [25.77128, -80.19212],
        [25.7713, -80.19205],
        [25.77133, -80.19193],
        [25.77137, -80.19189],
        [25.77141, -80.19185],
        [25.77149, -80.19183],
        [25.77155, -80.19182],
        [25.7716, -80.19182],
        [25.77178, -80.19183],
        [25.77236, -80.19185],
        [25.77249, -80.19186],
        [25.77257, -80.19186],
        [25.77269, -80.19187],
        [25.77313, -80.19189],
        [25.7733, -80.1919],
        [25.77336, -80.1919],
        [25.77343, -80.1919],
        [25.77405, -80.19192],
        [25.77416, -80.19192],
        [25.77421, -80.19192],
        [25.77426, -80.19193],
        [25.77506, -80.19196],
        [25.77512, -80.19196],
        [25.77517, -80.19197],
        [25.77522, -80.19197],
        [25.77603, -80.192],
        [25.77613, -80.19201],
        [25.77613, -80.19193],
        [25.77615, -80.19145],
        [25.77616, -80.19127],
        [25.77617, -80.19093],
        [25.77617, -80.19086],
        [25.77618, -80.19067],
        [25.77618, -80.19062],
        [25.77619, -80.19045],
        [25.77619, -80.19033],
        [25.7762, -80.19026],
        [25.77621, -80.18998],
        [25.77621, -80.18989],
        [25.77623, -80.1893],
        [25.77624, -80.18867],
        [25.77625, -80.18844],
        [25.77626, -80.18806],
        [25.77626, -80.18798],
        [25.77627, -80.18786],
        [25.77627, -80.18777],
        [25.77627, -80.18764],
        [25.77628, -80.1875],
        [25.77635, -80.18752],
        [25.77641, -80.18754],
        [25.77659, -80.18761],
        [25.77682, -80.18769],
        [25.7771, -80.18779],
        [25.7772, -80.18783],
        [25.7772, -80.18771],
        [25.77722, -80.18766],
        [25.77725, -80.18757],
        [25.77729, -80.1875],
        [25.77734, -80.18746],
        [25.77743, -80.18742],
        [25.77749, -80.18741],
        [25.77754, -80.1874],
        [25.77763, -80.1874],
        [25.77775, -80.18741],
        [25.77786, -80.18747],
        [25.77792, -80.1875],
        [25.77801, -80.18757],
        [25.77809, -80.18764],
        [25.77821, -80.18765],
        [25.77834, -80.18765],
        [25.77851, -80.18756],
        [25.77855, -80.1875],
        [25.77856, -80.18741],
        [25.77854, -80.18725],
        [25.77853, -80.18703],
        [25.77856, -80.18698]
      ],
      vb3: [
        [36.83651, -75.97513],
        [36.83675, -75.97519],
        [36.83733, -75.97535],
        [36.83743, -75.97537],
        [36.83756, -75.97539],
        [36.83762, -75.9754],
        [36.83762, -75.97485],
        [36.83762, -75.97478],
        [36.83761, -75.9747],
        [36.8376, -75.97452],
        [36.83751, -75.97387],
        [36.83749, -75.97364],
        [36.83748, -75.97352],
        [36.83747, -75.97344],
        [36.83757, -75.97347],
        [36.83768, -75.9735],
        [36.83773, -75.97352],
        [36.8381, -75.97361],
        [36.83833, -75.97367],
        [36.83842, -75.9737],
        [36.83895, -75.97384],
        [36.83914, -75.97388],
        [36.83923, -75.97391],
        [36.8393, -75.97392],
        [36.83937, -75.97394],
        [36.83942, -75.97396],
        [36.8397, -75.97403],
        [36.84005, -75.97413],
        [36.84026, -75.97419],
        [36.84032, -75.9742],
        [36.84039, -75.97422],
        [36.84129, -75.97446],
        [36.84137, -75.97448],
        [36.8415, -75.97452],
        [36.84198, -75.97465],
        [36.84219, -75.97471],
        [36.84228, -75.97473],
        [36.84235, -75.97475],
        [36.84315, -75.97497],
        [36.84321, -75.97499],
        [36.84329, -75.97501],
        [36.84351, -75.97507],
        [36.84367, -75.97511],
        [36.84384, -75.97516],
        [36.84409, -75.97523],
        [36.84416, -75.97525],
        [36.84423, -75.97527],
        [36.84451, -75.97535],
        [36.84474, -75.97541],
        [36.845, -75.97548],
        [36.84512, -75.97551],
        [36.8452, -75.97553],
        [36.84553, -75.97562],
        [36.84568, -75.97566],
        [36.84592, -75.97572],
        [36.84608, -75.97576],
        [36.84613, -75.97578],
        [36.84619, -75.97579],
        [36.84703, -75.97602],
        [36.84711, -75.97604],
        [36.84719, -75.97602],
        [36.84801, -75.97624],
        [36.84806, -75.97625],
        [36.84813, -75.97627],
        [36.84894, -75.97649],
        [36.84905, -75.97652],
        [36.84913, -75.97655],
        [36.84989, -75.97675],
        [36.84994, -75.97677],
        [36.85002, -75.97679],
        [36.8501, -75.97681],
        [36.85022, -75.97684],
        [36.85041, -75.97689],
        [36.85053, -75.97692],
        [36.8509, -75.97702],
        [36.85098, -75.97705],
        [36.85107, -75.97707],
        [36.85148, -75.97718],
        [36.85187, -75.97729],
        [36.85194, -75.97735],
        [36.85203, -75.97738],
        [36.85225, -75.97743],
        [36.85233, -75.97745],
        [36.85256, -75.9775],
        [36.85269, -75.97753],
        [36.85283, -75.97756],
        [36.853, -75.9776],
        [36.85316, -75.97764],
        [36.85327, -75.97767],
        [36.85336, -75.97769],
        [36.85342, -75.97771],
        [36.85359, -75.97776],
        [36.85384, -75.97783],
        [36.85425, -75.97795],
        [36.85431, -75.97796],
        [36.85439, -75.97795],
        [36.85463, -75.97801],
        [36.8548, -75.97806],
        [36.855, -75.97811],
        [36.85522, -75.97817],
        [36.85529, -75.97819],
        [36.85536, -75.97821],
        [36.85577, -75.97832],
        [36.85618, -75.97843],
        [36.85625, -75.97845],
        [36.85631, -75.97847],
        [36.85648, -75.97851],
        [36.85673, -75.97858],
        [36.85708, -75.97868],
        [36.85715, -75.9787],
        [36.85721, -75.97871],
        [36.85728, -75.97873],
        [36.85733, -75.97874],
        [36.8577, -75.97883],
        [36.85782, -75.97885],
        [36.85808, -75.97892],
        [36.85818, -75.97895],
        [36.85826, -75.97897],
        [36.85875, -75.97911],
        [36.85905, -75.97919],
        [36.85914, -75.97928],
        [36.85921, -75.9793],
        [36.85952, -75.97938],
        [36.85967, -75.97942],
        [36.85999, -75.9795],
        [36.86011, -75.97953],
        [36.86022, -75.97956],
        [36.86038, -75.97961],
        [36.86055, -75.97966],
        [36.86069, -75.97969],
        [36.8609, -75.97975],
        [36.86099, -75.97978],
        [36.86107, -75.9798],
        [36.86115, -75.97978],
        [36.86156, -75.97989],
        [36.86197, -75.98],
        [36.86204, -75.98002],
        [36.86206, -75.97993],
        [36.86211, -75.97963],
        [36.86214, -75.97945],
        [36.8622, -75.9791],
        [36.86223, -75.97898],
        [36.86224, -75.97889],
        [36.86221, -75.97881],
        [36.86226, -75.9785],
        [36.8623, -75.97846]
      ]
    };

    function seed() {
      const t = Date.now();
      return {
        v: 1,
        me: null,
        users: USERS.map(u => ({
          ...u,
          live: !!ROUTES[u.id]
        })),
        posts: SEED.map(([u, p, c, h, ph]) => ({
          id: uid(),
          userId: u,
          place: PLACES[p].name,
          lat: PLACES[p].lat,
          lng: PLACES[p].lng,
          caption: c,
          photos: ph.map(i => 'grad:' + i),
          ts: t - h * HOUR
        })),
        friends: ['maya', 'luis'],
        outgoing: [],
        incoming: ['tasha'],
      };
    }

    // loads your saved data from this browser, or starts fresh with the sample data
    function load() {
      try {
        const saved = JSON.parse(localStorage.getItem(KEY));
        if (saved && saved.v === 1) {
          return saved;
        }
      } catch (error) {
        // saved data was unreadable: fall through and start fresh
      }
      return seed();
    }

    /* ---------- more demo data: a Virginia Beach crowd and extra Miami posts ---------- */
    const VB_PLACES = [ // [name, lat, lng, how popular]
      ['Oceanfront Boardwalk', 36.8510, -75.9768, 6],
      ['31st Street Park', 36.8590, -75.9774, 3],
      ['Virginia Beach Fishing Pier', 36.8443, -75.9718, 2],
      ['Rudee Inlet', 36.8308, -75.9748, 3],
      ['ViBe Creative District', 36.8445, -75.9805, 3],
      ['Virginia Aquarium', 36.8213, -75.9850, 1],
      ['Town Center', 36.8438, -76.1345, 4],
      ['Mount Trashmore Park', 36.8330, -76.1490, 2],
      ['First Landing State Park', 36.9172, -76.0530, 2],
      ['Chicks Beach', 36.9188, -76.0895, 2],
      ['Lynnhaven Inlet', 36.9052, -76.0855, 1],
      ['Hilltop', 36.8640, -76.0180, 2],
      ['Sandbridge Beach', 36.7300, -75.9395, 1],
      ['Croatan Beach', 36.8150, -75.9718, 1],
      ['Saltwater Taco Shack', 36.8478, -75.9766, 4],
      ['Dune Rooftop Bar', 36.8532, -75.9770, 4],
      ['Tidewater Coffee Co.', 36.8452, -75.9795, 2],
      ['Inlet Oyster House', 36.8320, -75.9765, 2],
    ];
    const FIRSTS = ['Ava', 'Liam', 'Mia', 'Noah', 'Zoe', 'Eli', 'Nia', 'Kai', 'Lena', 'Omar', 'Ruby', 'Theo', 'Jada',
      'Milo', 'Isla', 'Andre', 'Tessa', 'Malik', 'Chloe', 'Diego',
      'Hana', 'Jalen', 'Skye', 'Owen', 'Imani', 'Cole', 'Lucia', 'Ezra', 'Brooke', 'Marcus', 'Aria', 'Devon', 'Nora',
      'Tyrell', 'Gia', 'Reed'
    ];
    const LASTS = ['Carter', 'Nguyen', 'Brooks', 'Rivera', 'Hayes', 'Patel', 'Coleman', 'Kim', 'Foster', 'Diaz',
      'Bennett', 'Ward', 'Price', 'Morales', 'Hughes', 'Sullivan',
      'Jenkins', 'Ortiz', 'Graham', 'Shaw', 'Dawson', 'Reyes', 'Fleming', 'Bishop', 'Lane', 'Monroe'
    ];
    const BIOS = ['757 born and raised.', 'Sunrise surf, sunset tacos.', 'Always at the oceanfront.', 'Coffee first.',
      'Weekend boardwalk regular.', 'Chasing good food and better views.',
      'Navy life.', 'Beach volleyball every Sunday.', 'Live music finder.', 'Dog mom. Beach walks.',
      'Skate, surf, repeat.', 'Here for the sunsets.', 'Brunch enthusiast.', ''
    ];
    const CAPTIONS = ['Perfect beach day', 'Sunrise was unreal this morning', 'Tacos with the crew',
      'Rooftop views hit different', 'Finally tried this place', 'Back again, no regrets',
      'Golden hour', 'Live music tonight', 'Morning run done', 'Best coffee in the 757', 'Waves were firing',
      'Date night', 'Birthday dinner', 'Lazy Sunday',
      'Bike ride down the boardwalk', 'Found a new favorite spot', 'Fishing with dad', 'Sandcastle champions',
      'Oysters and good company', 'Late night eats',
      'Concert on the beach', 'Shopping day', 'Sunset walk', 'Girls night', 'Squad pulled up', ''
    ];
    const COLORS = ['#ff5a5f', '#3d7cff', '#0a9a62', '#ff9f1c', '#9b5de5', '#5865f2', '#f15bb5', '#0096c7', '#e76f51',
      '#2a9d8f', '#d4a017', '#c2185b', '#00897b', '#7e57c2', '#ef6c00', '#1e88e5'
    ];

    function rng(seed) { // small repeatable random generator, so the demo looks the same after a reset
      return () => {
        seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }

    function addDemo2(st) {
      const r = rng(757),
        pick = a => a[Math.floor(r() * a.length)],
        t = Date.now();
      const total = VB_PLACES.reduce((n, p) => n + p[3], 0);
      const place = () => {
        let x = r() * total;
        for (const p of VB_PLACES) {
          x -= p[3];
          if (x <= 0) return p;
        }
        return VB_PLACES[0];
      };
      const photos = () => r() < 0.8 ? Array.from({
        length: 1 + Math.floor(r() * 3)
      }, () => 'grad:' + Math.floor(r() * GRADS.length)) : [];
      const post = (userId, pl, hours, list) => ({
        id: uid(),
        userId,
        place: pl[0],
        lat: pl[1] + (r() - 0.5) * 0.0026,
        lng: pl[2] + (r() - 0.75) * 0.0024, // nudged west, away from the water
        caption: pick(list),
        photos: photos(),
        ts: t - hours * HOUR,
      });
      const handles = new Set(st.users.map(u => u.handle).concat(st.me ? [st.me.handle] : []));
      for (let i = 0; i < 64; i++) {
        const id = 'vb' + i;
        if (st.users.some(u => u.id === id)) continue;
        const fn = pick(FIRSTS),
          ln = pick(LASTS);
        let handle = (r() < 0.5 ? fn + '.' + ln : fn + ln[0] + Math.floor(r() * 90 + 10)).toLowerCase();
        while (handles.has(handle)) handle += Math.floor(r() * 10);
        handles.add(handle);
        st.users.push({
          id,
          name: fn + ' ' + ln,
          handle,
          bio: pick(BIOS),
          color: pick(COLORS),
          live: id === 'vb3'
        });
        const home = place(),
          n = 1 + Math.floor(r() * 5);
        for (let k = 0; k < n; k++) st.posts.push(post(id, k === 0 || r() < 0.4 ? home : place(), k === 0 ? r() * 30 :
          2 + r() * 400, CAPTIONS));
      }
      // a few Virginia Beach friends (one with a live pin on the boardwalk) and requests
      for (const id of ['vb0', 'vb1', 'vb2', 'vb3'])
        if (!st.friends.includes(id)) st.friends.push(id);
      for (const id of ['vb4', 'vb5'])
        if (!st.incoming.includes(id) && !st.friends.includes(id)) st.incoming.push(id);
      // extra older posts for the Miami people
      for (const u of USERS)
        for (let k = 0; k < 3; k++) {
          const pl = pick(PLACES);
          st.posts.push(post(u.id, [pl.name, pl.lat, pl.lng], 30 + r() * 500, CAPTIONS));
        }
      st.demo = 2;
    }
    let S = load();
    if ((S.demo || 0) < 2) addDemo2(S);
    // real photos of each place (Wikimedia Commons, see place-photos.js) replace the colour placeholders on demo posts
    const PLACE_PHOTOS = window.PLACE_PHOTOS || {};
    const PHOTO_CREDIT = {};
    for (const list of Object.values(PLACE_PHOTOS))
      for (const ph of list) PHOTO_CREDIT[ph.src] = ph;

    function usePlacePhotos(st) {
      for (const p of st.posts) {
        const list = PLACE_PHOTOS[p.place.trim().toLowerCase()];
        if (p.userId === 'me' || p.cloudId || !list || !list.length || p.photos.some(x => x.startsWith('data:image/'))) continue;
        let h = 0;
        for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) | 0;
        const n = Math.min(Math.max(p.photos.length, 1), list.length),
          start = Math.abs(h) % list.length;
        p.photos = Array.from({
          length: n
        }, (_, i) => list[(start + i) % list.length].src);
      }
      st.demo = 3;
    }
    if (S.demo < 3 && Object.keys(PLACE_PHOTOS).length) usePlacePhotos(S);
    // people pinning in around the world, for Explore
    const WORLD = [ // [place, lat, lng]
      ['Eiffel Tower', 48.8584, 2.2945],
      ['Shibuya Crossing', 35.6595, 139.7005],
      ['Times Square', 40.7580, -73.9855],
      ['Oia, Santorini', 36.4618, 25.3753],
      ['Copacabana Beach', -22.9711, -43.1822],
      ['Tower Bridge', 51.5055, -0.0754],
      ['Colosseum', 41.8902, 12.4922],
      ['Sydney Opera House', -33.8568, 151.2153],
      ['Burj Khalifa', 25.1972, 55.2744],
      ['Tanah Lot', -8.6212, 115.0868],
      ['Machu Picchu', -13.1631, -72.5450],
      ['Table Mountain', -33.9628, 18.4098],
    ];
    const W_FIRST = ['Camille', 'Hiro', 'Jordan', 'Eleni', 'Lucas', 'Amara', 'Marco', 'Chloe', 'Yusuf', 'Putu', 'Sofia',
      'Thabo', 'Léa', 'Yuki', 'Maya', 'Nikos', 'Bruna', 'Oliver', 'Giulia', 'Isla', 'Omar', 'Wayan', 'Valentina',
      'Sipho'
    ];
    const W_LAST = ['Martin', 'Tanaka', 'Brooks', 'Papadopoulos', 'Silva', 'Okafor', 'Rossi', 'Taylor', 'Haddad',
      'Wijaya', 'Quispe', 'Ndlovu', 'Dubois', 'Sato', 'Cohen', 'Georgiou', 'Costa', 'Hughes', 'Bianchi', 'Walker',
      'Saleh', 'Sudarma', 'Torres', 'Mokoena'
    ];
    const W_CAPS = ['Bucket list: checked', 'Could stay here forever', 'Golden hour hits different here',
      'Worth every mile', 'Pinch me', 'First time here, not the last',
      'The view from up here', 'Wish you were here', 'Sunrise club', 'Lost in the best way', 'Postcard mode',
      'Trip of a lifetime'
    ];

    function addWorld(st) {
      const r = rng(2026),
        pick = a => a[Math.floor(r() * a.length)],
        t = Date.now();
      WORLD.forEach(([place, lat, lng], i) => {
        for (const k of [0, 1]) {
          const n = i * 2 + k,
            id = 'w' + n;
          if (st.users.some(u => u.id === id)) continue;
          const fn = W_FIRST[n % W_FIRST.length],
            ln = W_LAST[(n * 7) % W_LAST.length];
          st.users.push({
            id,
            name: fn + ' ' + ln,
            handle: (fn + '.' + ln).toLowerCase().normalize('NFD').replace(/[^a-z.]/g, ''),
            bio: pick(['Travel is my therapy.', 'Passport full, heart fuller.', 'Local guide.',
              'Chasing views.', 'Photos and food.'
            ]),
            color: pick(COLORS),
            live: false
          });
          const spots = [
            [place, lat, lng], ...(r() < 0.6 ? [WORLD[Math.floor(r() * WORLD.length)]] : [])
          ];
          spots.forEach(([pl, la, lo], j) => {
            const list = PLACE_PHOTOS[pl.toLowerCase()] || [];
            st.posts.push({
              id: uid(),
              userId: id,
              place: pl,
              lat: la + (r() - 0.5) * 0.003,
              lng: lo + (r() - 0.5) * 0.003,
              caption: pick(W_CAPS),
              photos: list.length ? [list[0].src] : [],
              ts: t - (j ? 40 + r() * 600 : r() * 48) * HOUR
            });
          });
        }
      });
      st.demo = 4;
    }
    if (S.demo < 4) addWorld(S);

    // more sample pins: your first few friends each get 4 or 5 posts at different spots around
    // Virginia Beach, so opening their profile shows several pins dropping onto the map
    function addFriendPins(st) {
      const random = rng(55);
      const PINS_EACH = [5, 4, 4];
      st.friends.slice(0, PINS_EACH.length).forEach((friendId, friendNumber) => {
        const alreadyThere = new Set(st.posts.filter(p => p.userId === friendId).map(p => p.place));
        const choices = VB_PLACES.filter(([name]) => !alreadyThere.has(name));
        // shuffle the places, then take the first few
        const shuffled = choices
          .map(place => ({ place, order: random() }))
          .sort((a, b) => a.order - b.order)
          .map(item => item.place);
        shuffled.slice(0, PINS_EACH[friendNumber]).forEach(([name, lat, lng], postNumber) => {
          const photos = PLACE_PHOTOS[name.toLowerCase()] || [];
          st.posts.push({
            id: uid(),
            userId: friendId,
            place: name,
            lat: lat + (random() - 0.5) * 0.002,
            lng: lng + (random() - 0.5) * 0.002,
            caption: CAPTIONS[Math.floor(random() * CAPTIONS.length)],
            photos: photos.length ? [photos[0].src] : [],
            ts: Date.now() - (postNumber * 3 + 1 + random() * 2) * 24 * HOUR
          });
        });
      });
      st.demo = 5;
    }
    if (S.demo < 5) addFriendPins(S);
    // big cities with a crowd of pins: the sign-up screen opens over one of them at random
    const SHOWCASE = [ // { city, view: [lat, lng, zoom], spots: [place, lat, lng] }
      {
        city: 'Paris',
        view: [48.864, 2.322, 13],
        spots: [
          ['Eiffel Tower', 48.8584, 2.2945],
          ['Louvre Museum', 48.8606, 2.3376],
          ['Notre-Dame', 48.8530, 2.3499],
          ['Arc de Triomphe', 48.8738, 2.2950],
          ['Sacré-Cœur', 48.8867, 2.3431],
          ['Le Marais', 48.8590, 2.3620]
        ]
      }, {
        city: 'New York',
        view: [40.745, -73.988, 13],
        spots: [
          ['Times Square', 40.7580, -73.9855],
          ['Central Park', 40.7740, -73.9708],
          ['Brooklyn Bridge', 40.7061, -73.9969],
          ['Empire State Building', 40.7484, -73.9857],
          ['Washington Square Park', 40.7308, -73.9973],
          ['The High Line', 40.7480, -74.0048]
        ]
      }, {
        city: 'Dubai',
        view: [25.165, 55.215, 12],
        spots: [
          ['Burj Khalifa', 25.1972, 55.2744],
          ['Dubai Mall', 25.1985, 55.2796],
          ['Dubai Marina', 25.0805, 55.1403],
          ['Palm Jumeirah', 25.1304, 55.1171],
          ['Burj Al Arab', 25.1412, 55.1853],
          ['Al Fahidi', 25.2637, 55.2995]
        ]
      }, {
        city: 'London',
        view: [51.512, -0.11, 13],
        spots: [
          ['Tower Bridge', 51.5055, -0.0754],
          ['Big Ben', 51.5007, -0.1246],
          ['Buckingham Palace', 51.5014, -0.1419],
          ['Covent Garden', 51.5117, -0.1240],
          ['Borough Market', 51.5055, -0.0910],
          ['Camden Market', 51.5413, -0.1460]
        ]
      }, {
        city: 'Tokyo',
        view: [35.685, 139.75, 12],
        spots: [
          ['Shibuya Crossing', 35.6595, 139.7005],
          ['Senso-ji', 35.7148, 139.7967],
          ['Tokyo Tower', 35.6586, 139.7454],
          ['Shinjuku Gyoen', 35.6852, 139.7101],
          ['Takeshita Street', 35.6716, 139.7031],
          ['Tokyo Skytree', 35.7101, 139.8107]
        ]
      },
    ];

    function addShowcase(st) {
      const r = rng(777),
        pick = a => a[Math.floor(r() * a.length)],
        t = Date.now(),
        names = [...W_FIRST, ...FIRSTS];
      SHOWCASE.forEach((c, ci) => {
        for (let k = 0; k < 9; k++) {
          const id = `sc${ci}_${k}`;
          if (st.users.some(u => u.id === id)) continue;
          const fn = names[(ci * 9 + k * 5) % names.length],
            ln = W_LAST[(ci * 9 + k * 7) % W_LAST.length];
          const handle = (fn + '.' + ln).toLowerCase().normalize('NFD').replace(/[^a-z.]/g, '') + (ci + 1);
          st.users.push({
            id,
            name: fn + ' ' + ln,
            handle,
            bio: pick([`${c.city} local.`, 'Always out exploring.', 'Coffee, walks, photos.',
              `New to ${c.city}.`, 'Here for the views.'
            ]),
            color: pick(COLORS),
            live: false
          });
          for (let j = 0; j < 1 + Math.floor(r() * 3); j++) {
            const [place, lat, lng] = j ? pick(c.spots) : c.spots[k % c.spots.length], list = PLACE_PHOTOS[place
              .toLowerCase()] || [];
            st.posts.push({
              id: uid(),
              userId: id,
              place,
              lat: lat + (r() - 0.5) * 0.003,
              lng: lng + (r() - 0.5) * 0.003,
              caption: pick(W_CAPS),
              photos: list.length ? [list[Math.floor(r() * list.length)].src] : [],
              ts: t - (j ? 30 + r() * 400 : r() * 60) * HOUR
            });
          }
        }
      });
      st.showcase = 1;
    }
    if (!S.showcase) addShowcase(S);
    // short real clips (see place-videos.js): some posts at those places become videos
    const PLACE_VIDEOS = window.PLACE_VIDEOS || {};
    for (const list of Object.values(PLACE_VIDEOS))
      for (const v of list) PHOTO_CREDIT[v.src] = v;

    function addVideos(st) {
      const seen = {},
        have = new Set(Object.keys(PHOTO_CREDIT));
      for (const p of st.posts) p.photos = p.photos.filter(x => !x.startsWith('img/videos/') || have.has(
      x)); // drop clips no longer shipped
      for (const p of [...st.posts].sort((a, b) => b.ts - a.ts)) {
        const k = p.place.trim().toLowerCase(),
          list = PLACE_VIDEOS[k];
        if (!list || p.userId === 'me' || p.cloudId || p.photos.some(x => x.startsWith('data:'))) continue;
        const i = seen[k] = (seen[k] || 0) + 1;
        if (i % 2 === 1 && !p.photos.some(x => x.startsWith('img/videos/'))) {
          const v = list[(i >> 1) % list.length];
          p.photos = [v.src, ...p.photos].slice(0, 3);
        } // every other post there
      }
      st.demo = 5;
    }
    if (S.demo < 5 && Object.keys(PLACE_VIDEOS).length) addVideos(S);
    // the clips are MP4 now (an iPhone plays those on its video chip; WebM took the main chip and
    // got the phone hot): posts saved with the old WebM name get the new one, every time the app starts
    for (const post of S.posts) {
      post.photos = post.photos.map(photo => photo.startsWith('img/videos/') ? photo.replace(/\.webm$/, '.mp4') : photo);
    }
    // direct messages: a few conversations with friends so the inbox isn't empty
    function addChats(st) {
      st.dms = st.dms || {};
      st.dmRead = st.dmRead || {};
      const t = Date.now(),
        m = 60000,
        fr = st.friends.filter(id => id !== 'me');
      const SCRIPTS = [
        [
          ['them', 'yo you see the waves at the pier today??', 95],
          ['me', 'nah was stuck at work. good?', 90],
          ['them', 'chest high and glassy. going back out tmrw morning', 88],
          ['them', 'pin in when you get there 📍', 12]
        ],
        [
          ['me', 'where was that taco spot you pinned', 600],
          ['them', 'Saltwater Taco Shack!! get the fish tacos', 590],
          ['me', 'bet', 585]
        ],
        [
          ['them', 'rooftop tonight?', 240],
          ['me', 'whos going', 230],
          ['them', 'everyone lol. 9ish', 228],
          ['them', 'saw your pin btw, that sunset was crazy', 25]
        ],
        [
          ['them', 'happy friday 🌊', 2900],
          ['me', 'happy friday!!', 2880]
        ],
      ];
      fr.slice(0, SCRIPTS.length).forEach((id, i) => {
        if (st.dms[id]) return;
        st.dms[id] = SCRIPTS[i].map(([who, text, minsAgo]) => ({
          from: who === 'me' ? 'me' : id,
          text,
          ts: t - minsAgo * m
        }));
        if (i === 1 || i === 3) st.dmRead[id] = t; // two already read, two waiting
      });
      st.demo = 6;
    }
    if (S.demo < 6) addChats(S);
    const DAY = 24 * HOUR;
    S.stories = (S.stories || []).filter(x => Date.now() - x.ts < DAY);
    S.storySeen = S.storySeen || {};
    const ST_CAPS = ['', '', 'golden hour', 'no thoughts just waves', 'vibes', 'rn', 'come thru', 'this view tho',
      'day off ☀️', 'again tmrw?', ''
    ];
    const demoStories = (() => {
      const out = [],
        day = Math.floor(Date.now() / DAY),
        t = Date.now();
      for (const u of S.users) {
        let h = day;
        for (const c of u.id) h = (h * 31 + c.charCodeAt(0)) | 0;
        const r = () => (h = (Math.imul(h ^ (h >>> 15), 2246822507) + 1) | 0, ((h >>> 0) % 1000) / 1000);
        if (!S.friends.includes(u.id) && r() > 0.45) continue; // every friend has one; about half of everyone else
        const places = [...new Set(S.posts.filter(p => p.userId === u.id).map(p => p.place.trim().toLowerCase()))];
        const media = places.flatMap(k => [...(window.PLACE_VIDEOS?.[k] || []), ...(window.PLACE_PHOTOS?.[k] || [])]
          .map(x => x.src));
        if (!media.length) continue;
        const n = 1 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) out.push({
          id: `ds-${u.id}-${day}-${k}`,
          userId: u.id,
          media: media[Math.floor(r() * media.length)],
          caption: ST_CAPS[Math.floor(r() * ST_CAPS.length)],
          ts: t - (1 + r() * 20) * HOUR + k * 600000
        });
      }
      return out;
    })();
    S.dms = S.dms || {};
    S.dmRead = S.dmRead || {};
    S.prefs = {
      pinStyle: 'push',
      top: 'red',
      ...(S.prefs || {})
    };

    /* ---------- photo storage ----------
       localStorage only holds about 5 MB for the whole app, which a few photos fill up.
       So every photo is kept in the browser's IndexedDB database instead, which holds
       hundreds of megabytes or more. The saved app state keeps only a short label for
       each photo ("stored-photo:<id>"), and the photos are put back in when the app opens. */
    const PHOTO_LABEL = 'stored-photo:';
    const SMALLEST_PHOTO_TO_STORE = 2000; // tiny data addresses (little icons) stay where they are
    const photoIdOf = new Map(); // photo data -> its id
    const photoById = new Map(); // id -> photo data
    const photosInDatabase = new Set(); // ids already written to the database
    let photoDatabasePromise = null;
    let photoDatabaseBroken = false; // true if this browser has no working IndexedDB

    function openPhotoDatabase() {
      if (!photoDatabasePromise) {
        photoDatabasePromise = new Promise((resolve, reject) => {
          const request = indexedDB.open('pins-photos', 1);
          request.onupgradeneeded = () => {
            request.result.createObjectStore('photos');
          };
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      }
      return photoDatabasePromise;
    }

    // a short id made from the photo itself, so the same photo always gets the same id
    function idForPhoto(photoData) {
      const knownId = photoIdOf.get(photoData);
      if (knownId) {
        return knownId;
      }
      let hash = 2166136261;
      for (let i = 0; i < photoData.length; i++) {
        hash ^= photoData.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      const id = (hash >>> 0).toString(36) + '-' + photoData.length.toString(36);
      photoIdOf.set(photoData, id);
      photoById.set(id, photoData);
      return id;
    }

    function writePhotosToDatabase(ids) {
      return openPhotoDatabase().then(database => new Promise((resolve, reject) => {
        const transaction = database.transaction('photos', 'readwrite');
        const photoShelf = transaction.objectStore('photos');
        for (const id of ids) {
          photoShelf.put(photoById.get(id), id);
        }
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      }));
    }

    // turns a value into saveable text, moving each photo into the database.
    // Gives back the text, plus a promise that finishes when the new photos are written.
    function textWithPhotosStoredAway(value) {
      if (photoDatabaseBroken) {
        return { text: JSON.stringify(value), photosWritten: Promise.resolve() };
      }
      const newPhotoIds = [];
      const text = JSON.stringify(value, (key, item) => {
        const isBigPhoto = typeof item === 'string' && item.startsWith('data:') && item.length >= SMALLEST_PHOTO_TO_STORE;
        if (!isBigPhoto) {
          return item;
        }
        const id = idForPhoto(item);
        if (!photosInDatabase.has(id)) {
          photosInDatabase.add(id);
          newPhotoIds.push(id);
        }
        return PHOTO_LABEL + id;
      });
      if (!newPhotoIds.length) {
        return { text, photosWritten: Promise.resolve() };
      }
      const photosWritten = writePhotosToDatabase(newPhotoIds).catch(() => {
        // no database here (some private browsing modes): keep photos inside the saved state instead
        photoDatabaseBroken = true;
        save();
      });
      return { text, photosWritten };
    }

    // calls change(text) on every string inside a value, replacing it with what comes back
    function changeEveryString(value, change) {
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i++) {
          value[i] = changeEveryString(value[i], change);
        }
        return value;
      }
      if (value && typeof value === 'object') {
        for (const key of Object.keys(value)) {
          value[key] = changeEveryString(value[key], change);
        }
        return value;
      }
      if (typeof value === 'string') {
        return change(value);
      }
      return value;
    }

    // when the app opens: fetch the photos the saved state points to and put them back in
    function bringBackStoredPhotos() {
      const wantedIds = new Set();
      changeEveryString(S, text => {
        if (text.startsWith(PHOTO_LABEL)) {
          wantedIds.add(text.slice(PHOTO_LABEL.length));
        }
        return text;
      });
      openPhotoDatabase().then(database => new Promise(resolve => {
        const transaction = database.transaction('photos', 'readwrite');
        const photoShelf = transaction.objectStore('photos');
        for (const id of wantedIds) {
          const request = photoShelf.get(id);
          request.onsuccess = () => {
            const photoData = request.result;
            if (typeof photoData === 'string') {
              photoById.set(id, photoData);
              photoIdOf.set(photoData, id);
              photosInDatabase.add(id);
            }
          };
        }
        // tidy up: remove photos nothing points to any more (deleted posts and the like)
        let everythingSaved = '';
        for (let i = 0; i < localStorage.length; i++) {
          everythingSaved += localStorage.getItem(localStorage.key(i)) || '';
        }
        const keysRequest = photoShelf.getAllKeys();
        keysRequest.onsuccess = () => {
          for (const id of keysRequest.result) {
            const stillUsed = wantedIds.has(id) || photosInDatabase.has(id) || everythingSaved.includes(PHOTO_LABEL + id);
            if (!stillUsed) {
              photoShelf.delete(id);
            }
          }
        };
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => resolve();
      })).then(() => {
        if (!wantedIds.size) {
          return;
        }
        changeEveryString(S, text => {
          if (!text.startsWith(PHOTO_LABEL)) {
            return text;
          }
          return photoById.get(text.slice(PHOTO_LABEL.length)) || text;
        });
        try {
          refresh();
        } catch (error) {
          // the screen redraws on its own at the next change
        }
        shrinkOldBigPhotos([...wantedIds].map(id => photoById.get(id)).filter(Boolean));
      }).catch(() => {
        photoDatabaseBroken = true;
      });
      // ask the browser to keep this storage even when the device runs low on space
      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().catch(() => {});
      }
    }

    /* Photos saved before at up to 4096 pixels took a lot of the phone's memory (about 50 MB each
       on screen, and iPhones close a web app that uses too much). Each one that's bigger than
       PHOTO_LONGEST_SIDE is shrunk to that size, one at a time, and saved again in its place. */
    const BIG_PHOTO_TEXT_LENGTH = 1500000;
    const OLD_PHOTO_LIMIT = 3840; // a photo's saved text longer than this is probably over the size
    function shrinkOldBigPhotos(photos) {
      // GIFs are left alone (shrinking would turn them into one still photo)
      const bigOnes = photos.filter(photoData => photoData.length > BIG_PHOTO_TEXT_LENGTH && !photoData.startsWith('data:image/gif'));
      let changedAny = false;
      const shrinkNext = index => {
        if (index >= bigOnes.length) {
          if (changedAny) {
            save();
          }
          return;
        }
        const oldPhoto = bigOnes[index];
        const picture = new Image();
        picture.onload = () => {
          const longSide = Math.max(picture.naturalWidth, picture.naturalHeight);
          // 4K photos from the burst camera stay 4K; only bigger ones are shrunk
          if (longSide > OLD_PHOTO_LIMIT) {
            const scale = PHOTO_LONGEST_SIDE / longSide;
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(picture.naturalWidth * scale);
            canvas.height = Math.round(picture.naturalHeight * scale);
            canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
            const JPEG_QUALITY = 0.9;
            const newPhoto = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
            changeEveryString(S, text => (text === oldPhoto ? newPhoto : text));
            changedAny = true;
          }
          setTimeout(() => shrinkNext(index + 1), 50); // a breath between photos
        };
        picture.onerror = () => shrinkNext(index + 1);
        picture.src = oldPhoto;
      };
      // after the app has settled in
      const START_AFTER_MS = 4000;
      setTimeout(() => shrinkNext(0), START_AFTER_MS);
    }

    function save() {
      const saved = textWithPhotosStoredAway(S);
      try {
        localStorage.setItem(KEY, saved.text);
        if (window.PinsCloudSync) window.PinsCloudSync.soon(); // and to the server (see "the cloud")
        return true;
      } catch (e) {
        toast('Storage is full. Try fewer or smaller photos.');
        return false;
      }
    }
    bringBackStoredPhotos();

    /* ---------- model helpers ---------- */
    const U = id => id === 'me' ? S.me : S.users.find(u => u.id === id);
    // people you aren't friends with stay anonymous: no picture, and "Private user" instead of their name
    const nameOf = u => !u || u.id === 'me' || isFriend(u.id) ? (u ? u.name : '') : 'Private user';
    const first = id => isFriend(id) || id === 'me' ? U(id).name.split(' ')[0] : 'Private user';
    const isFriend = id => !!S.me && S.friends.includes(id); // signed out: nobody is your friend yet
    S.blocked = S.blocked || [];
    S.likes = S.likes || {};
    S.comments = S.comments || {};
    S.shares = S.shares || [];
    S.follows = S.follows || [];
    S.notifSeen = S.notifSeen || 0; // people you follow (one way), and when you last opened notifications
    S.scheduled = S.scheduled || []; // pins waiting to post later (see "scheduling a pin for later")
    const isBlocked = id => S.blocked.includes(id);
    const shown = p => !p.archived && !isBlocked(p.userId);
    const postsOf = id => S.posts.filter(p => p.userId === id && shown(p)).sort((a, b) => b.ts - a.ts);
    let myGeo = null,
      watchId = null,
      following = null;

    /* where a moving friend is right now, along their street path.
       They travel at a steady speed, out to the end of the path and back again, forever. */
    const LIVE_SPEED_METERS_PER_SECOND = 8;  // about 18 mph, like driving slowly or biking
    const routeLengths = new Map();          // path → distance from the start to each point, in metres

    // straight-line distance between two [lat, lng] points, in metres (the haversine formula)
    function metersBetween([lat1, lng1], [lat2, lng2]) {
      const toRadians = degrees => degrees * Math.PI / 180;
      const latChange = toRadians(lat2 - lat1);
      const lngChange = toRadians(lng2 - lng1);
      const h = Math.sin(latChange / 2) ** 2 +
        Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(lngChange / 2) ** 2;
      return 2 * 6371000 * Math.asin(Math.sqrt(h));
    }

    function distancesAlong(route) {
      if (!routeLengths.has(route)) {
        const distances = [0];
        for (let i = 1; i < route.length; i++) {
          distances.push(distances[i - 1] + metersBetween(route[i - 1], route[i]));
        }
        routeLengths.set(route, distances);
      }
      return routeLengths.get(route);
    }

    function routePos(route, metersTravelled) {
      const distances = distancesAlong(route);
      const pathLength = distances[distances.length - 1];
      // out and back: after reaching the end, walk the path in reverse
      let along = metersTravelled % (2 * pathLength);
      if (along > pathLength) {
        along = 2 * pathLength - along;
      }
      // find the stretch of street we're on, and how far along it
      let i = 1;
      while (i < distances.length - 1 && distances[i] < along) {
        i++;
      }
      const stretchStart = distances[i - 1];
      const stretchLength = distances[i] - stretchStart;
      const fraction = stretchLength > 0 ? (along - stretchStart) / stretchLength : 0;
      const from = route[i - 1];
      const to = route[i];
      return [from[0] + (to[0] - from[0]) * fraction, from[1] + (to[1] - from[1]) * fraction];
    }

    function livePos(id) {
      if (id === 'me') return myGeo;
      const route = ROUTES[id];
      if (!route) return null;
      const secondsSoFar = Date.now() / 1000;
      return routePos(route, secondsSoFar * LIVE_SPEED_METERS_PER_SECOND);
    }
    // live location is only ever shown to friends
    const showsLive = id => {
      const u = U(id);
      return !!(u && u.live && (id === 'me' || isFriend(id)) && livePos(id));
    };

    function posOf(id) {
      if (showsLive(id)) return livePos(id);
      const last = postsOf(id)[0];
      if (last) return [last.lat, last.lng];
      return id === 'me' && S.me && S.me.home ? S.me.home : null; // where you were when you made your account
    }
    // someone you're not friends with: their pin lands a few hundred metres off, so it shows the area and not where they are
    function roughly(id, [a, b]) {
      let h = 7;
      for (const c of id) h = (h * 131 + c.charCodeAt(0)) | 0;
      const ang = (Math.abs(h) % 360) * Math.PI / 180,
        r = 0.0018 + (Math.abs(h >> 9) % 100) / 100 * 0.0022; // about 200 to 450 m
      return [a + Math.sin(ang) * r, b + Math.cos(ang) * r / Math.cos(a * Math.PI / 180)];
    }

    function jit(id, [a, b]) { // nudge people at the same place apart so every pin can be tapped
      let h = 0;
      for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
      const ang = (Math.abs(h) % 360) * Math.PI / 180,
        r = 0.00028;
      return [a + Math.sin(ang) * r, b + Math.cos(ang) * r];
    }

    function places() {
      const g = new Map(),
        t = Date.now();
      for (const p of S.posts) {
        if (!shown(p)) continue;
        const k = p.place.trim().toLowerCase();
        if (!k) continue;
        let c = g.get(k);
        if (!c) g.set(k, c = {
          key: k,
          name: p.place.trim(),
          lat: 0,
          lng: 0,
          n: 0,
          posts: [],
          week: new Set(),
          weekPins: 0,
          all: new Set()
        });
        c.lat += p.lat;
        c.lng += p.lng;
        c.n++;
        c.posts.push(p);
        c.all.add(p.userId);
        if (t - p.ts < WEEK) {
          c.week.add(p.userId);
          c.weekPins++;
        }
      }
      return [...g.values()].map(c => ({
          ...c,
          lat: c.lat / c.n,
          lng: c.lng / c.n
        }))
        .sort((a, b) => b.week.size - a.week.size || b.weekPins - a.weekPins);
    }

    /* ---------- toast ---------- */
    function toast(msg) {
      const t = $('#toast');
      t.textContent = msg;
      t.classList.add('show');
      clearTimeout(toast.t);
      toast.t = setTimeout(() => t.classList.remove('show'), 3200);
    }

    /* ---------- one thing on the map in focus ----------
       Opening anything on the map (a person's card, an event, a business, a city's window) puts it
       in focus: the map and everything else on it blur and fade back, and only that thing (and its
       pin) stays sharp (style.css: .something-picked). Closing it brings everything back, with the
       same smooth fade. Each open thing has its own key, so one closing doesn't end another's focus. */
    const pickedThings = new Map(); // key -> the element that stays sharp (or null)
    function setPicked(key, isOpen, element) {
      if (isOpen) {
        pickedThings.set(key, element || null);
      } else {
        pickedThings.delete(key);
      }
      const stillSharp = new Set([...pickedThings.values()].filter(Boolean));
      for (const old of document.querySelectorAll('.picked')) {
        if (!stillSharp.has(old)) {
          old.classList.remove('picked');
        }
      }
      for (const sharp of stillSharp) {
        sharp.classList.add('picked');
      }
      document.documentElement.classList.toggle('something-picked', pickedThings.size > 0);
    }
    window.PinsPick = setPicked;

    /* ---------- noticing when the app closed by itself ----------
       While the app is on screen it keeps a short trail of the last few things you tapped (and any
       error). Leaving the app normally (switching apps, locking the phone) marks it as closed
       properly. If it opens again and that mark is missing, it closed by itself (the phone ran
       out of memory, usually), so it says what you'd just done: that shows where the problem is. */
    const CRASH_TRAIL_KEY = 'pins.trail';
    const ON_SCREEN_KEY = 'pins.onScreen';
    const TRAIL_LENGTH = 6;

    function readTrail() {
      try {
        return JSON.parse(localStorage.getItem(CRASH_TRAIL_KEY)) || [];
      } catch (badSave) {
        return [];
      }
    }

    function addToTrail(what) {
      const trail = readTrail();
      trail.push(what);
      while (trail.length > TRAIL_LENGTH) {
        trail.shift();
      }
      try {
        localStorage.setItem(CRASH_TRAIL_KEY, JSON.stringify(trail));
      } catch (storageFull) {
        // nothing to do
      }
    }

    // a short name for what was tapped: its label, or its first few words
    function nameOfTapped(element) {
      const thing = element.closest('button, a, [role="button"], [aria-label], .ef-card, .cp-post, .news-pin, .pinwrap, .explore-window');
      if (!thing) {
        return null;
      }
      const label = thing.getAttribute('aria-label') || thing.textContent || thing.className || '';
      const SHORTEST = 40;
      return String(label).replace(/\s+/g, ' ').trim().slice(0, SHORTEST);
    }

    function markOnScreen(onScreen) {
      try {
        localStorage.setItem(ON_SCREEN_KEY, onScreen ? '1' : '0');
      } catch (storageFull) {
        // nothing to do
      }
    }

    // opening: did it close by itself last time?
    const closedByItself = localStorage.getItem(ON_SCREEN_KEY) === '1';
    if (closedByItself) {
      const lastThings = readTrail().filter(Boolean);
      const lastThing = lastThings[lastThings.length - 1];
      const SHOW_AFTER_OPENING_MS = 3500;
      if (lastThing) {
        setTimeout(() => toast('Pins closed by itself last time, right after: ' + lastThing), SHOW_AFTER_OPENING_MS);
      }
      // kept, so it can be looked at later (window.PinsLastClose in the browser's console)
      try {
        localStorage.setItem('pins.lastClose', JSON.stringify({ at: Date.now(), trail: lastThings }));
      } catch (storageFull) {
        // nothing to do
      }
    }
    window.PinsLastClose = () => JSON.parse(localStorage.getItem('pins.lastClose') || 'null');
    localStorage.removeItem(CRASH_TRAIL_KEY);
    markOnScreen(document.visibilityState === 'visible');

    document.addEventListener('visibilitychange', () => markOnScreen(document.visibilityState === 'visible'));
    window.addEventListener('pagehide', () => markOnScreen(false));
    document.addEventListener('click', event => {
      const name = nameOfTapped(event.target);
      if (name) {
        addToTrail(name);
      }
    }, { capture: true, passive: true });
    window.addEventListener('error', event => {
      addToTrail('error: ' + String(event.message || '').slice(0, 80));
    });

    /* ---------- map ---------- */
    // the 3D map (see map3d.js): tilted, with 3D buildings. It opens at city zoom (cityZoom in
    // map-settings.js), where the buildings stand, until it moves to your pin or where you are.
    const OPENING_ZOOM = (window.PINS_SETTINGS || {}).cityZoom || 16.4;
    const map = L.map('map').setView(CENTER, OPENING_ZOOM);
    const heatLayer = L.layerGroup().addTo(map);
    const pinLayer = L.layerGroup().addTo(map);
    const placeLayer = L.layerGroup().addTo(map); // a person's places, while their card is open
    const markers = new Map();
    let youDot = null;
    let pop = null; // the profile card open next to a pin: { id, big }
    let placeMode = null; // whose places are on the map right now (tap a person's pin)
    let placeHold = null,
      placeBack = null,
      placeFit = null,
      placeTok = 0; // keeps everyone off the map until they drop back in; the view to return to

    // the Pins logo: a push pin (round head on a needle)
    const LOGO_SVG =
      '<svg class="logo" viewBox="0 0 24 40" aria-hidden="true"><path class="lg-needle" d="M12 19v19.5" fill="none" stroke="#cfd3d8" stroke-width="2.2" stroke-linecap="round"/><circle class="lg-head" cx="12" cy="11" r="10" fill="#ff3347"/><circle class="lg-shine" cx="8.4" cy="7.4" r="3.2" fill="#fff" opacity=".55"/></svg>';
    const PIN_SVG =
      '<svg viewBox="0 0 34 46" aria-hidden="true"><path d="M17 44.5S32 27.4 32 16.5a15 15 0 0 0-30 0C2 27.4 17 44.5 17 44.5Z"/><circle cx="17" cy="16.5" r="5.5"/></svg>';
    // Two pin looks (switch in your profile): a sleek push pin, or the black teardrop.
    // Push pins: tiny with a solid top when zoomed out; zoom in and the top becomes the
    // person's picture and grows. Zoom far out and they shrink away.
    const TOPS = {
      red: '#e5383b',
      darkred: '#7d1222',
      black: '#0e0e10'
    };
    const PIN_SIZES = {
      10: [5, 10],
      11: [6, 12],
      12: [8, 14],
      13: [9, 16],
      14: [10, 18],
      15: [11, 20],
      16: [12, 22]
    }; // zoom: [top size, needle length]
    let pinGeo = {
      hs: 22,
      nl: 18,
      ps: 1,
      fdots: false
    };
    // your friends and you are full pins; people you aren't friends with (private) are small black dots
    const isDot = id => id !== 'me' && !isFriend(id);
    const FRIEND_DOT_ZOOM = 11; // zoomed out past this, friends are dots too
    const dotNow = id => isDot(id) || (pinGeo.fdots && id !== 'me');
    let clusterBack = null; // where you were before tapping into a cluster of dots

    // While the map is near your pin, your @username always shows under it, even zoomed out
    // where other people's names fade away. It pops in each time it comes into view.
    const MY_NAME_FIRST_ZOOM = 9;        // zoomed in this far or closer (about a whole metro area on screen)
    const MY_NAME_SMALLEST_SIZE = 0.85;  // zoomed out, your name never shrinks below this (1 = normal size)
    let myNameShowing = false;           // is your @username showing under your pin right now?

    // sets a CSS value on an element, but only if it's different from what's there now
    function setMapStyleValue(element, name, value) {
      if (element.style.getPropertyValue(name) !== value) {
        element.style.setProperty(name, value);
      }
    }

    function pinScale() {
      const z = Math.round(map.getZoom()),
        el = map.getContainer();
      const [hs, nl] = z < 10 ? [0, 0] : z >= 17 ? [13, 24] : PIN_SIZES[z];
      // pins get a little smaller as you zoom in, and a little bigger as you zoom out, but only until
      // the zoom where the business dots disappear: from there out, they stay that size
      // (follows the zoom frame by frame, even mid-pinch)
      const PIN_STOPS_GROWING_ZOOM = 15;  // the app zoom where business dots go away (see map3d.js)
      const BIGGEST_PIN_SIZE = 1;
      const SMALLEST_PIN_SIZE = 0.85;
      const PIN_SIZE_CHANGE_PER_ZOOM = 0.04;
      const zf = map.getZoom();
      const zoomedInPastStop = Math.max(0, zf - PIN_STOPS_GROWING_ZOOM);
      const ps = Math.max(SMALLEST_PIN_SIZE, BIGGEST_PIN_SIZE - zoomedInPastStop * PIN_SIZE_CHANGE_PER_ZOOM);
      const fdots = zf < FRIEND_DOT_ZOOM,
        ds = Math.max(0.4, Math.min(1, 0.4 + (zf - 3) * 0.075)); // dots: smaller the further out, never gone
      pinGeo = {
        hs,
        nl,
        ps,
        fdots
      };
      // Only change the map's size settings when they actually change. Each change makes the
      // browser restyle every pin, and this runs on every frame of a zoom.
      setMapStyleValue(el, '--ps', ps.toFixed(2));
      // the small profile and business cards follow the zoom:
      // they keep getting smaller the farther out you zoom, they're full size at the zoom where
      // buildings start to show, and they grow a little more as you zoom in past that
      const CARD_FULL_SIZE_ZOOM = 16;   // about where buildings start to show
      const CARD_SMALLEST_ZOOM = 8;     // at this zoom and farther out, cards are as small as they get
      const CARD_SMALLEST_SIZE = 0.5;
      const CARD_CLOSEST_ZOOM = 19;     // at this zoom and closer, cards are as big as they get
      const CARD_BIGGEST_SIZE = 1.15;
      let cardSize;
      if (zf <= CARD_FULL_SIZE_ZOOM) {
        const shareOfWayIn = Math.max(0, (zf - CARD_SMALLEST_ZOOM) / (CARD_FULL_SIZE_ZOOM - CARD_SMALLEST_ZOOM));
        cardSize = CARD_SMALLEST_SIZE + (1 - CARD_SMALLEST_SIZE) * shareOfWayIn;
      } else {
        const shareOfWayIn = Math.min(1, (zf - CARD_FULL_SIZE_ZOOM) / (CARD_CLOSEST_ZOOM - CARD_FULL_SIZE_ZOOM));
        cardSize = 1 + (CARD_BIGGEST_SIZE - 1) * shareOfWayIn;
      }
      // (in steps of 1%: each change restyles the whole page, so it shouldn't change every frame)
      setMapStyleValue(document.documentElement, '--card-scale', cardSize.toFixed(2));
      setMapStyleValue(el, '--ds', ds.toFixed(2));
      // your own @username is grown back up when the pins are small, so it stays readable
      const myNameScale = Math.max(1, MY_NAME_SMALLEST_SIZE / ps);
      setMapStyleValue(el, '--my-name-scale', myNameScale.toFixed(2));
      if (el.classList.contains('friends-dots') !== fdots) {
        el.classList.toggle('friends-dots', fdots);
        if (!zooming) spreadPins();
      }
      el.classList.toggle('pins-small', ps < 0.62); // small: names fade away
      setMapStyleValue(el, '--hs', hs + 'px');
      setMapStyleValue(el, '--nl', nl + 'px');
      setMapStyleValue(el, '--top', TOPS[S.prefs.top] || TOPS.red);
      el.classList.toggle('pins-far', hs === 0);
      el.classList.toggle('pins-faces', hs >= 18);
      el.classList.toggle('top-black', S.prefs.top === 'black');
    }
    // where the middle of a pin's head sits above its point, and how big the head is
    // people are teardrops; the places they've pinned are push pins (see placeIcon)
    const pinHead = id => id && dotNow(id) ? {
      y: 0,
      top: 8,
      size: 10
    } : {
      y: 28 * pinGeo.ps,
      top: 54 * pinGeo.ps,
      size: 40 * pinGeo.ps
    }; // middle of the head above the point, top of it, its size
    // a person on the map: a black circle (their picture inside, friends and you only) with a small point
    // underneath, pointing down at their username in a little black bubble
    const PIN_TIP = '<svg class="cp-tip" viewBox="0 0 14 10" aria-hidden="true"><path d="M1 0.5 L7 9 L13 0.5" /></svg>';

    function pinIcon(id) {
      const u = U(id),
        me = id === 'me',
        sel = !!(pop && pop.id === id);
      const who = me ? 'me' : isFriend(id) ? 'pin-friend' : 'st';
      const src = facePic(u),
        face = src ? `<img src="${esc(src)}" alt="">` : (me || isFriend(id)) ? SIL : '<i class="cp-dot"></i>';
      // your own @username stays on while the map is near your pin (see updateMyName)
      const myNameOn = me && myNameShowing;
      const cls = ['cpin', who, isDot(id) && 'dot', showsLive(id) && 'live', sel && 'sel', myNameOn && 'name-on']
        .filter(Boolean).join(' ');
      return L.divIcon({
        className: 'pinwrap',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<div class="${cls}" style="--c:${esc(u.color)}"><i class="cp-mini"></i><span class="cp-face">${face}</span>${PIN_TIP}<span class="cp-nm">@${esc(u.handle)}</span></div>`
      });
    }

    function drawPins() {
      pinLayer.clearLayers();
      markers.clear();
      const ids = S.users.map(u => u.id).concat(S.me ? ['me'] : []);
      for (const id of ids) {
        if (isBlocked(id)) continue;
        // only you and your friends are on the map; people you aren't friends with aren't shown
        const isMeOrFriend = id === 'me' || isFriend(id);
        if (!isMeOrFriend) continue;
        const off = (placeMode && id !== placeMode) || (placeHold && id !==
        placeHold); // showing someone's places: everyone else waits, hidden
        const p = posOf(id);
        if (!p) continue;
        const m = L.marker(showsLive(id) ? p : canSee(id) ? jit(id, p) : roughly(id, p), {
          icon: pinIcon(id),
          title: nameOf(U(id)),
          riseOnHover: true,
          zIndexOffset: pop && pop.id === id ? 2000 : id === 'me' ? 1000 : isFriend(id) ? 500 : 0,
        }).on('click', e => {
          if (dotNow(id)) {
            const ll = e.target.getLatLng(),
              pt = map.latLngToContainerPoint(ll);
            const near = [...markers].some(([o, om]) => o !== id && dotNow(o) && map.latLngToContainerPoint(om
              .getLatLng()).distanceTo(pt) < 26);
            if (near) {
              if (!clusterBack) clusterBack = {
                center: map.getCenter(),
                zoom: map.getZoom()
              }; // remember where you were (only the first time)
              return map.flyTo(ll, Math.min(18, map.getZoom() + 3), {
                duration: 0.7
              });
            }
          }
          openPop(id);
        }).addTo(pinLayer);
        if (off && m.getElement()) m.getElement().classList.add('away');
        // invisible on the map: only you see your pin, faded, so you know nobody else can
        if (id === 'me' && iAmInvisible() && m.getElement()) m.getElement().classList.add('me-invisible');
        markers.set(id, m);
      }
      updateMyName();
      spreadPins();
      // lets the friend wheel know the people on the map may have changed
      document.dispatchEvent(new CustomEvent('pins:pins-drawn'));
    }

    /* ---------- your @username under your pin ---------- */

    // your own pin on the map (its element), if it's there
    function myPinElement() {
      const myMarker = markers.get('me');
      if (!myMarker || !myMarker.getElement()) {
        return null;
      }
      return myMarker.getElement().querySelector('.cpin.me');
    }

    // true when your pin is on the screen and the map isn't zoomed way out
    function mapIsNearMyPin() {
      const myMarker = markers.get('me');
      if (!myMarker) {
        return false;
      }
      if (map.getZoom() < MY_NAME_FIRST_ZOOM) {
        return false;
      }
      const pinOnScreen = map.latLngToContainerPoint(myMarker.getLatLng());
      const screenSize = map.getSize();
      const insideLeftAndRight = pinOnScreen.x >= 0 && pinOnScreen.x <= screenSize.x;
      const insideTopAndBottom = pinOnScreen.y >= 0 && pinOnScreen.y <= screenSize.y;
      return insideLeftAndRight && insideTopAndBottom;
    }

    // a quick pop: your name grows out from under your pin, a little too big, then settles
    function popMyName() {
      const myPin = myPinElement();
      const nameBubble = myPin && myPin.querySelector('.cp-nm');
      if (!nameBubble || calm() || !nameBubble.animate) {
        return; // people who turned off motion just see their name
      }
      nameBubble.animate([
        { transform: 'scale(0.3)', opacity: 0 },
        { transform: 'scale(1.15)', opacity: 1, offset: 0.6 },
        { transform: 'scale(1)', opacity: 1 }
      ], {
        duration: 380,
        easing: 'ease-out'
      });
    }

    // Runs when the map moves and when the pins are drawn again. Your name shows while the
    // map is near your pin, and pops in at the moment the map comes near.
    function updateMyName() {
      const nearNow = mapIsNearMyPin();
      const justCameNear = nearNow && !myNameShowing;
      myNameShowing = nearNow;
      const myPin = myPinElement();
      if (myPin) {
        myPin.classList.toggle('name-on', nearNow);
      }
      if (justCameNear) {
        popMyName();
      }
    }
    // pins never overlap. Each pin's whole footprint (circle, point and name bubble) is a box. Pins are placed
    // one at a time, most important first (the one you tapped, you, their places, friends, everyone else), each
    // in the nearest free spot around where it really is. If there's no room nearby it waits, hidden, until you
    // zoom in further. Zoomed out, people are just dots and don't need room.
    const pinShift = new Map();
    const SPOTS = (() => { // nearby spots to try, nearest first
      const o = [
        [0, 0]
      ];
      for (let r = 6; r <= 96; r += 6) {
        const n = Math.max(6, Math.round(2 * Math.PI * r / 9));
        for (let k = 0; k < n; k++) {
          const a = -Math.PI / 2 + k / n * 2 * Math.PI;
          o.push([Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]);
        }
      }
      return o;
    })();
    const SPOTS_UPTO = r => SPOTS.findIndex(([x, y]) => Math.hypot(x, y) > r + 1);
    SPOTS_UPTO[30] = SPOTS_UPTO(30);
    SPOTS_UPTO[60] = SPOTS_UPTO(60);

    function spreadPins() {
      updateFriendStacks(); // friends in a bubble don't take up room
      fadeFarPins(); // first decide who's far away (they don't take up room)
      pinShift.clear();
      const ps = pinGeo.ps,
        gap = 3,
        items = [];
      for (const [id, m] of markers) {
        if ((placeMode && id !== placeMode) || (placeHold && id !== placeHold)) continue; // off the map for now
        const el = m.getElement() && m.getElement().querySelector('.cpin');
        if (!el) continue;
        // dots are tiny, far-away pins gather together, and friends in a bubble are hidden: none need room
        const inStack = m.getElement().dataset.inStack === 'yes';
        if (dotNow(id) || el.classList.contains('far-away') || inStack) {
          el.style.translate = '';
          el.classList.remove('crowded');
          setFoldedCount(el, null, 0);
          continue;
        }
        const p = map.latLngToLayerPoint(m.getLatLng());
        // names show when pins are big enough. Your own name also shows (kept readable)
        // whenever the map is near your pin, so it gets room too.
        const myNameOn = id === 'me' && myNameShowing;
        const nameShown = ps >= 0.62 || myNameOn;
        const nm = nameShown ? Math.min(110, 16 + ('@' + U(id).handle).length * 6.2) : 0;
        const nameSize = myNameOn ? Math.max(ps, MY_NAME_SMALLEST_SIZE) : ps;
        const rank = pop && pop.id === id ? 0 : id === 'me' ? 1 : isFriend(id) ? 3 : 4;
        items.push({
          id,
          el,
          latLng: m.getLatLng(),
          rank,
          x: p.x,
          y: p.y,
          w: Math.max(44 * ps, nm * nameSize),
          top: 50 * ps,
          bot: nm ? 6 * ps + 20 * nameSize : 4 * ps
        });
      }
      placeLayer.eachLayer(m => {
        const el = m.getElement() && m.getElement().querySelector('.plpin');
        if (!el) return;
        const p = map.latLngToLayerPoint(m.getLatLng());
        items.push({
          el,
          latLng: m.getLatLng(),
          rank: 2,
          x: p.x,
          y: p.y,
          w: 46 * ps,
          top: 64 * ps,
          bot: 2 * ps
        });
      });
      // only what's on screen (plus a margin) needs room
      const tl = map.containerPointToLayerPoint([-150, -150]),
        br = map.containerPointToLayerPoint(map.getSize().add([150, 150]));
      items.sort((a, b) => a.rank - b.rank);
      const placed = [],
        place = q => placed.push(q);
      const free = (it, x, y) => {
        for (const q of placed)
          if (Math.abs(q.x - x) < (q.w + it.w) / 2 + gap && y - it.top < q.y + q.bot + gap && q.y - q.top < y + it
            .bot + gap) return false;
        return true;
      };
      const crowdedOnes = []; // pins with no room right now: they fold into a nearby pin's count
      for (const it of items) {
        if (it.x < tl.x || it.x > br.x || it.y < tl.y || it.y > br.y) {
          it.el.style.translate = '';
          it.el.classList.remove('crowded');
          continue;
        }
        // how far a pin may move to find room: strangers a little, friends more, you and the one you tapped the most
        const lim = it.rank >= 4 ? SPOTS_UPTO[30] : SPOTS.length; // friends get as much room as they need, so they show
        let spot = null;
        for (let k = 0; k < lim; k++) {
          const [dx, dy] = SPOTS[k];
          if (free(it, it.x + dx, it.y + dy)) {
            spot = SPOTS[k];
            break;
          }
        }
        it.el.classList.toggle('crowded', !spot);
        if (!spot) {
          it.el.style.translate = '';
          crowdedOnes.push(it);
          continue;
        }
        place({
          x: it.x + spot[0],
          y: it.y + spot[1],
          w: it.w,
          top: it.top,
          bot: it.bot,
          item: it // which pin this is, for the "+3" counts below
        });
        if (it.id) pinShift.set(it.id, spot);
        it.el.style.translate = spot[0] || spot[1] ? `${spot[0]}px ${spot[1]}px` : '';
      }
      showFoldedCounts(items, placed, crowdedOnes);
    }

    /* ---------- crowded pins fold into a count ----------
       A pin with no room to show folds into the nearest pin that has room, and that pin shows
       how many it stands for, like "+3" (clusterPins in map-settings.js). Tap the count to zoom in. */
    function showFoldedCounts(items, placed, crowdedOnes) {
      const countFor = new Map(); // a pin with room -> how many crowded pins folded into it
      if (map.clustersPins()) {
        for (const crowded of crowdedOnes) {
          const nearest = nearestPlacedPin(placed, crowded);
          if (nearest) {
            const countSoFar = countFor.get(nearest.item) || 0;
            countFor.set(nearest.item, countSoFar + 1);
          }
        }
      }
      for (const it of items) {
        setFoldedCount(it.el, it.latLng, countFor.get(it) || 0);
      }
    }

    // the pin with room that's closest to where a crowded pin really is
    function nearestPlacedPin(placed, crowded) {
      let nearest = null;
      let nearestDistance = Infinity;
      for (const placedPin of placed) {
        const distance = Math.hypot(placedPin.x - crowded.x, placedPin.y - crowded.y);
        if (distance < nearestDistance) {
          nearest = placedPin;
          nearestDistance = distance;
        }
      }
      return nearest;
    }

    // shows "+3" on a pin, or takes the count away when it's 0
    function setFoldedCount(pinElement, latLng, count) {
      let badge = pinElement.querySelector(':scope > .fold-count');
      if (count === 0) {
        if (badge) badge.remove();
        return;
      }
      if (!badge) {
        badge = document.createElement('button');
        badge.type = 'button';
        badge.className = 'fold-count';
        // a tap zooms in on this spot, so the folded pins get room to show
        badge.addEventListener('click', event => {
          event.stopPropagation(); // a tap on the count isn't a tap on the pin
          const ZOOM_IN_STEPS = 2;
          const CLOSEST_ZOOM = 18;
          const zoomTo = Math.min(CLOSEST_ZOOM, map.getZoom() + ZOOM_IN_STEPS);
          map.flyTo(badge.foldedAt, zoomTo, { duration: 0.7 });
        });
        pinElement.appendChild(badge);
      }
      badge.foldedAt = latLng;
      const label = '+' + count;
      if (badge.textContent !== label) {
        badge.textContent = label;
        const pinsWord = count === 1 ? 'pin' : 'pins';
        badge.setAttribute('aria-label', `${count} more ${pinsWord} here. Tap to zoom in`);
      }
    }
    /* ---------- far-away people fade and gather into dots ----------
       Tilt the map back and look out across the area: people far off in the distance shrink to
       small, faint dots that sit together at their real spots (instead of stacking up into a pile
       of pins). Drag toward them and they fade in and grow back into full pins.
       Zooming out works the same way: the camera rises, everyone is "closer" for the size of the
       view, so they show clearly again.

       How far counts as "far" depends on how high the camera is: a pin 3 km away is far when
       you're down among the buildings, but close when you're looking at the whole region. */
    const FAR_STARTS_FADING = 4;    // ground distance ÷ camera height: past this, a pin starts to fade
    const FAR_ALL_THE_WAY = 12;     // ...and at this it's as faint as it gets
    const FAR_FAINTEST = 0.3;       // how see-through the faintest pins get (0 = invisible)
    const FAR_BECOMES_DOT = 6;      // past this, a pin shrinks to a dot

    function fadeFarPins() {
      const camera = map.gl && map.gl.getFreeCameraOptions().position;
      if (!camera) {
        return;
      }
      const cameraSpot = camera.toLngLat();
      const cameraHeight = Math.max(1, camera.toAltitude());
      for (const [id, marker] of markers) {
        const pinElement = marker.getElement() && marker.getElement().querySelector('.cpin');
        if (!pinElement) {
          continue;
        }
        // you, and whoever's profile is open, always stay clear
        const alwaysClear = id === 'me' || (pop && pop.id === id);
        const where = marker.getLatLng();
        const groundDistance = metersBetween([cameraSpot.lat, cameraSpot.lng], [where.lat, where.lng]);
        const farness = alwaysClear ? 0 : groundDistance / cameraHeight;

        // 1 = fully clear, down to FAR_FAINTEST far away
        const shareOfWayFar = Math.min(1, Math.max(0, (farness - FAR_STARTS_FADING) / (FAR_ALL_THE_WAY - FAR_STARTS_FADING)));
        const clearness = 1 - shareOfWayFar * (1 - FAR_FAINTEST);
        // (only when it changed: this runs on every frame the map moves, for every pin)
        setMapStyleValue(pinElement, '--far-fade', clearness.toFixed(2));

        const isFar = farness > FAR_BECOMES_DOT;
        if (pinElement.classList.contains('far-away') !== isFar) {
          pinElement.classList.toggle('far-away', isFar);
        }
      }
    }

    /* ---------- friends stack together until you're close ----------
       Zoomed out farther than friendStacksUntilZoom (map-settings.js: where the buildings show),
       friends near each other share one bubble: their faces side by side, and how many friends
       are in it. Zoom in that close and everyone gets their own pin again.
       Tap a bubble to zoom in on those friends.
       Who's in which bubble is worked out as if the map were flat, so it only changes when the
       zoom does (not while you drag, turn or tilt), and never while the map is moving. */
    const STACK_SETTINGS = window.PINS_SETTINGS || {};
    const STACK_UNTIL_ZOOM = STACK_SETTINGS.friendStacksUntilZoom || 16;
    const STACK_LANDING_ZOOM = STACK_SETTINGS.cityZoom || 16.4;   // a tap lands here when everyone fits
    const STACK_LANDING_TILT = STACK_SETTINGS.cityTilt || 60;
    const STACK_ROOM_PIXELS = 110;   // friends closer together than this share a bubble
    const STACK_MOST_FACES = 3;      // faces shown in a bubble (the number counts everyone in it)
    const STACK_FLIGHT_SECONDS = 1.2;
    const stackLayer = L.layerGroup().addTo(map);
    let stacksDrawnFor = null;       // which bubbles are on the map now ('' = none), so they're only redrawn when that changes
    let friendsInStacks = new Set(); // friends whose own pin is hidden, because they're in a bubble

    // where a spot would be, in pixels, on a flat map (not tilted or turned) at this zoom
    function flatPixels(latLng, zoom) {
      const SQUARE_PIXELS = 256;   // the app's zoom numbers count 256-pixel map squares
      const worldPixels = SQUARE_PIXELS * Math.pow(2, zoom);
      const latInRadians = latLng.lat * Math.PI / 180;
      const x = (latLng.lng + 180) / 360 * worldPixels;
      const mercatorY = Math.log(Math.tan(latInRadians) + 1 / Math.cos(latInRadians));
      const y = (1 - mercatorY / Math.PI) / 2 * worldPixels;
      return { x, y };
    }

    // true when friends should be in bubbles right now
    function friendsStackNow() {
      const showingSomeonesPlaces = Boolean(placeMode || placeHold);
      return map.getZoom() < STACK_UNTIL_ZOOM && !showingSomeonesPlaces;
    }

    function compareIds(a, b) {
      if (a.id < b.id) {
        return -1;
      }
      if (a.id > b.id) {
        return 1;
      }
      return 0;
    }

    // friends near each other, in groups: [{ members: [{ id, latLng, flat }], middle: [lat, lng] }]
    function groupFriends() {
      const zoom = map.getZoom();
      const friends = [];
      let me = null;
      for (const [id, marker] of markers) {
        const profileIsOpen = Boolean(pop && pop.id === id); // whoever's card is open keeps their own pin
        if (profileIsOpen) {
          continue;
        }
        const latLng = marker.getLatLng();
        const person = { id, latLng, flat: flatPixels(latLng, zoom) };
        if (id === 'me') {
          me = person;
        } else {
          friends.push(person);
        }
      }
      // the same order every time, so the same friends end up together
      friends.sort(compareIds);
      // you go first, so friends close to you share your bubble (with you in the middle of it)
      if (me) {
        friends.unshift(me);
      }
      const groups = [];
      for (const friend of friends) {
        const nearbyGroup = groups.find(group => {
          const distance = Math.hypot(group.firstSpot.x - friend.flat.x, group.firstSpot.y - friend.flat.y);
          return distance <= STACK_ROOM_PIXELS;
        });
        if (nearbyGroup) {
          nearbyGroup.members.push(friend);
        } else {
          groups.push({ firstSpot: friend.flat, members: [friend] });
        }
      }
      // you on your own don't get a bubble: you keep your own pin
      const youAlone = group => group.members.length === 1 && group.members[0].id === 'me';
      const youAloneAt = groups.findIndex(youAlone);
      if (youAloneAt >= 0) {
        groups.splice(youAloneAt, 1);
      }
      // each bubble sits in the middle of its friends (or right on your spot, when you're in it)
      for (const group of groups) {
        const youInIt = group.members.find(member => member.id === 'me');
        if (youInIt) {
          group.middle = [youInIt.latLng.lat, youInIt.latLng.lng];
          continue;
        }
        let latTotal = 0;
        let lngTotal = 0;
        for (const member of group.members) {
          latTotal += member.latLng.lat;
          lngTotal += member.latLng.lng;
        }
        group.middle = [latTotal / group.members.length, lngTotal / group.members.length];
      }
      return groups;
    }

    // a bubble's insides: up to three faces, then how many friends are in it (when it's 2 or more)
    // When you're in it, you're in the middle: one friend on your left, one on your right.
    function stackHtml(group) {
      const count = group.members.length;
      const you = group.members.find(member => member.id === 'me');
      let shown = group.members.slice(0, STACK_MOST_FACES);
      if (you) {
        const friendsInIt = group.members.filter(member => member.id !== 'me');
        const leftFriend = friendsInIt[0];
        const rightFriend = friendsInIt[1];
        shown = [leftFriend, you, rightFriend].filter(Boolean);
      }
      let faces = '';
      for (const member of shown) {
        const user = U(member.id);
        const photo = facePic(user);
        const face = photo ? `<img src="${esc(photo)}" alt="">` : SIL;
        const youClass = member.id === 'me' ? ' fs-you' : '';
        faces += `<span class="fs-face${youClass}" style="--c:${esc(user.color)}">${face}</span>`;
      }
      const countHtml = count >= 2 ? `<span class="fs-count">${count}</span>` : '';
      let label = count === 1 ? `${first(group.members[0].id)}. Tap to zoom in` : `${count} friends here. Tap to zoom in`;
      if (you) {
        label = `You and ${count - 1} ${count - 1 === 1 ? 'friend' : 'friends'} here. Tap to zoom in`;
      }
      return `<div class="friend-stack" role="button" aria-label="${esc(label)}">${faces}${countHtml}</div>`;
    }

    // Tap a bubble: zoom in on its friends. If they all fit on screen close up, the map goes right in
    // to where the buildings show (and everyone gets their own pin). If they're spread out, it zooms
    // in just far enough to fit them, and the bubble splits into smaller ones.
    function zoomIntoStack(group) {
      const zoomNow = map.getZoom();
      let widest = 0;
      for (const member of group.members) {
        for (const other of group.members) {
          const across = Math.max(Math.abs(member.flat.x - other.flat.x), Math.abs(member.flat.y - other.flat.y));
          widest = Math.max(widest, across);
        }
      }
      const screenSize = map.getSize();
      const roomToFitThem = Math.min(screenSize.x, screenSize.y) * 0.5;
      let zoomTo = STACK_LANDING_ZOOM;
      if (widest > 0) {
        const zoomThatFitsThem = zoomNow + Math.log2(roomToFitThem / widest);
        zoomTo = Math.min(STACK_LANDING_ZOOM, zoomThatFitsThem);
      }
      zoomTo = Math.max(zoomTo, zoomNow + 1); // always at least a step closer
      const options = { duration: STACK_FLIGHT_SECONDS };
      const landsWhereBuildingsShow = zoomTo >= STACK_UNTIL_ZOOM;
      if (landsWhereBuildingsShow) {
        options.pitch = STACK_LANDING_TILT; // tilted back, so the buildings stand up
      }
      map.flyTo(group.middle, zoomTo, options);
    }

    // hides the pins of friends who are in a bubble, and shows everyone else's.
    // (A mark on the pin's outer box: it stays even when the pin's picture is redrawn.)
    function hideFriendPinsInStacks() {
      for (const [id, marker] of markers) {
        const box = marker.getElement();
        if (!box) {
          continue;
        }
        const inStack = friendsInStacks.has(id);
        if (inStack && box.dataset.inStack !== 'yes') {
          box.dataset.inStack = 'yes';
        }
        if (!inStack && box.dataset.inStack) {
          delete box.dataset.inStack;
          breakOffFromBubble(id, marker);
        }
      }
    }

    // where each person's bubble was, so their pin can come out of that spot when it breaks off
    const bubbleSpotOf = new Map(); // id -> [lat, lng]
    const BREAK_OFF_MS = 520;

    // a pin leaving its bubble: it starts small at the bubble and slides out to its own spot
    function breakOffFromBubble(id, marker) {
      const bubbleSpot = bubbleSpotOf.get(id);
      bubbleSpotOf.delete(id);
      const pin = marker.getElement() && marker.getElement().firstElementChild;
      if (!bubbleSpot || !pin || calm()) {
        return;
      }
      const from = map.latLngToContainerPoint(L.latLng(bubbleSpot[0], bubbleSpot[1]));
      const to = map.latLngToContainerPoint(marker.getLatLng());
      const moveX = from.x - to.x;
      const moveY = from.y - to.y;
      pin.animate([
        { transform: `translate(${moveX}px, ${moveY}px) scale(.6)`, opacity: 0.3 },
        { transform: 'translate(0, 0) scale(1)', opacity: 1 }
      ], { duration: BREAK_OFF_MS, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    }

    // the bubbles on the map now: who's in each one and where it sits
    let bubblesOnMap = [];
    function rememberBubbleSpots() {
      for (const bubble of bubblesOnMap) {
        for (const member of bubble.members) {
          bubbleSpotOf.set(member.id, bubble.middle);
        }
      }
    }

    function updateFriendStacks() {
      // never regroup while the map is moving: that waits until it stops (the zoom bar, a pinch
      // or a flight all end with "zoomend"). Pins drawn again meanwhile keep their last state.
      const mapIsMoving = Boolean(map.gl && map.gl.isMoving());
      const drawnBefore = stacksDrawnFor !== null;
      if (mapIsMoving && drawnBefore) {
        hideFriendPinsInStacks();
        return;
      }
      if (!friendsStackNow()) {
        rememberBubbleSpots();
        friendsInStacks = new Set();
        hideFriendPinsInStacks();
        if (stacksDrawnFor !== '') {
          stackLayer.clearLayers();
          bubblesOnMap = [];
          stacksDrawnFor = '';
        }
        return;
      }
      const groups = groupFriends();
      friendsInStacks = new Set();
      for (const group of groups) {
        for (const member of group.members) {
          friendsInStacks.add(member.id);
        }
      }
      // if someone is about to break off, remember where their bubble was (see breakOffFromBubble)
      rememberBubbleSpots();
      hideFriendPinsInStacks();
      // only redraw the bubbles when who's in them, or where they are, has changed
      const drawingKey = groups.map(group => {
        const ids = group.members.map(member => member.id).join('+');
        const spot = group.middle.map(number => number.toFixed(5)).join(',');
        return ids + '@' + spot;
      }).join('|');
      if (drawingKey === stacksDrawnFor) {
        return;
      }
      stacksDrawnFor = drawingKey;
      stackLayer.clearLayers();
      bubblesOnMap = groups;
      for (const group of groups) {
        const bubble = L.marker(group.middle, {
          icon: L.divIcon({
            className: 'pinwrap',
            iconSize: [0, 0],
            iconAnchor: [0, 0],
            html: stackHtml(group)
          }),
          zIndexOffset: 400 // under your own pin, over everything else
        });
        bubble.on('click', () => zoomIntoStack(group));
        bubble.addTo(stackLayer);
      }
    }

    const PL_EASE = 'cubic-bezier(.2,.8,.2,1)';

    // a place someone pinned in: just the Pins logo pin. Tap it to see the post.
    function placeIcon(c) {
      return L.divIcon({
        className: 'pinwrap',
        iconSize: [0, 0],
        iconAnchor: [0, 0],
        html: `<div class="plpin logo-pin" aria-label="A pin. Tap to see the post">${LOGO_SVG}</div>`
      });
    }

    // a pin falls out of the sky onto its spot, squashes as it lands, bounces once and settles
    function pinLatLng(id) {
      const marker = markers.get(id);
      return marker ? marker.getLatLng() : null;
    }

    function slamPinDown(el, delay) {
      if (!el) return;
      const fallFrom = -(el.getBoundingClientRect().top + 80);  // just above the top of the screen
      el.animate([
        { transform: `translateY(${fallFrom}px) scale(.9, 1.15)`, easing: 'cubic-bezier(.5, 0, 1, .6)' },
        { transform: 'translateY(0) scale(.88, 1.2)', offset: 0.55 },
        { transform: 'translateY(0) scale(1.4, .6)', offset: 0.6, easing: 'cubic-bezier(.2, .8, .3, 1)' },
        { transform: 'translateY(-6px) scale(.95, 1.08)', offset: 0.8, easing: 'ease-in' },
        { transform: 'translateY(0) scale(1)' }
      ], { duration: 700, delay, fill: 'backwards' });
    }

    /* ---------- tapping one of their pins: a small preview of that post pops up above it ----------
       Tap the preview to open their posts full screen. */
    const postPeek = document.createElement('button');
    postPeek.type = 'button';
    postPeek.className = 'post-peek';
    postPeek.hidden = true;
    document.body.appendChild(postPeek);
    let peekPlace = null;   // the place whose post is showing

    // the clock time a post was taken, like "12:34 PM"
    function clockTime(ts) {
      return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }

    function showPostPeek(c) {
      const post = c.last;
      peekPlace = c;
      noteDialPin(c);
      // the map turns to the time of day the post was taken: noon looks like day, late night like night
      if (map.showLightFrom) {
        map.showLightFrom({ lat: c.lat, lng: c.lng }, new Date(post.ts));
      }
      const photo = post.photos[0];
      postPeek.innerHTML = `
        ${photo ? `<span class="pp-photo">${mini(photo)}</span>` : ''}
        <span class="pp-text">
          <b>📍 ${esc(c.name)}</b>
          <small>${ago(post.ts)}${c.n > 1 ? ` · ${c.n} posts here` : ''}</small>
          ${post.caption ? `<span class="pp-cap">${esc(post.caption)}</span>` : ''}
        </span>`;
      postPeek.setAttribute('aria-label', `Post at ${c.name}. Tap to open it`);
      const wasAlreadyShowing = !postPeek.hidden;
      postPeek.hidden = false;
      placePostPeek();
      slidePeekIntoView();
      if (wasAlreadyShowing) {
        // moving from one pin to the next (like with the dial): a soft fade, not a new pop
        postPeek.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
      } else {
        postPeek.animate([{ opacity: 0, scale: '.85' }, { opacity: 1, scale: '1' }],
          { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      }
    }

    function hidePostPeek() {
      postPeek.hidden = true;
      peekPlace = null;
      // the map goes back to the real time of day
      if (map.showLightNow) {
        map.showLightNow();
      }
    }

    // sits just above the pin, and moves with the map
    // The preview always sits right above its pin and moves with the map (it never jumps).
    // If the pin is too close to an edge for it to fit, the map slides over a little instead
    // (see slidePeekIntoView), carrying the pin and its preview onto the screen together.
    function placePostPeek() {
      if (!peekPlace || postPeek.hidden) return;
      const spot = peekSpot();
      postPeek.style.translate = `${spot.left}px ${spot.top}px`;
    }

    // where the preview goes: centered right above the pin
    function peekSpot() {
      const spot = map.latLngToContainerPoint([peekPlace.lat, peekPlace.lng]);
      const box = map.getContainer().getBoundingClientRect();
      const PIN_HEIGHT = 44;
      const left = box.left + spot.x - postPeek.offsetWidth / 2;
      const top = box.top + spot.y - PIN_HEIGHT - postPeek.offsetHeight - 8;
      return { left, top };
    }

    // slide the map just enough that the preview (above its pin) fits on the screen
    function slidePeekIntoView() {
      if (!peekPlace || postPeek.hidden) return;
      const spot = peekSpot();
      // how far from each screen edge it has to stay (the side bar takes up the right edge)
      const EDGE_GAP = 10;
      const SIDE_BAR_ROOM = 84;
      const leftmost = EDGE_GAP;
      const rightmost = window.innerWidth - SIDE_BAR_ROOM - postPeek.offsetWidth;
      const topmost = EDGE_GAP;
      const bottommost = window.innerHeight - EDGE_GAP - postPeek.offsetHeight;
      let slideX = 0;
      let slideY = 0;
      if (spot.left < leftmost) slideX = spot.left - leftmost;
      if (spot.left > rightmost) slideX = spot.left - rightmost;
      if (spot.top < topmost) slideY = spot.top - topmost;
      if (spot.top > bottommost) slideY = spot.top - bottommost;
      const fitsAlready = slideX === 0 && slideY === 0;
      if (fitsAlready) return;
      map.panBy([slideX, slideY], { duration: calm() ? 0 : 0.45, easeLinearity: 0.25 });
    }
    map.on('move', placePostPeek);
    // a quick tap somewhere else closes the preview,
    // but dragging or pinching the map keeps it up, stuck to its pin
    const TAP_MOVE_LIMIT = 8; // pixels a finger can slide and still count as a tap
    // Turning, tilting or pinching the map never closes it either:
    // a touch with two fingers, or one where the map turned or moved, isn't a tap.
    let pressStart = null;
    let fingersDown = 0;
    // how the map is sitting right now, to tell afterwards whether it turned or moved
    const mapPosition = () => {
      const center = map.getCenter();
      return `${center.lat.toFixed(6)},${center.lng.toFixed(6)},${map.getZoom().toFixed(2)},` +
        `${map.getBearing().toFixed(1)},${map.getPitch().toFixed(1)}`;
    };
    document.addEventListener('pointerdown', event => {
      fingersDown += 1;
      if (fingersDown > 1) {
        pressStart = null; // a second finger: this is a pinch or a turn, not a tap
        return;
      }
      pressStart = { x: event.clientX, y: event.clientY, mapWas: mapPosition() };
    });
    const fingerLifted = () => {
      fingersDown = Math.max(0, fingersDown - 1);
    };
    document.addEventListener('pointercancel', () => {
      fingerLifted();
      pressStart = null;
    });
    document.addEventListener('pointerup', event => {
      fingerLifted();
      const start = pressStart;
      pressStart = null;
      if (postPeek.hidden || !start) return;
      const slid = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      const mapStayedStill = mapPosition() === start.mapWas;
      const wasTap = slid < TAP_MOVE_LIMIT && mapStayedStill;
      // taps inside the open post (or its comments) don't count: the little window waits behind it
      const tappedPeekOrPin = event.target.closest('.post-peek, .plpin, #viewer, .comments, .dock-dial');
      if (wasTap && !tappedPeekOrPin) {
        hidePostPeek();
        // the map tap that closed it shouldn't also close the person's profile (see the map's click handler)
        postPeek.dataset.closedAt = String(performance.now());
      }
    });

    /* ---------- scrolling through someone's pins with the side bar dial ----------
       While a person's pins are on the map, the side bar becomes a dial (see "pin dial" further down).
       Scrolling it up goes to their next pin (newest first): the map glides there and the pin's
       little post window opens. Scrolling down goes back, and stops on the first pin
       (it stays there no matter how far down you scroll). */
    let dialRows = null;   // their pins, newest first (null when nobody's pins are showing)
    let dialIndex = -1;    // which pin the dial is on (-1: none yet, all pins in view)

    // tell the dial how many pins there are and which one is showing
    function tellDial() {
      const count = dialRows ? dialRows.length : 0;
      document.dispatchEvent(new CustomEvent('pins:pin-dial', { detail: { count, index: dialIndex } }));
    }

    // a pin's post window opened (by the dial or a tap on the pin): the dial moves to that pin
    function noteDialPin(place) {
      if (!dialRows) return;
      const index = dialRows.findIndex(row => row.key === place.key);
      if (index === -1 || index === dialIndex) return;
      dialIndex = index;
      tellDial();
    }

    function goToDialPin(index) {
      if (!dialRows) return;
      const lastIndex = dialRows.length - 1;
      // the dial stops at both ends: once you're on a pin, scrolling down past the
      // first one stays on it (it never drops back out to all of their pins)
      const lowest = dialIndex >= 0 ? 0 : -1;
      const target = Math.min(Math.max(index, lowest), lastIndex);
      if (target === dialIndex) return;
      if (target === -1) {
        // back past the first pin: close the post window and show all their pins again
        dialIndex = -1;
        hidePostPeek();
        if (placeFit) {
          map.flyTo(placeFit.center, placeFit.zoom, { duration: 0.7 });
        }
        tellDial();
        return;
      }
      const place = dialRows[target];
      const CLOSE_UP_ZOOM = 15;
      const zoom = Math.max(map.getZoom(), CLOSE_UP_ZOOM);
      // nearby pins: a smooth straight glide. Pins in another town: a flight that zooms out and back in.
      const FAR_AWAY_METERS = 20000;
      const farAway = map.distance(map.getCenter(), [place.lat, place.lng]) > FAR_AWAY_METERS;
      if (farAway || !map.smoothMoveTo) {
        map.flyTo([place.lat, place.lng], zoom, { duration: 1.2 });
      } else {
        const GLIDE_SECONDS = 0.9;
        map.smoothMoveTo([place.lat, place.lng], zoom, GLIDE_SECONDS);
      }
      showPostPeek(place); // this also moves the dial (see noteDialPin)
    }

    document.addEventListener('pins:pin-dial-step', event => {
      const { by, to } = event.detail;
      if (typeof to === 'number') {
        goToDialPin(to);
      } else {
        goToDialPin(dialIndex + by);
      }
    });

    /* tapping "Last pin was at …" on a profile: the map flies to that pin and its post preview pops up.
       If the big profile is open, it shrinks back to the small card first so the map can be seen. */
    function goToTheirPin(id) {
      const live = showsLive(id);
      const lastPost = postsOf(id).filter(shown)[0];
      const spot = live ? livePos(id) : lastPost && [lastPost.lat, lastPost.lng];
      if (!spot) return;
      const bigProfileOpen = popEl.classList.contains('big');
      if (bigProfileOpen) {
        document.getElementById('popGrow').click(); // the shrink button
      }
      const CLOSE_UP_ZOOM = 16;
      map.flyTo(spot, Math.max(map.getZoom(), CLOSE_UP_ZOOM), { duration: 1.4 });
      if (live) return;
      // once there, open the little post window on that pin
      map.once('moveend', () => {
        if (placeMode !== id) return;
        const rows = placeRows(postsOf(id).filter(shown));
        const row = rows.find(place => place.last.id === lastPost.id) ||
          rows.find(place => place.name === lastPost.place);
        if (row) showPostPeek(row);
      });
    }
    function tappedGoToPin(event) {
      const target = event.target;
      if (!(target instanceof Element)) return; // a key pressed with nothing focused
      const line = target.closest('[data-go-to-pin-of]');
      if (!line) return;
      const pressedKey = event.type === 'keydown';
      if (pressedKey && event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      event.stopPropagation();
      goToTheirPin(line.dataset.goToPinOf);
    }
    document.addEventListener('click', tappedGoToPin, true);
    document.addEventListener('keydown', tappedGoToPin, true);

    // tapping the little window opens the post full screen, growing out of it.
    // The little window stays on its pin, so closing the post shrinks back into it.
    postPeek.addEventListener('click', () => {
      const post = peekPlace && peekPlace.last;
      if (post) openViewer(post.id, postPeek);
    });

    // closing a post that was opened from a pin's little window: the little window moves to the pin
    // of the post you ended on (the map is already there), ready for the post to shrink into it
    function peekAtPostForClosing(postId) {
      const post = postById(postId);
      if (!post || placeMode !== post.userId) return;
      const rows = placeRows(postsOf(post.userId).filter(shown));
      const row = rows.find(place => place.last.id === post.id) ||
        rows.find(place => place.name === post.place);
      if (row && row !== peekPlace) showPostPeek(row);
      placePostPeek();
    }
    // floats up and fades away
    const leapAway = (el, delay = 0) => el && el.animate([{
      transform: 'translateY(0) scale(1)',
      opacity: 1
    }, {
      transform: 'translateY(-36px) scale(.88)',
      opacity: 0
    }], {
      duration: 520,
      delay,
      easing: 'cubic-bezier(.45,0,.6,1)',
      fill: 'forwards'
    });
    // falls in on a soft spring: fades in quickly, overshoots a touch, settles
    function dropIn(el, delay = 0) {
      if (!el) return;
      el.animate([{
        transform: 'translateY(-44px) scale(.92)'
      }, {
        transform: 'translateY(0) scale(1)'
      }], {
        duration: 820,
        delay,
        easing: 'cubic-bezier(.22,1.28,.36,1)',
        fill: 'backwards'
      });
      return el.animate([{
        opacity: 0
      }, {
        opacity: 1
      }], {
        duration: 300,
        delay,
        easing: 'ease-out',
        fill: 'backwards'
      });
    }
    // everyone but one person lifts off (kept on the map, just hidden, so nothing has to be rebuilt)
    function sendAway(keep, from) {
      for (const [pid, m] of markers) {
        if (pid === keep) continue;
        const root = m.getElement();
        if (!root) continue;
        const a = leapAway(inner(m), ripple(m, from, 0.4, 260));
        if (a) a.onfinish = () => {
          if (placeMode || placeHold) root.classList.add('away');
        };
      }
    }

    function bringBack(skip, from) {
      const els = [];
      for (const [pid, m] of markers) {
        const root = m.getElement();
        if (!root) continue;
        root.classList.remove('away');
        const el = inner(m);
        if (!el) continue;
        el.getAnimations().forEach(a => a.cancel());
        if (pid !== skip) els.push([m, el]);
      }
      spreadPins();
      requestAnimationFrame(() => els.forEach(([m, el]) => dropIn(el, ripple(m, from, 0.5, 460))));
    }
    const inner = m => m.getElement() && m.getElement().querySelector('.cpin, .plpin');
    // a ripple: whatever is nearest the spot moves first, and the rest follow outward
    const ripple = (m, from, per, max) => Math.min(max, map.latLngToContainerPoint(m.getLatLng()).distanceTo(from) *
      per);
    const pinPoint = id => {
      const m = markers.get(id);
      return m ? map.latLngToContainerPoint(m.getLatLng()) : map.getSize().divideBy(2);
    };
    // after the map glides, run once it stops (or soon anyway, if it never moves)
    function afterMove(fn, wait) {
      let done = false;
      const go = () => {
        if (!done) {
          done = true;
          fn();
        }
      };
      map.once('moveend', go);
      setTimeout(go, wait);
    }

    // while you look at one person's profile, the map shows only their pins. Everything else steps aside:
    // the red "busy spot" glows and counts, the business dots, your own location dot and a searched spot.
    function showOnlyOnePersonsPins(turnOn) {
      document.documentElement.classList.toggle('one-person-map', turnOn);
      map.setBusinessesVisible(!turnOn);
    }

    // stayPut: drop the pins without gliding the map (used when you zoom in yourself, see placesWaitForZoom)
    function showPlaces(id, stayPut = false) {
      if (placeMode === id) return;
      if (placeMode) hidePlaces(false);
      const rows = placeRows(postsOf(id).filter(shown));
      if (!rows.length) return;
      const anim = !calm(),
        tok = ++placeTok;
      placeHold = null;
      placeMode = id;
      showOnlyOnePersonsPins(true);
      placeBack = {
        center: map.getCenter(),
        zoom: map.getZoom()
      };
      if (anim) sendAway(id, pinPoint(id));
      else drawPins();
      const drop = () => {
        if (placeMode !== id || tok !== placeTok) return;
        const from = pinPoint(id),
          made = [];
        rows.forEach(c => {
          const m = L.marker([c.lat, c.lng], {
              icon: placeIcon(c),
              zIndexOffset: 1500,
              riseOnHover: true,
              title: c.name
            })
            .on('click', () => showPostPeek(c))
            .addTo(placeLayer);
          made.push(m);
        });
        spreadPins();
        // the pins slam onto the map one after another, quickly, closest to the person first
        const SLAM_GAP_MS = 140;
        const closestFirst = made
          .map(m => ({ m, distance: map.distance(m.getLatLng(), pinLatLng(id) || m.getLatLng()) }))
          .sort((a, b) => a.distance - b.distance);
        if (anim) {
          requestAnimationFrame(() => closestFirst.forEach((item, index) => slamPinDown(inner(item.m), index * SLAM_GAP_MS)));
        }
        placeFit = {
          center: map.getCenter(),
          zoom: map.getZoom()
        };
        // the side bar turns into a dial for scrolling through these pins
        dialRows = rows;
        dialIndex = -1;
        tellDial();
      };
      // glide to fit the places they've pinned nearby, then the pins fall in.
      // Places far away (another city or state) still get pins, but the map doesn't zoom out to fit them.
      const NEARBY_PLACES_METERS = 16000;  // about 10 miles
      const own = markers.get(id);
      const middle = own ? own.getLatLng() : map.getCenter();
      const pts = rows
        .map(c => [c.lat, c.lng])
        .filter(spot => map.distance(middle, spot) <= NEARBY_PLACES_METERS);
      if (own) pts.push(own.getLatLng());
      if (pts.length > 1 && !stayPut) {
        // the map glides while everyone else floats away, and their places fall in as it arrives
        requestAnimationFrame(() => {
          if (placeMode !== id || tok !== placeTok) return;
          // never zoom out past neighborhood level (or farther than you already are)
          const NEIGHBORHOOD_ZOOM = 13.5;
          map.flyToBounds(L.latLngBounds(pts).pad(0.25), {
            maxZoom: 15,
            minZoom: Math.min(map.getZoom(), NEIGHBORHOOD_ZOOM),
            center: own ? own.getLatLng() : undefined,
            duration: anim ? 0.8 : 0,
            easeLinearity: 0.25,
            paddingTopLeft: [20, 80],
            paddingBottomRight: [100, 40]
          });
          afterMove(drop, anim ? 1000 : 0);
        });
      } else setTimeout(drop, anim ? 420 : 0);
    }

    function hidePlaces(animate = true) {
      if (!placeMode) return;
      hidePostPeek();
      // their pins are going away, so the side bar goes back to normal
      dialRows = null;
      dialIndex = -1;
      tellDial();
      const id = placeMode,
        tok = ++placeTok;
      placeMode = null;
      const old = [];
      placeLayer.eachLayer(m => old.push(m));
      const back = placeBack,
        fit = placeFit;
      placeBack = placeFit = null;
      if (!animate || calm()) {
        placeLayer.clearLayers();
        placeHold = null;
        markers.forEach(m => {
          const r = m.getElement();
          if (r) r.classList.remove('away');
        });
        drawPins();
        showOnlyOnePersonsPins(false);
        return;
      }
      placeHold = id; // everyone else stays off until they drop back in together
      const from = pinPoint(id);
      old.forEach(m => leapAway(inner(m), ripple(m, from, 0.3, 200)));
      setTimeout(() => old.forEach(m => placeLayer.removeLayer(m)), 760);
      const land = () => {
        if (tok !== placeTok || placeMode) return;
        placeHold = null;
        showOnlyOnePersonsPins(false);
        bringBack(id, map.getSize().divideBy(2));
      };
      // the map glides back to exactly where you were before you opened their profile
      // (even if you looked around their pins in the meantime); everyone lands as it arrives
      const goBack = Boolean(back);
      if (goBack) {
        map.flyTo(back.center, back.zoom, {
          duration: 0.75,
          easeLinearity: 0.25
        });
        afterMove(land, 950);
      } else setTimeout(land, 380);
    }

    // hotspots: red circles where lots of people pinned in this week (hotspots in map-settings.js)
    const SHOW_HOTSPOTS = (window.PINS_SETTINGS || {}).hotspots === true;

    function drawHeat() {
      heatLayer.clearLayers();
      if (!SHOW_HOTSPOTS) {
        return; // turned off for now
      }
      for (const c of places()) {
        const w = c.week.size;
        if (w < 2) continue;
        const go = event => {
          // where the hotspot was tapped, so the window can grow out of it
          const tapped = event && event.originalEvent;
          map.flyTo([c.lat, c.lng], 15);
          openPlaceWindow(c.key, tapped ? { x: tapped.clientX, y: tapped.clientY } : null);
        };
        L.circleMarker([c.lat, c.lng], {
            radius: 10 + w * 2,
            stroke: false,
            className: 'heat',
            fillColor: '#ff3347',
            fillOpacity: Math.min(0.04 + w * 0.015, 0.15)
          })
          .on('click', go).addTo(heatLayer);
        if (w >= 3) L.marker([c.lat, c.lng], {
            icon: L.divIcon({
              className: 'pinwrap',
              iconSize: [0, 0],
              html: `<div class="hot"><i></i>${w}</div>`
            }),
            zIndexOffset: -200
          })
          .on('click', go).addTo(heatLayer);
      }
    }

    // where you are (or null if the phone hasn't said yet), for other files like the event feed
    window.PinsWhereIAm = () => {
      if (!myGeo) return null;
      if (Array.isArray(myGeo)) return { lat: myGeo[0], lng: myGeo[1] };
      return { lat: myGeo.lat, lng: myGeo.lng };
    };

    function setYou(p) {
      myGeo = p;
      rememberWhereIWas(p);
      if (!youDot) youDot = L.marker(p, {
        icon: L.divIcon({
          className: 'pinwrap',
          iconSize: [16, 16],
          html: '<div class="you" role="button" aria-label="You. Tap to open your profile"></div>'
        }),
        zIndexOffset: -100
      })
        // tapping your blue location dot opens your profile, just like tapping your pin
        .on('click', () => {
          if (S.me) openPop('me');
        })
        .addTo(map);
      else youDot.setLatLng(p);
    }

    let followZoomEndsAt = 0; // when "Follow live pin" finishes zooming in (see the 'follow' button)
    // move live pins every second
    setInterval(() => {
      for (const [id, m] of markers)
        if (showsLive(id)) m.setLatLng(livePos(id));
      // keep the person you're following in the middle (but not while the map is still zooming in to them)
      const stillZoomingIn = performance.now() < followZoomEndsAt;
      if (following && showsLive(following) && !stillZoomingIn) map.panTo(livePos(following), {
        animate: true
      });
      // your live pin may have moved onto or off the screen
      updateMyName();
      spreadPins();
      if (pop && !pop.big) placePop();
      // keep each "how far away" line on screen up to date
      refreshDistanceLines();
    }, 1000);

    /* ---------- location ---------- */
    function locateOnce(ok) {
      if (!navigator.geolocation) return toast("Location isn't available in this browser.");
      navigator.geolocation.getCurrentPosition(
        p => {
          setYou([p.coords.latitude, p.coords.longitude]);
          ok && ok(myGeo);
        },
        err => toast(geoWhy(err)), {
          enableHighAccuracy: true,
          timeout: 10000
        });
    }
    // say which of the three ways location failed, so it's clear what to fix
    function geoWhy(err) {
      if (err && err.code === 1)
      return "Location is blocked for this site. Allow it in your browser's site settings, then try again.";
      if (err && err.code === 3)
      return "Finding your location took too long. Try again, ideally near a window or on Wi-Fi.";
      return "Your device couldn't find your location. Check that Location Services is on for this browser in your system settings.";
    }

    function startWatch() {
      if (!navigator.geolocation) {
        toast("Location isn't available in this browser.");
        S.me.live = false;
        return refresh();
      }
      stopWatch();
      watchId = navigator.geolocation.watchPosition(
        p => {
          const firstFix = !markers.has('me') || !myGeo;
          setYou([p.coords.latitude, p.coords.longitude]);
          if (firstFix) {
            drawPins();
            // your profile shows "● Live now" as soon as your location comes in
            if (pop && pop.id === 'me') {
              renderPop();
              placePop();
            }
          }
        },
        err => {
          toast(geoWhy(err) + ' Your live pin is off for now.');
          S.me.live = false;
          stopWatch();
          refresh();
        }, {
          enableHighAccuracy: true,
          maximumAge: 5000
        });
    }

    function stopWatch() {
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }

    /* ---------- shared bits ---------- */
    let view = null,
      draft = null,
      draftPhotos = [],
      placeTyped = false;
    const isCloudPhoto = src => Boolean(window.PinsCloud && window.PinsCloud.isPhotoLink(src));
    const hasPhoto = u => !!(u && typeof u.photo === 'string' && (u.photo.startsWith('data:image/') || isCloudPhoto(u.photo)));
    // demo people have AI-generated profile photos (made-up people, thispersondoesnotexist.com); a few, and anyone new, get the plain default silhouette
    const NO_PIC = new Set(['tasha', 'vb7', 'vb19', 'vb30', 'vb44', 'vb58', 'w5', 'w17']);
    const DEMO_PERSON = /^(maya|jordan|tasha|luis|priya|dre|kenji|sofia|vb\d+|w\d+)$/;

    /* like real people, some demo people use a photo from one of their own pins as their profile
       picture (food, a beach, a city view) instead of their face. About a third of them do,
       always the same ones. */
    const ONE_IN_HOW_MANY_USE_A_PIN_PHOTO = 3;
    const pinPhotoChoices = new Map(); // person → the pin photo they use (or null), worked out once
    function pinPhotoOf(id) {
      if (pinPhotoChoices.has(id)) {
        return pinPhotoChoices.get(id);
      }
      // the same person always gets the same answer: add up the letters of their id
      let letterTotal = 0;
      for (const letter of id) {
        letterTotal += letter.charCodeAt(0);
      }
      let choice = null;
      const usesAPinPhoto = letterTotal % ONE_IN_HOW_MANY_USE_A_PIN_PHOTO === 0;
      if (usesAPinPhoto) {
        const photosFromTheirPins = S.posts
          .filter(post => post.userId === id)
          .flatMap(post => post.photos)
          .filter(src => /^img\/places\/[a-z0-9-]+\.jpg$/.test(src));
        if (photosFromTheirPins.length) {
          choice = photosFromTheirPins[letterTotal % photosFromTheirPins.length];
        }
      }
      pinPhotoChoices.set(id, choice);
      return choice;
    }

    // the picture to show for someone (null shows the plain grey person icon).
    // Only you and your friends show a picture.
    /* ---------- small copies of faces ----------
       Profile pictures are saved 2048 pixels across, and a phone unpacks each picture it shows to
       full size in memory (about 16 MB each), even as a tiny face. Your own face is on screen all
       the time (the side bar, your pin), so faces now use a FACE_COPY_SIDE copy, made once.
       The full picture is still used where it's shown big (the full-screen picture, the editor). */
    const FACE_COPY_SIDE = 400;
    const FACE_COPY_QUALITY = 0.9;
    const faceCopies = new Map();   // the full picture → its small copy's address
    const facesBeingMade = new Set();

    // a face's picture: its small copy if it's made (and starts making it if not)
    function faceCopyOf(src) {
      if (!src || src.startsWith('img/')) return src; // the demo faces are small already
      const copy = faceCopies.get(src);
      if (copy) return copy;
      makeFaceCopy(src);
      return src; // the full one, just this once, until the copy is ready
    }

    function makeFaceCopy(src) {
      if (facesBeingMade.has(src)) return;
      facesBeingMade.add(src);
      const full = new Image();
      if (/^https?:/.test(src)) full.crossOrigin = 'anonymous';
      full.onload = () => {
        try {
          const scale = Math.min(1, FACE_COPY_SIDE / Math.max(full.naturalWidth, full.naturalHeight));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(full.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(full.naturalHeight * scale));
          canvas.getContext('2d').drawImage(full, 0, 0, canvas.width, canvas.height);
          full.src = '';
          canvas.toBlob(blob => {
            canvas.width = 0;
            canvas.height = 0;
            if (!blob) return;
            const copy = URL.createObjectURL(blob);
            faceCopies.set(src, copy);
            swapInFaceCopy(src, copy);
          }, 'image/jpeg', FACE_COPY_QUALITY);
        } catch (cantCopy) {
          // a picture from a site that doesn't allow copying: it stays as it is
        }
      };
      full.src = src;
    }

    // faces already on screen with the full picture switch to the small copy
    // (not the big ones: the full-screen picture and the photo editor keep the full picture)
    function swapInFaceCopy(src, copy) {
      for (const picture of document.querySelectorAll('img')) {
        if (picture.getAttribute('src') !== src) continue;
        if (picture.closest('.st-pp, .av-crop, .viewer, .flyph')) continue;
        picture.src = copy;
      }
    }

    // a person's picture for a face (small); picOf gives the full picture
    const facePic = u => faceCopyOf(picOf(u));

    const picOf = u => {
      if (!u) return null;
      const isSomeoneElse = u.id && u.id !== 'me';
      if (isSomeoneElse && !isFriend(u.id)) return null;
      if (hasPhoto(u)) return u.photo;
      const isDemoPerson = u.id && DEMO_PERSON.test(u.id) && !NO_PIC.has(u.id);
      if (!isDemoPerson) return null;
      return pinPhotoOf(u.id) || `img/avatars/${u.id}.jpg`;
    };
    const SIL =
      '<svg class="sil" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="#3a3d43"/><circle cx="20" cy="15.6" r="7.1" fill="#8e939a"/><path d="M5.6 40c1.1-8.7 7.1-13.7 14.4-13.7S33.3 31.3 34.4 40z" fill="#8e939a"/></svg>';
    // stories: only you and your friends; a red ring means one you haven't watched yet
    const storiesOf = id => (id === 'me' || isFriend(id)) && U(id) && !isBlocked(id) ? [...S.stories, ...demoStories]
      .filter(x => x.userId === id && Date.now() - x.ts < DAY).sort((a, b) => a.ts - b.ts) : [];
    const ringOf = id => {
      const st = storiesOf(id);
      return !st.length ? '' : st.some(x => !S.storySeen[x.id]) ? ' new' : ' seen';
    };
    const storyAv = (id, s, label) =>
      `<button class="ring${ringOf(id)}" data-act="story" data-id="${esc(id)}" aria-label="${storiesOf(id).length ? `Watch @${esc(U(id).handle)}'s story` : `See @${esc(U(id).handle)}'s profile picture`}">${avatar(U(id), s)}</button>`;
    const ringAv = (id, s) => `<span class="ring${ringOf(id)}">${avatar(U(id), s)}</span>`;
    const avatar = (u, s) => {
      const src = facePic(u);
      return src ? `<img class="av" src="${esc(src)}" alt="" style="width:${s}px;height:${s}px">` :
        `<span class="av sil-av" style="width:${s}px;height:${s}px">${SIL}</span>`;
    };
    const isVid = src => /^img\/videos\/[a-z0-9-]+\.(mp4|webm)$/.test(src);
    const isPic = src => src.startsWith('data:image/') || /^img\/places\/[a-z0-9-]+\.jpg$/.test(src) || isVid(src) || isCloudPhoto(src);
    const PLAY_ICON =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5z"/></svg>';
    const vidBadge = p => p.photos.some(isVid) ? `<span class="vid-ic">${PLAY_ICON}</span>` : '';
    const gradOf = src => {
      const g = GRADS[+src.slice(5) % GRADS.length];
      return `linear-gradient(135deg,${g[0]},${g[1]})`;
    };

    /* ---------- small copies of photos for the tiles in grids ----------
       A saved photo can be 2048 pixels across, and a phone has to unpack every picture it shows
       to its full size in memory (about 12 MB each), even when it's shown as a small tile. A grid
       of 40 of them used so much memory that the phone closed the app (searching, then
       refreshing, made a second set before the first was gone). So each tile gets a small copy
       (TILE_COPY_SIDE pixels), made one at a time, only when the tile comes near the screen,
       and kept for next time. Videos in grids only play while they're on screen. */
    const TILE_COPY_SIDE = 480;
    const isGif = src => String(src).startsWith('data:image/gif') || /\.gif(\?|$)/i.test(src);
    const TILE_COPY_QUALITY = 0.86;
    const MOST_GRID_VIDEOS_PLAYING = 3;
    const tileCopies = new Map();      // the full photo's address → its small copy's address
    const tileCopiesWaiting = [];      // pictures waiting for their small copy, in order
    let tileCopiesBeingMade = 0;
    const TILE_COPIES_AT_ONCE = 2; // two at a time: quick, and still light on memory

    function photo(src) {
      if (src.startsWith('grad:')) return `<div class="ph" style="background:${gradOf(src)}"></div>`;
      if (isVid(src))
      return `<video class="ph" src="${esc(src)}" muted loop playsinline preload="metadata" data-plays-when-seen aria-label="Video"></video>`;
      if (!isPic(src)) return '';
      return smallPhotoHtml(src, 'ph');
    }

    /* A post's picture shown big (the post viewer, post cards), the way Instagram does it:
         - it's shown from a copy the size of a phone screen (SCREEN_COPY_SIDE), not the camera's
           full photo. A 4000-pixel photo takes about 45 MB of the phone's memory once shown; the
           copy takes about 8 MB.
         - only the posts near the screen hold their pictures (see screenPhotoWatcher). Swiping
           through dozens of posts used to keep every one of them, until the phone closed the app.
         - until the copy is ready, it shows the grid tile's small copy (if there is one), so a
           tapped photo never shows up blank. */
    function fullPhoto(src) {
      if (src.startsWith('grad:')) return `<div class="ph" style="background:${gradOf(src)}"></div>`;
      if (isVid(src))
      return `<video class="ph" src="${esc(src)}" muted loop playsinline preload="metadata" data-plays-when-seen aria-label="Video"></video>`;
      if (!isPic(src)) return '';
      const showNow = screenCopies.get(src) || tileCopies.get(src) || '';
      const srcNow = showNow ? ` src="${esc(showNow)}"` : '';
      return `<img class="ph" data-screen-photo="${esc(src)}"${srcNow} alt="" decoding="async">`;
    }

    const SCREEN_COPY_SIDE = 1600;  // pixels on the long side: sharp on any phone screen
    const SCREEN_COPY_QUALITY = 0.9;
    const screenCopies = new Map();  // the full photo's address → its screen-sized copy's address
    let screenCopyLine = Promise.resolve();  // copies are made one at a time (one big photo unpacked at once)

    // the screen-sized copy of a photo (made once, then remembered). stillWanted is asked when its
    // turn comes: a post already scrolled far past is skipped (null), so the one on screen isn't kept waiting
    function screenCopyOf(src, stillWanted = () => true) {
      if (isGif(src)) return Promise.resolve(src); // a burst GIF is shown as it is, so it moves
      if (screenCopies.has(src)) return Promise.resolve(screenCopies.get(src));
      const made = screenCopyLine.then(() => {
        if (screenCopies.has(src)) return screenCopies.get(src);
        if (!stillWanted()) return null;
        return makeTileCopy(src, SCREEN_COPY_SIDE, SCREEN_COPY_QUALITY).then(copy => {
          screenCopies.set(src, copy);
          return copy;
        });
      });
      screenCopyLine = made.catch(() => {});
      return made;
    }

    // a post coming near the screen: its pictures get their screen-sized copies
    function showScreenPhotos(post) {
      for (const picture of post.querySelectorAll('img[data-screen-photo]')) {
        const src = picture.dataset.screenPhoto;
        picture.dataset.near = '1';
        const stillNear = () => picture.isConnected && picture.dataset.near === '1';
        screenCopyOf(src, stillNear).then(copy => {
          if (copy && stillNear() && picture.getAttribute('src') !== copy) picture.src = copy;
        });
      }
    }

    // a post far from the screen: its pictures let go of their memory (the box keeps its size)
    function letGoOfScreenPhotos(post) {
      for (const picture of post.querySelectorAll('img[data-screen-photo]')) {
        picture.dataset.near = '';
        picture.removeAttribute('src');
      }
    }

    // posts in the viewer (or anywhere else) are watched: near the screen (a screen and a half
    // above or below) they show their pictures, farther off they let go of them
    const screenPhotoWatchers = new Map();  // the scrolling box → its watcher
    function screenPhotoWatcherFor(scroller) {
      if (!screenPhotoWatchers.has(scroller)) {
        screenPhotoWatchers.set(scroller, new IntersectionObserver(entries => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              showScreenPhotos(entry.target);
            } else {
              letGoOfScreenPhotos(entry.target);
            }
          }
        }, { root: scroller, rootMargin: '150% 0px' }));
      }
      return screenPhotoWatchers.get(scroller);
    }

    function watchScreenPhotos(root) {
      const pictures = root.matches && root.matches('img[data-screen-photo]') ? [root] : root.querySelectorAll('img[data-screen-photo]');
      for (const picture of pictures) {
        // the whole post is watched, so a post's photos side by side all load together
        const post = picture.closest('.vpost, .post') || picture;
        if (post.dataset.screenWatched) continue;
        post.dataset.screenWatched = '1';
        if (!('IntersectionObserver' in window)) {
          showScreenPhotos(post);
          continue;
        }
        const scroller = picture.closest('#viewerBody') || null;
        screenPhotoWatcherFor(scroller).observe(post);
      }
    }

    // a picture shown small (a tile, a thumbnail): its small copy, made when it comes near the screen
    function smallPhotoHtml(src, className) {
      // a GIF from the burst camera is shown as it is, so it moves (it's small already)
      if (isGif(src)) return `<img class="${className}" src="${esc(src)}" alt="" decoding="async">`;
      const copy = tileCopies.get(src);
      if (copy) return `<img class="${className}" src="${esc(copy)}" alt="" decoding="async">`;
      // no small copy yet: it's made once the tile comes near the screen (see watchTiles)
      return `<img class="${className} tile-waiting" data-full-photo="${esc(src)}" alt="" decoding="async">`;
    }

    // makes the small copy of one photo: it's unpacked once, drawn small, and let go
    const TILE_COPY_WAIT_MS = 5000; // a photo that takes longer than this is shown as it is
    function makeTileCopy(src, side = TILE_COPY_SIDE, quality = TILE_COPY_QUALITY) {
      return new Promise(resolve => {
        setTimeout(() => resolve(src), TILE_COPY_WAIT_MS);
        const full = new Image();
        if (/^https?:/.test(src)) full.crossOrigin = 'anonymous';
        full.onload = () => {
          try {
            const scale = Math.min(1, side / Math.max(full.naturalWidth, full.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(full.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(full.naturalHeight * scale));
            canvas.getContext('2d').drawImage(full, 0, 0, canvas.width, canvas.height);
            full.src = ''; // let go of the big one right away
            canvas.toBlob(blob => {
              canvas.width = 0;
              canvas.height = 0;
              resolve(blob ? URL.createObjectURL(blob) : src);
            }, 'image/jpeg', quality);
          } catch (cantDraw) {
            resolve(src); // a picture from a site that doesn't allow copying: shown as it is
          }
        };
        full.onerror = () => resolve(src);
        full.src = src;
      });
    }

    // the small copies are made one at a time, so only one big photo is ever unpacked at once
    async function makeWaitingTileCopies() {
      if (tileCopiesBeingMade >= TILE_COPIES_AT_ONCE) return;
      tileCopiesBeingMade++;
      while (tileCopiesWaiting.length) {
        const tile = tileCopiesWaiting.shift();
        const src = tile.dataset.fullPhoto;
        if (!tile.isConnected || !src) continue;
        let copy = tileCopies.get(src);
        if (!copy) {
          copy = await makeTileCopy(src);
          tileCopies.set(src, copy);
        }
        // every tile on screen showing this photo gets the copy
        for (const sameTile of document.querySelectorAll('img.tile-waiting')) {
          if (sameTile.dataset.fullPhoto === src) {
            sameTile.addEventListener('load', () => sameTile.classList.add('tile-shown'), { once: true });
            sameTile.src = copy;
            sameTile.classList.remove('tile-waiting');
            delete sameTile.dataset.fullPhoto;
          }
        }
      }
      tileCopiesBeingMade--;
    }

    // watches for tiles coming near the screen: photos get their copy, videos play (a few at most)
    const tileWatcher = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        const element = entry.target;
        if (element.tagName === 'IMG') {
          if (entry.isIntersecting) {
            tileWatcher.unobserve(element);
            tileCopiesWaiting.push(element);
            makeWaitingTileCopies();
            makeWaitingTileCopies(); // (a second one alongside, see TILE_COPIES_AT_ONCE)
          }
          continue;
        }
        // a video
        if (entry.isIntersecting) {
          const playing = document.querySelectorAll('video[data-plays-when-seen].tile-playing').length;
          if (playing < MOST_GRID_VIDEOS_PLAYING) {
            element.classList.add('tile-playing');
            element.play().catch(() => {});
          }
        } else {
          element.classList.remove('tile-playing');
          element.pause();
        }
      }
    }, { rootMargin: '300px 0px' }) : null;

    function watchTiles(root) {
      const waitingPhotos = root.querySelectorAll('img.tile-waiting');
      const videos = root.querySelectorAll('video[data-plays-when-seen]:not([data-watched])');
      if (!tileWatcher) {
        // a very old phone: just show the full photos
        waitingPhotos.forEach(tile => {
          tile.src = tile.dataset.fullPhoto;
          tile.classList.remove('tile-waiting');
        });
        return;
      }
      waitingPhotos.forEach(tile => {
        if (!tile.dataset.watched) {
          tile.dataset.watched = '1';
          tileWatcher.observe(tile);
        }
      });
      videos.forEach(video => {
        video.dataset.watched = '1';
        tileWatcher.observe(video);
      });
    }

    // before a grid is drawn again: its videos and photos let go of their memory first
    function letGoOfTiles(root) {
      for (const video of root.querySelectorAll('video')) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
      for (const picture of root.querySelectorAll('img')) {
        picture.removeAttribute('src');
      }
    }

    // any grid added anywhere gets watched (search, profiles, places, trending...)
    new MutationObserver(changes => {
      for (const change of changes) {
        for (const added of change.addedNodes) {
          if (added.nodeType === 1 && (added.querySelector('img.tile-waiting, video[data-plays-when-seen]') || added.matches('img.tile-waiting, video[data-plays-when-seen]'))) {
            watchTiles(added.parentElement || added);
          }
          if (added.nodeType === 1 && (added.matches('img[data-screen-photo]') || added.querySelector('img[data-screen-photo]'))) {
            watchScreenPhotos(added);
          }
        }
        // posts taken away (the viewer closed or redrawn): they let go of their pictures, and stop
        // being watched (a watched post is kept around, pictures and all, until it's let go)
        for (const removed of change.removedNodes) {
          if (removed.nodeType !== 1) continue;
          const posts = removed.matches('[data-screen-watched]') ? [removed] : removed.querySelectorAll('[data-screen-watched]');
          for (const post of posts) {
            letGoOfScreenPhotos(post);
            delete post.dataset.screenWatched;
            for (const watcher of screenPhotoWatchers.values()) watcher.unobserve(post);
          }
        }
      }
    }).observe(document.body, { childList: true, subtree: true });

    function mini(src) {
      if (src && src.startsWith('grad:')) return `<div class="mini" style="background:${gradOf(src)}"></div>`;
      if (src && isVid(src))
      return `<video class="mini" src="${esc(src)}" muted autoplay loop playsinline preload="metadata"></video>`;
      if (src && isPic(src)) return smallPhotoHtml(src, 'mini');
      return '<div class="mini none" aria-hidden="true">📍</div>';
    }

    function postCard(p, who) {
      const u = U(p.userId);
      return `<article class="post">${p.photos.length ? `<div class="photos">${p.photos.map(fullPhoto).join('')}</div>` : ''}
    <div class="post-tx"><header>${who ? `<button class="who" data-act="open" data-id="${esc(p.userId)}">${avatar(u, 26)}<b>${esc(nameOf(u))}</b></button>` : ''}
    <button class="link" data-act="fly" data-lat="${p.lat}" data-lng="${p.lng}">📍 ${esc(p.place)}</button><time>${ago(p.ts)}</time></header>
    ${p.caption ? `<p>${esc(p.caption)}</p>` : ''}</div></article>`;
    }
    // square tile in the profile grid; tapping it opens the post viewer
    const STACK_ICON =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="14" height="14" rx="3"/><path d="M17 4H6a2 2 0 0 0-2 2v11"/></svg>';

    function postTile(p) {
      const n = p.photos.length;
      const media = n ? photo(p.photos[0]) :
        `<div class="ph noph"><span aria-hidden="true">📍</span>${esc(p.place)}</div>`;
      return `<button class="tile" data-act="post" data-pid="${esc(p.id)}" aria-label="Open post at ${esc(p.place)}, ${ago(p.ts)}">${media}
    ${vidBadge(p) || (n > 1 ? `<span class="multi">${STACK_ICON}${n}</span>` : '')}
    <span class="tile-tx"><b>📍 ${esc(p.place)}</b><small>${ago(p.ts)}</small></span></button>`;
    }
    const canSee = id => id === 'me' || isFriend(id);

    function stats(id) {
      const ps = postsOf(id);
      return {
        n: ps.length,
        places: new Set(ps.map(p => p.place.trim().toLowerCase())).size,
        last: ps[0]
      };
    }

    function actionFor(id) {
      if (!S.me) return '<p class="muted pc-signup">Create an account to add friends.</p>';
      const f = isFriend(id),
        live = U(id).live && f;
      if (f)
      return `<span class="fr-menu"><button class="chip ok" data-act="frmenu" data-id="${id}" aria-haspopup="menu" aria-expanded="false">✓ Friends <span aria-hidden="true">▾</span></button><span class="fr-drop" role="menu" hidden><button role="menuitem" data-act="unfriend" data-id="${id}">Unfriend</button></span></span><button class="btn" data-act="dm" data-id="${id}">Message</button>${live ? `<button class="btn primary" data-act="follow" data-id="${id}">${following === id ? 'Stop following' : 'Follow live pin'}</button>` : ''}`;
      const fol = S.follows.includes(id) ? `<button class="btn" data-act="fol" data-id="${id}">Following</button>` :
        `<button class="btn${S.incoming.includes(id) || S.outgoing.includes(id) ? ' primary' : ''}" data-act="fol" data-id="${id}">${followsMe(id) ? 'Follow back' : 'Follow'}</button>`;
      if (S.incoming.includes(id))
      return `<button class="btn primary" data-act="accept" data-id="${id}">Accept</button><button class="btn" data-act="decline" data-id="${id}">Decline</button>${fol}`;
      if (S.outgoing.includes(id)) return `${fol}<button class="btn" disabled>Requested</button>`;
      return `${fol}<button class="btn primary" data-act="request" data-id="${id}">Add friend</button>`;
    }
    const lockedText = id => S.incoming.includes(id) ?
      `${esc(first(id))} wants to be friends. Accept to see each other's pins.` :
      `Add ${esc(first(id))} as a friend to see everywhere they've pinned in.`;

    /* ---------- profile: small card next to the pin ---------- */
    function profileCard(id) {
      const u = U(id),
        me = id === 'me',
        see = canSee(id),
        st = stats(id),
        last = st.last;
      if (!see) return `<div class="pc-priv">${storyAv(id, 84)}<b>@${esc(u.handle)}</b><span class="muted">${esc(nameOf(u))}</span>${postsOf(id)[0] ? `<span class="pc-last">${distanceWords(id) || '📍 Last pinned near here'} · ${ago(postsOf(id)[0].ts)}</span>` : ''}
      <p class="pc-lock"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>Private account</p>
      <p class="pc-why">${S.incoming.includes(id) ? `${esc(first(id))} wants to be friends. Accept to see each other's pins and where you are.` : `Their pins, posts and location stay hidden until you're friends.`}</p></div>
    <div class="actions pc-act">${actionFor(id)}</div>
    ${S.me ? `<button class="link pc-block" data-act="block" data-id="${esc(id)}">Block</button>` : ''}`;
      return `<div class="pc-head">${storyAv(id, 46)}<div class="pc-id"><b>@${esc(u.handle)}</b>
      <span class="muted">${esc(nameOf(u))}${showsLive(id) ? ' · ' + liveTagHtml(id, 'Live') : ''}</span></div></div>
    ${distanceLineHtml(id)}
    ${see ? `<div class="pc-stats"><button class="stat" data-act="stat" data-k="pins" data-id="${esc(id)}"><b>${st.n}</b> pins</button><button class="stat" data-act="stat" data-k="places" data-id="${esc(id)}"><b>${st.places}</b> places</button>${last ? `<span>${ago(last.ts)}</span>` : ''}</div>
      ${last ? `<div class="peek">${mini(last.photos[0])}<div class="peek-tx"><b>📍 ${esc(last.place)}</b>${last.caption ? `<p>${esc(last.caption)}</p>` : ''}</div></div>` : ''}`
    : `<div class="peek lock"><div class="mini none" aria-hidden="true">🔒</div><div class="peek-tx"><b>Private profile</b><p>${lockedText(id)}</p></div></div>`}
    ${me ? '' : `<div class="actions">${actionFor(id)}</div>`}
    <button class="more" data-act="grow">${me ? 'Open my profile' : 'View profile'} <span aria-hidden="true">↗</span></button>`;
    }

    // the red "● Live" tag. On your own profile you can tap it to turn your live pin off.
    function liveTagHtml(id, words) {
      if (id === 'me') {
        return `<button type="button" class="livetag live-off-btn" data-act="livemenu"
          aria-label="You're live. Tap to turn off your live pin">● ${words}</button>`;
      }
      return `<span class="livetag">● ${words}</span>`;
    }

    /* "Places you liked": the restaurants and places you gave a 👍. Only on your own profile,
       so nobody else can see them. Tap one to fly there and open its card. */
    function likedPlacesList() {
      const votes = S.businessVotes || {};
      const details = S.businessVoteInfo || {};
      const liked = [];
      for (const key of Object.keys(votes)) {
        if (votes[key] !== 'up') continue;
        // older votes only have "name|lat|lng" saved
        const [name, lat, lng] = key.split('|');
        const place = details[key] || { name, lat: Number(lat), lng: Number(lng) };
        liked.push({ key, ...place });
      }
      // newest first
      liked.sort((a, b) => (b.likedAt || 0) - (a.likedAt || 0));
      return liked;
    }

    function likedPlacesHtml() {
      const liked = likedPlacesList();
      if (!liked.length) return '';
      const myPosition = myPositionNow();
      const rows = liked.map(place => {
        const kind = place.kind ? esc(place.kind.charAt(0).toUpperCase() + place.kind.slice(1)) : 'Place';
        const howFar = myPosition
          ? ` · ${readableDistance(metersBetween(myPosition, [place.lat, place.lng]))}`
          : '';
        return `<button class="liked-place" data-act="likedplace" data-key="${esc(place.key)}">
          <span class="lp-thumb" aria-hidden="true">👍</span>
          <span><b>${esc(place.name)}</b><small>${kind}${howFar}</small></span></button>`;
      }).join('');
      return `<h3>Places you liked <small class="only-you"><svg class="lock-ic-small" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>Only you can see this</small></h3>
        <div class="liked-places">${rows}</div>`;
    }

    /* ---------- profile: widened view ---------- */
    function profileFull(id) {
      const u = U(id),
        me = id === 'me',
        see = canSee(id),
        st = stats(id),
        posts = postsOf(id);
      // Edit profile: the same profile, the same layout, but its parts can be changed right where they are
      // (see "Edit profile, right on your profile")
      const editing = me && pop && pop.editing;
      // your own cover photo if you've added one, otherwise a glow in your color
      const coverShown = editing && pendingCover !== undefined ? pendingCover : (u.cover || '');
      const coverPhoto = coverShown ? `;background-image:url('${esc(coverShown)}')` : '';
      const dyed = u.dye && u.dye.length >= 2 ? ' dyed' : '';
      const backArrow = `<button class="prof-back" data-act="profback" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>`;
      const coverInside = editing ? editCoverBadgesHtml(coverShown) :
        backArrow + (me ? `<button class="ic prof-menu" data-act="settings" aria-label="Settings and activity">${MENU_IC}</button>` : '');
      let coverEditing = editing ?
        ` id="coverPreview" data-act="photomenu" data-kind="cover" role="button" tabindex="0" aria-label="${coverShown ? 'Change your cover photo' : 'Add a cover photo'}"` : '';
      // not editing: tapping the cover photo shows it big, like the profile picture
      if (!editing && coverShown) {
        coverEditing = ` data-act="viewcover" data-id="${esc(id)}" role="button" tabindex="0" aria-label="See the cover photo"`;
      }
      const avatarHtml = editing ? editAvatarHtml(u) :
        `${storyAv(id, 96)}${me ? '<button type="button" class="st-add" data-act="storysheet" aria-label="Add to your story">+</button>' : ''}`;
      let actionsHtml = me ? '<button class="btn" data-act="edit">Edit profile</button><button class="btn" data-act="sharepro">Share profile</button>' : actionFor(id);
      if (editing) {
        actionsHtml = '<button type="button" class="btn" data-act="editcancel">Cancel</button><button type="submit" class="btn primary">Done</button>';
      }
      const handleHtml = editing ?
        `<label class="inline-field" data-what="Username"><span class="inline-at">@</span><input class="inline-edit inline-handle" name="handle" required maxlength="24" pattern="@?[A-Za-z0-9._]+" value="${esc(u.handle)}" size="${Math.max(3, u.handle.length)}" autocapitalize="off" spellcheck="false" aria-label="Username"></label>` :
        `@${esc(u.handle)}`;
      const nameHtml = editing ?
        `<label class="inline-field" data-what="Name"><input class="inline-edit inline-name" name="name" required maxlength="40" value="${esc(nameOf(u))}" autocomplete="name" aria-label="Name"></label>` :
        esc(nameOf(u));
      let bioHtml = see && u.bio ? `<p class="bio">${esc(u.bio)}</p>` : '';
      if (editing) {
        bioHtml = `<label class="inline-field bio" data-what="Bio"><textarea class="inline-edit inline-bio" name="bio" maxlength="120" rows="1" placeholder="Add a bio" aria-label="Bio">${esc(u.bio || '')}</textarea></label>` +
          `<input type="hidden" name="gender" value="${esc(u.gender || '')}">`;
      }
      const tilesHtml = editing ? posts.map(editTileHtml).join('') : posts.map(postTile).join('');
      const page = `<div class="cover${coverShown ? ' has-photo' : ''}${dyed}" style="${coverColorStyle(u)}${coverPhoto}"${coverEditing}>${coverInside}</div>
    <div class="prof">
      <div class="prof-top"><span class="st-wrap">${avatarHtml}</span><div class="actions">${actionsHtml}</div></div>
      <div class="prof-name-row"><h2 class="${editing ? 'prof-handle-editing' : 'metal-name'}">${handleHtml}</h2>${me ? liveDropButtonHtml(u) : ''}</div>
      ${me && pop && pop.liveDrop ? liveDropPanelHtml(u) : ''}
      <div class="muted">${nameHtml}${showsLive(id) ? ' · ' + liveTagHtml(id, 'Live now') : ''}</div>
      ${bioHtml}
      ${editing ? editLinkChipsHtml(u) : (see ? linkChips(u) : '')}
      ${see ? `<div class="stats">${socialStats(id)}</div>` : ''}
      ${me && pop && pop.statList ? statListHtml(pop.statList) : ''}
      ${me ? `${S.incoming.length || S.outgoing.length ? `<h3>Friend requests${S.incoming.length ? ` <span class="count">${S.incoming.length}</span>` : ''}</h3>
        <div class="reqs">${S.incoming.map(id => `<div class="row"><button class="who grow" data-act="open" data-id="${id}">${avatar(U(id), 40)}<span><b>@${esc(U(id).handle)}</b><small class="muted">${esc(nameOf(U(id)))}</small></span></button>
          <button class="btn primary" data-act="accept" data-id="${id}">Accept</button><button class="btn" data-act="decline" data-id="${id}">Decline</button></div>`).join('')}
          ${S.outgoing.map(id => `<div class="row"><button class="who grow" data-act="open" data-id="${id}">${avatar(U(id), 40)}<span><b>@${esc(U(id).handle)}</b><small class="muted">${esc(nameOf(U(id)))}</small></span></button><span class="muted">Requested</span></div>`).join('')}</div>` : ''}
        ${S.friends.length ? '' : '<p class="muted">No friends yet. Tap a pin on the map to send a request.</p>'}` : ''}
      ${see ? `${distanceLineHtml(id)}${seeTheirMapButton(id)}<h3>Pinned in</h3>` : `<div class="locked"><div class="lock-ic" aria-hidden="true">🔒</div><b>This profile is private</b><p>${lockedText(id)}</p></div>`}
    </div>
    ${see ? `<div class="grid">${tilesHtml || `<p class="muted">${me ? "You haven't pinned in anywhere yet. Tap the pin button to post your first spot." : 'No pins yet.'}</p>`}</div>` : ''}
    ${me && !editing ? '<p class="fine"><button class="link" data-act="reset">Reset demo data</button></p>' : ''}${!me && S.me ? `<p class="fine"><button class="link" data-act="block" data-id="${esc(id)}">Block @${esc(u.handle)}</button></p>` : ''}`;
      // editing: the whole profile is one form, saved by Done
      return editing ? `<form id="profileForm" class="prof-editing" data-in-place="1">${page}</form>` : page;
    }
    /* ---------- Settings › Map › Realistic map ----------
       On: Mapbox's satellite map (real photos of the ground, lighter on the phone). Off: the drawn
       3D map with detailed buildings and trees. The map's whole look can't be swapped while it's
       running, so the screen fades to black and the app opens again in the new look (map3d.js). */
    const MAP_LOOK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>';

    function realisticMapSwitchHtml() {
      const isOn = Boolean(window.PinsMapLook && window.PinsMapLook.isRealistic());
      const words = isOn ?
        'On. Real satellite photos of the ground, lighter on your phone.' :
        'Off. The drawn 3D map, with detailed buildings and trees.';
      return `<button class="set-row set-switch-row" role="switch" aria-checked="${isOn}" data-act="realisticmap"><i>${MAP_LOOK_ICON}</i>` +
        `<span><b>Realistic map</b><small>${words}</small></span><i class="es-switch" aria-hidden="true"></i></button>`;
    }

    function switchMapLook() {
      if (!window.PinsMapLook) return;
      const turningOn = !window.PinsMapLook.isRealistic();
      localStorage.setItem(window.PinsMapLook.storageKey, turningOn ? 'realistic' : 'classic');
      // the switch flips right away, then the screen fades to black and the app opens in the new look
      const switchButton = document.querySelector('[data-act="realisticmap"]');
      if (switchButton) switchButton.setAttribute('aria-checked', String(turningOn));
      const curtain = document.createElement('div');
      curtain.className = 'tour-curtain';
      document.body.appendChild(curtain);
      curtain.style.zIndex = '100000';
      curtain.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'forwards' }).onfinish = () => location.reload();
    }

    /* ---------- "See @name's map": a tour of someone's pins, on the map itself ----------
       From a profile, the button under their last pin starts at their most recent pin. The screen
       goes black for a moment, and opens back up right at that spot (no long glide across the map,
       which would load everything in between). At the top: the place they tagged, its city and
       state, and the weather there when they posted. At the bottom: the post's picture. Swipe the
       picture (or tap the arrows) for their next pin; the back arrow goes back to their profile. */
    const TOUR_ZOOM = 16;             // how close the map is over each pin
    const CURTAIN_MS = 220;           // the screen going black, and opening back up
    const MAP_READY_LONGEST_MS = 1400; // the black waits for the map to be drawn there, but not longer than this
    const SWIPE_FAR_ENOUGH_PX = 50;
    let tour = null;                  // { id, posts, index, marker, cameraBefore, element, curtain }

    function seeTheirMapButton(id) {
      const pinned = postsOf(id).filter(post => post.lat != null && post.lng != null);
      if (!pinned.length) return '';
      const handle = U(id).handle;
      return `<button type="button" class="see-map-btn" data-act="seemap" data-id="${esc(id)}">` +
        `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/></svg>` +
        `See @${esc(handle)}'s map</button>`;
    }

    // the city and state (or country) of a spot, asked once per spot (Photon, OpenStreetMap)
    const areaNames = new Map();
    async function areaNameOf(lat, lng) {
      const key = lat.toFixed(3) + ',' + lng.toFixed(3);
      if (areaNames.has(key)) return areaNames.get(key);
      const address = new URL('https://photon.komoot.io/reverse');
      address.searchParams.set('lat', lat.toFixed(4));
      address.searchParams.set('lon', lng.toFixed(4));
      address.searchParams.set('limit', 1);
      address.searchParams.set('lang', 'en');
      try {
        const answer = await (await fetch(address)).json();
        const found = answer.features && answer.features[0];
        if (!found) return '';
        const place = found.properties;
        const town = place.city || place.town || place.village || place.county || '';
        const region = place.countrycode === 'US' ? place.state : (place.state && !town ? place.state : place.country);
        const words = [town, region].filter(Boolean).join(', ');
        areaNames.set(key, words);
        return words;
      } catch (offline) {
        return '';
      }
    }

    function startPinTour(id) {
      const posts = postsOf(id).filter(post => post.lat != null && post.lng != null);
      if (!posts.length) return;
      const camera = map.gl ? {
        center: map.gl.getCenter(),
        zoom: map.gl.getZoom(),
        pitch: map.gl.getPitch(),
        bearing: map.gl.getBearing()
      } : null;
      tour = { id, posts, index: 0, marker: null, cameraBefore: camera, element: null, curtain: null };
      // the black curtain comes down first, then the profile goes away behind it
      tour.curtain = document.createElement('div');
      tour.curtain.className = 'tour-curtain';
      document.body.appendChild(tour.curtain);
      tour.curtain.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CURTAIN_MS, fill: 'forwards' }).onfinish = () => {
        closePop(false);
        document.documentElement.classList.add('pin-tour-open');
        tour.element = document.createElement('section');
        tour.element.className = 'pin-tour';
        tour.element.setAttribute('aria-label', `@${U(id).handle}'s map`);
        tour.element.innerHTML =
          `<button type="button" class="prof-back tour-back" aria-label="Back to @${esc(U(id).handle)}'s profile"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>` +
          '<header class="tour-top"></header>' +
          '<div class="tour-bottom"><button type="button" class="tour-arrow tour-prev" aria-label="Previous pin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>' +
          '<div class="tour-card"></div>' +
          '<button type="button" class="tour-arrow tour-next" aria-label="Next pin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button></div>';
        document.body.appendChild(tour.element);
        followTourGestures(tour.element);
        showTourPin(0, 0);
      };
    }

    // the screen is black: the map jumps to the pin, its card is drawn, then the black lifts
    function showTourPin(index, direction) {
      if (!tour) return;
      const post = tour.posts[index];
      tour.index = index;
      if (tour.marker) tour.marker.remove();
      const person = U(post.userId);
      tour.marker = L.marker([post.lat, post.lng], {
        icon: L.divIcon({
          className: 'tour-pin',
          html: `<span class="tour-pin-face">${avatar(person, 40)}</span>`,
          iconSize: [48, 60],
          iconAnchor: [24, 60]
        }),
        interactive: false
      }).addTo(map);
      map.setView([post.lat, post.lng], TOUR_ZOOM, { animate: false });
      drawTourWords(post);
      drawTourCard(post, direction);
      whenTheMapIsDrawn(() => {
        if (!tour) return;
        tour.curtain.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CURTAIN_MS, fill: 'forwards' });
      });
    }

    function whenTheMapIsDrawn(then) {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        then();
      };
      if (map.gl) map.gl.once('idle', finish);
      setTimeout(finish, MAP_READY_LONGEST_MS);
    }

    // the top: the place they tagged, its city and state, the weather then, and the date
    function drawTourWords(post) {
      const top = tour.element.querySelector('.tour-top');
      const date = new Date(post.ts).toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
      top.innerHTML = `<h2 class="tour-place">📍 ${esc(post.place)}</h2>` +
        '<p class="tour-area"></p>' +
        `<p class="tour-when"><span class="tour-weather"></span><span>${esc(date)}</span></p>`;
      const forPost = post.id;
      const stillShowing = () => tour && tour.posts[tour.index].id === forPost;
      areaNameOf(post.lat, post.lng).then(words => {
        if (stillShowing() && words) top.querySelector('.tour-area').textContent = words;
      });
      if (window.PinsWeather) {
        window.PinsWeather.weatherAt(post.lat, post.lng, post.ts).then(weather => {
          if (!stillShowing() || !weather) return;
          top.querySelector('.tour-weather').innerHTML =
            `${weather.icon}${weather.degrees}${weather.unit} · ${esc(weather.words)}<span class="tour-dot">·</span>`;
        });
      }
    }

    // the bottom: the post's picture (tap it to open the post), sliding in from the side you swiped
    function drawTourCard(post, direction) {
      const card = tour.element.querySelector('.tour-card');
      const first = post.photos && post.photos[0];
      const picture = first ? fullPhoto(first) : `<div class="ph noph"><span aria-hidden="true">📍</span>${esc(post.place)}</div>`;
      card.innerHTML = `<button type="button" class="tour-photo" data-pid="${esc(post.id)}" aria-label="Open this post">${picture}</button>` +
        `<div class="tour-card-words">${post.caption ? `<p>${esc(post.caption)}</p>` : ''}` +
        `<small>${tour.index + 1} of ${tour.posts.length} pins</small></div>`;
      if (direction) {
        card.animate([{ transform: `translateX(${direction * 40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
          { duration: 320, easing: 'cubic-bezier(.2, .9, .25, 1)' });
      }
      tour.element.querySelector('.tour-prev').disabled = tour.index === 0;
      tour.element.querySelector('.tour-next').disabled = tour.index === tour.posts.length - 1;
    }

    // the next (1) or the one before (-1): the card slides away, the black comes down, the map jumps
    function goToTourPin(direction) {
      if (!tour || tour.moving) return;
      const index = tour.index + direction;
      if (index < 0 || index >= tour.posts.length) {
        // the end: the card gives a little nudge, and stays
        tour.element.querySelector('.tour-card').animate(
          [{ transform: 'none' }, { transform: `translateX(${-direction * 14}px)` }, { transform: 'none' }], { duration: 260 });
        return;
      }
      tour.moving = true;
      const card = tour.element.querySelector('.tour-card');
      card.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-direction * 40}px)`, opacity: 0 }],
        { duration: CURTAIN_MS, easing: 'ease-in', fill: 'forwards' });
      tour.curtain.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CURTAIN_MS, fill: 'forwards' }).onfinish = () => {
        if (!tour) return;
        tour.moving = false;
        showTourPin(index, direction);
      };
    }

    function followTourGestures(element) {
      let start = null;
      element.querySelector('.tour-back').addEventListener('click', endPinTour);
      element.querySelector('.tour-prev').addEventListener('click', () => goToTourPin(-1));
      element.querySelector('.tour-next').addEventListener('click', () => goToTourPin(1));
      const card = element.querySelector('.tour-card');
      card.addEventListener('touchstart', event => {
        start = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
      }, { passive: true });
      card.addEventListener('touchend', event => {
        if (!start) return;
        const touch = event.changedTouches[0];
        const across = touch.clientX - start.x;
        const down = touch.clientY - start.y;
        start = null;
        if (Math.abs(across) > SWIPE_FAR_ENOUGH_PX && Math.abs(across) > Math.abs(down)) {
          tour.swiped = true; // (so the tap that ends the swipe doesn't open the post)
          goToTourPin(across < 0 ? 1 : -1);
        }
      }, { passive: true });
      card.addEventListener('click', event => {
        if (tour.swiped) {
          tour.swiped = false;
          return;
        }
        const photoButton = event.target.closest('.tour-photo');
        if (photoButton) {
          // the post opens with their other pins to scroll through, like from their profile
          viewList = tour.posts;
          viewTitle = `@${U(tour.id).handle}'s pins`;
          openViewer(photoButton.dataset.pid, photoButton, 'list');
        }
      });
    }

    // back: the black comes down, the map goes back to where it was, and their profile opens again
    function endPinTour() {
      if (!tour || tour.ending) return;
      tour.ending = true;
      const ending = tour;
      ending.curtain.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CURTAIN_MS, fill: 'forwards' }).onfinish = () => {
        if (ending.marker) ending.marker.remove();
        letGoOfTiles(ending.element);
        ending.element.remove();
        document.documentElement.classList.remove('pin-tour-open');
        if (ending.cameraBefore && map.gl) map.gl.jumpTo(ending.cameraBefore);
        tour = null;
        openPop(ending.id, true);
        whenTheMapIsDrawn(() => {
          ending.curtain.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CURTAIN_MS, fill: 'forwards' }).onfinish = () => ending.curtain.remove();
        });
      };
    }

    /* ---------- Edit profile, right on your profile ----------
       Tapping Edit profile doesn't open another window: your profile stays where it is and each part
       becomes editable in place, with a small label saying what it changes:
         - the cover photo and profile photo: tap to pick a new one (drag a new profile photo to move it)
         - your username, name and bio: type over them
         - your links: ✕ removes one, "+ Instagram" and the others add one
         - your pins: ✕ deletes one (Undo brings it back until you tap Done)
       Done saves everything at once; Cancel puts it all back. The ☰ menu is hidden meanwhile. */
    // on the cover while editing: a little camera badge (tap the cover to change it), and Remove
    function editCoverBadgesHtml(coverShown) {
      return `<span class="edit-badge edit-cover-badge" aria-hidden="true">${CAMERA_ROLL_ICON}<span id="coverPickText">${coverShown ? 'Change cover' : 'Add cover'}</span></span>` +
        `<button type="button" class="edit-badge edit-cover-remove" data-act="coverremove" id="coverRemove"${coverShown ? '' : ' hidden'}>Remove</button>`;
    }

    // your profile picture while editing: the same circle, with a camera badge; tap it to pick a new one,
    // and a new one can be dragged and pinched right in the circle
    function editAvatarHtml(u) {
      const inside = hasPhoto(u) ? `<img src="${esc(u.photo)}" alt="">` : `<span class="av-ph">${SIL}</span>`;
      return `<span class="edit-avatar-circle">
          <span class="av-crop edit-av-crop" id="avCrop" data-act="photomenu" data-kind="avatar" tabindex="0"
            aria-label="Your profile picture. Tap to change it.">${inside}</span>
        </span>
        <span class="edit-badge edit-avatar-badge" aria-hidden="true">${CAMERA_ROLL_ICON}</span>
        <button type="button" id="avRemove" class="edit-hidden" data-act="avremove" tabindex="-1">Remove photo</button>
        <small id="avHint" class="vh"></small>`;
    }

    // your links while editing: the same chips, each one typed over in place with ✕ to remove it,
    // and "+ Add link" at the end
    function editLinkChipsHtml(u) {
      const links = u.links || {};
      const chips = LINKS.filter(([k]) => links[k]).map(([k, label]) => editLinkChipHtml(k, label, links[k])).join('');
      return `<div class="plinks edit-plinks">${chips}<button type="button" class="plink edit-add-link" data-act="editlinkmenu">+ Add link</button></div>`;
    }

    // one link while editing: what it is, its username (or web address) to type over, and ✕ to remove it
    function editLinkChipHtml(key, label, value) {
      const isWebsite = key === 'website';
      const placeholder = isWebsite ? 'https://…' : 'username';
      const inputMode = isWebsite ? ' inputmode="url"' : '';
      const shownValue = isWebsite ? (value || '').replace(/^https?:\/\//, '').replace(/\/$/, '') : (value || '');
      return `<span class="plink edit-plink inline-field" data-link="${key}" data-what="${label} link"><b>${label}</b>` +
        `<input class="inline-edit" name="lk_${key}" maxlength="${isWebsite ? 120 : 40}" value="${esc(shownValue)}" size="${Math.max(6, shownValue.length)}" placeholder="${placeholder}" autocapitalize="off" spellcheck="false"${inputMode} aria-label="${label}">` +
        `<button type="button" class="edit-x" data-act="editlinkremove" data-k="${key}" aria-label="Remove your ${label} link">✕</button></span>`;
    }

    // one of your pins while editing: the same tile, with ✕ in its corner to delete it
    function editTileHtml(post) {
      const media = post.photos.length ? photo(post.photos[0]) :
        `<div class="ph noph"><span aria-hidden="true">📍</span>${esc(post.place)}</div>`;
      return `<div class="tile edit-tile" data-pid="${esc(post.id)}">${media}
        <span class="tile-tx"><b>📍 ${esc(post.place)}</b><small>${ago(post.ts)}</small></span>
        <button type="button" class="edit-x tile-x" data-act="editdelpin" data-pid="${esc(post.id)}" aria-label="Delete your pin at ${esc(post.place)}">✕</button>
        <span class="tile-undo"><b>Will be deleted</b><button type="button" data-act="editundelpin" data-pid="${esc(post.id)}">Undo</button></span>
      </div>`;
    }

    // Edit profile tapped: the profile turns into its editable self, with a soft fade
    function startEditingInPlace() {
      if (!pop || pop.id !== 'me') {
        return;
      }
      resetAvatarEditor();
      pendingCover = undefined;
      pop.editing = true;
      pop.liveDrop = false;
      pop.statList = null;
      changeProfileSoftly(() => {
        popBody.innerHTML = '';
        renderPop();
      });
    }

    // Cancel: nothing is saved, and the profile fades back to how it was
    function cancelEditingInPlace() {
      if (!pop || !pop.editing) {
        return;
      }
      resetAvatarEditor();
      pendingCover = undefined;
      pop.editing = false;
      changeProfileSoftly(renderPop);
    }

    // Done (after saving the name, photo, links and the rest): delete the pins you crossed out
    function finishEditingInPlace(pinsToDelete) {
      const deleting = new Set(pinsToDelete);
      if (deleting.size) {
        S.posts = S.posts.filter(post => !(post.userId === 'me' && deleting.has(post.id)));
      }
      resetAvatarEditor();
      pendingCover = undefined;
      if (pop) {
        pop.editing = false;
      }
      changeProfileSoftly(refresh);
      if (deleting.size) {
        toast(`Profile saved. ${deleting.size === 1 ? '1 pin' : deleting.size + ' pins'} deleted.`);
      } else {
        toast('Profile saved');
      }
    }

    // swaps what the profile shows with a quick cross-fade, so it never jumps
    function changeProfileSoftly(change) {
      const scrolledTo = popBody.scrollTop;
      change();
      popBody.scrollTop = scrolledTo;
      fitBioBox();
    }

    // the bio box is as tall as the bio, like the bio itself
    function fitBioBox() {
      const bioBox = popBody.querySelector('.inline-bio');
      if (!bioBox) return;
      bioBox.style.height = 'auto';
      bioBox.style.height = bioBox.scrollHeight + 'px';
    }


    /* ---------- your live pin, in a drop-down next to your @name ----------
       The "Live pin" button opens a panel right under your name (pushing the rest down) with the
       Live pin switch and who sees your live pin: all friends, friends except some, or nobody. */
    function liveDropButtonHtml(u) {
      let state = u.live ? 'On' : 'Off';
      if (iAmInvisible()) {
        state = 'Invisible';
      }
      const isOpen = Boolean(pop && pop.liveDrop);
      return `<button type="button" class="live-drop${u.live ? ' is-live' : ''}${isOpen ? ' open' : ''}" data-act="livedrop" aria-expanded="${isOpen}">
        <span class="live-drop-dot" aria-hidden="true"></span>Live pin <small>${state}</small>
        <svg class="live-drop-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
      </button>`;
    }

    function liveDropPanelHtml(u) {
      let liveWords = 'Off. Turn it on to share where you are right now, for as long as you pick.';
      if (u.live) {
        liveWords = `On ${liveUntilText()}. Your pin moves with you.`;
      }
      if (iAmInvisible()) {
        liveWords = "Off while you're invisible.";
      }
      return `<div class="live-drop-panel">
        <label class="switch${iAmInvisible() ? ' switch-off' : ''}"><input type="checkbox" id="liveToggle" ${u.live ? 'checked' : ''} ${iAmInvisible() ? 'disabled' : ''}>
          <span><b>Live pin</b><small>${liveWords}</small></span></label>
        ${mapVisibilityHtml()}
      </div>`;
    }

    const lastStat = (st, id) => st.last ?
      `<button class="stat" data-act="stat" data-k="last" data-id="${esc(id)}"><b>${ago(st.last.ts).replace(' ago', '')}</b>Last pin</button>` :
      '';
    const socialStats = id => {
      const c = socialCounts(id),
        b = (k, n, label) => id === 'me' ? dropStatBtn(k, fmt(n), label) :
        `<span class="stat"><b>${fmt(n)}</b>${label}</span>`;
      return b('followers', c.followers, c.followers === 1 ? 'Follower' : 'Followers') + b('following', c.following,
        'Following') + b('friends', c.friends, c.friends === 1 ? 'Friend' : 'Friends');
    };
    // on your own profile, Followers / Following / Friends drop a list down right under them
    const dropStatBtn = (k, n, label) => {
      const isOpen = Boolean(pop && pop.statList === k);
      return `<button class="stat drop-stat${isOpen ? ' open' : ''}" data-act="stat" data-k="${k}" data-id="me"
        aria-expanded="${isOpen}"><b>${n}</b><span>${label}<svg class="stat-chev" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 9l6 6 6-6"/></svg></span></button>`;
    };
    // the dropped-down list: each person's round picture and their name next to it
    function statListHtml(k) {
      const peopleFor = {
        followers: () => followersOf('me'),
        following: () => followingOf('me'),
        friends: () => S.friends.filter(f => !isBlocked(f))
      };
      const people = (peopleFor[k] ? peopleFor[k]() : []).filter(f => U(f));
      if (!people.length) {
        return `<div class="friends-list"><p class="muted">No one here yet.</p></div>`;
      }
      return `<div class="friends-list">${people.map((f, index) =>
        `<button class="friend-row" data-act="open" data-id="${esc(f)}" style="--n:${index}">${avatar(U(f), 36)}<span><b>@${esc(U(f).handle)}</b>${showsLive(f) ? ' <span class="livetag">● Live</span>' : ''}</span></button>`
      ).join('')}</div>`;
    }
    const statBtn = (k, id, n, label) =>
      `<button class="stat" data-act="stat" data-k="${k}" data-id="${esc(id)}"><b>${n}</b>${label}</button>`;
    const LINKS = [
      ['instagram', 'Instagram', 'https://instagram.com/'],
      ['tiktok', 'TikTok', 'https://www.tiktok.com/@'],
      ['x', 'X', 'https://x.com/'],
      ['snapchat', 'Snapchat', 'https://www.snapchat.com/add/'],
      ['youtube', 'YouTube', 'https://www.youtube.com/@'],
      ['website', 'Website', '']
    ];
    const linkUrl = (k, v) => {
      const L = LINKS.find(x => x[0] === k);
      return L ? (k === 'website' ? v : L[2] + encodeURIComponent(v)) : '#';
    };
    const linkChips = u => {
      const l = u.links || {},
        ks = LINKS.filter(([k]) => l[k]);
      return ks.length ?
        `<div class="plinks">${ks.map(([k, label]) => `<a class="plink" href="${esc(linkUrl(k, l[k]))}" target="_blank" rel="noopener noreferrer"><b>${label}</b><span>${esc(k === 'website' ? l[k].replace(/^https?:\/\//, '').replace(/\/$/, '') : '@' + l[k])}</span></a>`).join('')}</div>` :
        '';
    };
    const MENU_IC =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';

    /* ---------- the pop-up card: open, place next to the pin, widen ---------- */
    /* ---------- Explore: glides out of the trending button ---------- */
    const exEl = $('#explore'),
      exBody = $('#exBody'),
      exHead = $('#exHead');
    let exMode = null,
      exList = []; // which panel is open, and the posts its tiles open in the viewer
    function explorePosts() { // newest first, with a pin from somewhere else in the world every third tile
      const all = S.posts.filter(p => p.userId !== 'me' && p.photos.length && shown(p)).sort((a, b) => b.ts - a.ts);
      const world = all.filter(p => p.userId.startsWith('w')),
        near = all.filter(p => !p.userId.startsWith('w')),
        out = [];
      while ((world.length || near.length) && out.length < 90) out.push(...(out.length % 3 === 1 && world.length ? world
        .splice(0, 1) : near.length ? near.splice(0, 1) : world.splice(0, 1)));
      return out;
    }
    const anon = p => !canSee(p.userId);
    const when = p => anon(p) ? (Date.now() - p.ts < WEEK ? 'This week' : 'Earlier') : ago(p.ts);

    function exTile(p, i) {
      const u = U(p.userId),
        by = anon(p) ? '' : `@${esc(u.handle)} · `;
      return `<button class="tile${i % 7 === 0 || i % 11 === 5 ? ' tall' : ''}" data-act="expost" data-pid="${esc(p.id)}" aria-label="${esc(p.place)}${anon(p) ? '' : ` by @${esc(u.handle)}`}">${photo(p.photos[0])}${vidBadge(p)}
    <span class="tile-tx"><b>📍 ${esc(p.place)}</b><small>${by}${when(p)}</small></span></button>`;
    }
    const grid = (posts, plain) =>
      `<div class="ex-grid${plain ? ' plain' : ''}">${posts.map((p, i) => exTile(p, plain ? 1 : i)).join('')}</div>`;
    /* ---------- how far away: distances in miles and feet ---------- */
    const METERS_PER_MILE = 1609.344;
    const FEET_PER_MILE = 5280;

    // 100 → "330 ft", 1500 → "0.9 mi", 15000 → "9.3 mi", 2000000 → "1,243 mi"
    function readableDistance(meters) {
      const miles = meters / METERS_PER_MILE;
      if (miles < 0.1) {
        // under about 500 feet: say it in feet, rounded to the nearest 10
        const feet = Math.round(miles * FEET_PER_MILE / 10) * 10;
        return `${Math.max(feet, 10)} ft`;
      }
      if (miles < 10) {
        return `${miles.toFixed(1)} mi`;
      }
      return `${Math.round(miles).toLocaleString('en-US')} mi`;
    }

    // for people who aren't your friends: only a rough range, so their real spot stays private
    function distanceRange(meters) {
      const miles = meters / METERS_PER_MILE;
      if (miles < 1) {
        return 'under 1 mi';
      }
      if (miles < 5) {
        return '1–5 mi';
      }
      if (miles < 25) {
        return '5–25 mi';
      }
      if (miles < 100) {
        return '25–100 mi';
      }
      return '100+ mi';
    }

    // where you are right now: your phone's location if the app has it, otherwise your own pin
    function myPositionNow() {
      if (myGeo) {
        return myGeo;
      }
      if (S.me) {
        return posOf('me');
      }
      return null;
    }

    /* The "where they are" line on someone's profile (yours too), or '' when there's nothing to say:
         - a friend sharing their live pin: how far away they are right now
         - otherwise: "Last pin was at Waterside District · 2h ago"
         - a private account you can't see: only roughly how far away their last pin was */
    function distanceWords(id) {
      const myPosition = myPositionNow();
      // a friend sharing their live pin: how far they are right now
      if (id !== 'me' && showsLive(id) && myPosition) {
        const metersAway = metersBetween(myPosition, livePos(id));
        return `<span class="livetag">●</span> <b>${readableDistance(metersAway)}</b> away right now`;
      }
      const lastPost = postsOf(id)[0];
      if (!lastPost) {
        return '';
      }
      // a private account: no place, just roughly how far
      if (!canSee(id)) {
        if (!myPosition) {
          return '';
        }
        const metersAway = metersBetween(myPosition, [lastPost.lat, lastPost.lng]);
        return `📍 Last pinned ${distanceRange(metersAway)} away`;
      }
      return `📍 Last pin was at <b>${esc(lastPost.place)}</b> · ${ago(lastPost.ts)}`;
    }

    // the "how far away" line on a profile. It keeps itself up to date (see refreshDistanceLines).
    function distanceLineHtml(id) {
      const words = distanceWords(id);
      if (!words) {
        return '';
      }
      // tapping the line takes the map to that pin (only for people you can see)
      if (canSee(id)) {
        return `<p class="pc-dist tappable" role="button" tabindex="0" data-distance-for="${esc(id)}"
          data-go-to-pin-of="${esc(id)}" aria-label="Show this pin on the map">${words}</p>`;
      }
      return `<p class="pc-dist" data-distance-for="${esc(id)}">${words}</p>`;
    }

    // live friends (and you) keep moving, so every "how far away" line on screen is redone each second
    function refreshDistanceLines() {
      for (const line of document.querySelectorAll('[data-distance-for]')) {
        const words = distanceWords(line.dataset.distanceFor);
        if (line.innerHTML !== words) {
          line.innerHTML = words;
        }
      }
    }

    function here() {
      const c = map.getCenter(),
        mine = posOf('me');
      return {
        ll: myGeo || mine || [c.lat, c.lng],
        you: !!(myGeo || mine)
      };
    }
    const coverOf = c => {
      const p = c.posts.filter(x => x.photos.length).sort((a, b) => b.ts - a.ts)[0];
      return p ? p.photos[0] : '';
    };
    const SEARCH_IC =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';

    // Search: an Explore grid until you type, then people, places and posts that match
    function searchHead() {
      return `<label class="ex-search">${SEARCH_IC}<input id="exQ" type="search" placeholder="Search places, people, pins" autocomplete="off" enterkeyhint="search" aria-label="Search"></label>`;
    }

    function searchBody(q) {
      q = q.trim().toLowerCase().replace(/^@/, '');
      if (!q) {
        exList = explorePosts();
        const hot = places().filter(c => c.week.size > 0).slice(0, 12);
        return `<div class="ex-chips">${hot.map((c, i) => `<button class="chip-btn" data-act="explace" data-key="${esc(c.key)}">${i < 3 ? '<i></i>' : ''}${esc(c.name)}<span>${c.week.size}</span></button>`).join('')}</div>${grid(exList)}`;
      }
      const has = t => (t || '').toLowerCase().includes(q);
      const starts = u => u.handle.toLowerCase().startsWith(q) || nameOf(u).toLowerCase().split(' ').some(w => w
        .startsWith(q));
      const people = [S.me, ...S.users].filter(u => u && !isBlocked(u.id) && (has(nameOf(u)) || has(u.handle))).sort((a,
        b) => starts(b) - starts(a)).slice(0, 8);
      const pls = places().filter(c => has(c.name)).slice(0, 8);
      exList = S.posts.filter(p => p.photos.length && shown(p) && (has(p.place) || has(p.caption) || (!anon(p) && has(U(
        p.userId).handle)))).sort((a, b) => b.ts - a.ts).slice(0, 60);
      const {
        ll
      } = here();
      // real-world places (cities, streets, addresses) are looked up online and fill in this box
      const worldPlacesBox = '<div id="exWorld"></div>';
      return `${worldPlacesBox}${people.length ? `<h3 class="ex-h">Accounts</h3><div class="ex-list">${people.map(u => `<button class="ex-row" data-act="open" data-id="${esc(u === S.me ? 'me' : u.id)}">${avatar(u, 44)}
      <span><b>@${esc(u.handle)}</b><small>${esc(nameOf(u))}${u !== S.me && isFriend(u.id) ? ' · Friends' : ''}</small></span></button>`).join('')}</div>` : ''}
    ${pls.length ? `<h3 class="ex-h">Places</h3><div class="ex-list">${pls.map(c => `<button class="ex-row" data-act="explace" data-key="${esc(c.key)}">${mini(coverOf(c))}
      <span><b>${esc(c.name)}</b><small>${c.n} pin${c.n > 1 ? 's' : ''} · ${readableDistance(map.distance(ll, [c.lat, c.lng]))} away</small></span></button>`).join('')}</div>` : ''}
    ${exList.length ? `<h3 class="ex-h">Posts</h3>${grid(exList, true)}` : ''}
    `;
    }

    /* ---------- place search: find any place in the world as you type ----------
       Uses Photon (photon.komoot.io), a free place finder built on OpenStreetMap.
       It needs no key. Results near the part of the map you're looking at come first. */
    const PLACE_SEARCH_URL = 'https://photon.komoot.io/api/';
    const PLACE_SEARCH_WAIT_MS = 250;   // wait until you stop typing for this long before searching
    const PLACE_RESULT_LIMIT = 6;
    const placeSearchCache = new Map(); // remembers answers, so typing the same thing again is instant
    let placeSearchTimer = 0;
    let placeSearchRequest = null;      // the search still on its way, so it can be cancelled

    // how close to zoom in for each kind of place (app zoom numbers)
    const ZOOM_FOR_PLACE_TYPE = {
      country: 5,
      state: 7,
      county: 9,
      city: 12,
      district: 14,
      locality: 14,
      street: 16.5,
      house: 17.5
    };
    const ZOOM_FOR_OTHER_PLACES = 17;  // shops, parks, restaurants and other single spots

    // called on every key press in the search box
    function searchWorldPlaces(text) {
      const query = text.trim();
      clearTimeout(placeSearchTimer);
      if (placeSearchRequest) {
        placeSearchRequest.abort();
        placeSearchRequest = null;
      }
      if (query.length < 2) {
        return;
      }
      showWorldPlacesLoading();
      placeSearchTimer = setTimeout(() => fetchWorldPlaces(query), PLACE_SEARCH_WAIT_MS);
    }

    async function fetchWorldPlaces(query) {
      const cacheKey = query.toLowerCase();
      if (placeSearchCache.has(cacheKey)) {
        showWorldPlaces(placeSearchCache.get(cacheKey), query);
        return;
      }
      const center = map.getCenter();
      const address = new URL(PLACE_SEARCH_URL);
      address.searchParams.set('q', query);
      address.searchParams.set('limit', PLACE_RESULT_LIMIT);
      address.searchParams.set('lang', 'en');
      address.searchParams.set('lat', center.lat.toFixed(4));   // prefer places near the map's middle
      address.searchParams.set('lon', center.lng.toFixed(4));

      placeSearchRequest = new AbortController();
      try {
        const response = await fetch(address, { signal: placeSearchRequest.signal });
        const answer = await response.json();
        const allPlaces = answer.features.map(readPlace);
        // drop repeats (the same name in the same area listed twice)
        const places = allPlaces.filter((place, index) =>
          allPlaces.findIndex(other => other.name === place.name && other.detail === place.detail) === index);
        placeSearchCache.set(cacheKey, places);
        showWorldPlaces(places, query);
      } catch (error) {
        if (error.name === 'AbortError') {
          return; // a newer search replaced this one
        }
        showWorldPlacesMessage('Couldn’t search places right now. Check your connection.');
      } finally {
        placeSearchRequest = null;
      }
    }

    // turns one Photon result into what we need: a name, a line under it, where it is, and how close to zoom
    function readPlace(feature) {
      const info = feature.properties;
      const [lng, lat] = feature.geometry.coordinates;

      let name = info.name;
      if (!name && info.street) {
        name = [info.housenumber, info.street].filter(Boolean).join(' ');
      }
      if (!name) {
        name = info.city || info.state || info.country || 'Unnamed place';
      }

      // the line under the name, like "Restaurant · Miami, Florida, United States"
      const area = [info.city, info.state, info.country]
        .filter(part => part && part !== name)
        .filter((part, index, list) => list.indexOf(part) === index);
      const kind = describePlaceKind(info);
      const detail = [kind, area.join(', ')].filter(Boolean).join(' · ');

      let zoom = ZOOM_FOR_PLACE_TYPE[info.type];
      if (zoom === undefined) {
        zoom = ZOOM_FOR_OTHER_PLACES;
      }
      // a city, a neighborhood, a street or an address is in town; so is anything with a city in its address.
      // A country, state or county (its middle is often empty land), or a park out in the country, is not.
      const townKinds = ['city', 'district', 'locality', 'street', 'house'];
      const inTown = townKinds.includes(info.type) || Boolean(info.city);
      return { name, detail, lat, lng, zoom, inTown };
    }

    // "restaurant" → "Restaurant", "fast_food" → "Fast food"; plain areas get no label
    function describePlaceKind(info) {
      const plainKinds = ['yes', 'city', 'town', 'village', 'state', 'country', 'county', 'administrative'];
      const kind = info.osm_value || '';
      if (!kind || plainKinds.includes(kind)) {
        return '';
      }
      const words = kind.replace(/_/g, ' ');
      return words.charAt(0).toUpperCase() + words.slice(1);
    }

    const PLACE_PIN_ICON =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">' +
      '<path d="M12 22s7-6.4 7-12a7 7 0 0 0-14 0c0 5.6 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>';

    function showWorldPlacesLoading() {
      const box = $('#exWorld');
      if (box && !box.children.length) {
        box.innerHTML = '<h3 class="ex-h">Places in the world</h3><p class="ex-sub">Searching…</p>';
      }
    }

    function showWorldPlacesMessage(message) {
      const box = $('#exWorld');
      if (box) {
        box.innerHTML = `<h3 class="ex-h">Places in the world</h3><p class="ex-sub">${esc(message)}</p>`;
      }
    }

    function showWorldPlaces(places, query) {
      const box = $('#exWorld');
      const searchBoxText = $('#exQ') ? $('#exQ').value.trim() : '';
      // only show answers for what's in the box now (you may have kept typing)
      if (!box || searchBoxText.toLowerCase() !== query.toLowerCase()) {
        return;
      }
      if (!places.length) {
        showWorldPlacesMessage(`No places found for “${query}”.`);
        return;
      }
      const rows = places.map(place => `
        <button class="ex-row" data-act="goplace" data-lat="${place.lat}" data-lng="${place.lng}"
          data-zoom="${place.zoom}" data-in-town="${place.inTown}" data-name="${esc(place.name)}">
          <span class="ex-pin">${PLACE_PIN_ICON}</span>
          <span><b>${esc(place.name)}</b><small>${esc(place.detail)}</small></span>
        </button>`);
      box.innerHTML = `<h3 class="ex-h">Places in the world</h3><div class="ex-list">${rows.join('')}</div>`;
    }

    // after the flight lands, the map keeps zooming in to this app zoom, where buildings start to show
    const BUILDINGS_SHOW_ZOOM = 16.5;
    // how far around a spot to look for the nearest city or town (kilometers)
    const NEAREST_CITY_SEARCH_KM = [50, 150, 500];

    // finds the closest city (or, if there's none close, town) to a spot; null if nothing is found
    async function findNearestCity(lat, lng) {
      for (const radiusKm of NEAREST_CITY_SEARCH_KM) {
        const address = new URL('https://photon.komoot.io/reverse');
        address.searchParams.set('lat', lat.toFixed(4));
        address.searchParams.set('lon', lng.toFixed(4));
        address.searchParams.set('radius', radiusKm);
        address.searchParams.set('limit', 1);
        address.searchParams.set('lang', 'en');
        address.searchParams.append('osm_tag', 'place:city');
        address.searchParams.append('osm_tag', 'place:town');
        try {
          const response = await fetch(address);
          const answer = await response.json();
          const city = answer.features[0];
          if (city) {
            const [cityLng, cityLat] = city.geometry.coordinates;
            return { name: city.properties.name, lat: cityLat, lng: cityLng };
          }
        } catch (error) {
          return null; // no connection: just go to the spot itself
        }
      }
      return null;
    }

    // a place you picked that isn't in a town (a country, a state, a park, open land)
    // takes you to the nearest city instead
    async function goToWorldPlace(lat, lng, zoom, name, inTown) {
      closeExplore(true);
      if (!inTown) {
        const city = await findNearestCity(lat, lng);
        if (city) {
          flyToWorldPlace(city.lat, city.lng, ZOOM_FOR_PLACE_TYPE.city, `${name} · nearest city: ${city.name}`);
          return;
        }
      }
      flyToWorldPlace(lat, lng, zoom, name);
    }

    // fly the map to a place, then zoom in until buildings show, tilting and turning a little so you see it in 3D
    let searchedSpotMarker = null;
    function flyToWorldPlace(lat, lng, zoom, name) {
      if (searchedSpotMarker) {
        map.removeLayer(searchedSpotMarker);
      }
      searchedSpotMarker = L.marker([lat, lng], {
        icon: L.divIcon({
          className: 'searched-spot',
          html: '<span class="searched-spot-dot"></span>',
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        })
      }).addTo(map);

      // far away places take longer, so it feels like flying there: it zooms out, glides
      // across the world, then zooms back in (about 2.5 seconds nearby, up to 7 across the world)
      const distanceKm = map.distance(map.getCenter(), [lat, lng]) / 1000;
      const flightSeconds = Math.min(7, 2.5 + distanceKm / 2500);
      map.flyTo([lat, lng], zoom, { duration: flightSeconds });
      map.once('moveend', () => {
        // once it stops, it keeps going in close enough to see buildings, with a slow look around
        map.moveCamera({
          zoom: Math.max(zoom, BUILDINGS_SHOW_ZOOM),
          pitch: 60,
          bearing: map.getBearing() + 25,
          duration: 2500
        });
      });
      toast(name);
    }

    // Trending: hottest places near you this week, then around the world
    function trendBody() {
      const {
        ll,
        you
      } = here(), all = places().filter(c => c.week.size > 0);
      const near = all.filter(c => map.distance(ll, [c.lat, c.lng]) < 50000).slice(0, 8);
      const world = []; // the hottest spot in each part of the world, so it isn't all one city
      for (const c of all)
        if (!near.includes(c) && !world.some(w => map.distance([w.lat, w.lng], [c.lat, c.lng]) < 100000) && world
          .length < 10) world.push(c);
      const hotPosts = list => list.flatMap(c => c.posts.filter(p => p.photos.length && Date.now() - p.ts < WEEK)).sort(
        (a, b) => b.ts - a.ts);
      const nearPosts = hotPosts(near).slice(0, 12),
        worldPosts = hotPosts(world).slice(0, 15);
      exList = [...nearPosts, ...worldPosts];
      const rank = (list, far) => `<div class="tr-list">${list.map((c, i) => `<button class="tr-row" data-act="explace" data-key="${esc(c.key)}">
      <span class="tr-n">${i + 1}</span>${mini(coverOf(c))}
      <span class="tr-tx"><b>${esc(c.name)}</b><small>${c.week.size} ${c.week.size === 1 ? 'person' : 'people'} pinned in this week${far ? '' : ` · ${readableDistance(map.distance(ll, [c.lat, c.lng]))}`}</small></span>
      ${i < 3 ? '<span class="tr-hot" aria-label="Hot">🔥</span>' : ''}</button>`).join('')}</div>`;
      return `<section class="tr-sec"><h3 class="ex-h">Trending near you</h3><p class="ex-sub">Within 50 km of ${you ? 'you' : 'the map'}</p>
      ${near.length ? rank(near) + grid(nearPosts, true) : '<p class="ex-none">Nothing trending nearby this week.</p>'}</section>
    <section class="tr-sec"><h3 class="ex-h">Trending worldwide</h3><p class="ex-sub">The most pinned-in places this week</p>${rank(world, true)}${grid(worldPosts, true)}</section>`;
    }
    /* ---------- direct messages ---------- */
    let dmPeer = null;
    const dmLast = id => (S.dms[id] || []).at(-1);
    const dmUnread = id => {
      const l = dmLast(id);
      return !!l && l.from !== 'me' && l.ts > (S.dmRead[id] || 0);
    };
    const dmUnreadCount = () => Object.keys(S.dms).filter(dmUnread).length;
    const dmTime = ts => {
      const d = Date.now() - ts;
      return d < 60000 ? 'now' : d < HOUR ? Math.floor(d / 60000) + 'm' : d < 24 * HOUR ? Math.floor(d / HOUR) + 'h' :
        d < WEEK ? Math.floor(d / 24 / HOUR) + 'd' : Math.floor(d / WEEK) + 'w';
    };

    function dmListBody() {
      const ids = Object.keys(S.dms).filter(id => U(id) && !isBlocked(id) && S.dms[id].length).sort((a, b) => dmLast(b)
        .ts - dmLast(a).ts);
      return `${S.friends.length ? `<div class="dm-friends">${S.friends.map(id => `<button data-act="dm" data-id="${esc(id)}">${ringAv(id, 58)}${showsLive(id) ? '<i class="dm-live"></i>' : ''}<span>${esc(first(id))}</span></button>`).join('')}</div>` : ''}
    <h3 class="ex-h">Messages</h3>
    ${ids.length ? `<div class="ex-list">${ids.map(id => { const u = U(id), l = dmLast(id), un = dmUnread(id);
      return `<button class="ex-row dm-row${un ? ' unread' : ''}" data-act="dm" data-id="${esc(id)}">${ringAv(id, 52)}
        <span><b>@${esc(u.handle)}</b><small>${l.from === 'me' ? 'You: ' : ''}${esc(l.text)} · ${dmTime(l.ts)}</small></span>${un ? '<i class="dm-dot" aria-label="Unread"></i>' : ''}</button>`; }).join('')}</div>`
      : `<p class="ex-none">${S.friends.length ? 'No messages yet. Tap a friend above to say hi.' : 'Add friends to message them.'}</p>`}
`;
    }

    function dmThreadBody(id) {
      const msgs = S.dms[id] || [];
      let out = '',
        prev = null;
      msgs.forEach((m, i) => {
        if (!prev || m.ts - prev.ts > 30 * 60000) out +=
          `<p class="dm-when">${new Date(m.ts).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</p>`;
        const next = msgs[i + 1],
          tail = !next || next.from !== m.from || next.ts - m.ts > 30 * 60000;
        out +=
          `<div class="dm-msg ${m.from === 'me' ? 'me' : 'them'}${tail ? ' tail' : ''}">${m.from !== 'me' && tail ? avatar(U(id), 26) : ''}<p>${esc(m.text)}</p></div>`;
        prev = m;
      });
      return `<div class="dm-thread">${out || `<div class="dm-empty">${avatar(U(id), 80)}<b>@${esc(U(id).handle)}</b><span class="muted">${esc(nameOf(U(id)))}</span></div>`}
    ${dmTyping === id ? `<div class="dm-msg them tail typing">${avatar(U(id), 26)}<p><i></i><i></i><i></i></p></div>` : ''}</div>`;
    }
    let dmTyping = null;

    function renderDM(keepScroll) {
      if (exMode !== 'dm') return;
      const foot = $('#exFoot');
      if (dmPeer) {
        const u = U(dmPeer);
        exHead.innerHTML =
          `<div class="dm-head"><button class="ic" data-act="dmback" aria-label="Back to messages">${CHEV('M15 18l-6-6 6-6')}</button>
      <button class="who" data-act="open" data-id="${esc(dmPeer)}">${avatar(u, 36)}<span><b>@${esc(u.handle)}</b><small>${showsLive(dmPeer) ? '<span class="livetag">● Live</span>' : esc(nameOf(u))}</small></span></button></div>`;
        exBody.innerHTML = dmThreadBody(dmPeer);
        exBody.scrollTop = exBody.scrollHeight;
        S.dmRead[dmPeer] = Date.now();
        markChatReadOnServer(dmPeer);
        save();
        dmBadge();
      } else {
        exHead.innerHTML = `<h2>Messages</h2><p>@${esc(S.me ? S.me.handle : '')}</p>`;
        const top = exBody.scrollTop;
        exBody.innerHTML = dmListBody();
        exBody.scrollTop = keepScroll ? top : 0;
      }
      foot.hidden = !dmPeer;
    }

    // The little red circle on a side bar button: how many new things there are.
    // More than 10 just says "10+".
    function badgeText(count) {
      const MOST_SHOWN = 10;
      if (count > MOST_SHOWN) {
        return MOST_SHOWN + '+';
      }
      return String(count);
    }

    function dmBadge() {
      const n = dmUnreadCount(),
        b = $('#btnDM');
      b.querySelector('.badge')?.remove();
      if (n) b.insertAdjacentHTML('beforeend', `<span class="badge">${badgeText(n)}</span>`);
      b.setAttribute('aria-label', n ? `Messages, ${n} unread` : 'Messages');
    }
    const REPLIES = ['haha facts', 'omw 📍', 'bet, see you there', 'lmaooo', 'yesss', 'send me the pin',
      'wait where is that??', 'I\'m down', 'say less', 'ok ok 🔥', 'pin in when you get there', 'that spot goes crazy'
    ];

    function sendDM(text, to) {
      const id = to || dmPeer;
      if (!id || !text.trim()) return;
      (S.dms[id] = S.dms[id] || []).push({
        from: 'me',
        text: text.trim(),
        ts: Date.now()
      });
      save();
      renderDM();
      // a real person (on the server): it's sent there right away, and they answer for themselves
      const realPerson = Boolean(serverIdOf(id));
      if (realPerson) {
        sendWaitingMessages();
        return;
      }
      // demo friends write back after a moment
      clearTimeout(sendDM.t1);
      clearTimeout(sendDM.t2);
      sendDM.t1 = setTimeout(() => {
        dmTyping = id;
        if (dmPeer === id) renderDM();
      }, 900);
      sendDM.t2 = setTimeout(() => {
        dmTyping = null;
        S.dms[id].push({
          from: id,
          text: REPLIES[Math.floor(Math.random() * REPLIES.length)],
          ts: Date.now()
        });
        save();
        if (dmPeer === id && exMode === 'dm') renderDM();
        else {
          dmBadge();
          toast(`@${U(id).handle}: ${dmLast(id).text}`);
          if (exMode === 'dm') renderDM(true);
        }
      }, 2600 + Math.random() * 1800);
    }
    $('#exFoot').addEventListener('submit', e => {
      e.preventDefault();
      const i = $('#dmIn');
      sendDM(i.value);
      i.value = '';
      i.focus();
    });
    exHead.addEventListener('click', onAct);

    /* ---------- stories: full screen, tap through, hold to pause ---------- */
    const stEl = $('#story'),
      stMedia = $('#stMedia');
    let story = null; // { ids, ui, i, t0, left, paused, raf }
    // the story grows out of the round picture you tapped, and shrinks back into it when you close it
    const stFrame = () => stEl.querySelector('.st-frame');

    function stGlide(el, out, drag) {
      const fr = stFrame(),
        av = el && (el.querySelector('.av') || el);
      const r = av && av.getBoundingClientRect();
      if (calm() || !r || !r.width || r.bottom < 0 || r.top > innerHeight) return null;
      const f = fr.getBoundingClientRect(),
        s = r.width / f.width;
      const dx = r.left + r.width / 2 - (f.left + f.width / 2),
        dy = r.top + r.height / 2 - (f.top + f.height / 2);
      const rad = getComputedStyle(fr).borderTopLeftRadius || '0px';
      const small = {
        transform: `translate(${dx}px,${dy}px) scale(${s})`,
        clipPath: `inset(${(f.height - f.width) / 2}px 0px round ${f.width / 2}px)`
      };
      const big = {
        transform: 'translate(0,0) scale(1)',
        clipPath: `inset(0px 0px round ${rad})`
      };
      const opt = {
        duration: out ? (drag ? 260 : 300) : 380,
        easing: 'cubic-bezier(.2,.8,.2,1)'
      };
      const start = drag ? {
        transform: drag.transform,
        clipPath: `inset(0px 0px round ${drag.radius})`
      } : big; // a swipe carries on from where the finger let go
      if (out) stEl.animate([{
        backgroundColor: drag ? drag.bg : 'rgba(0,0,0,.92)'
      }, {
        backgroundColor: 'rgba(0,0,0,0)'
      }], {
        ...opt,
        fill: 'forwards'
      });
      else stEl.animate([{
        backgroundColor: 'rgba(0,0,0,0)'
      }, {
        backgroundColor: 'rgba(0,0,0,.92)'
      }], opt);
      return fr.animate(out ? [start, small] : [small, big], {
        ...opt,
        fill: out ? 'forwards' : 'none'
      });
    }
    const stSource = id => [...document.querySelectorAll(`[data-act="story"][data-id="${CSS.escape(id)}"]`)].find(e => e
      .getBoundingClientRect().width && !e.closest('.story'));

    // options.pictureOnly: just their profile picture, even when they have a story (holding the picture)
    // options.cover: their cover photo instead (tapping the cover on a profile)
    function openStory(id, from, options = {}) {
      const withStories = id => storiesOf(id).length;
      // after this person, carry on through friends with stories you haven't finished
      const next = [...S.friends, ...(id !== 'me' && S.stories.length ? ['me'] : [])].filter(x => x !== id &&
        withStories(x) && storiesOf(x).some(s => !S.storySeen[s.id]));
      const list = storiesOf(id),
        first = Math.max(0, list.findIndex(s => !S.storySeen[s.id]));
      const pictureOnly = Boolean(options.pictureOnly || options.cover);
      story = {
        ids: pictureOnly ? [id] : [id, ...(withStories(id) ? next : [])],
        ui: 0,
        i: pictureOnly ? 0 : first,
        pictureOnly,
        cover: Boolean(options.cover),
        from: from || null   // what it grew out of, so it goes back into the same thing
      };
      stEl.hidden = false;
      stEl.classList.remove('st-out', 'st-in');
      stShow();
      const source = from || stSource(id);
      const showsPictureOnly = stEl.classList.contains('st-picture-only');
      const glided = showsPictureOnly ? pictureGlide(source, false) : stGlide(source);
      if (!glided) {
        void stEl.offsetWidth;
        stEl.classList.add('st-in');
      }
    }

    function stShow() {
      cancelAnimationFrame(story.raf);
      clearTimeout(story.upT);
      story.wait = false;
      $('#stUp').hidden = true;
      const id = story.ids[story.ui],
        u = U(id),
        list = storiesOf(id),
        s = story.pictureOnly ? null : list[story.i];
      // your own story: a delete button at the top
      $('#stDelete').hidden = !s || id !== 'me';
      $('#stWho').innerHTML =
        `${avatar(u, 34)}<span><b>@${esc(u.handle)}</b>${s ? `<small>${ago(s.ts).replace(' ago', '')}</small>` : ''}</span>`;
      $('#stBars').innerHTML = list.map((x, k) => `<i><b style="width:${k < story.i ? 100 : 0}%"></b></i>`).join('');
      $('#stReply').hidden = !s || id === 'me';
      $('#stIn').placeholder = `Reply to @${u.handle}…`;
      // no story: just their profile picture, in a circle, over everything (like Instagram)
      stEl.classList.toggle('st-picture-only', !s);
      document.documentElement.classList.toggle('picture-open', !s);
      if (!s && story.cover) {
        // the cover photo: the whole picture, with rounded corners, not cut into a circle
        stMedia.innerHTML = `<div class="st-pp st-cover-pp"><img src="${esc(u.cover)}" alt="Cover photo"></div>`;
        followPinchAndDrag(stMedia.querySelector('.st-pp'));
        return;
      }
      if (!s) {
        const src = picOf(u);
        stMedia.innerHTML = `<div class="st-pp">${src ? `<img src="${esc(src)}" alt="">` : SIL}</div>`;
        followPinchAndDrag(stMedia.querySelector('.st-pp'));
        return;
      }
      S.storySeen[s.id] = 1;
      save();
      const vid = isVid(s.media);
      stMedia.innerHTML = (vid ? `<video src="${esc(s.media)}" autoplay muted playsinline></video>` :
          `<img src="${esc(s.media)}" alt="">`) +
        (s.caption ? `<p class="st-cap">${esc(s.caption)}</p>` : '') +
        (story.i === list.length - 1 && story.ids[story.ui + 1] ?
          `<span class="st-nextchip">Next ${avatar(U(story.ids[story.ui + 1]), 20)}@${esc(U(story.ids[story.ui + 1]).handle)}</span>` :
          '') + (PHOTO_CREDIT[s.media] ?
          `<span class="st-credit">${esc(PHOTO_CREDIT[s.media].credit)} · Wikimedia Commons</span>` : '');
      // a story with a song: play it, and show its name
      if (s.music) {
        playSong(s.music);
        stMedia.insertAdjacentHTML('beforeend',
          `<span class="st-music">${NOTE_ICON}${esc(s.music.title)} · ${esc(s.music.artist)}</span>`);
      } else {
        stopSong();
      }
      story.t0 = performance.now();
      story.left = vid ? null : 5000;
      story.paused = false;
      const bar = $('#stBars').children[story.i].firstChild,
        v = stMedia.querySelector('video');
      const tick = now => {
        if (!story) return;
        let f;
        if (v) f = v.duration ? v.currentTime / v.duration : 0;
        else {
          if (story.paused) story.t0 = now - (5000 - story.left);
          else story.left = 5000 - (now - story.t0);
          f = 1 - story.left / 5000;
        }
        bar.style.width = Math.min(100, f * 100) + '%';
        if ((v && v.ended) || (!v && story.left <= 0)) return stStep(1);
        story.raf = requestAnimationFrame(tick);
      };
      story.raf = requestAnimationFrame(tick);
    }

    /* The profile picture can be pinched bigger and dragged around (what's behind it shows through
       around it), and springs back to the middle when you let go, like Instagram. A quick tap
       on it closes it. */
    function followPinchAndDrag(picture) {
      const fingers = new Map(); // finger id -> where it is
      let start = null;          // the picture's size and spot when the fingers last changed
      let now = { scale: 1, x: 0, y: 0 };
      let tapStartedAt = 0;
      let movedFar = false;
      const MOST_ZOOM = 4;
      const TAP_MS = 250;
      const TAP_WOBBLE = 8;

      // drawn at most once a screen frame, so the zoom moves smoothly
      let drawWaiting = false;
      const draw = () => {
        if (drawWaiting) {
          return;
        }
        drawWaiting = true;
        requestAnimationFrame(() => {
          drawWaiting = false;
          picture.style.transform = `translate(${now.x}px, ${now.y}px) scale(${now.scale})`;
        });
      };
      const middleOf = () => {
        const points = [...fingers.values()];
        const x = points.reduce((sum, point) => sum + point.x, 0) / points.length;
        const y = points.reduce((sum, point) => sum + point.y, 0) / points.length;
        return { x, y };
      };
      const spreadOf = () => {
        const points = [...fingers.values()];
        return points.length < 2 ? 0 : Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      };
      // the fingers changed (one more, or one fewer): carry on from where the picture is now
      const startOver = () => {
        start = { scale: now.scale, x: now.x, y: now.y, middle: middleOf(), spread: spreadOf() };
      };

      picture.addEventListener('pointerdown', event => {
        event.stopPropagation(); // not a swipe of the whole viewer
        picture.setPointerCapture(event.pointerId);
        if (fingers.size === 0) {
          tapStartedAt = performance.now();
          movedFar = false;
        }
        fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        picture.getAnimations().forEach(animation => animation.cancel());
        startOver();
      });
      picture.addEventListener('pointermove', event => {
        if (!fingers.has(event.pointerId)) {
          return;
        }
        event.stopPropagation();
        fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        const middle = middleOf();
        now.x = start.x + (middle.x - start.middle.x);
        now.y = start.y + (middle.y - start.middle.y);
        if (fingers.size >= 2 && start.spread > 0) {
          now.scale = Math.min(MOST_ZOOM, Math.max(1, start.scale * (spreadOf() / start.spread)));
        }
        if (Math.hypot(now.x, now.y) > TAP_WOBBLE || now.scale > 1.02) {
          movedFar = true;
        }
        draw();
      });
      const letGo = event => {
        if (!fingers.has(event.pointerId)) {
          return;
        }
        event.stopPropagation();
        fingers.delete(event.pointerId);
        if (fingers.size > 0) {
          startOver();
          return;
        }
        const wasATap = !movedFar && performance.now() - tapStartedAt < TAP_MS;
        if (wasATap) {
          closeStory();
          return;
        }
        // all fingers off: back to the middle, at its own size
        const from = `translate(${now.x}px, ${now.y}px) scale(${now.scale})`;
        now = { scale: 1, x: 0, y: 0 };
        picture.style.transform = '';
        picture.animate([{ transform: from }, { transform: 'none' }],
          { duration: 300, easing: 'cubic-bezier(.2, .9, .25, 1.05)' });
      };
      picture.addEventListener('pointerup', letGo);
      picture.addEventListener('pointercancel', letGo);
    }

    /* A profile picture on its own grows out of the circle you tapped (and goes back into it when
       it closes): the picture itself moves and grows, while the blur behind it fades in. */
    const PICTURE_OPEN_MS = 420;
    const PICTURE_CLOSE_MS = 340;
    function pictureGlide(source, out) {
      const picture = stMedia.querySelector('.st-pp');
      const circle = source && (source.querySelector('.av') || source);
      const from = circle && circle.getBoundingClientRect();
      if (calm() || !picture || !from || !from.width) {
        return null;
      }
      const big = picture.getBoundingClientRect();
      const scale = from.width / big.width;
      const moveX = (from.left + from.width / 2) - (big.left + big.width / 2);
      const moveY = (from.top + from.height / 2) - (big.top + big.height / 2);
      const inTheCircle = { transform: `translate(${moveX}px, ${moveY}px) scale(${scale})` };
      const full = { transform: picture.style.transform || 'none' };
      const options = {
        duration: out ? PICTURE_CLOSE_MS : PICTURE_OPEN_MS,
        easing: 'cubic-bezier(.2, .9, .25, 1)',
        fill: out ? 'forwards' : 'none'
      };
      // the blurred background fades in (or out) with it
      stEl.animate([{ opacity: out ? 1 : 0 }, { opacity: out ? 0 : 1 }], options);
      return picture.animate(out ? [full, inTheCircle] : [inTheCircle, full], options);
    }

    function stStep(d) {
      if (!story) return;
      const list = storiesOf(story.ids[story.ui]);
      if (d > 0) {
        if (story.i < list.length - 1) story.i++;
        else if (story.ui < story.ids.length - 1) return story.wait ? stGo() : stUpNext();
        else return closeStory();
      } else {
        if (story.wait) return stShow(); // back out of "up next" to the story you just watched
        if (story.i > 0) story.i--;
        else if (story.ui > 0) {
          story.ui--;
          story.i = 0;
        }
      }
      stShow();
    }
    // between people: who's next, with a ring that fills for 3 seconds before their story starts
    const UP_MS = 3000;

    function stUpNext() {
      cancelAnimationFrame(story.raf);
      stMedia.querySelector('video')?.pause();
      const nid = story.ids[story.ui + 1],
        u = U(nid),
        list = storiesOf(nid),
        fresh = list.filter(x => !S.storySeen[x.id]).length,
        C = 2 * Math.PI * 47;
      const el = $('#stUp'),
        more = story.ids.length - story.ui > 2;
      story.wait = true;
      el.innerHTML =
        `<p class="up-k">Up next</p>
    <button class="up-av" data-go="watch" aria-label="Watch @${esc(u.handle)}'s story now"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" class="up-track"/><circle cx="50" cy="50" r="47" class="up-prog" style="stroke-dasharray:${C};stroke-dashoffset:${C}"/></svg>${avatar(u, 96)}</button>
    <b>@${esc(u.handle)}</b><span class="up-sub">${fresh ? `${fresh} new ${fresh === 1 ? 'story' : 'stories'}` : `${list.length} ${list.length === 1 ? 'story' : 'stories'}`} · ${ago(list.at(-1).ts)}</span>
    <div class="up-btns"><button class="btn" data-go="close">Close</button>${more ? '<button class="btn" data-go="skip">Skip</button>' : ''}<button class="btn primary" data-go="watch">Watch</button></div>`;
      el.hidden = false;
      const ring = el.querySelector('.up-prog');
      void ring.getBoundingClientRect();
      ring.style.transition = `stroke-dashoffset ${UP_MS}ms linear`;
      ring.style.strokeDashoffset = 0;
      clearTimeout(story.upT);
      story.upT = setTimeout(stGo, UP_MS);
    }

    function stGo() {
      if (!story) return;
      story.ui++;
      const l = storiesOf(story.ids[story.ui]);
      story.i = Math.max(0, l.findIndex(s => !S.storySeen[s.id]));
      stShow();
    }
    $('#stUp').addEventListener('click', e => {
      const go = e.target.closest('[data-go]');
      if (!go || !story) return;
      clearTimeout(story.upT);
      if (go.dataset.go === 'watch') stGo();
      else if (go.dataset.go === 'close') closeStory();
      else {
        story.ui++;
        story.ids.length - story.ui > 1 ? stUpNext() : closeStory();
      } // skip this person
    });

    function stPause(on) {
      if (!story) return;
      story.paused = on;
      const v = stMedia.querySelector('video');
      if (v) on ? v.pause() : v.play().catch(() => {});
    }

    function closeStory(swiped) {
      if (!story) return;
      stopSong();
      const who = story.ids[story.ui],
        first = story.ids[0],
        cameFrom = story.from && story.from.isConnected ? story.from : null;
      cancelAnimationFrame(story.raf);
      clearTimeout(story.upT);
      $('#stUp').hidden = true;
      story = null;
      stMedia.querySelector('video')?.pause();
      const done = () => {
        if (story) return;
        stEl.hidden = true;
        stEl.classList.remove('st-picture-only');
        document.documentElement.classList.remove('picture-open');
        stMedia.innerHTML = '';
        stFrame().getAnimations().forEach(a => a.cancel());
        stEl.getAnimations().forEach(a => a.cancel());
        stEl.classList.remove('st-out');
        refresh();
        if (exMode === 'dm') renderDM(true);
      };
      // a profile picture on its own: back into the circle it came from, the blur fading away with it
      if (stEl.classList.contains('st-picture-only')) {
        const frame = stFrame();
        frame.style.transform = '';
        frame.style.borderRadius = '';
        stEl.style.backgroundColor = '';
        document.documentElement.classList.remove('picture-open'); // the map's blur fades away too
        const going = pictureGlide(cameFrom || stSource(who) || stSource(first), true);
        if (going) {
          going.finished.then(done, done);
          return;
        }
      }
      let drag = null;
      if (swiped) { // a swipe: shrink from wherever the finger let go back into the picture it came from
        const f = stFrame();
        drag = {
          transform: f.style.transform || 'none',
          radius: f.style.borderRadius || '0px',
          bg: stEl.style.backgroundColor || 'rgba(0,0,0,.5)'
        };
        f.style.transform = '';
        f.style.borderRadius = '';
        stEl.style.backgroundColor = '';
        const a = stGlide(stSource(who) || stSource(first), true, drag);
        if (a) return void a.finished.then(done, done);
        // nothing on screen to go back into: drop away and fade
        const b = f.animate([{
          transform: drag.transform,
          opacity: 1
        }, {
          transform: `translateY(${innerHeight * 0.5}px) scale(.6)`,
          opacity: 0
        }], {
          duration: 220,
          easing: 'cubic-bezier(.4,0,1,1)',
          fill: 'forwards'
        });
        stEl.animate([{
          backgroundColor: drag.bg
        }, {
          backgroundColor: 'rgba(0,0,0,0)'
        }], {
          duration: 220,
          fill: 'forwards'
        });
        return void b.finished.then(done, done);
      }
      const a = stGlide(stSource(who) || stSource(first), true);
      if (a) return void a.finished.then(done, done);
      stEl.classList.remove('st-in');
      stEl.classList.add('st-out');
      setTimeout(done, calm() ? 0 : 220);
    }
    // tap the left third to go back, anywhere else to go on; press and hold to pause
    let stHold = null;
    stMedia.addEventListener('pointerdown', () => {
      stHold = setTimeout(() => {
        stHold = 'held';
        stPause(true);
      }, 220);
    });
    // swipe down anywhere on a story (the Up next screen too) to leave: it follows your finger, then shrinks back into where it came from
    let stDrag = null;
    stFrame().addEventListener('pointerdown', e => {
      if (e.target.closest('.st-reply, .st-top')) return;
      // a swipe that starts at the left edge of the screen slides the story off to the right instead
      const LEFT_EDGE_WIDTH = 30;
      stDrag = {
        x: e.clientX,
        y: e.clientY,
        dx: 0,
        dy: 0,
        on: false,
        fromLeftEdge: e.clientX <= LEFT_EDGE_WIDTH,
        t: performance.now()
      };
    });
    addEventListener('pointerup', () => {
      if (stDrag && stDrag.on) stDragEnd();
      stDrag = null;
    });
    addEventListener('pointermove', e => {
      if (!stDrag || !story) return;
      const dx = e.clientX - stDrag.x,
        dy = e.clientY - stDrag.y;
      // from the left edge: the story follows your finger to the right and shrinks
      if (stDrag.fromLeftEdge) {
        if (!stDrag.on) {
          const clearlyRight = dx > 12 && dx > Math.abs(dy) * 1.2;
          if (!clearlyRight) return;
          stDrag.on = true;
          clearTimeout(stHold);
          stHold = null;
          stPause(true);
        }
        stDrag.dx = Math.max(0, dx);
        const shrink = Math.min(1, stDrag.dx / (innerWidth * 0.8));
        const frame = stFrame();
        frame.style.transform = `translate(${stDrag.dx * 0.85}px, ${dy * 0.3}px) scale(${(1 - shrink * 0.4).toFixed(3)})`;
        frame.style.borderRadius = `${Math.round(Math.min(28, stDrag.dx / 3))}px`;
        stEl.style.backgroundColor = `rgba(0,0,0,${(0.92 * (1 - shrink)).toFixed(3)})`;
        return;
      }
      if (!stDrag.on) {
        if (dy < 12 || dy < Math.abs(dx) * 1.2) return;
        stDrag.on = true;
        clearTimeout(stHold);
        stHold = null;
        stPause(true);
      }
      stDrag.dy = Math.max(0, dy);
      const k = Math.min(1, stDrag.dy / (innerHeight * 0.6)),
        f = stFrame();
      f.style.transform = `translate(${dx * 0.5}px, ${stDrag.dy * 0.85}px) scale(${(1 - k * 0.4).toFixed(3)})`;
      f.style.borderRadius = `${Math.round(Math.min(28, stDrag.dy / 3))}px`;
      stEl.style.backgroundColor = `rgba(0,0,0,${(0.92 * (1 - k)).toFixed(3)})`;
    });

    function stDragEnd() {
      const d = stDrag;
      stDrag = null;
      // how far the finger went: right for an edge swipe, down for a normal one
      const distance = d.fromLeftEdge ? d.dx : d.dy;
      const fast = distance / Math.max(1, performance.now() - d.t) > 0.5;
      if (distance > 90 || (fast && distance > 30)) return closeStory(true);
      const f = stFrame(),
        from = f.style.transform; // not far enough: spring back
      f.style.transform = '';
      f.style.borderRadius = '';
      stEl.style.backgroundColor = '';
      f.animate([{
        transform: from
      }, {
        transform: 'none'
      }], {
        duration: 220,
        easing: 'cubic-bezier(.2,.8,.2,1)'
      });
      stPause(false);
    }
    addEventListener('pointercancel', () => {
      if (stDrag && stDrag.on) stDragEnd();
      stDrag = null;
    });
    stMedia.addEventListener('pointerup', e => {
      if (stDrag && stDrag.on) return stDragEnd(e);
      stDrag = null;
      if (stHold === 'held') {
        stHold = null;
        return stPause(false);
      }
      clearTimeout(stHold);
      stHold = null;
      const r = stMedia.getBoundingClientRect();
      stStep(e.clientX - r.left < r.width / 3 ? -1 : 1);
    });
    stMedia.addEventListener('pointerleave', () => {
      if (stHold === 'held') stPause(false);
      clearTimeout(stHold);
      stHold = null;
    });
    $('#stClose').onclick = () => closeStory();

    // deleting your own story: it pauses, asks first, then the next one shows (or it closes)
    $('#stDelete').onclick = () => {
      if (!story) return;
      const s = storiesOf('me')[story.i];
      if (!s) return;
      stPause(true);
      const choices = `
        <p class="leave-question"><b>Delete this story?</b><small>It comes off your story for everyone.</small></p>
        <button type="button" data-story-delete="yes" class="photo-menu-remove">Delete</button>
        <button type="button" data-story-delete="no">Cancel</button>`;
      const { menu, close } = openSlideUpMenu(choices, 'Delete this story?');
      menu.addEventListener('click', event => {
        const choice = event.target.closest('[data-story-delete]');
        if (!choice) return;
        close();
        if (choice.dataset.storyDelete !== 'yes') {
          stPause(false);
          return;
        }
        deleteMyStory(s.id);
      });
    };

    function deleteMyStory(storyId) {
      const where = S.stories.findIndex(s => s.id === storyId);
      if (where < 0) return;
      S.stories.splice(where, 1);
      save();
      toast('Story deleted');
      const left = storiesOf('me');
      if (!story || left.length === 0) {
        closeStory();
        return;
      }
      story.i = Math.min(story.i, left.length - 1);
      stShow();
    }

    /* Holding someone's profile picture (when they have a story) shows the picture itself,
       instead of their story. A quick tap still plays the story. */
    const HOLD_FOR_PICTURE_MS = 450;
    let pictureHold = null;   // { timer, button, x, y } while a finger is down on a picture
    let skipNextStoryTap = false;
    document.addEventListener('pointerdown', event => {
      const button = event.target.closest('[data-act="story"]');
      if (!button || !storiesOf(button.dataset.id).length) return;
      clearTimeout(pictureHold && pictureHold.timer);
      pictureHold = {
        button,
        x: event.clientX,
        y: event.clientY,
        timer: setTimeout(() => {
          pictureHold = null;
          skipNextStoryTap = true;   // letting go after the hold isn't a tap
          if (navigator.vibrate) navigator.vibrate(10);
          openStory(button.dataset.id, button, { pictureOnly: true });
        }, HOLD_FOR_PICTURE_MS)
      };
    }, true);
    const stopPictureHold = () => {
      if (!pictureHold) return;
      clearTimeout(pictureHold.timer);
      pictureHold = null;
    };
    document.addEventListener('pointermove', event => {
      if (!pictureHold) return;
      const MOVE_CANCELS_HOLD = 10; // pixels: a scroll, not a hold
      if (Math.hypot(event.clientX - pictureHold.x, event.clientY - pictureHold.y) > MOVE_CANCELS_HOLD) stopPictureHold();
    }, true);
    document.addEventListener('pointerup', stopPictureHold, true);
    document.addEventListener('pointercancel', stopPictureHold, true);
    document.addEventListener('click', event => {
      if (!skipNextStoryTap) return;
      skipNextStoryTap = false;
      if (event.target.closest('[data-act="story"]')) {
        event.stopPropagation();
        event.preventDefault();
      }
    }, true);
    document.addEventListener('contextmenu', event => {
      if (event.target.closest('[data-act="story"]')) event.preventDefault(); // no "save image" menu while holding
    }, true);
    $('#stIn').addEventListener('focus', () => stPause(true));
    $('#stIn').addEventListener('blur', () => stPause(false));

    function stKeyboard() {
      const vv = window.visualViewport,
        bar = $('#stReply');
      const kb = vv ? innerHeight - vv.height : 0,
        typing = !!story && document.activeElement === $('#stIn') && kb > 80;
      stEl.style.transform = typing && vv.offsetTop ? `translateY(${vv.offsetTop}px)` :
      ''; // undo the browser pushing the page up
      bar.classList.toggle('kb', typing);
      bar.style.transform = typing ? `translateY(${-kb}px)` : '';
    }
    if (window.visualViewport) {
      visualViewport.addEventListener('resize', stKeyboard);
      visualViewport.addEventListener('scroll', stKeyboard);
    }
    $('#stIn').addEventListener('focus', () => setTimeout(stKeyboard, 50));
    $('#stIn').addEventListener('blur', () => setTimeout(stKeyboard, 50));
    $('#stReply').addEventListener('submit', e => {
      e.preventDefault();
      const i = $('#stIn'),
        id = story && story.ids[story.ui];
      if (!id || !i.value.trim()) return;
      sendDM(`Replied to your story: ${i.value.trim()}`, id);
      i.value = '';
      i.blur();
      toast(`Reply sent to @${U(id).handle}`);
    });
    // your own story: a photo from your phone, kept for 24 hours
    function addStoryFile(file) {
      if (!file || !file.type.startsWith('image/')) return toast('Pick a photo for your story.');
      const url = URL.createObjectURL(file);
      addStoryFromPicture(url, () => URL.revokeObjectURL(url));
    }

    // makes a story out of a picture (shrunk to story size), then offers to add a song
    function addStoryFromPicture(src, whenLoaded) {
      const img = new Image();
      img.crossOrigin = src.startsWith('data:') || src.startsWith('blob:') ? null : 'anonymous';
      img.onload = () => {
        const k = Math.min(1, 1080 / img.width, 1920 / img.height),
          c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        if (whenLoaded) whenLoaded();
        // a picture from another website can't always be copied: then the story just points to it
        let media = src;
        try {
          media = c.toDataURL('image/jpeg', 0.8);
        } catch (error) {
          media = src;
        }
        S.stories.push({
          id: uid(),
          userId: 'me',
          media,
          caption: '',
          ts: Date.now()
        });
        if (!save()) {
          S.stories.pop();
          return;
        }
        refresh();
        toast('Added to your story');
        offerMusicForStory(S.stories[S.stories.length - 1]);
      };
      img.onerror = () => {
        if (whenLoaded) whenLoaded();
        toast("That photo couldn't be opened.");
      };
      img.src = src;
    }

    /* ---------- Add to your story: a window slides up from the bottom ----------
       At the top, your recent photos (the ones you've shared on Pins: tap one and it's your story).
       Under them: All photos (your phone's photos, with Recents, Favorites and your albums) and Camera. */
    const MOST_RECENT_PHOTOS = 30;
    function myRecentPhotos() {
      const pictures = [];
      const mine = S.posts.filter(post => post.userId === 'me').sort((a, b) => b.ts - a.ts);
      for (const post of mine) {
        for (const picture of post.photos) {
          if (!isVid(picture)) pictures.push(picture);
        }
      }
      const myStories = S.stories.filter(story => story.userId === 'me').sort((a, b) => b.ts - a.ts);
      for (const story of myStories) {
        if (story.media && !isVid(story.media)) pictures.push(story.media);
      }
      return [...new Set(pictures)].slice(0, MOST_RECENT_PHOTOS);
    }

    function openStorySheet() {
      const recents = myRecentPhotos();
      const recentTiles = recents.map((picture, index) =>
        `<button type="button" class="story-recent" data-story-recent="${index}" aria-label="Add this photo to your story"><img src="${esc(picture)}" alt="" loading="lazy"></button>`).join('');
      const choices = `
        <p class="leave-question"><b>Add to your story</b></p>
        <div class="story-recents-head"><b>Recents</b><small>Your photos on Pins</small></div>
        ${recents.length ? `<div class="story-recents">${recentTiles}</div>` : '<p class="story-recents-none">Photos you share on Pins show up here.</p>'}
        <label class="story-source">${CAMERA_ROLL_ICON}<span><b>All photos</b><small>Recents, Favorites and your albums</small></span>
          <input type="file" accept="image/*" class="vh" data-story-pick></label>
        <label class="story-source">${CAMERA_ICON}<span><b>Camera</b><small>Take a photo now</small></span>
          <input type="file" accept="image/*" capture="environment" class="vh" data-story-pick></label>
        <button type="button" data-story-cancel>Cancel</button>`;
      const { menu, close } = openSlideUpMenu(choices, 'Add to your story');
      menu.classList.add('story-sheet');
      menu.addEventListener('click', event => {
        const recent = event.target.closest('[data-story-recent]');
        if (recent) {
          close();
          addStoryFromPicture(recents[Number(recent.dataset.storyRecent)]);
          return;
        }
        if (event.target.closest('[data-story-cancel]')) close();
      });
      menu.addEventListener('change', event => {
        const input = event.target.closest('[data-story-pick]');
        if (!input || !input.files[0]) return;
        close();
        addStoryFile(input.files[0]);
      });
    }

    // "Are you sure?": a small window slides up with the question, a red button to go ahead, and Cancel
    function askToMakeSure(question, detail, yesWords, onYes) {
      const choices = `
        <p class="leave-question"><b>${esc(question)}</b>${detail ? `<small>${esc(detail)}</small>` : ''}</p>
        <button type="button" class="photo-menu-remove" data-sure="yes">${esc(yesWords)}</button>
        <button type="button" data-sure="no">Cancel</button>`;
      const { menu, close } = openSlideUpMenu(choices, question);
      menu.addEventListener('click', event => {
        const answer = event.target.closest('[data-sure]');
        if (!answer) return;
        close();
        if (answer.dataset.sure === 'yes') onYes();
      });
    }

    // a username someone else already has (another person on Pins, or another account on this phone)
    function usernameTaken(handle) {
      const wanted = handle.replace(/^@/, '').toLowerCase();
      if (!wanted || (S.me && S.me.handle.toLowerCase() === wanted)) return false;
      const someoneHasIt = S.users.some(person => person.handle && person.handle.toLowerCase() === wanted);
      const anotherAccountHasIt = Boolean(savedAccounts()[wanted]);
      return someoneHasIt || anotherAccountHasIt;
    }

    /* ---------- followers, following and friends ---------- */
    // friends follow each other; anyone can also follow you (or you them) one way
    const uniq = a => [...new Set(a)];

    function ensureFans() { // a few sample people who follow you, some arriving over the next while
      if (!S.me || S.fans) return;
      const now = Date.now(),
        pool = S.users.filter(u => !S.friends.includes(u.id) && !S.incoming.includes(u.id))
        .sort((a, b) => hsh(S.me.handle + a.id) - hsh(S.me.handle + b.id));
      S.fans = pool.slice(0, 8).map((u, k) => ({
        id: u.id,
        ts: k < 2 ? now + (k + 1) * 25 * 60000 : now - (k - 1) * (5 + hsh(u.id, 61) % 30) * HOUR
      }));
    }
    const followersOf = id => id === 'me' ? uniq([...S.friends, ...(S.fans || []).filter(f => f.ts <= Date.now()).map(
      f => f.id)]).filter(x => !isBlocked(x)) : null;
    const followingOf = id => id === 'me' ? uniq([...S.friends, ...S.follows]).filter(x => !isBlocked(x)) : null;
    const iFollow = id => S.friends.includes(id) || S.follows.includes(id);
    const followsMe = id => (followersOf('me') || []).includes(id);

    function socialCounts(id) {
      if (id === 'me') return {
        followers: followersOf('me').length,
        following: followingOf('me').length,
        friends: S.friends.length
      };
      const f = 12 + hsh(id, 51) % 900;
      return {
        followers: f + (iFollow(id) ? 1 : 0),
        following: 30 + hsh(id, 52) % 600,
        friends: 3 + hsh(id, 53) % Math.max(4, Math.min(f, 80))
      };
    }

    /* ---------- notifications: likes, comments, new followers and friend requests ---------- */
    function demoLikers(p) { // who liked one of your pins, and when (they trickle in after you post)
      const n = hsh(p.id) % 9,
        pool = S.users.filter(u => !isBlocked(u.id)),
        out = [];
      for (let k = 0; k < n && pool.length; k++) {
        const u = pool[hsh(p.id, 70 + k) % pool.length];
        if (out.some(x => x.id === u.id)) continue;
        out.push({
          id: u.id,
          ts: p.ts + (k + 1) * (2 + hsh(p.id, 80 + k) % 90) * 60000
        });
      }
      return out.filter(x => x.ts < Date.now());
    }

    function notifications() {
      if (!S.me) return [];
      if (cloudOn()) return notificationsFromServer();
      ensureFans();
      const out = [],
        now = Date.now();
      for (const p of postsOf('me')) {
        const likers = demoLikers(p).sort((a, b) => b.ts - a.ts);
        if (likers.length) out.push({
          kind: 'like',
          p,
          who: likers.map(x => x.id),
          ts: likers[0].ts
        });
        for (const c of commentsOf(p))
          if (c.userId !== 'me') out.push({
            kind: 'cmt',
            p,
            who: [c.userId],
            text: c.text,
            ts: c.ts
          });
      }
      for (const f of S.fans || [])
        if (f.ts <= now && !isBlocked(f.id)) out.push({
          kind: 'follow',
          who: [f.id],
          ts: f.ts
        });
      // friends who liked events, and "How was it?" after events you went to
      const eventNotes = window.PinsEventSocial ? window.PinsEventSocial.notifications() : [];
      for (const note of eventNotes) {
        const fromSomeoneBlocked = note.who.some(personId => isBlocked(personId) || !U(personId));
        if (!fromSomeoneBlocked) {
          out.push(note);
        }
      }
      for (const id of S.incoming) out.push({
        kind: 'req',
        who: [id],
        ts: S.reqTs && S.reqTs[id] || now - (1 + hsh(id, 64) % 40) * HOUR
      });
      return out.sort((a, b) => b.ts - a.ts);
    }
    // signed in to the server: only what really happened (likes, comments, follows and requests)
    function notificationsFromServer() {
      const out = [];
      const cloud = S.cloud;
      const now = Date.now();
      for (const p of postsOf('me')) {
        if (!p.cloudId) continue;
        const likes = (cloud.likesOnMine || [])
          .filter(like => like.post === p.cloudId && !isBlocked(localIdFor(like.by)) && U(localIdFor(like.by)))
          .sort((a, b) => b.ts - a.ts);
        if (likes.length) out.push({ kind: 'like', p, who: likes.map(like => localIdFor(like.by)), ts: likes[0].ts });
        for (const c of S.comments[p.id] || []) {
          if (c.userId !== 'me' && c.cloudId && !isBlocked(c.userId) && U(c.userId)) {
            out.push({ kind: 'cmt', p, who: [c.userId], text: c.text, ts: c.ts });
          }
        }
      }
      for (const serverId of cloud.followers || []) {
        const personId = localIdFor(serverId);
        const askingYou = S.incoming.includes(personId);
        if (!U(personId) || isBlocked(personId) || askingYou) continue;
        out.push({ kind: 'follow', who: [personId], ts: (cloud.followedAt || {})[serverId] || now });
      }
      for (const personId of S.incoming) {
        if (!serverIdOf(personId) || !U(personId)) continue;
        const serverId = serverIdOf(personId);
        out.push({ kind: 'req', who: [personId], ts: (cloud.followedAt || {})[serverId] || now });
      }
      const eventNotes = window.PinsEventSocial ? window.PinsEventSocial.notifications() : [];
      for (const note of eventNotes) {
        if (!note.who.some(personId => isBlocked(personId) || !U(personId))) out.push(note);
      }
      return out.sort((a, b) => b.ts - a.ts);
    }
    const unseenCount = () => notifications().filter(n => n.ts > S.notifSeen).length;

    function notifBadge() {
      const b = $('#btnAlerts');
      if (!b) return;
      const n = S.me && exMode !== 'alerts' ? unseenCount() : 0;
      b.querySelector('.badge')?.remove();
      if (n) b.insertAdjacentHTML('beforeend', `<span class="badge">${badgeText(n)}</span>`);
      b.setAttribute('aria-label', n ? `Notifications, ${n} new` : 'Notifications');
    }
    setInterval(notifBadge, 60000); // new likes and followers trickle in

    /* ---------- phone notifications ----------
       When you open the app, Pins asks (once) if it can send you notifications, the way most apps do.
       If you allow it, sample notifications show up now and then, like "@nia.diaz liked your post",
       even while the app is in the background.
       FOR NOW these are made up, and they only come while the app is still running (open, or just
       switched away from). Notifications when the app is fully closed would need a push server (not set up yet). */
    const NOTIFICATION_ASK_DELAY_MS = 4000;      // wait a moment after the app opens before asking
    const FIRST_SAMPLE_NOTIFICATION_MS = 8000;   // the first sample comes soon after you allow them
    const SHORTEST_GAP_MS = 90 * 1000;           // then one every 1.5 to 3 minutes
    const LONGEST_GAP_MS = 180 * 1000;
    const SAMPLE_COMMENTS = ['🔥🔥', 'Where is this?!', 'Take me with you next time', 'This place is so good', '😍'];
    let sampleNotificationTimer = 0;

    const phoneNotificationsWork = () => 'Notification' in window && 'serviceWorker' in navigator;

    // the "Pins would like to send you notifications" box
    let notificationsCheckedThisVisit = false;
    function askToSendNotifications() {
      if (!S.me || !phoneNotificationsWork() || notificationsCheckedThisVisit) {
        return;
      }
      notificationsCheckedThisVisit = true;
      if (Notification.permission === 'granted') {
        scheduleSampleNotification(FIRST_SAMPLE_NOTIFICATION_MS * 4);
        return;
      }
      // asked before and you said no, or the phone's settings block them: don't ask again
      if (Notification.permission === 'denied' || S.prefs.notificationsAsked) {
        return;
      }
      const ask = document.createElement('div');
      ask.className = 'notify-ask';
      ask.innerHTML = `
        <div class="notify-ask-box" role="alertdialog" aria-modal="true" aria-labelledby="notifyAskTitle">
          <div class="notify-ask-text">
            <b id="notifyAskTitle">“Pins” Would Like to Send You Notifications</b>
            <p>Find out when someone likes your post or story, follows you, or comments.
              You can change this in Settings.</p>
          </div>
          <div class="notify-ask-buttons">
            <button type="button" data-answer="no">Don’t Allow</button>
            <button type="button" data-answer="yes"><b>Allow</b></button>
          </div>
        </div>`;
      document.body.appendChild(ask);
      ask.addEventListener('click', async event => {
        const answerButton = event.target.closest('[data-answer]');
        if (!answerButton) {
          return;
        }
        S.prefs.notificationsAsked = true;
        save();
        ask.remove();
        if (answerButton.dataset.answer !== 'yes') {
          return;
        }
        // the phone shows its own "Allow notifications?" question next
        const answer = await Notification.requestPermission();
        if (answer === 'granted') {
          toast('Notifications are on. Switch away from the app to see them come in.');
          scheduleSampleNotification(FIRST_SAMPLE_NOTIFICATION_MS);
        }
      });
    }

    // a random made-up notification from one of your friends
    function makeSampleNotification() {
      const friends = S.friends.filter(id => U(id) && !isBlocked(id));
      if (!friends.length) {
        return null;
      }
      const friend = U(friends[Math.floor(Math.random() * friends.length)]);
      const myPosts = postsOf('me');
      const latestPost = myPosts[0];
      const choices = [
        { title: 'New follower', body: `@${friend.handle} started following you.` },
        { title: 'Story like', body: `@${friend.handle} liked your story.` }
      ];
      if (latestPost) {
        choices.push({ title: 'New like', body: `@${friend.handle} liked your post at ${latestPost.place}.` });
        const comment = SAMPLE_COMMENTS[Math.floor(Math.random() * SAMPLE_COMMENTS.length)];
        choices.push({ title: 'New comment', body: `@${friend.handle} commented: ${comment}` });
      } else {
        choices.push({ title: 'New like', body: `@${friend.handle} liked your post.` });
      }
      return choices[Math.floor(Math.random() * choices.length)];
    }

    async function showSampleNotification() {
      const notification = makeSampleNotification();
      if (!notification || Notification.permission !== 'granted') {
        return;
      }
      const options = {
        body: notification.body,
        icon: 'icons/icon-192.png',
        badge: 'icons/icon-192.png',
        tag: 'pins-' + Date.now()
      };
      try {
        const worker = await navigator.serviceWorker.ready;
        await worker.showNotification(notification.title, options);
      } catch (error) {
        new Notification(notification.title, options);  // older browsers without the service worker way
      }
    }

    function scheduleSampleNotification(waitMs) {
      clearTimeout(sampleNotificationTimer);
      sampleNotificationTimer = setTimeout(() => {
        showSampleNotification();
        const nextGap = SHORTEST_GAP_MS + Math.random() * (LONGEST_GAP_MS - SHORTEST_GAP_MS);
        scheduleSampleNotification(nextGap);
      }, waitMs);
    }

    setTimeout(askToSendNotifications, NOTIFICATION_ASK_DELAY_MS);
    // not signed in yet: keep checking, and ask once you've made your account or signed in
    setInterval(askToSendNotifications, 15000);
    const handleOf = id => `<b>@${esc(U(id).handle)}</b>`;

    const RATE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/></svg>';

    // the event notifications: a friend liked an event, or "How was it?" with stars to rate it
    function eventNotifRow(n) {
      const fresh = n.ts > (notifBody.seen || 0) ? ' fresh' : '';
      const openIt = `data-act="openevent" data-event-id="${esc(n.eventId)}"`;
      if (n.kind === 'evlike') {
        const who = n.who[0];
        return `<div class="nt-row${fresh}"><button class="nt-av" data-act="open" data-id="${esc(who)}" aria-label="Open @${esc(U(who).handle)}">${ringAv(who, 44)}</button>` +
          `<button class="nt-tx" ${openIt}>${handleOf(who)} liked an event: <span class="nt-q">${esc(n.title)}</span> <small>${ago(n.ts)}</small></button></div>`;
      }
      const rated = n.stars > 0;
      const words = rated ? `You gave <b>${esc(n.title)}</b> ${n.stars} ${n.stars === 1 ? 'star' : 'stars'}. Thanks!` :
        `How was <b>${esc(n.title)}</b>? Rate it`;
      return `<div class="nt-row nt-rate${fresh}"><span class="nt-av nt-rate-icon">${RATE_ICON}</span>` +
        `<div class="nt-tx"><span>${words} <small>${ago(n.ts)}</small></span>${window.PinsEventSocial.starsHtml(n.eventId, n.stars)}</div></div>`;
    }

    function notifRow(n) {
      if (n.kind === 'evlike' || n.kind === 'evrate') {
        return eventNotifRow(n);
      }
      const who = n.who[0],
        fresh = n.ts > (notifBody.seen || 0) ? ' fresh' : '';
      const avs = n.kind === 'like' && n.who.length > 1 ?
        `<span class="nt-avs">${n.who.slice(0, 2).map(id => avatar(U(id), 34)).join('')}</span>` :
        `<button class="nt-av" data-act="open" data-id="${esc(who)}" aria-label="Open @${esc(U(who).handle)}">${ringAv(who, 44)}</button>`;
      const thumb = n.p ?
        `<button class="nt-th" data-act="lpost1" data-pid="${esc(n.p.id)}" aria-label="Open your pin at ${esc(n.p.place)}">${mini(n.p.photos[0])}</button>` :
        '';
      let text, act = '';
      if (n.kind === 'like') {
        const more = n.who.length - 1;
        text =
          `${handleOf(who)}${more ? ` and ${more === 1 ? handleOf(n.who[1]) : `${more} others`}` : ''} liked your pin at ${esc(n.p.place)}`;
      } else if (n.kind === 'cmt') text = `${handleOf(who)} commented: <span class="nt-q">${esc(n.text)}</span>`;
      else if (n.kind === 'follow') {
        text = `${handleOf(who)} started following you`;
        act = iFollow(who) ? `<button class="btn sm" data-act="fol" data-id="${esc(who)}">Following</button>` :
          `<button class="btn sm primary" data-act="fol" data-id="${esc(who)}">Follow back</button>`;
      } else {
        text = `${handleOf(who)} wants to be friends`;
        act = `<button class="btn sm primary" data-act="accept" data-id="${esc(who)}">Accept</button>`;
      }
      const open = n.p ? `data-act="lpost1" data-pid="${esc(n.p.id)}"` : `data-act="open" data-id="${esc(who)}"`;
      return `<div class="nt-row${fresh}">${avs}<button class="nt-tx" ${open}>${text} <small>${ago(n.ts)}</small></button>${act}${thumb}</div>`;
    }

    function notifBody() {
      const all = notifications();
      if (!all.length) return emptyP(
        'Nothing yet. When people like or comment on your pins, or follow you, it shows up here.');
      const now = Date.now(),
        groups = [
          ['New', n => n.ts > (notifBody.seen || 0)],
          ['Today', n => now - n.ts < DAY],
          ['This week', n => now - n.ts < WEEK],
          ['Earlier', () => true]
        ];
      const used = new Set();
      return groups.map(([title, test]) => {
        const rows = all.filter(n => !used.has(n) && test(n));
        rows.forEach(n => used.add(n));
        return rows.length ?
          `<h3 class="nt-sec">${title}</h3><div class="nt-list">${rows.map(notifRow).join('')}</div>` : '';
      }).join('');
    }

    function renderAlerts() {
      exHead.innerHTML = '<h2>Notifications</h2><p>Likes, comments, followers and events</p>';
      exBody.innerHTML = notifBody();
    }

    const EX_BTN = {
      search: '#btnSearch',
      trending: '#btnTrending',
      dm: '#btnDM',
      alerts: '#btnAlerts'
    };
    // conversations open out of the row you tapped, and shrink back into it
    function exSnapshot(z) { // a still copy of the panel as it looks now
      const r = exEl.getBoundingClientRect(),
        g = exEl.cloneNode(true),
        top = exBody.scrollTop;
      g.removeAttribute('id');
      g.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
      g.classList.remove('ex-in', 'ex-out');
      g.classList.add('ex-ghost');
      g.setAttribute('aria-hidden', 'true');
      Object.assign(g.style, {
        left: r.left + 'px',
        top: r.top + 'px',
        width: r.width + 'px',
        height: r.height + 'px',
        right: 'auto',
        bottom: 'auto',
        zIndex: z
      });
      document.body.append(g);
      const gb = g.querySelector('.ex-body');
      if (gb) gb.scrollTop = top;
      // a backup: the copy goes away even if its animation never says it finished (like when the
      // app goes to the background mid-slide), so copies (and their photos) never pile up
      const LONGEST_COPY_LIFE_MS = 1500;
      setTimeout(() => {
        if (g.isConnected) {
          letGoOfTiles(g);
          g.remove();
        }
      }, LONGEST_COPY_LIFE_MS);
      return g;
    }

    function insetOf(el) { // clip-path inset that shows only el's box inside the panel
      const e = exEl.getBoundingClientRect(),
        r = el.getBoundingClientRect();
      return `inset(${Math.max(0, r.top - e.top)}px ${Math.max(0, e.right - r.right)}px ${Math.max(0, e.bottom - r.bottom)}px ${Math.max(0, r.left - e.left)}px round 12px)`;
    }
    const EX_EASE = 'cubic-bezier(.2,.8,.2,1)',
      FULL = 'inset(0px 0px 0px 0px round 24px)';

    const CHAT_OPEN_MS = 340;
    const CHAT_EASE = 'cubic-bezier(.25, .9, .3, 1)';
    function openThreadFrom(row, id) {
      if (calm() || exEl.hidden || !row || !Element.prototype.animate) return openExplore('dm', id);
      // a still copy of your messages, which drifts a little to the left and fades under the chat
      const messagesCopy = exSnapshot(1121);
      openExplore('dm', id);
      const drift = messagesCopy.animate([
        { transform: 'none', opacity: 1 },
        { transform: 'translateX(-60px)', opacity: 0 }
      ], { duration: CHAT_OPEN_MS, easing: CHAT_EASE, fill: 'forwards' });
      drift.onfinish = () => messagesCopy.remove();
      // the chat comes in from the right edge
      exEl.animate([
        { transform: `translateX(${innerWidth}px)` },
        { transform: 'none' }
      ], { duration: CHAT_OPEN_MS, easing: CHAT_EASE });
    }

    function closeThreadToRow() {
      const id = dmPeer;
      if (calm() || exEl.hidden || !id || !Element.prototype.animate) return openExplore('dm');
      const over = exSnapshot(1121); // the chat, shrinking back into its row
      openExplore('dm');
      const row = exBody.querySelector(`[data-act="dm"][data-id="${CSS.escape(id)}"]`);
      const to = row ? insetOf(row) : 'inset(40% 10% 40% 10% round 12px)';
      exBody.animate([{
        opacity: 0.4
      }, {
        opacity: 1
      }], {
        duration: 360
      });
      over.animate([{
        clipPath: FULL,
        opacity: 1
      }, {
        clipPath: to,
        opacity: 1,
        offset: 0.8
      }, {
        clipPath: to,
        opacity: 0
      }], {
        duration: 400,
        easing: EX_EASE,
        fill: 'forwards'
      }).onfinish = () => over.remove();
    }

    // leaving a chat by swiping right (or the back arrow): the chat keeps sliding off to the right
    // from wherever the finger let go, and all your messages slide in gently from the left under it
    const CHAT_SLIDE_MS = 300;
    function slideChatAway() {
      if (calm() || exEl.hidden || !dmPeer || !Element.prototype.animate) {
        exEl.style.transform = '';
        openExplore('dm');
        return;
      }
      // a copy of the chat, right where it is now (exSnapshot measures it with the drag included)
      const chatCopy = exSnapshot(1121);
      const alreadyMoved = exEl.getBoundingClientRect().left;
      const stillToGo = innerWidth - alreadyMoved;
      exEl.style.transform = '';
      exEl.style.opacity = '';
      openExplore('dm');
      const chatSlide = chatCopy.animate([
        { transform: 'none', opacity: 1 },
        { transform: `translateX(${stillToGo}px)`, opacity: 0.9 }
      ], { duration: CHAT_SLIDE_MS, easing: EX_EASE, fill: 'forwards' });
      chatSlide.onfinish = () => chatCopy.remove();
      exEl.animate([
        { transform: 'translateX(-40px)', opacity: 0 },
        { transform: 'none', opacity: 1 }
      ], { duration: CHAT_SLIDE_MS + 40, easing: EX_EASE });
    }

    /* ---------- the colors behind Messages and Notifications ----------
       Soft glows of color drift behind the messages and slowly change hue all the time, a new
       random color every few seconds, gliding from one to the next. Never pink. */
    const HUE_CHANGE_EVERY_MS = 5000; // matches the 5s color glide in style.css (.dm-hue i)
    const NOT_PINK_FROM = 15; // hues between 285 and 15 (through 360) are pink, magenta or rose: skipped
    const NOT_PINK_TO = 285;
    let hueLayer = null;
    let hueTimer = null;

    function randomHueThatIsNotPink() {
      return NOT_PINK_FROM + Math.random() * (NOT_PINK_TO - NOT_PINK_FROM);
    }

    function paintNewHues() {
      for (const glow of hueLayer.children) {
        const hue = Math.round(randomHueThatIsNotPink());
        glow.style.backgroundColor = `hsl(${hue} 85% 55%)`;
      }
    }

    function startShiftingHues() {
      if (!hueLayer) {
        hueLayer = document.createElement('div');
        hueLayer.className = 'dm-hue';
        hueLayer.setAttribute('aria-hidden', 'true');
        hueLayer.innerHTML = '<i></i><i></i><i></i>';
        document.body.append(hueLayer);
        paintNewHues(); // start with colors right away, so it never opens grey
      }
      document.documentElement.classList.add('dm-page-open');
      if (hueTimer) return;
      hueTimer = setInterval(paintNewHues, HUE_CHANGE_EVERY_MS);
    }

    function stopShiftingHues() {
      document.documentElement.classList.remove('dm-page-open');
      const eventsShowing = document.documentElement.classList.contains('event-feed-open');
      if (eventsShowing) {
        return; // the events screen still shows the colors
      }
      clearInterval(hueTimer);
      hueTimer = null;
    }

    // the events screen (explore-places.js adds html.event-feed-open): the same colors, fainter
    // (style.css: html.event-feed-open .dm-hue)
    let eventsWereShowing = false;
    new MutationObserver(() => {
      const eventsShowing = document.documentElement.classList.contains('event-feed-open');
      if (eventsShowing === eventsWereShowing) {
        return;
      }
      eventsWereShowing = eventsShowing;
      if (eventsShowing) {
        startShiftingHues();
        document.documentElement.classList.remove('dm-page-open');
      } else if (!document.documentElement.classList.contains('dm-page-open')) {
        clearInterval(hueTimer);
        hueTimer = null;
      }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    // counts each time one of these pages opens fresh, so a close that's still finishing
    // can tell that a new page has opened since, and leaves it alone
    let exploreOpenings = 0;

    function openExplore(mode = 'search', peer = null) {
      // the last page is still on its way out: finish closing it now, and open fresh
      if (exEl.dataset.tucking) {
        exploreOpenings++;
        closeExplore();
      }
      closePop();
      closeSheet();
      const was = exMode;
      exMode = mode;
      for (const [m, sel] of Object.entries(EX_BTN)) $(sel).classList.toggle('on', m === mode);
      $('#exFoot').hidden = true;
      if (mode === 'search') {
        exHead.innerHTML = searchHead();
        exBody.innerHTML = searchBody('');
      } else if (mode === 'dm') {
        dmPeer = peer;
        renderDM();
        if (peer && matchMedia('(hover:hover)').matches) setTimeout(() => $('#dmIn').focus({
          preventScroll: true
        }), was ? 0 : 250);
      } else if (mode === 'alerts') {
        notifBody.seen = S.notifSeen;
        renderAlerts();
        S.notifSeen = Date.now();
        save();
        notifBadge();
      } else {
        exHead.innerHTML = '<h2>Trending</h2><p>What people are pinning in to right now</p>';
        exBody.innerHTML = trendBody();
      }
      if (mode !== 'dm') exBody.scrollTop = 0;
      // the page's look for each kind (style.css "Search, Notifications and Messages as pages")
      exEl.dataset.mode = mode;
      startShiftingHues(); // the slowly changing colors, behind Search, Messages, Notifications and Trending
      if (!exEl.hidden && was && !exEl.classList.contains('ex-out')) return mode === 'search' && $('#exQ').focus();
      // a page like the events and city pages: the side bar steps away and the map blurs behind it
      document.documentElement.classList.add('explore-page-open');
      exploreOpenings++;
      exEl.hidden = false;
      exEl.classList.remove('ex-out');
      // grow out of the button that opened it
      const br = $(EX_BTN[mode]).getBoundingClientRect(),
        er = exEl.getBoundingClientRect();
      exEl.style.transformOrigin = `${br.left + br.width / 2 - er.left}px ${br.top + br.height / 2 - er.top}px`;
      exEl.classList.remove('ex-in');
      void exEl.offsetWidth;
      exEl.classList.add('ex-in');
      if (mode === 'search' && matchMedia('(hover:hover)').matches) setTimeout(() => $('#exQ') && $('#exQ').focus({
        preventScroll: true
      }), 200);
    }

    // the side bar, the sharp map and the weather come back now, before the page has finished leaving
    function letTheMapBackNow() {
      document.documentElement.classList.remove('explore-page-open');
      stopShiftingHues();
    }

    function closeExplore(animate) {
      if (exEl.hidden) return;
      // the side bar glides back while the page goes away
      document.documentElement.classList.remove('explore-page-open');
      stopShiftingHues();
      for (const sel of Object.values(EX_BTN)) $(sel).classList.remove('on');
      exMode = null;
      dmPeer = null;
      if (!animate || calm()) {
        exEl.hidden = true;
        return;
      }
      exEl.classList.remove('ex-in');
      exEl.classList.add('ex-out');
      setTimeout(() => {
        if (exEl.classList.contains('ex-out')) {
          exEl.hidden = true;
          exEl.classList.remove('ex-out');
        }
      }, 260);
    }
    exHead.addEventListener('input', e => {
      if (e.target.id === 'exQ') {
        letGoOfTiles(exBody);
        exBody.innerHTML = searchBody(e.target.value);
        exBody.scrollTop = 0;
        searchWorldPlaces(e.target.value);
      }
    });
    exHead.addEventListener('keydown', e => {
      // Enter goes to the first place in the world list
      if (e.key === 'Enter' && e.target.id === 'exQ') {
        const firstPlace = $('#exWorld [data-act="goplace"]');
        if (firstPlace) {
          e.preventDefault();
          firstPlace.click();
        }
        return;
      }
      if (e.key === 'Escape' && e.target.value) {
        e.stopPropagation();
        e.target.value = '';
        exBody.innerHTML = searchBody('');
      }
    });

    /* ---------- likes, comments and shares on every post ---------- */
    const hsh = (str, k = 0) => {
      let h = k * 7919 + 17;
      for (const c of str) h = (h * 31 + c.charCodeAt(0)) | 0;
      return Math.abs(h);
    };
    const fmt = n => n >= 10000 ? Math.round(n / 1000) + 'K' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') +
      'K' : String(n);
    const likeCount = p => (p.cloudId ? (p.cloudLikes || 0) : p.userId === 'me' ? hsh(p.id) % 9 : 4 + hsh(p.id) % 240) + (S.likes[p.id] ? 1 : 0);
    const shareCount = p => (p.userId === 'me' ? 0 : hsh(p.id, 7) % 30) + S.shares.filter(x => x.pid === p.id).length;
    const CMT_TX = ['this is so fire 🔥', 'omg I need to go here', 'wait when was this??', 'take me with you',
      'the view 😍', 'lowkey my favorite spot', 'ok this goes crazy', 'saving this', 'we need to go back',
      'who took this 📸', 'obsessed', "next time I'm coming", 'stoppp this is beautiful', 'jealous fr'
    ];

    function demoComments(p) {
      if (p.cloudId) return []; // real posts only have real comments
      const n = p.userId === 'me' ? hsh(p.id, 3) % 3 : hsh(p.id, 5) % 6,
        out = [];
      const pool = S.users.filter(u => u.id !== p.userId && !isBlocked(u.id)),
        fr = S.friends.filter(f => f !== p.userId && !isBlocked(f));
      if (!pool.length) return out;
      for (let k = 0; k < n; k++) {
        const u = fr.length && hsh(p.id, 9 + k) % 5 < 2 ? U(fr[hsh(p.id, 13 + k) % fr.length]) : pool[hsh(p.id, 11 +
          k) % pool.length];
        let text = CMT_TX[hsh(p.id, 21 + k) % CMT_TX.length];
        if (S.me && k === 0 && (isFriend(p.userId) || p.userId === 'me') && hsh(p.id, 31) % 3 === 0) text =
          `@${S.me.handle} ${['we have to go here', 'look 👀', 'this is so you', 'next weekend??'][hsh(p.id, 33) % 4]}`;
        out.push({
          id: `dc-${p.id}-${k}`,
          userId: u.id,
          text,
          ts: p.ts + (k + 1) * (8 + hsh(p.id, 41 + k) % 140) * 60000
        });
      }
      return out.filter(c => c.ts < Date.now());
    }
    // deleted comments (S.deletedComments) don't show
    const commentsOf = p => [...demoComments(p), ...(S.comments[p.id] || [])].filter(c => !isBlocked(c.userId) && !(S.deletedComments || {})[c.id]).sort((a,
      b) => a.ts - b.ts);
    const IC = {
      heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.7l-1.3-1.2C5.8 15 2.6 12.1 2.6 8.5 2.6 5.6 4.9 3.3 7.8 3.3c1.6 0 3.2.8 4.2 2 1-1.2 2.6-2 4.2-2 2.9 0 5.2 2.3 5.2 5.2 0 3.6-3.2 6.5-8.1 11l-1.3 1.2z"/></svg>',
      cmt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.7 11.6a8.3 8.3 0 0 1-12.2 7.3L3.3 20.7l1.8-5.2A8.3 8.3 0 1 1 20.7 11.6z"/></svg>',
      share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 3L9.2 10.9M22 3l-7.2 18.4-3.4-8.2L3 9.8 22 3z"/></svg>',
      archive: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 4.5h17v4h-17zM5 8.5v11h14v-11M10 12.5h4"/></svg>',
    };

    function socialBar(p, cls = '') {
      const liked = !!S.likes[p.id];
      return `<div class="soc ${cls}" data-pid="${esc(p.id)}">
    <button class="sb-like${liked ? ' on' : ''}" data-act="like" data-pid="${esc(p.id)}" aria-pressed="${liked}" aria-label="Like">${IC.heart}<span>${fmt(likeCount(p))}</span></button>
    <button data-act="cmts" data-pid="${esc(p.id)}" aria-label="Comments">${IC.cmt}<span>${fmt(commentsOf(p).length)}</span></button>
    <button data-act="share" data-pid="${esc(p.id)}" aria-label="Share">${IC.share}<span>${fmt(shareCount(p))}</span></button></div>`;
    }
    const postById = pid => S.posts.find(x => x.id === pid);

    /* ---------- menus that slide up from the bottom ----------
       Used for a post's ⋯ menu and the list of who liked a post. */
    function openSlideUpMenu(innerHtml, label) {
      const menu = document.createElement('div');
      menu.className = 'photo-menu';
      menu.innerHTML = `<div class="photo-menu-panel" role="dialog" aria-modal="true" aria-label="${esc(label)}">${innerHtml}</div>`;
      document.body.appendChild(menu);
      const close = () => {
        menu.classList.add('closing');
        setTimeout(() => menu.remove(), 220);
      };
      // tapping the dark space above it closes it
      menu.addEventListener('click', event => {
        if (event.target === menu) {
          close();
        }
      });
      return { menu, close };
    }

    /* ---------- reporting ----------
       Report a pin, a post on a city board, or a person. First: what you're reporting (the pin
       itself, or the person who posted it). Then: why. The report is saved (S.reports), and later
       it goes to the people who look at reports. city-page.js uses this too (window.PinsReport). */
    const REPORT_REASONS = [
      ['spam', 'Spam or scam'],
      ['harassment', 'Bullying or harassment'],
      ['hate', 'Hate speech or symbols'],
      ['nudity', 'Nudity or sexual content'],
      ['violence', 'Violence or dangerous acts'],
      ['false', 'False information'],
      ['privacy', 'Shares someone’s private info or location'],
      ['other', 'Something else']
    ];

    // what: the word for the thing ('pin', 'post'...); who: the person's name (or null);
    // onReported: runs once the report is sent (for example, to hide the thing)
    function openReportMenu({ what, who, onReported }) {
      if (!who) {
        askWhyReporting(what, null, onReported);
        return;
      }
      const choices = `
        <p class="leave-question"><b>What do you want to report?</b></p>
        <button type="button" class="photo-menu-remove" data-report-target="thing">Report this ${esc(what)}</button>
        <button type="button" class="photo-menu-remove" data-report-target="person">Report ${esc(who)}</button>
        <button type="button" data-report-target="cancel">Cancel</button>`;
      const { menu, close } = openSlideUpMenu(choices, 'Report');
      menu.addEventListener('click', event => {
        const choice = event.target.closest('[data-report-target]');
        if (!choice) return;
        close();
        const target = choice.dataset.reportTarget;
        if (target === 'thing') askWhyReporting(what, who, onReported);
        if (target === 'person') askWhyReporting('person', who, onReported);
      });
    }

    function askWhyReporting(what, who, onReported) {
      const aboutWords = what === 'person' ? esc(who) : `this ${esc(what)}`;
      const reasons = REPORT_REASONS.map(([key, label]) =>
        `<button type="button" data-report-reason="${key}">${label}</button>`).join('');
      const choices = `
        <p class="leave-question"><b>Why are you reporting ${aboutWords}?</b>
          <small>Your report is private. They won’t know it was you.</small></p>
        ${reasons}
        <button type="button" data-report-reason="cancel">Cancel</button>`;
      const { menu, close } = openSlideUpMenu(choices, 'Why are you reporting this?');
      menu.addEventListener('click', event => {
        const choice = event.target.closest('[data-report-reason]');
        if (!choice) return;
        close();
        const reason = choice.dataset.reportReason;
        if (reason === 'cancel') return;
        if (!S.reports) S.reports = [];
        S.reports.push({ what, who: who || '', reason, at: Date.now() });
        save();
        toast(what === 'person'
          ? `Thanks for reporting ${who}. We’ll take a look.`
          : `Thanks for reporting. We’ll take a look at this ${what}.`);
        if (onReported) onReported(what);
      });
    }
    window.PinsReport = { open: openReportMenu };

    // a post's ⋯ menu: what you can do with it
    function openPostMenu(pid) {
      const p = postById(pid);
      if (!p) return;
      const mine = p.userId === 'me';
      const choices = mine ? [
        ['edit', 'Edit post'],
        ['share', 'Share'],
        ['copylink', 'Copy link'],
        ['map', 'Show on map'],
        ['archive', 'Archive'],
        ['delete', 'Delete post', true]
      ] : [
        ['share', 'Share'],
        ['copylink', 'Copy link'],
        ['map', 'Show on map'],
        ['report', 'Report pin', true]
      ];
      const buttons = choices.map(([key, label, red]) =>
        `<button type="button" class="${red ? 'photo-menu-remove' : ''}" data-post-choice="${key}">${label}</button>`).join('');
      const { menu, close } = openSlideUpMenu(buttons, 'Post options');
      menu.addEventListener('click', async event => {
        const choice = event.target.closest('[data-post-choice]');
        if (!choice) return;
        close();
        const key = choice.dataset.postChoice;
        if (key === 'edit') {
          openEditPost(pid);
        } else if (key === 'share') {
          sharePost(pid);
        } else if (key === 'copylink') {
          try {
            await navigator.clipboard.writeText(`${baseUrl()}#p-${p.id}`);
            toast('Link copied');
          } catch (error) {
            toast('Couldn’t copy the link on this device.');
          }
        } else if (key === 'map') {
          closeViewer();
          closePop();
          glideTo([p.lat, p.lng]);
        } else if (key === 'archive') {
          p.archived = true;
          save();
          closeViewer();
          refresh();
          toast('Archived. Find it in Settings and activity › Archive.');
        } else if (key === 'delete') {
          if (!confirm('Delete this post? This can’t be undone.')) return;
          S.posts = S.posts.filter(post => post.id !== pid);
          save();
          closeViewer();
          refresh();
          toast('Post deleted');
        } else if (key === 'report') {
          const who = anon(p) ? null : '@' + U(p.userId).handle;
          openReportMenu({ what: 'pin', who });
        }
      });
    }

    // Edit post: change where it was and the caption
    function openEditPost(pid) {
      const p = postById(pid);
      if (!p) return;
      const { menu, close } = openSlideUpMenu(`
        <form class="form edit-post">
          <h3>Edit post</h3>
          <label>Where<input name="place" required maxlength="60" value="${esc(p.place)}"></label>
          <label>Caption<textarea name="caption" maxlength="300" rows="3">${esc(p.caption || '')}</textarea></label>
          <div class="edit-post-colors"><span>Color</span>${pinColorsHtml(swatchOfHues(p.dye))}</div>
          <div class="edit-post-song"><span>Song</span><div class="edit-song-row"></div></div>
          <div class="cover-crop-buttons">
            <button type="button" class="btn" data-edit-cancel>Cancel</button>
            <button class="btn primary">Save</button>
          </div>
        </form>`, 'Edit post');
      const form = menu.querySelector('form');

      // picking a color: the post's window behind turns that color right away, so you see it
      let pickedHues = p.dye || null;
      const showColorsBehind = hues => {
        if (!hues) return;
        viewer.classList.remove('opening');
        setDyeColors(viewer, 'post', hues);
      };
      menu.querySelector('.pin-colors').addEventListener('click', event => {
        const swatch = event.target.closest('.pin-color');
        if (!swatch) return;
        const picked = swatch.dataset.pinHue;
        pickedHues = picked === 'mix' ? randomDyeHues() : dyeHuesAround(Number(picked));
        lightUpSwatch(swatch);
        showColorsBehind(pickedHues);
      });
      // Cancel: the post's own colors come back
      const putColorsBack = () => {
        delete viewer.dataset.tintedFor;
        if (viewing) tintViewerFor(p.id);
      };

      /* the song: while Edit post is open, the song row works on a copy of the post's song.
         It borrows draftMusic (what the Pin in song row and its waveform use), and gives the
         Pin in draft its own song back when this closes. */
      const songRow = menu.querySelector('.edit-song-row');
      const pinInSong = draftMusic;
      // the Pin in window may still hold a waveform: it steps aside so this one is the one that moves
      const pinInWave = document.getElementById('songWave');
      if (pinInWave) pinInWave.removeAttribute('id');
      draftMusic = p.music ? Object.assign({}, p.music) : null;
      const drawEditSong = () => drawSongRowInto(songRow);
      drawEditSong();
      songRow.addEventListener('click', event => {
        const button = event.target.closest('[data-act]');
        if (!button) return;
        doSongButton(button.dataset.act, drawEditSong, button);
      });
      // gives back the borrowed song row, and returns the song it ended up with
      let songGivenBack = false;
      const giveSongBack = () => {
        const editedSong = draftMusic;
        if (songGivenBack) return editedSong;
        songGivenBack = true;
        draftMusic = pinInSong;
        if (pinInWave) pinInWave.id = 'songWave';
        if (editedSong) delete editedSong.scrubbing;
        return editedSong;
      };
      // leaving without saving: the post's own colors and song come back
      const leaveWithoutSaving = () => {
        giveSongBack();
        putColorsBack();
        if (viewing) syncPostMusic(p.id);
        close();
      };
      menu.querySelector('[data-edit-cancel]').addEventListener('click', leaveWithoutSaving);
      menu.addEventListener('click', event => {
        if (event.target === menu) leaveWithoutSaving(); // tapped the dark space above it
      });
      form.addEventListener('submit', event => {
        event.preventDefault();
        const place = form.place.value.trim();
        if (!place) return;
        p.place = place;
        p.caption = form.caption.value.trim();
        if (pickedHues) p.dye = pickedHues.slice();
        p.music = giveSongBack() || null;
        save();
        // the change goes to the server too (for a post that's already there)
        if (p.cloudId && window.PinsCloud && window.PinsCloud.ready) {
          const changes = { place: p.place, caption: p.caption, dye: p.dye || null, music: p.music };
          window.PinsCloud.updatePost(p.cloudId, changes)
            .catch(problem => console.warn('Pins cloud (edit post):', problem.message || problem));
        }
        putColorsBack();
        refresh();
        // show the change in the post that's open, and play its (new) song
        const openPost = document.getElementById('vp-' + p.id);
        if (openPost) openPost.outerHTML = bigPost(p);
        if (viewing) syncPostMusic(p.id);
        close();
        toast('Post updated');
      });
    }

    // who liked a post. FOR NOW the names are sample people (the count is made up too);
    // once Pins has a server, these would be the real people who tapped like.
    function likersOf(p) {
      const total = likeCount(p);
      const people = S.users
        .filter(u => u.id !== p.userId && !isBlocked(u.id))
        .sort((a, b) => hsh(p.id + a.id) - hsh(p.id + b.id));
      const iLiked = Boolean(S.likes[p.id]);
      const others = people.slice(0, Math.max(0, total - (iLiked ? 1 : 0)));
      const shown = iLiked && S.me ? [S.me, ...others] : others;
      return { shown, total };
    }

    // hold the ♥ button: a list of who liked it slides up
    function openLikesList(pid) {
      const p = postById(pid);
      if (!p) return;
      const { shown, total } = likersOf(p);
      const rows = shown.map(u => `
        <button type="button" class="likes-row" data-liker="${esc(u.id || 'me')}">
          ${avatar(u, 40)}<span><b>@${esc(u.handle)}</b><small>${esc(nameOf(u))}</small></span>
        </button>`).join('');
      const more = total > shown.length ? `<p class="photo-menu-note">and ${fmt(total - shown.length)} others</p>` : '';
      const { menu, close } = openSlideUpMenu(`
        <p class="live-menu-title">♥ ${fmt(total)} ${total === 1 ? 'like' : 'likes'}</p>
        <div class="likes-list">${rows || '<p class="photo-menu-note">No likes yet.</p>'}</div>${more}`, 'Likes');
      // tap someone to see their profile
      menu.addEventListener('click', event => {
        const row = event.target.closest('[data-liker]');
        if (!row) return;
        close();
        closeViewer();
        openPop(row.dataset.liker, true);
      });
    }

    // holding the ♥ button (instead of tapping it) opens the likes list
    const HOLD_FOR_LIKES_MS = 450;
    let likeHold = null;
    document.addEventListener('pointerdown', event => {
      const likeButton = event.target.closest('.sb-like');
      if (!likeButton) return;
      const startX = event.clientX;
      const startY = event.clientY;
      likeHold = {
        startX,
        startY,
        opened: false,
        timer: setTimeout(() => {
          likeHold.opened = true;
          if (navigator.vibrate) navigator.vibrate(10);
          openLikesList(likeButton.dataset.pid);
        }, HOLD_FOR_LIKES_MS)
      };
    });
    document.addEventListener('pointermove', event => {
      if (likeHold && Math.hypot(event.clientX - likeHold.startX, event.clientY - likeHold.startY) > 10) {
        clearTimeout(likeHold.timer);  // moved: it's a scroll, not a hold
      }
    });
    document.addEventListener('pointerup', () => {
      if (!likeHold) return;
      clearTimeout(likeHold.timer);
      if (likeHold.opened) {
        // the hold opened the list: don't also like the post when the finger lifts
        document.addEventListener('click', event => {
          event.stopPropagation();
          event.preventDefault();
        }, { capture: true, once: true });
      }
      likeHold = null;
    });
    // no "copy / look up" menu when holding the like button on a phone
    document.addEventListener('contextmenu', event => {
      if (event.target.closest('.sb-like')) event.preventDefault();
    });

    function updateSocial(pid) {
      const p = postById(pid);
      if (!p) return;
      document.querySelectorAll(`.soc[data-pid="${CSS.escape(pid)}"]`).forEach(el => {
        el.outerHTML = socialBar(p, el.classList.contains('vert') ? 'vert' : '');
      });
      document.querySelectorAll(`.vp-more[data-pid="${CSS.escape(pid)}"]`).forEach(el => {
        el.textContent = `View all ${commentsOf(p).length} comments`;
      });
    }

    function toggleLike(pid, only) {
      if (only && S.likes[pid]) return;
      if (S.likes[pid]) delete S.likes[pid];
      else S.likes[pid] = Date.now();
      save();
      updateSocial(pid);
    }
    const baseUrl = () => location.href.split('#')[0];
    async function shareUrl(url, title) {
      if (navigator.share) {
        try {
          await navigator.share({
            title,
            url
          });
          return true;
        } catch (e) {
          if (e.name === 'AbortError') return false;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        toast('Link copied');
        return true;
      } catch (e) {
        toast(url);
        return false;
      }
    }
    async function sharePost(pid) {
      const p = postById(pid);
      if (!p) return;
      if (await shareUrl(`${baseUrl()}#p-${p.id}`, `${p.place} on Pins`)) {
        S.shares.push({
          pid,
          ts: Date.now()
        });
        save();
        updateSocial(pid);
      }
    }

    function heartBurst(el) {
      const h = document.createElement('span');
      h.className = 'burst';
      h.innerHTML = IC.heart;
      el.appendChild(h);
      setTimeout(() => h.remove(), 800);
    }
    // comments open in a sheet over whatever you're looking at
    const cmEl = $('#cmts'),
      cmBody = $('#cmBody');
    let cmPid = null;
    const whoIs = id => id === 'me' || isFriend(id);

    function renderComments() {
      const p = postById(cmPid);
      if (!p) return;
      const list = commentsOf(p);
      cmBody.innerHTML = list.length ? list.map(c => {
          const u = U(c.userId),
            vis = whoIs(c.userId);
          // you can delete your own comments, and any comment on your own post
          const canDelete = c.userId === 'me' || p.userId === 'me';
          const deleteButton = canDelete ? ` · <button class="link cm-delete" data-act="cdelete" data-id="${esc(c.id)}">Delete</button>` : '';
          return `<div class="cm"><span class="cm-av">${avatar(vis ? u : null, 34)}</span><p><b>${vis ? '@' + esc(u.handle) : 'Private account'}</b> ${esc(c.text).replace(/(^|\s)(@[A-Za-z0-9._]+)/g, '$1<span class="cm-at">$2</span>')}<small>${dmTime(c.ts)}${vis && c.userId !== 'me' ? ` · <button class="link" data-act="creply" data-h="${esc(u.handle)}">Reply</button>` : ''}${deleteButton}</small></p></div>`;
        }).join('') :
        '<p class="ex-none">No comments yet. Start the conversation.</p>';
      $('#cmAv').innerHTML = avatar(S.me, 32);
      cmBody.scrollTop = cmBody.scrollHeight;
    }

    function openComments(pid) {
      cmPid = pid;
      renderComments();
      cmEl.hidden = false;
      cmEl.classList.remove('cm-out');
      void cmEl.offsetWidth;
      cmEl.classList.add('cm-in');
      if (matchMedia('(hover:hover)').matches) setTimeout(() => $('#cmIn').focus({
        preventScroll: true
      }), 220);
    }

    function closeComments() {
      if (cmEl.hidden) return;
      cmEl.classList.remove('cm-in');
      cmEl.classList.add('cm-out');
      const pid = cmPid;
      cmPid = null;
      setTimeout(() => {
        if (!cmPid) cmEl.hidden = true;
      }, calm() ? 0 : 200);
      updateSocial(pid);
    }
    $('#cmForm').addEventListener('submit', e => {
      e.preventDefault();
      const i = $('#cmIn'),
        t = i.value.trim();
      if (!t || !cmPid || !S.me) return;
      (S.comments[cmPid] = S.comments[cmPid] || []).push({
        id: uid(),
        userId: 'me',
        text: t.slice(0, 400),
        ts: Date.now()
      });
      if (!save()) return;
      i.value = '';
      renderComments();
      updateSocial(cmPid);
    });
    // deleting a comment (after "Are you sure?")
    function deleteComment(commentId) {
      const pid = cmPid;
      askToMakeSure('Delete comment?', 'It will be gone for everyone.', 'Delete', () => {
        const yours = S.comments[pid] || [];
        const isSavedHere = yours.some(comment => comment.id === commentId);
        if (isSavedHere) {
          S.comments[pid] = yours.filter(comment => comment.id !== commentId);
        } else {
          S.deletedComments = S.deletedComments || {};
          S.deletedComments[commentId] = true; // a comment from someone else's account: hide it
        }
        save();
        if (cmPid === pid) renderComments();
        updateSocial(pid);
        toast('Comment deleted.');
      });
    }
    cmBody.addEventListener('click', e => {
      const deleteButton = e.target.closest('[data-act="cdelete"]');
      if (deleteButton) {
        deleteComment(deleteButton.dataset.id);
        return;
      }
      const b = e.target.closest('[data-act="creply"]');
      if (b) {
        const i = $('#cmIn');
        i.value = `@${b.dataset.h} `;
        i.focus();
      }
    });
    $('#cmClose').onclick = closeComments;
    cmEl.addEventListener('click', e => {
      if (e.target === cmEl) closeComments();
    });

    /* ---------- post viewer: one post full size, then the rest of that person's posts below ---------- */
    const viewer = $('#viewer'),
      viewerBody = $('#viewerBody');
    let viewList = [],
      viewTitle = '';
    let viewing = null; // { uid, pid }
    const CHEV = d =>
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

    function bigPost(p) {
      const u = U(p.userId),
        n = p.photos.length,
        hide = anon(p);
      // just the date ("December 22"; the year too if it wasn't this year)
      const pinnedDate = new Date(p.ts);
      const sameYear = pinnedDate.getFullYear() === new Date().getFullYear();
      const when = hide ? (Date.now() - p.ts < WEEK ? 'this week' : 'a while ago') : pinnedDate.toLocaleDateString([], {
        month: 'long',
        day: 'numeric',
        year: sameYear ? undefined : 'numeric'
      });
      const head = hide ?
        `<span class="vp-who">${avatar(null, 36)}</span><span class="vp-id"><span class="vp-name anon">Private account</span>
      <button class="link" data-act="fly" data-lat="${p.lat}" data-lng="${p.lng}">📍 ${esc(p.place)}</button></span>${postMenuButton(p)}` :
        `<button class="vp-who" data-act="vback" aria-label="Back to ${esc(nameOf(u))}'s profile">${avatar(u, 36)}</button><span class="vp-id"><button class="vp-name" data-act="vback">${esc(nameOf(u))}</button>
      <button class="link" data-act="fly" data-lat="${p.lat}" data-lng="${p.lng}">📍 ${esc(p.place)}</button></span>${postMenuButton(p)}`;
      return `<article class="vpost" id="vp-${esc(p.id)}">
    <header>${head}</header>
    ${postMusicHtml(p)}
    <div class="vp-media">${n
      ? `<div class="vp-photos">${p.photos.map(fullPhoto).join('')}</div>${n > 1 ? photoDots(n) : ''}`
      : `<div class="ph noph"><span aria-hidden="true">📍</span>${esc(p.place)}</div>`}${photoMuteButtonHtml(p)}</div>
    <time class="vp-when">${hide ? (when === 'this week' ? 'This week' : 'Earlier') : ago(p.ts)}</time>
    ${socialBar(p)}
    ${p.caption ? `<p class="vp-cap">${hide ? '' : `<b>${esc(u.handle)}</b> `}${esc(p.caption)}</p>` : ''}
    ${commentsOf(p).length ? `<button class="vp-more" data-act="cmts" data-pid="${esc(p.id)}">View all ${commentsOf(p).length} comments</button>` : ''}
    <p class="vp-date">${hide ? 'Pinned ' + when : when}</p>
    ${credits(p.photos)}
  </article>`;
    }

    // little dots along the bottom of a post's photos: one per photo, the one you're on is bright.
    // Tapping a dot jumps to that photo (handy with a mouse).
    function photoDots(count) {
      let dots = '';
      for (let index = 0; index < count; index++) {
        const isFirst = index === 0;
        dots += `<button class="${isFirst ? 'on' : ''}" data-act="pdot" data-index="${index}"` +
          ` aria-label="Photo ${index + 1} of ${count}"></button>`;
      }
      return `<div class="vp-dots">${dots}</div>`;
    }

    // the ⋯ button in a post's top right corner (see openPostMenu)
    function postMenuButton(p) {
      return `<button class="ic vp-menu" data-act="postmenu" data-pid="${esc(p.id)}" aria-label="More options for this post">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
      </button>`;
    }

    function credits(photos) {
      const seen = [...new Set(photos)].map(x => PHOTO_CREDIT[x]).filter(Boolean);
      return seen.length ?
        `<p class="vp-credit">${photos.some(isVid) ? 'Media' : 'Photo' + (seen.length > 1 ? 's' : '')}: ${seen.map(c => `<a href="${esc(c.link)}" target="_blank" rel="noopener">${esc(c.credit)}</a>${c.license ? ` · ${esc(c.license)}` : ''}`).join(', ')} · Wikimedia Commons</p>` :
        '';
    }
    const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* a copy of a photo that flies between the grid and the post window.
       It moves only with transform and clip-path, which the phone's graphics chip does by itself:
       nothing on the page has to be measured and laid out again on each frame, so it stays smooth.
         - the copy is drawn once at the bigger of the two sizes (so it stays sharp), then scaled
         - clip-path trims it to the shape of the tile or the post photo, with their round corners */
    // hideOnTakeOff: the real photos to hide once the flying copy is showing (hiding them before
    // the copy was drawn left a black gap for a moment)
    const LONGEST_TAKE_OFF_WAIT_MS = 160;
    function flyPhoto(el, from, to, rFrom, rTo, ms, hideOnTakeOff) {
      const g = document.createElement('div');
      g.className = 'flyph';
      const c = el.cloneNode(true);
      if (c.tagName === 'IMG') {
        // the copy shows right away: never "load it later" (that left it black while it flew)
        c.removeAttribute('loading');
        c.loading = 'eager';
      }
      g.appendChild(c);
      if (c.tagName === 'VIDEO') {
        c.currentTime = el.currentTime;
        c.play().catch(() => {});
      }
      const fromArea = from.width * from.height;
      const toArea = to.width * to.height;
      const base = fromArea > toArea ? from : to;
      Object.assign(g.style, {
        left: base.left + 'px',
        top: base.top + 'px',
        width: base.width + 'px',
        height: base.height + 'px'
      });
      // where the copy is, how big, and how it's trimmed, to look exactly like the rectangle r
      const lookLike = (r, corner) => {
        const scale = Math.max(r.width / base.width, r.height / base.height);
        const trimSides = (base.width - r.width / scale) / 2;
        const trimTopAndBottom = (base.height - r.height / scale) / 2;
        const moveRight = (r.left + r.width / 2) - (base.left + base.width / 2);
        const moveDown = (r.top + r.height / 2) - (base.top + base.height / 2);
        const roundCorner = parseFloat(corner) / scale;
        const clip = `inset(${trimTopAndBottom}px ${trimSides}px round ${roundCorner}px)`;
        g.style.transform = `translate(${moveRight}px, ${moveDown}px) scale(${scale})`;
        g.style.clipPath = clip;
        g.style.webkitClipPath = clip;
      };
      lookLike(from, rFrom);
      // the copy is unpacked before it takes off, so it's never a black box for a moment
      const copyReady = c.tagName === 'IMG' && c.decode
        ? Promise.race([c.decode().catch(() => {}), new Promise(res => setTimeout(res, LONGEST_TAKE_OFF_WAIT_MS))])
        : Promise.resolve();
      return copyReady.then(() => new Promise(res => {
        document.body.appendChild(g);
        (hideOnTakeOff || []).forEach(element => {
          if (element) element.style.visibility = 'hidden';
        });
        void g.offsetWidth;
        g.style.transition = `transform ${ms}ms var(--ease), clip-path ${ms}ms var(--ease), -webkit-clip-path ${ms}ms var(--ease)`;
        lookLike(to, rTo);
        // when it has landed, it waits for the real photo to be ready to show (a photo that isn't
        // decoded yet would flash blank), and the real photo is shown under it before it goes away
        setTimeout(() => res(g), ms + 20);
      }));
    }

    // the flying copy goes away only once the real photo is drawn underneath it, so nothing flashes
    const LONGEST_PHOTO_WAIT_MS = 300;
    function waitForPhotoReady(photo) {
      const isPicture = photo && photo.tagName === 'IMG';
      if (!isPicture || !photo.decode) return Promise.resolve();
      const decoded = photo.decode().catch(() => {});
      const tooLong = new Promise(res => setTimeout(res, LONGEST_PHOTO_WAIT_MS));
      return Promise.race([decoded, tooLong]);
    }
    // waits (a little while at most) for a grid tile's small copy to be made and drawn
    const LONGEST_TILE_WAIT_MS = 700;
    function tileReadyToShow(tilePhoto) {
      if (!tilePhoto || tilePhoto.tagName !== 'IMG') return Promise.resolve();
      return new Promise(resolve => {
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          watcher.disconnect();
          clearTimeout(tooLong);
          waitForPhotoReady(tilePhoto).then(resolve);
        };
        const watcher = new MutationObserver(() => {
          if (!tilePhoto.classList.contains('tile-waiting')) finish();
        });
        const tooLong = setTimeout(finish, LONGEST_TILE_WAIT_MS);
        if (!tilePhoto.classList.contains('tile-waiting')) finish();
        else watcher.observe(tilePhoto, { attributes: true, attributeFilter: ['class', 'src'] });
      });
    }
    const LONGEST_FRAME_WAIT_MS = 120; // (a phone that's busy can hold frames back: it goes by then anyway)
    function removeAfterTwoFrames(element) {
      requestAnimationFrame(() => requestAnimationFrame(() => element.remove()));
      setTimeout(() => element.remove(), LONGEST_FRAME_WAIT_MS);
    }

    function openViewer(pid, tile, mode) {
      const p = S.posts.find(x => x.id === pid);
      if (!p || (mode !== 'explore' && mode !== 'list' && !canSee(p.userId)) || viewer.dataset.busy) return;
      viewing = {
        uid: p.userId,
        pid,
        mode,
        openedFrom: tile || null  // the photo tile it grew out of, so closing can shrink back into it
      };
      const posts = mode === 'list' ? viewList : mode === 'explore' ? (exList.some(x => x.id === pid) ? exList :
        explorePosts()) : postsOf(p.userId);
      $('#viewerTitle').innerHTML = mode === 'list' ?
        `<b>${esc(viewTitle)}</b><small>${posts.length} ${posts.length === 1 ? 'pin' : 'pins'}</small>` : mode ===
        'explore' ?
        `<b>${exMode === 'trending' ? 'Trending' : 'Explore'}</b><small>${exMode === 'trending' ? 'Hot pins near you and worldwide' : 'Pins from around the world'}</small>` :
        `<b>${p.userId === 'me' ? 'Your pins' : `${esc(first(p.userId))}'s pins`}</b><small>${posts.length} ${posts.length === 1 ? 'pin' : 'pins'}</small>`;
      /* Opening fast: only the tapped post is built first, so the photo can start growing right away.
         The rest of the posts, and the map gliding to the post's spot, wait until the photo has landed
         (building them, or moving the map, while the photo flies is what made opening stutter). */
      const tappedIsInTheList = posts.some(post => post.id === pid);
      viewerBody.innerHTML = tappedIsInTheList ? bigPost(p) : posts.map(bigPost).join('');
      viewer.classList.remove('closing');
      viewer.hidden = false;
      // the profile (or list) behind blurs, so the posts window stands out clearly
      document.documentElement.classList.add('viewer-open');
      const el = document.getElementById('vp-' + pid);
      viewerBody.scrollTop = el ? el.offsetTop : 0;
      $('#viewerBack').focus({
        preventScroll: true
      });
      viewer.dataset.at = '';
      syncPostMusic(pid); // the song starts right away
      // the background starts in the profile's color, then glides into the post's own tie-dye
      // while the photo grows (phones that can't glide colors just switch)
      startViewerInPersonColor(p);
      tintViewerFor(pid); // (the starting colors are already drawn, so this glides from them)
      const addTheOtherPosts = () => {
        const stillOpenOnThisPost = viewing && viewing.pid === pid && el && el.isConnected;
        if (!tappedIsInTheList || !stillOpenOnThisPost) {
          return;
        }
        const tappedAt = posts.findIndex(post => post.id === pid);
        const postsBefore = posts.slice(0, tappedAt).map(bigPost).join('');
        const postsAfter = posts.slice(tappedAt + 1).map(bigPost).join('');
        el.insertAdjacentHTML('beforebegin', postsBefore);
        el.insertAdjacentHTML('afterend', postsAfter);
        // one of the last posts: room is made under the last post, so the tapped post can stay at the
        // top instead of sliding down (the window can't scroll past its end)
        const farthestScroll = viewerBody.scrollHeight - viewerBody.clientHeight;
        const missingRoom = el.offsetTop - farthestScroll;
        if (missingRoom > 0) {
          viewerBody.insertAdjacentHTML('beforeend', `<div class="vp-end-room" style="height:${Math.ceil(missingRoom)}px" aria-hidden="true"></div>`);
        }
        viewerBody.scrollTop = el.offsetTop; // the tapped post stays exactly where it is
        keepOnlyNearbyPostsBuilt();
      };
      // the tapped photo widens out of its tile into the post
      const src = tile && tile.querySelector('.ph'),
        dst = el && el.querySelector('.vp-media .ph');
      if (!src || !dst || calm()) {
        addTheOtherPosts();
        followPost(pid);
        return;
      }
      viewer.dataset.busy = '1';
      // where the photo will be once the window has risen into place: measured before the rise
      // starts, so the flying photo lands exactly on it (aiming at the rising window made it jump)
      const landingSpot = dst.getBoundingClientRect();
      const takeOffSpot = src.getBoundingClientRect();
      dst.style.visibility = 'hidden';
      viewer.classList.add('opening');
      // the colors keep gliding after the photo lands (cutting the glide short made them jump)
      viewer.classList.add('slow-color-glide');
      clearTimeout(openViewer.glideTimer);
      openViewer.glideTimer = setTimeout(() => viewer.classList.remove('slow-color-glide'), COLOR_GLIDE_MS);
      const flight = flyPhoto(src, takeOffSpot, landingSpot, '16px', '0px', 340, [tile]);
      flight.then(flyingCopy => waitForPhotoReady(dst).then(() => {
        dst.style.visibility = '';
        tile.style.visibility = '';
        removeAfterTwoFrames(flyingCopy);
        viewer.classList.remove('opening');
        delete viewer.dataset.busy;
        // the rest waits a moment, so the landing itself stays perfectly smooth
        setTimeout(() => {
          addTheOtherPosts();
          requestAnimationFrame(() => followPost(pid));
        }, SETTLE_BEFORE_THE_REST_MS);
      }));
    }
    const COLOR_GLIDE_MS = 850;
    const SETTLE_BEFORE_THE_REST_MS = 120;

    /* ---------- only the posts near the one you're on are kept built ----------
       A profile or Explore can have hundreds of posts, and every post has its photos or video, its
       buttons and its words, which the phone keeps layers in memory for. Scrolling through lots of
       them piled those up until the phone closed the app. Now a post more than POSTS_KEPT_BUILT
       screens away has its insides taken out (kept aside, buttons and all, with its video let go)
       and keeps its height, so nothing jumps. Its insides go back when you come near it again. */
    const POSTS_KEPT_BUILT = 3; // screens kept built above and below the one you're on

    function keepOnlyNearbyPostsBuilt() {
      const screenHeight = Math.max(1, viewerBody.clientHeight);
      for (const post of viewerBody.querySelectorAll('.vpost')) {
        const top = post.offsetTop;
        const bottom = top + post.offsetHeight;
        const screensAway = Math.max(0, viewerBody.scrollTop - bottom, top - (viewerBody.scrollTop + screenHeight)) / screenHeight;
        const isNear = screensAway <= POSTS_KEPT_BUILT;
        if (!isNear && !post.keptAside) {
          takePostApart(post);
        }
        if (isNear && post.keptAside) {
          putPostBackTogether(post);
        }
      }
    }

    function takePostApart(post) {
      post.style.height = post.offsetHeight + 'px'; // its place keeps its size
      for (const video of post.querySelectorAll('video')) {
        video.dataset.videoSrc = video.getAttribute('src') || video.dataset.videoSrc || '';
        video.classList.remove('tile-playing');
        video.pause();
        video.removeAttribute('src');
        video.load(); // (this is what actually frees the video's memory)
      }
      const keptAside = document.createDocumentFragment();
      while (post.firstChild) {
        keptAside.appendChild(post.firstChild);
      }
      post.keptAside = keptAside;
    }

    function putPostBackTogether(post) {
      post.appendChild(post.keptAside);
      post.keptAside = null;
      post.style.height = '';
      for (const video of post.querySelectorAll('video[data-video-src]')) {
        if (!video.getAttribute('src') && video.dataset.videoSrc) {
          video.src = video.dataset.videoSrc;
        }
      }
    }
    // posts opened from Trending, Search or a list: the map behind glides to where each one was pinned,
    // so closing the windows leaves you right there
    function followPost(pid) {
      if (!viewing) return;
      syncPostMusic(pid); // the song of the post on screen plays
      const shownPost = document.getElementById('vp-' + pid);
      const shownStrip = shownPost && shownPost.querySelector('.vp-photos');
      if (shownStrip) getNearbyPhotosReady(shownStrip, photoIndexOf(shownStrip));
      const p = postById(pid);
      if (!p || p.lat == null || viewer.dataset.at === pid) return;
      viewer.dataset.at = pid;
      // the map stays where you left it (it used to glide to each post's spot, which loaded map
      // pieces the whole time you scrolled). To see someone's pins on the map: "See @name's map".
    }
    /* Scrolling through posts:
         - the song switches the moment the next post reaches the middle (checked once per frame)
         - the map glides over to that post's spot once you stop scrolling (moving the map while
           you're still scrolling would make the scrolling stutter) */
    const MAP_FOLLOWS_AFTER_MS = 350;
    let scrollCheckWaiting = false;
    function postInTheMiddle() {
      const mid = viewerBody.getBoundingClientRect().top + viewerBody.clientHeight / 2;
      return [...viewerBody.querySelectorAll('.vpost')].find(a => a.getBoundingClientRect().bottom > mid);
    }
    viewerBody.addEventListener('scroll', () => {
      keepOnlyNearbyPostsBuilt();
      if (!scrollCheckWaiting) {
        scrollCheckWaiting = true;
        requestAnimationFrame(() => {
          scrollCheckWaiting = false;
          if (!viewing) return;
          const cur = postInTheMiddle();
          if (cur) syncPostMusic(cur.id.slice(3));
          blendViewerColorsForScroll(); // the colors follow the scrolling, from one post into the next
        });
      }
      clearTimeout(followPost.t);
      followPost.t = setTimeout(() => {
        if (!viewing) return;
        const cur = postInTheMiddle();
        if (cur) followPost(cur.id.slice(3));
      }, MAP_FOLLOWS_AFTER_MS);
    }, {
      passive: true
    });

    /* scrolling through posts, the window's colors glide to each post's own tie-dye.
       Posts made before colors could be picked take their colors from their photo
       (or the person's color, if the photo can't be read). */
    function tintViewerFor(pid) {
      if (viewer.dataset.tintedFor === pid) return;
      viewer.dataset.tintedFor = pid;
      const post = postById(pid);
      if (!post) return;
      if (Array.isArray(post.dye) && post.dye.length === 3) {
        setDyeColors(viewer, 'post', post.dye);
        return;
      }
      // the photo as it's shown in the post (saved photos are only turned into pictures when shown)
      const shownPhoto = document.querySelector(`#vp-${CSS.escape(pid)} .vp-media img.ph`);
      if (!shownPhoto) {
        paintViewerInPersonColor(post);
        return;
      }
      huesFromPhoto(shownPhoto).then(hues => {
        const stillOnThisPost = viewer.dataset.tintedFor === pid;
        if (!stillOnThisPost) return;
        if (hues) setDyeColors(viewer, 'post', hues);
        else paintViewerInPersonColor(post);
      });
    }

    /* ---------- the colors follow your scrolling ----------
       Between two posts, the window's tie-dye is a mix of both: all the first post's colors while it's
       in the middle, then more and more of the next one's as it scrolls up, with no switch at all.
       Each post's three colors: its picked colors, or the ones read from its photo, or the person's color. */
    const huesOfPost = new Map(); // post id → its three hues, once known
    const COLOR_SETTLE_MS = 160;  // after scrolling stops, the colors may glide again (for opening and such)
    let colorSettleTimer = null;

    function hueOfHexColor(hex) {
      const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
      if (!match) return 350;
      const red = parseInt(match[1], 16) / 255;
      const green = parseInt(match[2], 16) / 255;
      const blue = parseInt(match[3], 16) / 255;
      const biggest = Math.max(red, green, blue);
      const smallest = Math.min(red, green, blue);
      const spread = biggest - smallest;
      if (!spread) return 0;
      let hue;
      if (biggest === red) hue = ((green - blue) / spread) % 6;
      else if (biggest === green) hue = (blue - red) / spread + 2;
      else hue = (red - green) / spread + 4;
      return (hue * 60 + 360) % 360;
    }

    function postHues(pid) {
      const post = postById(pid);
      if (!post) return null;
      if (Array.isArray(post.dye) && post.dye.length === 3) return post.dye;
      if (huesOfPost.has(pid)) return huesOfPost.get(pid);
      // not read yet: the person's color for now, and the photo's colors as soon as they're read
      const personHue = hueOfHexColor((U(post.userId) || {}).color);
      const shownPhoto = document.querySelector(`#vp-${CSS.escape(pid)} .vp-media img.ph`);
      if (shownPhoto) {
        // colors already read from this photo (opening the post reads them): used right away
        const readBefore = photoHuesSeen.get(shownPhoto.currentSrc || shownPhoto.src);
        if (readBefore) {
          huesOfPost.set(pid, readBefore);
          return readBefore;
        }
        huesOfPost.set(pid, [personHue, personHue + 28, personHue - 28]);
        huesFromPhoto(shownPhoto).then(hues => {
          if (hues) huesOfPost.set(pid, hues);
        });
        return huesOfPost.get(pid);
      }
      return [personHue, personHue + 28, personHue - 28];
    }

    // the hue part way from one hue to another, the short way around the color wheel
    function hueBetween(fromHue, toHue, share) {
      const difference = ((toHue - fromHue) % 360 + 540) % 360 - 180;
      return fromHue + difference * share;
    }

    function blendViewerColorsForScroll() {
      if (!viewing || viewer.dataset.busy) return; // (while a post is opening, its own glide plays)
      const posts = [...viewerBody.querySelectorAll('.vpost')];
      if (!posts.length) return;
      const middle = viewerBody.getBoundingClientRect().top + viewerBody.clientHeight / 2;
      // the last post whose middle is above the window's middle, and the one after it
      let before = 0;
      for (let index = 0; index < posts.length; index++) {
        const box = posts[index].getBoundingClientRect();
        if (box.top + box.height / 2 <= middle) before = index;
      }
      const after = Math.min(before + 1, posts.length - 1);
      const beforeBox = posts[before].getBoundingClientRect();
      const afterBox = posts[after].getBoundingClientRect();
      const beforeMiddle = beforeBox.top + beforeBox.height / 2;
      const afterMiddle = afterBox.top + afterBox.height / 2;
      const gap = afterMiddle - beforeMiddle;
      const share = gap > 0 ? Math.min(1, Math.max(0, (middle - beforeMiddle) / gap)) : 0;
      const fromHues = postHues(posts[before].id.slice(3));
      const toHues = postHues(posts[after].id.slice(3));
      if (!fromHues || !toHues) return;
      const mixed = fromHues.map((hue, index) => hueBetween(hue, toHues[index], share));
      // following the finger exactly: no gliding behind it while scrolling
      viewer.classList.add('no-color-glide');
      setDyeColors(viewer, 'post', mixed);
      viewer.dataset.tintedFor = share < 0.5 ? posts[before].id.slice(3) : posts[after].id.slice(3);
      clearTimeout(colorSettleTimer);
      colorSettleTimer = setTimeout(() => viewer.classList.remove('no-color-glide'), COLOR_SETTLE_MS);
    }

    function paintViewerInPersonColor(post) {
      const personColor = (U(post.userId) || {}).color || '#ff3347';
      for (let number = 1; number <= 3; number++) {
        viewer.style.setProperty(`--post-glow-${number}`, colorWithAlpha(personColor, DYE_GLOW_ALPHA * 0.6));
        viewer.style.setProperty(`--post-wash-${number}`, colorWithAlpha(personColor, DYE_WASH_ALPHA * 1.6));
      }
    }

    // the colors jump (no glide) to the person's color, as the starting point for opening a post
    function startViewerInPersonColor(post) {
      viewer.classList.add('no-color-glide');
      paintViewerInPersonColor(post);
      void viewer.offsetWidth;
      viewer.classList.remove('no-color-glide');
    }

    /* the three main colors of a photo: it's shrunk to a few pixels, and each pixel's hue is counted
       (bright, colorful pixels count most). Remembered, so each photo is only read once. */
    const photoHuesSeen = new Map();
    const HUE_GROUP = 30; // degrees: hues this close count as the same color
    function huesFromPhoto(picture) {
      const src = picture.currentSrc || picture.src;
      if (photoHuesSeen.has(src)) return Promise.resolve(photoHuesSeen.get(src));
      const readIt = () => {
        let hues = null;
        try {
          hues = mainHuesOf(picture);
        } catch (unreadable) {
          hues = null; // a photo from another site that won't let its pixels be read
        }
        photoHuesSeen.set(src, hues);
        return hues;
      };
      if (picture.complete && picture.naturalWidth > 0) return Promise.resolve(readIt());
      return new Promise(resolve => {
        picture.addEventListener('load', () => resolve(readIt()), { once: true });
        picture.addEventListener('error', () => resolve(null), { once: true });
      });
    }

    function mainHuesOf(picture) {
      const SIZE = 24;
      const canvas = document.createElement('canvas');
      canvas.width = SIZE;
      canvas.height = SIZE;
      const pen = canvas.getContext('2d');
      pen.drawImage(picture, 0, 0, SIZE, SIZE);
      const pixels = pen.getImageData(0, 0, SIZE, SIZE).data;
      const groupCount = 360 / HUE_GROUP;
      const weightOfGroup = new Array(groupCount).fill(0);
      for (let at = 0; at < pixels.length; at += 4) {
        const red = pixels[at] / 255;
        const green = pixels[at + 1] / 255;
        const blue = pixels[at + 2] / 255;
        const brightest = Math.max(red, green, blue);
        const darkest = Math.min(red, green, blue);
        const colorfulness = brightest - darkest;
        if (colorfulness < 0.12) continue; // grays, whites and blacks don't count
        let hue;
        if (brightest === red) hue = 60 * (((green - blue) / colorfulness) % 6);
        else if (brightest === green) hue = 60 * ((blue - red) / colorfulness + 2);
        else hue = 60 * ((red - green) / colorfulness + 4);
        if (hue < 0) hue += 360;
        const group = Math.floor(hue / HUE_GROUP) % groupCount;
        weightOfGroup[group] += colorfulness * brightest;
      }
      const ranked = weightOfGroup
        .map((weight, group) => ({ weight, hue: group * HUE_GROUP + HUE_GROUP / 2 }))
        .filter(entry => entry.weight > 0)
        .sort((a, b) => b.weight - a.weight);
      if (ranked.length === 0) return null; // a black and white photo
      const main = ranked[0].hue;
      const second = ranked[1] ? ranked[1].hue : (main + HUE_NEIGHBOR) % 360;
      const third = ranked[2] ? ranked[2].hue : (main + 360 - HUE_NEIGHBOR) % 360;
      return [main, second, third];
    }

    // "#ff3347" and an alpha → "rgba(255, 51, 71, alpha)"
    function colorWithAlpha(hex, alpha) {
      const digits = String(hex).replace('#', '');
      const full = digits.length === 3 ? digits.split('').map(d => d + d).join('') : digits;
      const red = parseInt(full.slice(0, 2), 16) || 0;
      const green = parseInt(full.slice(2, 4), 16) || 0;
      const blue = parseInt(full.slice(4, 6), 16) || 0;
      return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
    }

    function closeViewer(animate) {
      if (!viewing || viewer.dataset.busy === 'closing') return;
      stopSong();
      // a swipe frame still waiting: draw it now, so the photo leaves from right under your finger
      if (awayFrame) {
        cancelAnimationFrame(awayFrame);
        awayFrame = null;
      }
      const viewerWindow = viewer.querySelector('.vw-win');
      // the blur behind fades away while the post flies home
      document.documentElement.classList.remove('viewer-open');
      const done = () => {
        viewing = null;
        viewer.hidden = true;
        viewer.classList.remove('closing', 'opening', 'dragging-away');
        viewer.style.removeProperty('--away');
        letGoOfTiles(viewerBody); // its photos and videos let go of their memory first
        viewerBody.innerHTML = '';
        delete viewer.dataset.tintedFor;
        viewerWindow.style.transform = '';
        viewerWindow.style.transition = '';
        viewerWindow.style.transformOrigin = '';
        delete viewer.dataset.busy;
      };
      if (!animate || calm()) return done();
      viewer.dataset.busy = 'closing';
      // the post on screen shrinks back down into its tile on the profile
      const top = viewerBody.getBoundingClientRect().top;
      const cur = [...viewerBody.querySelectorAll('.vpost')].find(a => a.getBoundingClientRect().bottom > top + 90);
      const strip = cur && cur.querySelector('.vp-photos');
      const src = strip ? strip.children[photoIndexOf(strip)] : cur && cur.querySelector(
        '.vp-media .ph');
      const scope = viewing.mode === 'explore' ? (exEl.hidden ? null : exBody) : (popEl.hidden ? null : popBody);
      const tile = cur && scope && scope.querySelector(`.tile[data-pid="${CSS.escape(cur.id.slice(3))}"]`);
      viewer.classList.add('closing');
      // opened from a pin's little post window: shrink back into that window
      if (viewing.openedFrom === postPeek) {
        if (cur) peekAtPostForClosing(cur.id.slice(3));
        shrinkViewerAway(viewerWindow, postPeek, done);
        return;
      }
      if (!src || !tile) {
        shrinkViewerAway(viewerWindow, viewing.openedFrom, done);
        return;
      }
      tile.scrollIntoView({
        block: 'nearest'
      });
      const tph = tile.querySelector('.ph');
      const from = src.getBoundingClientRect();
      // the tile's small copy starts being made now, so it's ready when the photo lands
      if (tph && tph.classList.contains('tile-waiting')) {
        watchTiles(tile);
        tph.style.animation = 'none'; // no fade-in: it appears right under the landing photo
      }
      flyPhoto(src, from, tph.getBoundingClientRect(), '0px', '16px', 380, [src, tile]).then(async flyingCopy => {
        tile.style.visibility = '';
        // the flying photo stays until the tile's own photo is drawn under it, so it never goes black
        await tileReadyToShow(tph);
        removeAfterTwoFrames(flyingCopy);
        done();
      });
    }

    /* swipe right to leave: on full-screen posts (your pins, someone's pins, a list), a swipe to the right
       closes the posts and puts you back where you came from (the profile or list), as long as you're on a
       post's first photo, on a post with no photos, or you started the swipe at the left edge of the screen.
       (On a later photo, a swipe right just goes back one photo, like before.) */
    const SWIPE_BACK_DISTANCE = 70;  // pixels to the right the finger has to travel
    const LEFT_EDGE_WIDTH = 30;      // a swipe starting this close to the left edge always closes
    let swipeBack = null;            // where the finger started, while a swipe might be a "swipe back"
    viewer.addEventListener('touchstart', event => {
      if (event.touches.length !== 1) {
        swipeBack = null;
        return;
      }
      const touch = event.touches[0];
      const photoStrip = event.target.closest('.vp-photos');
      const onFirstPhoto = !photoStrip || photoIndexOf(photoStrip) === 0;
      const fromLeftEdge = touch.clientX <= LEFT_EDGE_WIDTH;
      if (!onFirstPhoto && !fromLeftEdge) {
        swipeBack = null;
        return;
      }
      swipeBack = { x: touch.clientX, y: touch.clientY, following: false, lastX: touch.clientX, lastTime: event.timeStamp, speed: 0 };
    }, { passive: true });
    // while the finger swipes right, the posts window slides along with it and shrinks a little
    viewer.addEventListener('touchmove', event => {
      if (!swipeBack) {
        return;
      }
      const touch = event.touches[0];
      const movedRight = touch.clientX - swipeBack.x;
      const movedUpOrDown = Math.abs(touch.clientY - swipeBack.y);
      if (!swipeBack.following) {
        const clearlySideways = movedRight > 12 && movedRight > movedUpOrDown * 1.5;
        const clearlyScrolling = movedUpOrDown > 12 || movedRight < -12;
        if (clearlyScrolling) {
          swipeBack = null;  // scrolling up and down, or swiping to the next photo: leave it alone
          return;
        }
        if (!clearlySideways) {
          return;
        }
        swipeBack.following = true;
      }
      // how fast the finger is going (smoothed a little), so a quick flick closes it too
      const timePassed = Math.max(1, event.timeStamp - swipeBack.lastTime);
      const speedNow = (touch.clientX - swipeBack.lastX) / timePassed;
      swipeBack.speed = swipeBack.speed * 0.4 + speedNow * 0.6;
      swipeBack.lastX = touch.clientX;
      swipeBack.lastTime = event.timeStamp;
      const slide = Math.max(0, movedRight);
      const followY = touch.clientY - swipeBack.y;
      dragViewerAway(slide, followY * 0.6);
    }, { passive: true });
    viewer.addEventListener('touchend', event => {
      if (!swipeBack) {
        return;
      }
      const touch = event.changedTouches[0];
      const movedRight = touch.clientX - swipeBack.x;
      const movedUpOrDown = Math.abs(touch.clientY - swipeBack.y);
      const wasFollowing = swipeBack.following;
      const flicked = wasFollowing && swipeBack.speed > 0.45 && movedRight > 24;
      swipeBack = null;
      // far enough to the right (or a quick flick), and mostly sideways (not a scroll up or down)
      const isSwipeRight = (movedRight > SWIPE_BACK_DISTANCE || flicked) && movedRight > movedUpOrDown * 1.5;
      if (isSwipeRight) {
        closeViewer(true);
      } else if (wasFollowing) {
        springViewerBack();
      }
    }, { passive: true });
    viewer.addEventListener('touchcancel', () => {
      if (swipeBack && swipeBack.following) {
        springViewerBack();
      }
      swipeBack = null;
    }, { passive: true });
    /* pull down to leave: at the top of the posts (the newest one), pulling down again
       slides the window down with your finger, and letting go far enough closes it,
       back to the profile or wherever the posts were opened from */
    const PULL_DOWN_DISTANCE = 90;  // pixels down the finger has to pull to close
    let pullDown = null;            // where the finger started, while a pull might close the posts
    viewerBody.addEventListener('touchstart', event => {
      const atTheTop = viewerBody.scrollTop <= 0;
      if (event.touches.length !== 1 || !atTheTop) {
        pullDown = null;
        return;
      }
      const touch = event.touches[0];
      pullDown = { x: touch.clientX, y: touch.clientY, following: false };
    }, { passive: true });
    viewerBody.addEventListener('touchmove', event => {
      if (!pullDown) {
        return;
      }
      const touch = event.touches[0];
      const movedDown = touch.clientY - pullDown.y;
      const movedSideways = Math.abs(touch.clientX - pullDown.x);
      if (!pullDown.following) {
        const clearlyDown = movedDown > 12 && movedDown > movedSideways * 1.5;
        const notAPull = movedDown < -12 || movedSideways > 12;
        if (notAPull) {
          pullDown = null;  // scrolling to older posts or swiping photos: leave it alone
          return;
        }
        if (!clearlyDown) {
          return;
        }
        pullDown.following = true;
      }
      const slide = Math.max(0, movedDown);
      const followX = touch.clientX - pullDown.x;
      dragViewerAway(followX * 0.6, slide);
    }, { passive: true });
    viewerBody.addEventListener('touchend', event => {
      if (!pullDown) {
        return;
      }
      const movedDown = event.changedTouches[0].clientY - pullDown.y;
      const wasFollowing = pullDown.following;
      pullDown = null;
      if (wasFollowing && movedDown > PULL_DOWN_DISTANCE) {
        closeViewer(true);
      } else if (wasFollowing) {
        springViewerBack();
      }
    }, { passive: true });
    // on a computer: scrolling up again and again at the top closes it too
    const WHEEL_UP_TO_CLOSE = 260;  // how much extra scrolling up at the top closes the posts
    const NEW_SWIPE_GAP_MS = 300;   // a pause this long means a new swipe started
    let wheelPastTop = 0;
    let wheelResetTimer = null;
    let lastWheelTime = 0;
    let freshSwipeAtTop = false;    // only a new swipe made at the top counts, not leftover momentum
    viewerBody.addEventListener('wheel', event => {
      const now = performance.now();
      const startedNewSwipe = now - lastWheelTime > NEW_SWIPE_GAP_MS;
      lastWheelTime = now;
      const atTheTop = viewerBody.scrollTop <= 0;
      const scrollingUp = event.deltaY < 0;
      if (!atTheTop || !scrollingUp) {
        wheelPastTop = 0;
        freshSwipeAtTop = false;
        return;
      }
      if (startedNewSwipe) {
        freshSwipeAtTop = true;
      }
      if (!freshSwipeAtTop) {
        return;
      }
      wheelPastTop += -event.deltaY;
      clearTimeout(wheelResetTimer);
      wheelResetTimer = setTimeout(() => { wheelPastTop = 0; }, 600);
      if (wheelPastTop > WHEEL_UP_TO_CLOSE) {
        wheelPastTop = 0;
        closeViewer(true);
      }
    }, { passive: true });

    /* Swiping a post away (to the right, or down from the top), like Instagram:
       it stops looking like a window. The glass, the top bar, the other posts and the words fade out,
       and the post's photo shrinks and follows your finger. Let go and the photo lands back in its
       tile on the profile; don't swipe far enough and everything comes back. */
    const AWAY_SHRINKS_TO = 0.55;  // how small the photo gets at the end of a long swipe
    let awayFrame = null;          // the next screen frame's drawing, so it's drawn once per frame
    function dragViewerAway(movedX, movedY) {
      if (awayFrame) {
        cancelAnimationFrame(awayFrame);
      }
      awayFrame = requestAnimationFrame(() => {
        awayFrame = null;
        drawViewerAway(movedX, movedY);
      });
    }
    function drawViewerAway(movedX, movedY) {
      const viewerWindow = viewer.querySelector('.vw-win');
      if (!viewer.classList.contains('dragging-away')) {
        startDraggingAway(viewerWindow);
      }
      const distance = Math.hypot(movedX, movedY);
      const howFar = Math.min(1, distance / (innerWidth * 0.7));
      const scale = 1 - howFar * (1 - AWAY_SHRINKS_TO);
      viewer.style.setProperty('--away', howFar.toFixed(3));
      viewerWindow.style.transition = 'none';
      viewerWindow.style.willChange = 'transform';
      viewerWindow.style.transform = `translate3d(${movedX}px, ${movedY}px, 0) scale(${scale.toFixed(4)})`;
    }

    // the post being held is the one that stays; the window shrinks around the middle of its photo
    function startDraggingAway(viewerWindow) {
      viewerBody.querySelectorAll('.vp-held').forEach(post => post.classList.remove('vp-held'));
      const top = viewerBody.getBoundingClientRect().top;
      const heldPost = [...viewerBody.querySelectorAll('.vpost')].find(post => post.getBoundingClientRect().bottom > top + 90);
      const photo = heldPost && heldPost.querySelector('.vp-media');
      if (heldPost) {
        heldPost.classList.add('vp-held');
      }
      if (photo) {
        const windowBox = viewerWindow.getBoundingClientRect();
        const photoBox = photo.getBoundingClientRect();
        const originX = photoBox.left + photoBox.width / 2 - windowBox.left;
        const originY = photoBox.top + photoBox.height / 2 - windowBox.top;
        viewerWindow.style.transformOrigin = `${originX}px ${originY}px`;
      }
      viewer.classList.add('dragging-away');
    }

    // not swiped far enough: the photo slides back into place and the window fades back in around it
    function springViewerBack() {
      if (awayFrame) {
        cancelAnimationFrame(awayFrame);
        awayFrame = null;
      }
      const viewerWindow = viewer.querySelector('.vw-win');
      viewerWindow.style.willChange = '';
      viewerWindow.style.transition = 'transform .32s cubic-bezier(.2, .8, .2, 1)';
      viewerWindow.style.transform = '';
      viewer.classList.remove('dragging-away');
      viewer.style.removeProperty('--away');
    }

    // no photo tile to fly back into: the whole window shrinks and glides back toward where it came from
    // (the tile it was opened from if that's still on screen, otherwise it shrinks down in place)
    function shrinkViewerAway(viewerWindow, openedFrom, whenDone) {
      const SHRINK_MS = 320;
      const windowBox = viewerWindow.getBoundingClientRect();
      let moveX = 0;
      let moveY = 0;
      let scale = 0.6;
      const fromBox = openedFrom && openedFrom.isConnected ? openedFrom.getBoundingClientRect() : null;
      if (fromBox && fromBox.width > 0) {
        moveX = fromBox.left + fromBox.width / 2 - (windowBox.left + windowBox.width / 2);
        moveY = fromBox.top + fromBox.height / 2 - (windowBox.top + windowBox.height / 2);
        scale = Math.max(0.1, fromBox.width / windowBox.width);
      }
      // carry on from wherever the finger left it
      const startTransform = viewerWindow.style.transform || 'none';
      viewerWindow.animate([
        { transform: startTransform, opacity: 1 },
        { transform: `translate(${moveX}px, ${moveY}px) scale(${scale})`, opacity: 0 }
      ], { duration: SHRINK_MS, easing: 'cubic-bezier(.3, .7, .2, 1)', fill: 'forwards' })
        .onfinish = animation => {
          whenDone();
          viewerWindow.getAnimations().forEach(running => running.cancel());
        };
    }

    /* swiping through a post's photos: the photos follow your finger, and the smallest swipe
       (more than a few pixels) goes to the next or previous photo. No more getting stuck on the same one. */
    /* Swiping through a post's photos, like Instagram, with no lag:
         - the row of photos slides with a transform (the iPhone's graphics chip moves it on its own,
           without redrawing the photo), set straight from each finger movement, so it stays exactly
           under your finger at full quality
         - the next photo slides in from the side as you drag
         - let go past a little way (or flick) and it glides on to that photo; otherwise it settles back
         - the photos next to the one you're on are unpacked ahead of time (see getNearbyPhotosReady),
           so the first swipe to a new photo doesn't stall */
    const PHOTO_SWIPE_MIN = 12;      // pixels sideways that count as a swipe to the next photo
    const PHOTO_FLICK_SPEED = 0.3;   // pixels per millisecond: a quick flick goes on even if it's short
    const PHOTO_EDGE_PULL = 0.3;     // past the last photo, it only gives a little (a soft stretch)
    const PHOTO_GLIDE = 'transform .26s cubic-bezier(.2, .9, .25, 1)';
    let photoSwipe = null;

    // which photo a post is showing (0 is the first)
    function photoIndexOf(strip) {
      return Number(strip.dataset.index || 0);
    }

    // moves the row of photos: offset is how far the finger has pulled it from its photo
    function placePhotos(strip, index, offset, glide) {
      strip.style.transition = glide ? PHOTO_GLIDE : 'none';
      strip.style.transform = `translate3d(${-index * strip.clientWidth + offset}px, 0, 0)`;
    }

    // goes to one photo (gliding there), and lights its dot
    function glidePhotosTo(strip, index) {
      const lastIndex = strip.children.length - 1;
      const goTo = Math.max(0, Math.min(lastIndex, index));
      strip.dataset.index = String(goTo);
      placePhotos(strip, goTo, 0, true);
      const dots = strip.parentElement.querySelectorAll('.vp-dots button');
      dots.forEach((dot, dotIndex) => dot.classList.toggle('on', dotIndex === goTo));
      getNearbyPhotosReady(strip, goTo);
    }

    // unpacks the photos on either side ahead of time, so swiping to them is instant
    function getNearbyPhotosReady(strip, index) {
      for (const nearby of [index - 1, index + 1, index + 2]) {
        const picture = strip.children[nearby];
        if (picture && picture.tagName === 'IMG' && picture.decode && !picture.dataset.ready) {
          picture.dataset.ready = '1';
          picture.decode().catch(() => {});
        }
      }
    }

    viewerBody.addEventListener('touchstart', event => {
      const strip = event.target.closest('.vp-photos');
      if (!strip || event.touches.length !== 1 || strip.children.length < 2) {
        photoSwipe = null;
        return;
      }
      const touch = event.touches[0];
      const index = photoIndexOf(strip);
      getNearbyPhotosReady(strip, index);
      photoSwipe = {
        strip,
        startX: touch.clientX,
        startY: touch.clientY,
        index,
        sideways: null,
        movedX: 0,
        lastX: touch.clientX,
        lastTime: event.timeStamp,
        speed: 0
      };
    }, { passive: true });

    viewerBody.addEventListener('touchmove', event => {
      if (!photoSwipe) return;
      const touch = event.touches[0];
      const movedX = touch.clientX - photoSwipe.startX;
      const movedY = touch.clientY - photoSwipe.startY;
      if (photoSwipe.sideways === null && Math.hypot(movedX, movedY) > 6) {
        photoSwipe.sideways = Math.abs(movedX) > Math.abs(movedY);
      }
      if (!photoSwipe.sideways) return;
      const { strip, index } = photoSwipe;
      const lastIndex = strip.children.length - 1;
      // on the first photo, a swipe right is for closing the posts (see "swipe right to leave")
      if (index === 0 && movedX > 0) return;
      // how fast the finger is going (smoothed a little), for flicks
      const timePassed = Math.max(1, event.timeStamp - photoSwipe.lastTime);
      photoSwipe.speed = photoSwipe.speed * 0.4 + ((touch.clientX - photoSwipe.lastX) / timePassed) * 0.6;
      photoSwipe.lastX = touch.clientX;
      photoSwipe.lastTime = event.timeStamp;
      photoSwipe.movedX = movedX;
      // past the last photo: a soft stretch instead of a hard stop
      const pastTheEnd = index === lastIndex && movedX < 0;
      const offset = pastTheEnd ? movedX * PHOTO_EDGE_PULL : movedX;
      placePhotos(strip, index, offset, false);
    }, { passive: true });

    function letGoOfPhotos() {
      if (!photoSwipe || !photoSwipe.sideways) {
        photoSwipe = null;
        return;
      }
      const { strip, index, movedX, speed } = photoSwipe;
      photoSwipe = null;
      let goTo = index;
      const flickedLeft = speed < -PHOTO_FLICK_SPEED;
      const flickedRight = speed > PHOTO_FLICK_SPEED;
      if (movedX <= -PHOTO_SWIPE_MIN || flickedLeft) goTo = index + 1;
      if (movedX >= PHOTO_SWIPE_MIN || flickedRight) goTo = index - 1;
      glidePhotosTo(strip, goTo);
    }
    viewerBody.addEventListener('touchend', letGoOfPhotos, { passive: true });
    viewerBody.addEventListener('touchcancel', letGoOfPhotos, { passive: true });

    // on a computer: a sideways swipe on the trackpad goes to the next or previous photo
    viewerBody.addEventListener('wheel', event => {
      const strip = event.target.closest && event.target.closest('.vp-photos');
      if (!strip || Math.abs(event.deltaX) <= Math.abs(event.deltaY) || Math.abs(event.deltaX) < 20) return;
      const now = performance.now();
      if (now - (strip.lastWheelStep || 0) < 450) return; // one photo per swipe
      strip.lastWheelStep = now;
      glidePhotosTo(strip, photoIndexOf(strip) + (event.deltaX > 0 ? 1 : -1));
    }, { passive: true });

    // tapping a dot slides to that photo
    function slideToPhoto(dot) {
      const strip = dot.closest('.vp-media').querySelector('.vp-photos');
      glidePhotosTo(strip, Number(dot.dataset.index));
    }

    // turning the phone or resizing the window: each post stays on its photo
    addEventListener('resize', () => {
      for (const strip of viewerBody.querySelectorAll('.vp-photos')) {
        placePhotos(strip, photoIndexOf(strip), 0, false);
      }
    });

    const popEl = $('#pop'),
      popBody = $('#popBody'),
      scrim = $('#scrim'),
      growBtn = $('#popGrow');
    const ICON_GROW =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
    const ICON_SHRINK =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>';
    let zooming = false,
      animating = false;

    // glide the map so what you tapped sits right in the middle of the screen
    function centerAt(ll, lift = 0) {
      const size = map.getSize(),
        pt = map.latLngToContainerPoint(ll);
      const dx = pt.x - size.x / 2,
        dy = pt.y - lift - size.y / 2;
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      if (calm()) return map.panBy([dx, dy], {
        animate: false
      });
      if (Math.abs(dx) > size.x * 1.5 || Math.abs(dy) > size.y * 1.5) return map.flyTo(ll, map.getZoom(), {
        duration: 0.8
      });
      map.panBy([dx, dy], {
        duration: 0.55,
        easeLinearity: 0.2
      });
    }

    function centerOn(id) {
      const mk = markers.get(id);
      if (!mk) return;
      const sh = pinShift.get(id) || [0, 0],
        ll = mk.getLatLng(),
        pt = map.latLngToContainerPoint(ll);
      const head = pinHead(id);
      centerAt(map.containerPointToLatLng([pt.x + sh[0], pt.y + sh[1]]), head.y);
    }

    const POP_SETTLE_MS = 900;  // about how long the map takes to glide over to someone's pin

    /* ---------- where a profile card opens ----------
       A profile card always opens at the top of the screen, in the middle (the side bar's space left out).
       The map slides so the person's pin sits just under the card, with the card's pointer aiming down at it.
       After that, the card stays stuck above the pin and moves with the map. */
    const SIDE_BAR_ROOM = 84;   // pixels on the right taken up by the side bar
    const POINTER_GAP = 14;     // room between the bottom of the card and the top of the pin, for the card's pointer
    const ROOM_FOR_PIN = 70;    // a card never gets so tall that there's no room left under it for the pin

    // the spot on the screen for a card that has just opened: the top middle of the screen
    function topCardSpot(cardWidth) {
      const onAPhone = innerWidth < 600;
      const margin = onAPhone ? 8 : 16;
      const rootStyle = getComputedStyle(document.documentElement);
      const notchHeight = parseFloat(rootStyle.getPropertyValue('--sat')) || 0; // phone app: keep clear of the notch
      const middleX = (innerWidth - SIDE_BAR_ROOM) / 2;
      const x = Math.max(margin, middleX - cardWidth / 2);
      const y = margin + notchHeight;
      return { x, y };
    }

    // where the point of the person's pin should be on the screen so its head sits just under the top card
    function pinSpotUnderTopCard(id, card) {
      const cardSpot = topCardSpot(card.w);
      const head = pinHead(id);
      return {
        x: cardSpot.x + card.w / 2,
        y: cardSpot.y + card.h + POINTER_GAP + head.top
      };
    }

    // slide the map so the person's pin sits just under the card at the top of the screen
    function slidePinUnderCard(id) {
      const marker = markers.get(id);
      const card = popBox();
      if (!marker || !card) return;

      const shift = pinShift.get(id) || [0, 0];
      const pinPoint = map.latLngToContainerPoint(marker.getLatLng());
      const pinX = pinPoint.x + shift[0];
      const pinY = pinPoint.y + shift[1];
      const target = pinSpotUnderTopCard(id, card);
      const slideX = pinX - target.x;
      const slideY = pinY - target.y;

      const TOO_SMALL_TO_BOTHER = 2; // pixels
      if (Math.abs(slideX) < TOO_SMALL_TO_BOTHER && Math.abs(slideY) < TOO_SMALL_TO_BOTHER) return;

      // "calm" mode (less motion): jump straight there
      if (calm()) {
        map.panBy([slideX, slideY], { animate: false });
        return;
      }

      // very far away: fly there (the card and pin get lined up again once the map stops, see below)
      const screen = map.getSize();
      const veryFarAway = Math.abs(slideX) > screen.x * 1.5 || Math.abs(slideY) > screen.y * 1.5;
      if (veryFarAway) {
        map.flyTo(marker.getLatLng(), map.getZoom(), { duration: 0.8 });
        return;
      }

      map.panBy([slideX, slideY], { duration: 0.55, easeLinearity: 0.2 });
    }

    /* The card opens at the top middle of the screen and never moves from there while the map
       slides the person's pin under it. Once the map has stopped, the card sticks to the pin
       (from then on it moves with the map). Nothing jumps: the card is already where it ends up. */
    const LINE_UP_CARD_AFTER_MS = 1150;  // about when the map has glided over and their pins have dropped
    function centerPinAndCardLater(id) {
      let triesLeft = 8; // the map may still be gliding over to show their pins: wait for it to stop
      const stillThisCard = () => pop && pop.id === id && !pop.big && !popEl.hidden && !closing;

      // the card stops waiting at the top and sticks to the pin right where it is now
      const stickToPinNow = () => {
        if (!stillThisCard()) return;
        placePop();             // one last spot measured while settling, so the offset is up to date
        pop.settleUntil = 0;    // from now on popBox keeps that same offset from the pin
      };

      const lineThemUp = () => {
        if (!stillThisCard()) return;
        const movedByHand = pop.stuckSpot && pop.stuckSpot.movedByHand;
        if (movedByHand) return; // you dragged the card somewhere yourself: leave it there
        const notSettlingAnymore = pop.settleUntil === 0;
        if (notSettlingAnymore) return; // you moved the map yourself: the card already stuck to the pin
        const mapStillMoving = map.gl && map.gl.isMoving();
        if (mapStillMoving) {
          triesLeft -= 1;
          if (triesLeft > 0) {
            map.once('moveend', () => setTimeout(lineThemUp, 150));
          } else {
            stickToPinNow();
          }
          return;
        }

        // slide the pin under the card (the card itself stays still), then stick the card to it
        slidePinUnderCard(id);
        const mapIsSliding = map.gl && map.gl.isMoving();
        if (mapIsSliding) {
          map.once('moveend', stickToPinNow);
        } else {
          stickToPinNow();
        }
      };
      setTimeout(lineThemUp, LINE_UP_CARD_AFTER_MS);
    }

    // moving the map yourself while a card is still settling: the card sticks to the pin right away,
    // so it travels with the pin instead of staying pinned to the top of the screen
    map.on('movestart', event => {
      const movedByYou = event && event.originalEvent;
      const cardStillSettling = pop && !pop.big && pop.settleUntil !== 0;
      if (movedByYou && cardStillSettling) {
        placePop();
        pop.settleUntil = 0;
      }
    });

    // remembers the last thing you tapped, so a profile can shrink back into it when it closes
    let lastTapped = null;
    document.addEventListener('pointerdown', event => {
      lastTapped = event.target;
    }, true);

    /* A profile's pins only drop when you're zoomed in close enough to watch them land.
       Zoomed far out (the whole world, a whole state), they'd fall somewhere you can't see,
       or under something else, so they wait: once you zoom in with the card still open, they drop. */
    const ZOOM_FOR_PLACES = 10; // app zoom: about a city on screen
    function zoomedInEnoughForPlaces() {
      return map.getZoom() >= ZOOM_FOR_PLACES;
    }
    function placesWaitForZoom() {
      const cardOpen = pop && !pop.big && !popEl.hidden && !closing;
      if (!cardOpen) return;
      const alreadyShowing = placeMode === pop.id;
      if (alreadyShowing) return;
      const canDropPins = S.me && canSee(pop.id);
      if (canDropPins && zoomedInEnoughForPlaces()) showPlaces(pop.id, true);
    }
    map.on('zoomend', placesWaitForZoom);

    // Every profile opens the full way, the same as your own (big = false gives the small card on the pin).
    function openPop(id, big = true) {
      if (!U(id)) return;
      // where the profile was opened from (a search result, a name in a list...), but not the map itself
      const opener = lastTapped && (lastTapped.closest('button, a, [data-act], .row') || lastTapped);
      const openerBox = opener && opener.isConnected && !popEl.contains(opener) && !opener.closest('#map')
        ? opener.getBoundingClientRect()
        : null;
      // lets the business card know to close (only one card shows at a time)
      document.dispatchEvent(new CustomEvent('pins:profile-opened'));
      closeExplore();
      closePanel();
      closeReels();
      finishClose();
      if (view && (view.v === 'compose' || innerWidth < 800)) closeSheet();
      const same = pop && pop.id === id;
      pop = {
        id,
        // always the whole profile page: there's no small card any more (tapping someone on the map opens it all)
        big: true,
        dirty: true,
        // while the map glides over to the pin, the card keeps finding its best spot; after that it stays put
        // the card waits at the top middle until the map has slid the pin under it (see centerPinAndCardLater)
        settleUntil: same ? performance.now() + POP_SETTLE_MS : Infinity,
        handSize: 1,  // pinching the card makes it bigger or smaller
        // where it came from, for shrinking back into when it closes
        openedFromBox: openerBox && openerBox.width > 0 ? openerBox : null
      };
      popEl.style.setProperty('--hand-scale', '1');
      drawPins();
      renderPop();
      const canDropPins = !pop.big && S.me && canSee(id);
      if (canDropPins && zoomedInEnoughForPlaces()) showPlaces(id);
      else if (placeMode !== id) hidePlaces();
      popEl.hidden = false;
      if (!same) {
        if (pop.big) {
          centerOn(id);
        } else {
          slidePinUnderCard(id);
        }
      }
      placePop();
      if (!same && !pop.big) {
        centerPinAndCardLater(id);
      }
      popBody.scrollTop = 0;
      if (!same) {
        popEl.classList.remove('in');
        void popEl.offsetWidth;
        popEl.classList.add('in');
      }
    }
    let closing = null; // timer while the window shrinks back into its pin
    function finishClose() {
      if (!closing) return;
      clearTimeout(closing.t);
      const id = closing.id;
      closing = null;
      pop = null;
      profileLook(false);
      setPicked('person', false);
      popEl.hidden = true;
      scrim.hidden = true;
      scrim.classList.remove('out');
      animating = false;
      popEl.classList.remove('big', 'in', 'anim', 'closing', 'fading');
      popEl.style.borderRadius = '';
      popEl.style.transform = '';
      drawPins();
      // the pin gives a little bounce as it "catches" the window
      const head = markers.get(id) && markers.get(id).getElement() && markers.get(id).getElement().querySelector(
        '.cpin .cp-face');
      if (head) {
        head.classList.add('catch');
        setTimeout(() => head.classList.remove('catch'), 500);
      }
    }
    // animate: shrink the window down into the person's pin instead of just vanishing
    function closePop(animate) {
      if (!pop) return;
      profileLook(false);
      setPicked('person', false);
      if (pop.id === 'me') setMapFocus(null); // your profile closing: everything comes back on the map
      hidePlaces(animate !== false);
      closeViewer();
      if (closing) return finishClose();
      if (!animate || popEl.hidden) {
        pop = null;
        popEl.hidden = true;
        scrim.hidden = true;
        popEl.classList.remove('big', 'in');
        return drawPins();
      }
      clearTimeout(placePop.t);
      closing = {
        id: pop.id
      };
      const mk = markers.get(pop.id),
        W = innerWidth,
        H = innerHeight;
      let target = null;
      // opened from a list or a button: shrink back into that spot
      const fromBox = pop.openedFromBox;
      if (fromBox) {
        const size = Math.max(Math.min(fromBox.width, fromBox.height), 24);
        target = {
          x: fromBox.left + fromBox.width / 2 - size / 2,
          y: fromBox.top + fromBox.height / 2 - size / 2,
          d: size
        };
      }
      if (mk && !target) {
        const pt = map.latLngToContainerPoint(mk.getLatLng()),
          sh = pinShift.get(pop.id) || [0, 0],
          ph = pinHead(pop.id);
        const x = pt.x + sh[0],
          y = pt.y + sh[1] - ph.y,
          d = Math.max(ph.size, 10);
        if (x > 0 && x < W && y > 0 && y < H) target = {
          x: x - d / 2,
          y: y - d / 2,
          d
        };
      }
      popEl.classList.remove('in');
      if (scrim && !scrim.hidden) scrim.classList.add('out');
      if (target) {
        // scale the whole window (contents and all) down onto the pin's head
        animating = true;
        const r = popEl.getBoundingClientRect(),
          sc = Math.max(target.d / r.width, 0.02);
        const cx = target.x + target.d / 2,
          cy = target.y + target.d / 2;
        popEl.style.transformOrigin = '0 0';
        popEl.classList.add('closing');
        void popEl.offsetWidth;
        popEl.style.transform =
          `translate(${cx - r.x - r.width * sc / 2}px, ${cy - r.y - r.height * sc / 2}px) scale(${sc})`;
        closing.t = setTimeout(finishClose, 450);
      } else { // no pin on screen to shrink into: just fade away
        popEl.classList.add('fading');
        closing.t = setTimeout(finishClose, 220);
      }
    }

    function renderPop() {
      if (!pop) return;
      if (!U(pop.id)) return closePop();
      // editing in place: a redraw would wipe out what you've typed, so the form stays as it is
      const editingNow = Boolean(pop.editing && pop.big);
      popEl.classList.toggle('editing', editingNow);
      if (editingNow && popBody.querySelector('#profileForm')) return;
      popBody.innerHTML = pop.big ? profileFull(pop.id) : profileCard(pop.id);
      popEl.classList.toggle('big', pop.big);
      profileLook(pop.big);
      const personPin = markers.get(pop.id) && markers.get(pop.id).getElement();
      setPicked('person', !pop.big, personPin);
      // the person's own color tints the glass of the whole profile (it's set on their cover)
      const cover = popBody.querySelector('.cover');
      const personColor = cover ? getComputedStyle(cover).getPropertyValue('--c').trim() : '';
      if (personColor) {
        popEl.style.setProperty('--c', personColor);
        // the whole screen behind the profile (the blurred map) and their pins' windows take this color too
        document.documentElement.style.setProperty('--profile-c', personColor);
      }
      popEl.setAttribute('aria-label', `${nameOf(U(pop.id))}'s profile`);
      scrim.hidden = !pop.big;
      growBtn.innerHTML = pop.big ? ICON_SHRINK : ICON_GROW;
      growBtn.setAttribute('aria-label', pop.big ? 'Shrink back to the pin' : 'Widen');
      growBtn.hidden = pop.big ? !markers.has(pop.id) : !canSee(pop.id); // a private account has nothing more to open
      pop.dirty = true;
    }

    /* ---------- a widened profile, in the events feed's and city page's style ----------
       While a profile is widened, the side bar (and the Pin in and location buttons) glide off to
       the right, the map behind is blurred, and the profile is a column of tinted glass in the
       middle of the screen (style.css: .profile-open). */
    function profileLook(on) {
      document.documentElement.classList.toggle('profile-open', Boolean(on));
      // closed: the color goes with it (posts opened from Explore aren't tinted in the last profile's color)
      if (!on && !pop) {
        document.documentElement.style.removeProperty('--profile-c');
      }
    }

    // where a side bar button will be once the side bar is back (it's away while a profile is open)
    function measureWithTheSideBarBack(measure) {
      const dock = $('.dock');
      const wasAway = document.documentElement.classList.contains('profile-open');
      if (!dock || !wasAway) {
        return measure();
      }
      dock.style.transition = 'none';   // jump it back for a moment, to measure...
      profileLook(false);
      const answer = measure();
      profileLook(true);                // ...and away again, unseen
      void dock.offsetWidth;
      dock.style.transition = '';
      return answer;
    }
    window.PinsMeasureWithTheSideBarBack = measureWithTheSideBarBack;

    function setPopBig(big) {
      if (!pop || pop.big === big) return;
      // no small card any more: "shrinking" a profile closes it, gliding back into their pin
      if (!big) return closePop(true);
      if (big && !S.me && pop.id !== 'me') return toast('Create an account to see profiles.');
      if (!big && !markers.has(pop.id)) return closePop(true); // nothing to shrink to: glide away
      popEl.classList.remove('in');
      pop.big = big;
      renderPop();
      placePop(true);
      popBody.scrollTop = 0;
    }
    // card height at a given width, measured with no transition running
    function measure(w) {
      const s = popEl.style,
        ow = s.width,
        oh = s.height;
      s.width = w + 'px';
      s.height = 'auto';
      const h = popEl.offsetHeight;
      s.width = ow;
      s.height = oh;
      return h;
    }

    function popBox() {
      const W = innerWidth,
        H = innerHeight,
        m = W < 600 ? 8 : 16;
      if (pop.big) { // keep clear of the notch and home bar when running as a phone app
        const cs = getComputedStyle(document.documentElement),
          top = parseFloat(cs.getPropertyValue('--sat')) || 0,
          bot = parseFloat(cs.getPropertyValue('--sab')) || 0;
        // the whole screen: its cover reaches the very top and both edges, and what's under the
        // cover sits in a column in the middle (style.css: .pop.big). The side bar steps away.
        return {
          x: 0,
          y: 0,
          w: W,
          h: H,
          side: ''
        };
      }
      const mk = markers.get(pop.id);
      if (!mk) return null;
      const pt = map.latLngToContainerPoint(mk.getLatLng()),
        sh = pinShift.get(pop.id) || [0, 0];
      pt.x += sh[0];
      pt.y += sh[1];
      const w = Math.min(310, W - 2 * m);
      if (pop.dirty || pop.mw !== w) {
        pop.mh = measure(w);
        pop.mw = w;
        pop.dirty = false;
      }
      // leave room under the card for the pin
      const h = Math.min(pop.mh, H - 2 * m - ROOM_FOR_PIN);
      const ph = pinHead(pop.id),
        hx = pt.x,
        hy = pt.y - ph.y; // hx/hy: middle of the pin's head
      const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
      let side, x, y;
      // The card stays with the person's pin, like it's stuck to the map.
      // When it first opens, it sits at the top middle of the screen, above the pin (and that spot is remembered).
      // Once you drag or turn the map away, it keeps that same spot next to the pin and moves with it,
      // so it gets left behind (even off the screen). Come back and it's right there.
      // (It never jumps to the other side of the pin: once the card has settled, its spot is kept.)
      const stillSettling = !pop.stuckSpot || performance.now() < (pop.settleUntil || 0);
      if (stillSettling) {
        // just opened: the card waits at the top middle of the screen while the map slides the pin under it
        const topSpot = topCardSpot(w);
        x = topSpot.x;
        y = topSpot.y;
        side = 'above';
        pop.stuckSpot = { side, fromPinX: x - hx, fromPinY: y - hy };
      } else {
        side = pop.stuckSpot.side;
        x = hx + pop.stuckSpot.fromPinX;
        y = hy + pop.stuckSpot.fromPinY;
        if (pop.stuckSpot.movedByHand) {
          side = sideFacingPin(x, y, w, h, hx, hy);
        }
      }
      return {
        x,
        y,
        w,
        h,
        side,
        ax: clamp(hx - x, 24, w - 24),
        ay: clamp(hy - y, 24, h - 24),
        // where the pin is, measured from the card's corner (the card grows and shrinks toward this point)
        pinX: hx - x,
        pinY: hy - y
      };
    }

    // which side of the pin a card is on, so its little pointer aims at the pin ('' when it covers the pin)
    function sideFacingPin(x, y, w, h, pinX, pinY) {
      if (x >= pinX) return 'right';
      if (x + w <= pinX) return 'left';
      if (y + h <= pinY) return 'above';
      if (y >= pinY) return 'below';
      return '';
    }

    /* drag the small profile card around the person's pin with your finger or the mouse.
       It slides around the pin but never comes off it: its nearest edge always stays right next to the
       pin (close enough for its little pointer to touch it), and it never covers the pin.
       After you let go, the card stays in that spot next to the pin. */
    const CARD_DRAG_START = 6;          // pixels the finger moves before it counts as a drag, not a tap
    const CARD_FARTHEST_FROM_PIN = 60;  // the most space allowed between the card's edge and the pin
    const CARD_CLOSEST_TO_PIN = 30;     // the least space, so the card doesn't cover the pin's face

    // keeps a dragged card attached to its pin (the pin sits at 0,0; the card's corner at fromPinX, fromPinY)
    function keepCardOnPin(spot, cardWidth, cardHeight) {
      const left = spot.fromPinX;
      const right = spot.fromPinX + cardWidth;
      const top = spot.fromPinY;
      const bottom = spot.fromPinY + cardHeight;
      // how far the pin is outside the card, sideways and up or down (0 = in line with the card)
      const outsideX = left > 0 ? left : right < 0 ? right : 0;
      const outsideY = top > 0 ? top : bottom < 0 ? bottom : 0;
      const space = Math.hypot(outsideX, outsideY);
      if (space > CARD_FARTHEST_FROM_PIN || (space < CARD_CLOSEST_TO_PIN && space > 0)) {
        // too far (or too close): slide the card straight toward (or away from) the pin
        const wanted = space > CARD_FARTHEST_FROM_PIN ? CARD_FARTHEST_FROM_PIN : CARD_CLOSEST_TO_PIN;
        const fix = wanted / space;
        spot.fromPinX += outsideX * fix - outsideX;
        spot.fromPinY += outsideY * fix - outsideY;
        return;
      }
      if (space === 0) {
        // the card is on top of the pin: push it off the nearest edge
        const pushes = [
          { x: CARD_CLOSEST_TO_PIN - left, y: 0 },      // move right, so the pin is on its left
          { x: -CARD_CLOSEST_TO_PIN - right, y: 0 },    // move left
          { x: 0, y: CARD_CLOSEST_TO_PIN - top },       // move down
          { x: 0, y: -CARD_CLOSEST_TO_PIN - bottom }    // move up
        ];
        pushes.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
        spot.fromPinX += pushes[0].x;
        spot.fromPinY += pushes[0].y;
      }
    }
    let cardDrag = null;

    /* pinch the small profile card with two fingers (or pinch on a trackpad) to make it bigger or smaller.
       That size is on top of the zoom-based size, and lasts until the card closes. */
    const CARD_SMALLEST_HAND_SIZE = 0.7;
    const CARD_BIGGEST_HAND_SIZE = 1.8;
    const fingersOnCard = new Map();   // finger id → where it is
    let cardPinch = null;              // how far apart the fingers were, and the card's size, when the pinch began

    function setCardHandSize(size) {
      if (!pop) {
        return;
      }
      pop.handSize = Math.min(CARD_BIGGEST_HAND_SIZE, Math.max(CARD_SMALLEST_HAND_SIZE, size));
      popEl.style.setProperty('--hand-scale', pop.handSize.toFixed(3));
    }

    function distanceBetweenCardFingers() {
      const [first, second] = [...fingersOnCard.values()];
      return Math.hypot(first.x - second.x, first.y - second.y);
    }

    popEl.addEventListener('pointerdown', event => {
      if (pop && !pop.big) {
        fingersOnCard.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (fingersOnCard.size === 2) {
          // second finger down: this is a pinch, not a drag
          cardDrag = null;
          cardPinch = { distance: distanceBetweenCardFingers(), size: pop.handSize || 1 };
          return;
        }
      }
      const canDrag = pop && !pop.big && pop.stuckSpot && !event.target.closest('button, a, input, textarea');
      if (!canDrag) {
        return;
      }
      cardDrag = { startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY, moving: false };
    });
    popEl.addEventListener('pointermove', event => {
      const finger = fingersOnCard.get(event.pointerId);
      if (finger) {
        finger.x = event.clientX;
        finger.y = event.clientY;
      }
      if (cardPinch && fingersOnCard.size >= 2) {
        setCardHandSize(cardPinch.size * distanceBetweenCardFingers() / cardPinch.distance);
        return;
      }
      if (!cardDrag || !pop || !pop.stuckSpot) {
        return;
      }
      if (!cardDrag.moving) {
        const distance = Math.hypot(event.clientX - cardDrag.startX, event.clientY - cardDrag.startY);
        if (distance < CARD_DRAG_START) {
          return;
        }
        cardDrag.moving = true;
        pop.settleUntil = 0;  // you've placed it yourself: no more automatic spot-finding
        try {
          popEl.setPointerCapture(event.pointerId);
        } catch (error) {
          // dragging still works without it
        }
      }
      const spot = pop.stuckSpot;
      spot.fromPinX += event.clientX - cardDrag.lastX;
      spot.fromPinY += event.clientY - cardDrag.lastY;
      cardDrag.lastX = event.clientX;
      cardDrag.lastY = event.clientY;
      spot.movedByHand = true;
      const cardWidth = pop.mw || 310;
      const cardHeight = Math.min(pop.mh || 200, innerHeight - 16);
      keepCardOnPin(spot, cardWidth, cardHeight);
      placePop();
    });
    function endCardDrag(event) {
      fingersOnCard.delete(event.pointerId);
      if (fingersOnCard.size < 2) {
        cardPinch = null;
      }
      if (cardDrag && cardDrag.moving) {
        // a drag isn't a tap: don't open the profile when the finger lifts
        popEl.addEventListener('click', event => event.stopPropagation(), { capture: true, once: true });
        setTimeout(() => cardDrag = null, 0);
        return;
      }
      cardDrag = null;
    }
    popEl.addEventListener('pointerup', endCardDrag);
    popEl.addEventListener('pointercancel', endCardDrag);
    // a trackpad pinch over the card (the browser sends it as a wheel with Ctrl held)
    popEl.addEventListener('wheel', event => {
      if (!pop || pop.big || !event.ctrlKey) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      setCardHandSize((pop.handSize || 1) * (1 - event.deltaY * 0.01));
    }, { passive: false });

    function placePop(animate) {
      if (!pop || popEl.hidden || closing || (animating && !animate)) return;
      const b = popBox();
      if (!b) return;
      if (animate) {
        animating = true;
        popEl.classList.add('anim');
        void popEl.offsetWidth;
        clearTimeout(placePop.t);
        placePop.t = setTimeout(() => {
          animating = false;
          popEl.classList.remove('anim');
          placePop();
        }, 420);
      }
      const s = popEl.style;
      // the card is moved with "translate", which the graphics chip does smoothly every frame
      // (changing left and top makes the browser lay the page out again each time)
      s.left = '0px';
      s.top = '0px';
      s.translate = `${b.x}px ${b.y}px`;
      const width = b.w + 'px';
      const height = b.h + 'px';
      if (s.width !== width) {
        s.width = width;
      }
      if (s.height !== height) {
        s.height = height;
      }
      popEl.dataset.side = b.side;
      if (b.side) {
        s.setProperty('--ax', b.ax + 'px');
        s.setProperty('--ay', b.ay + 'px');
      }
      // A small card shrinks and grows (with the zoom, or a pinch) toward the pin itself, so it stays
      // attached and never jumps, even when its pointer switches sides near the edge of the screen.
      if (!pop.big && b.pinX !== undefined) {
        s.transformOrigin = `${b.pinX}px ${b.pinY}px`;
      } else if (b.side) {
        s.transformOrigin = {
          right: `0 ${b.ay}px`,
          left: `100% ${b.ay}px`,
          above: `${b.ax}px 100%`,
          below: `${b.ax}px 0`
        } [b.side];
      } else s.transformOrigin = '50% 50%';
    }

    /* ---------- panels that grow out of what you tapped ---------- */
    const pnEl = $('#panel'),
      pnBody = $('#pnBody');
    let pnStack = [],
      pnList = [];

    function qrCanvas(text, label) {
      const q = qrcode(0, 'M');
      q.addData(text);
      q.make();
      const n = q.getModuleCount(),
        px = 10,
        pad = 3 * px,
        size = n * px + pad * 2,
        foot = label ? 54 : 0;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size + foot;
      const x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#0c0d0f';
      for (let r = 0; r < n; r++)
        for (let k = 0; k < n; k++)
          if (q.isDark(r, k)) {
            x.beginPath();
            if (x.roundRect) x.roundRect(pad + k * px + .5, pad + r * px + .5, px - 1, px - 1, 2.5);
            else x.rect(pad + k * px, pad + r * px, px, px);
            x.fill();
          }
      if (label) {
        x.fillStyle = '#e5383b';
        x.font = '600 26px Manrope, sans-serif';
        x.textAlign = 'center';
        x.fillText(label, size / 2, size + 30);
      }
      return c;
    }
    const placeRows = posts => {
      const g = new Map();
      for (const p of posts) {
        const k = p.place.trim().toLowerCase();
        const c = g.get(k) || {
          key: k,
          name: p.place.trim(),
          n: 0,
          last: p,
          lat: p.lat,
          lng: p.lng
        };
        c.n++;
        if (p.ts > c.last.ts) c.last = p;
        g.set(k, c);
      }
      return [...g.values()].sort((a, b) => b.last.ts - a.last.ts);
    };
    const tileList = (list, title) => {
      pnList = list;
      viewTitle = title;
      return list.length ?
        `<div class="ex-grid plain pn-grid">${list.map(p => `<button class="tile" data-act="lpost" data-pid="${esc(p.id)}">${photo(p.photos[0]) || `<div class="ph noph"><span aria-hidden="true">📍</span>${esc(p.place)}</div>`}${vidBadge(p)}<span class="tile-tx"><b>📍 ${esc(p.place)}</b><small>${when(p)}</small></span></button>`).join('')}</div>` :
        '';
    };
    const emptyP = t => `<p class="ex-none">${t}</p>`;
    const SET_IC = {
      heart: '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>',
      archive: IC.archive,
      activity: '<svg viewBox="0 0 24 24"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>',
      comments: IC.cmt,
      shares: IC.share,
      mentions: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/></svg>',
      replies: '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v5"/></svg>',
      blocked: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/></svg>',
      lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
      delete: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
      signout: '<svg viewBox="0 0 24 24"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10"/></svg>',
      color: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 0 0 18c1.4 0 2-1 2-2 0-1.5-1.5-1.6-1.5-3 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4c0-4.2-4-7.5-9-7.5z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/></svg>',
    };

    /* ---------- your profile color (Settings › Profile color) ----------
       A solid color, or a tie-dye mix of two to four colors. The tie-dye shows on your profile's
       cover; your main color (the mix's first color) is used for the little rings and borders. */
    // every solid color to pick from: 24 hues around the color wheel, each bright, light and deep
    const PROFILE_COLORS = (() => {
      const colors = [];
      const HUE_STEP = 15;
      const shades = [[85, 55], [80, 70], [75, 40]]; // [saturation, lightness]: bright, light, deep
      for (const [saturation, lightness] of shades) {
        for (let hue = 0; hue < 360; hue += HUE_STEP) {
          colors.push(`hsl(${hue}, ${saturation}%, ${lightness}%)`);
        }
      }
      colors.push('#ffffff', '#b8bcc4', '#6b7078'); // and a few grays
      return colors;
    })();
    // ready-made tie-dye mixes
    const DYE_MIXES = [
      ['Sunset', ['#ff5f6d', '#ffc371', '#c471ed']],
      ['Ocean', ['#00c6ff', '#0072ff', '#00f5c4']],
      ['Neon', ['#39ff14', '#ff00e6', '#00e5ff']],
      ['Cotton candy', ['#ff9ad5', '#a0e7ff', '#fff1a8']],
      ['Forest', ['#1e9e5a', '#b7e35a', '#0b6b5e']],
      ['Galaxy', ['#5b2cff', '#ff3cac', '#2b86c5']],
      ['Citrus', ['#ffd000', '#ff7a00', '#9be15d']],
      ['Rainbow', ['#ff3b3b', '#ffb800', '#3ddc5a', '#2d8cff', '#a34bff']],
      ['Fire', ['#ff2a00', '#ff8a00', '#ffd23f']],
      ['Mint', ['#3dffb8', '#b4fff0', '#3fa7ff']],
      ['Berry', ['#c2185b', '#7b1fa2', '#ff6f91']],
      ['Peach', ['#ffb199', '#ff0844', '#ffd6a5']]
    ];
    const MOST_IN_A_MIX = 4;
    let colorTab = 'solid';  // the Profile color page's tab: 'solid' or 'dye'
    let mixDraft = [];       // the colors picked so far for your own tie-dye mix

    // the tie-dye picture for a mix of colors: soft blots of each color over a swirl of all of them
    function dyeBackground(colors) {
      const blotSpots = ['18% 25%', '82% 20%', '30% 85%', '78% 78%', '50% 50%'];
      const blots = colors.map((color, index) =>
        `radial-gradient(circle at ${blotSpots[index % blotSpots.length]}, ${color} 0, transparent 55%)`);
      const swirl = `conic-gradient(from 40deg at 50% 50%, ${[...colors, colors[0]].join(', ')})`;
      return [...blots, swirl].join(', ');
    }

    // the style for a person's cover: their color, and their tie-dye if they have one
    function coverColorStyle(u) {
      let style = `--c:${esc(u.color)}`;
      if (u.dye && u.dye.length >= 2) {
        style += `;--dye:${esc(dyeBackground(u.dye))}`;
      }
      return style;
    }

    function swatchHtml(color, act, picked) {
      return `<button type="button" class="color-swatch${picked ? ' on' : ''}" style="background:${esc(color)}" data-act="${act}" data-color="${esc(color)}" aria-label="${esc(color)}"></button>`;
    }
    const myComments = () => S.posts.flatMap(p => (S.comments[p.id] || []).map(c => ({
      c,
      p
    }))).sort((a, b) => b.c.ts - a.c.ts);
    const myMentions = () => !S.me ? [] : S.posts.filter(p => shown(p) && (p.userId === 'me' || isFriend(p.userId)))
      .flatMap(p => commentsOf(p).filter(c => c.userId !== 'me' && c.text.includes('@' + S.me.handle)).map(c => ({
        c,
        p
      }))).sort((a, b) => b.c.ts - a.c.ts);
    const storyReplies = () => Object.entries(S.dms).flatMap(([id, ms]) => ms.filter(m => m.from === 'me' && m.text
      .startsWith('Replied to your story')).map(m => ({
      id,
      m
    }))).filter(o => U(o.id)).sort((a, b) => b.m.ts - a.m.ts);
    const thumbRow = (p, main, sub, act = `data-act="lpost1" data-pid="${esc(p.id)}"`) =>
      `<button class="ex-row" ${act}>${mini(p.photos[0])}<span><b>${main}</b><small>${sub}</small></span></button>`;
    const personRow = (f, act) =>
      `<div class="nt-row"><button class="nt-tx pr-row" data-act="open" data-id="${esc(f)}">${ringAv(f, 44)}<span><b>@${esc(U(f).handle)}</b><small>${esc(nameOf(U(f)))}</small></span></button>${act}</div>`;
    const PANELS = {
        places(id) {
          const rows = placeRows(postsOf(id));
          return {
            title: id === 'me' ? 'Your places' : `${esc(first(id))}'s places`,
            html: rows.length ?
              `<div class="ex-list">${rows.map(c => `<button class="ex-row" data-act="pnplace" data-key="${esc(c.key)}" data-lat="${c.lat}" data-lng="${c.lng}">${mini(c.last.photos[0])}<span><b>${esc(c.name)}</b><small>${c.n} ${c.n === 1 ? 'pin' : 'pins'} · last ${ago(c.last.ts)}</small></span></button>`).join('')}</div>` :
              emptyP('No places yet.')
          };
        },
        followers() {
          const ids = followersOf('me');
          return {
            title: `${ids.length} ${ids.length === 1 ? 'follower' : 'followers'}`,
            html: ids.length ?
              `<div class="ex-list">${ids.map(f => personRow(f, isFriend(f) ? '' : iFollow(f) ? `<button class="btn sm" data-act="fol" data-id="${esc(f)}">Following</button>` : `<button class="btn sm primary" data-act="fol" data-id="${esc(f)}">Follow back</button>`)).join('')}</div>` :
              emptyP('No followers yet.')
          };
        },
        following() {
          const ids = followingOf('me');
          return {
            title: `Following ${ids.length}`,
            html: ids.length ?
              `<div class="ex-list">${ids.map(f => personRow(f, isFriend(f) ? '<span class="muted nt-tag">Friend</span>' : `<button class="btn sm" data-act="fol" data-id="${esc(f)}">Following</button>`)).join('')}</div>` :
              emptyP("You're not following anyone yet.")
          };
        },
        friends() {
          return {
            title: `${S.friends.length} ${S.friends.length === 1 ? 'friend' : 'friends'}`,
            html: S.friends.length ?
              `<div class="ex-list">${S.friends.map(f => `<button class="ex-row" data-act="open" data-id="${esc(f)}">${ringAv(f, 44)}<span><b>@${esc(U(f).handle)}</b><small>${esc(nameOf(U(f)))}${showsLive(f) ? ' · <span class="livetag">● Live</span>' : ''}</small></span></button>`).join('')}</div>` :
              emptyP('No friends yet. Tap a pin on the map to send a request.')
          };
        },
        share() {
          const u = S.me;
          return {
            title: 'Share profile',
            html: `<div class="qr-card"><div class="qr-box" id="qrBox"></div><b>@${esc(u.handle)}</b><span>${esc(nameOf(u))}</span></div>
      <div class="qr-acts"><button data-act="qrcopy"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>Copy link</button>
        <button data-act="qrsave"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M4 20h16"/></svg>Download</button>
        <button data-act="qrshare">${IC.share}Share profile</button></div>
      <p class="muted qr-note">Only friends you accept can see your pins. Anyone else who opens your link sees a private profile.</p>`
          };
        },
        settings() {
          const row = (k, label, sub) =>
            `<button class="set-row" data-act="pnopen" data-v="${k}"><i>${SET_IC[k]}</i><span><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span><svg class="chev" viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg></button>`;
          const arch = S.posts.filter(p => p.userId === 'me' && p.archived).length,
            liked = Object.keys(S.likes).length;
          return {
            title: 'Settings and activity',
            html: `<h3 class="ex-h">Profile</h3>
      ${row('color', 'Profile color', S.me.dye ? 'Tie-dye' : 'Solid color')}
      <h3 class="ex-h">Your activity</h3>
      ${row('activity', 'Your activity', `${liked} ${liked === 1 ? 'like' : 'likes'} · ${likedPlacesList().length} liked ${likedPlacesList().length === 1 ? 'place' : 'places'} · ${myComments().length} comments`)}
      ${row('archive', 'Archive', arch ? `${arch} archived ${arch === 1 ? 'pin' : 'pins'}` : 'Pins you hide from your profile')}
      ${row('comments', 'Comments', 'Everything you’ve commented')}${row('shares', 'Shares', 'Posts you’ve sent or shared')}
      ${row('mentions', 'Mentions', 'Comments that tag you')}${row('replies', 'Messages and story replies', 'Replies you’ve sent to stories')}
      <h3 class="ex-h">Map</h3>
      ${realisticMapSwitchHtml()}
      <h3 class="ex-h">Privacy</h3>
      <div class="set-row static"><i>${SET_IC.lock}</i><span><b>Private account</b><small>Always on. Only friends see your pins, posts, stories and location.</small></span></div>
      <button class="set-row set-switch-row" role="switch" aria-checked="${Boolean(S.me.showLikedEvents)}" data-act="likedeventsvisible"><i>${SET_IC.heart}</i><span><b>Friends can see events I like</b><small>${S.me.showLikedEvents ? 'On. Your friends see the events you like in their notifications.' : 'Off. Only you see the events you like.'}</small></span><i class="es-switch" aria-hidden="true"></i></button>
      ${row('blocked', 'Blocked', `${S.blocked.length} ${S.blocked.length === 1 ? 'account' : 'accounts'}`)}
      <h3 class="ex-h">Account</h3>
      <button class="set-row" data-act="signout"><i>${SET_IC.signout}</i><span><b>Sign out</b><small>@${esc(S.me.handle)} stays saved on this device</small></span></button>
      ${row('delete', '<span class="danger-tx">Delete account</span>', 'Permanently remove your profile and everything you’ve posted')}`
          };
        },
        color() {
          const me = S.me;
          const preview = `<div class="cover color-preview${me.dye ? ' dyed' : ''}" style="${coverColorStyle(me)}"></div>`;
          const tabs = `<div class="color-tabs">
            <button type="button" data-act="colortab" data-tab="solid" aria-pressed="${colorTab === 'solid'}">Solid</button>
            <button type="button" data-act="colortab" data-tab="dye" aria-pressed="${colorTab === 'dye'}">Tie-dye</button>
          </div>`;
          let body = '';
          if (colorTab === 'solid') {
            const swatches = PROFILE_COLORS.map(color => swatchHtml(color, 'setcolor', !me.dye && me.color === color)).join('');
            body = `<div class="color-grid">${swatches}</div>`;
          } else {
            const mixes = DYE_MIXES.map(([name, colors], index) => {
              const picked = me.dye && me.dye.join() === colors.join();
              return `<button type="button" class="dye-mix${picked ? ' on' : ''}" data-act="usedye" data-mix="${index}">
                <span style="background:${esc(dyeBackground(colors))}"></span><small>${esc(name)}</small></button>`;
            }).join('');
            const slots = [];
            for (let index = 0; index < MOST_IN_A_MIX; index++) {
              const color = mixDraft[index];
              slots.push(color
                ? `<button type="button" class="mix-slot" style="background:${esc(color)}" data-act="mixremove" data-index="${index}" aria-label="Take this color out"></button>`
                : '<span class="mix-slot empty"></span>');
            }
            const mixPreview = mixDraft.length >= 2
              ? `<div class="mix-preview" style="background:${esc(dyeBackground(mixDraft))}"></div>`
              : '<div class="mix-preview empty">Pick 2 to 4 colors below</div>';
            const palette = PROFILE_COLORS.map(color => swatchHtml(color, 'mixadd', mixDraft.includes(color))).join('');
            body = `<div class="dye-mixes">${mixes}</div>
              <h3 class="ex-h">Mix your own</h3>
              ${mixPreview}
              <div class="mix-slots">${slots.join('')}
                <button type="button" class="btn" data-act="mixclear">Clear</button>
                <button type="button" class="btn primary" data-act="mixuse"${mixDraft.length >= 2 ? '' : ' disabled'}>Use this mix</button>
              </div>
              <div class="color-grid">${palette}</div>`;
          }
          return {
            title: 'Profile color',
            html: `${preview}${tabs}${body}`
          };
        },
        delete() {
          const n = (x, one, many) => `${x} ${x === 1 ? one : many}`;
          const pins = S.posts.filter(p => p.userId === 'me').length,
            chats = Object.keys(S.dms).length;
          return {
            title: 'Delete account',
            html: `<div class="del-acct">
      <i class="del-ic">${SET_IC.delete}</i>
      <p>Deleting <b>@${esc(S.me.handle)}</b> removes everything from this browser:</p>
      <ul>
        <li>Your profile, photo and links</li>
        <li>${n(pins, 'pin', 'pins')} and their photos and captions</li>
        <li>${n(S.friends.length, 'friend', 'friends')} and any pending requests</li>
        <li>${n(chats, 'conversation', 'conversations')}, your comments, likes and shares</li>
      </ul>
      <p class="muted">This can't be undone. You can make a new account afterwards.</p>
      <button class="btn big danger" data-act="delacct">Delete account</button>
    </div>`
          };
        },
        archive() {
          const list = S.posts.filter(p => p.userId === 'me' && p.archived).sort((a, b) => b.ts - a.ts);
          return {
            title: 'Archive',
            html: list.length ?
              `<p class="muted pn-sub">Only you can see these. Restore one to put it back on your profile and map.</p><div class="ex-list">${list.map(p => `<div class="ex-row arch-row">${mini(p.photos[0])}<span><b>📍 ${esc(p.place)}</b><small>${ago(p.ts)}${p.caption ? ' · ' + esc(p.caption) : ''}</small></span><button class="btn" data-act="unarchive" data-pid="${esc(p.id)}">Restore</button></div>`).join('')}</div>` :
              emptyP('Nothing archived. Open one of your posts and tap Archive to hide it from your profile.')
          };
        },
        activity() {
          const liked = Object.entries(S.likes).sort((a, b) => b[1] - a[1]).map(([pid]) => postById(pid)).filter(p =>
            p && shown(p));
          return {
            title: 'Your activity',
            html: `<div class="act-sum"><span><b>${liked.length}</b>Likes</span><span><b>${myComments().length}</b>Comments</span><span><b>${S.shares.length}</b>Shares</span></div><h3 class="ex-h">Pins you've liked</h3>${tileList(liked, 'Liked') || emptyP('Double-tap a pin or reel to like it.')}
              <div class="prof liked-in-activity">${likedPlacesHtml() || '<h3>Places you liked</h3><p class="muted">Give a restaurant or place a 👍 on the map and it shows up here.</p>'}</div>`
          };
        },
        comments() {
          const l = myComments();
          return {
            title: 'Comments',
            html: l.length ? `<div class="ex-list">${l.map(({ c, p }) => thumbRow(p, esc(c.text), `📍
            $ {
              esc(p.place)
            }·
            $ {
              dmTime(c.ts)
            }
            `, `
            data - act = "pncmts"
            data - pid = "${esc(p.id)}"
            `)).join('')}</div>`: emptyP("You haven't commented on anything yet.")
          };
        },
        shares() {
          const l = [...S.shares].sort((a, b) => b.ts - a.ts).map(x => ({
            x,
            p: postById(x.pid)
          })).filter(o => o.p && shown(o.p));
          return {
            title: 'Shares',
            html: l.length ? `<div class="ex-list">${l.map(({ x, p }) => thumbRow(p, `📍
            $ {
              esc(p.place)
            }
            `, `
            Shared $ {
              dmTime(x.ts)
            }
            ago`)).join('')}</div>`: emptyP("You haven't shared any posts yet.")
          };
        },
        mentions() {
          const l = myMentions();
          return {
            title: 'Mentions',
            html: l.length ? `<div class="ex-list">${l.map(({ c, p }) => thumbRow(p, `
            @$ {
              esc(U(c.userId).handle)
            }
            mentioned you`, `
            $ {
              esc(c.text)
            }·
            $ {
              dmTime(c.ts)
            }
            `, `
            data - act = "pncmts"
            data - pid = "${esc(p.id)}"
            `)).join('')}</div>`: emptyP('No mentions yet.')
          };
        },
        replies() {
          const l = storyReplies();
          return {
            title: 'Messages and story replies',
            html: `${l.length ? `<div class="ex-list">${l.map(({ id, m }) => `<button class="ex-row" data-act="dm" data-id="${esc(id)}">${avatar(U(id), 44)}<span><b>To @${esc(U(id).handle)}</b><small>${esc(m.text.replace('Replied to your story: ', ''))} · ${dmTime(m.ts)}</small></span></button>`
            ).join('')
        } < /div>` : emptyP('Replies you send to stories show up here.')} <
        p class = "muted pn-sub" > Only friends can message you or reply to your stories. < /p>` };
      },
      blocked() {
        const l = S.blocked.filter(U);
        return {
          title: 'Blocked',
          html: l.length ?
            `<p class="muted pn-sub">They can't see you, and you won't see their pins, posts, stories, comments or messages.</p><div class="ex-list">${l.map(id => `<div class="ex-row">${avatar(U(id), 44)}<span><b>@${esc(U(id).handle)}</b><small>${esc(nameOf(U(id)))}</small></span><button class="btn" data-act="unblock" data-id="${esc(id)}">Unblock</button></div>`).join('')}</div>` :
            emptyP("You haven't blocked anyone.")
        };
      },
  };
  // "Are you sure?" window: text is HTML, so escape anything that came from the user
  function confirmBox({
    title = 'Are you sure?',
    text,
    yes,
    danger = false,
    onYes
  }) {
    if ($('.cf')) return;
    const back = document.activeElement;
    const el = document.createElement('div');
    el.className = 'cf';
    el.innerHTML = `<div class="cf-win" role="alertdialog" aria-modal="true" aria-labelledby="cfT" aria-describedby="cfD">
    <h2 id="cfT">${title}</h2>
    <p id="cfD">${text}</p>
    <div class="cf-acts"><button class="btn" data-cf="no">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-cf="yes">${yes}</button></div>
  </div>`;
    const close = () => {
      el.remove();
      back && back.focus && back.focus();
    };
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-cf]');
      if (e.target === el || (b && b.dataset.cf === 'no')) return close();
      if (b && b.dataset.cf === 'yes') {
        close();
        onYes();
      }
    });
    el.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') { // keep focus inside the window
        const bs = [...el.querySelectorAll('button')],
          i = bs.indexOf(document.activeElement);
        e.preventDefault();
        bs[(i + (e.shiftKey ? bs.length - 1 : 1)) % bs.length].focus();
      }
    });
    document.body.append(el);
    el.querySelector('[data-cf="no"]').focus();
  }

  function confirmDeleteAccount() {
    if (S.me) confirmBox({
      text: `Your account <b>@${esc(S.me.handle)}</b> and all of your pins, friends and messages will be deleted for good.`,
      yes: 'Delete',
      danger: true,
      onYes: deleteAccount
    });
  }

  function closeFriendMenus() {
    document.querySelectorAll('.fr-drop').forEach(d => {
      d.hidden = true;
      d.previousElementSibling && d.previousElementSibling.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', e => {
    if (!e.target.closest('.fr-menu')) closeFriendMenus();
  });

  function confirmUnfriend(id) {
    const u = U(id);
    if (!u || !isFriend(id)) return;
    confirmBox({
      title: `Unfriend @${esc(u.handle)}?`,
      text: "You'll stop seeing each other's pins, posts, stories and live location. To be friends again, you'll have to send a new request.",
      yes: 'Unfriend',
      danger: true,
      onYes: () => {
        S.friends = S.friends.filter(x => x !== id);
        S.outgoing = S.outgoing.filter(x => x !== id);
        if (following === id) following = null;
        refresh();
        toast(`You unfriended @${u.handle}.`);
      }
    });
  }

  function confirmSignOut() {
    if (S.me) confirmBox({
      title: 'Sign out?',
      text: `You'll leave <b>@${esc(S.me.handle)}</b>. Everything stays saved on this device, and you can sign back in from the start screen.`,
      yes: 'Sign out',
      onYes: signOut
    });
  }
  // a message to show once after the page reloads
  const flashNext = msg => {
    try {
      sessionStorage.setItem('pins-flash', msg);
    } catch (e) {}
  };

  function deleteAccount() {
    stopWatch();
    try {
      localStorage.removeItem(KEY);
    } catch (e) {}
    flashNext('Your account was deleted. You can make a new one any time.');
    location.reload();
  }

  /* ---------- signing out and back in ----------
     Prototype only: accounts are kept in this browser, keyed by handle, with no password.
     Signing out parks your whole app state there; signing in puts it back. */
  const ACCTS = 'pins.accounts';
  const savedAccounts = () => {
    try {
      return JSON.parse(localStorage.getItem(ACCTS)) || {};
    } catch (e) {
      return {};
    }
  };

  /* ======================================================================
     The cloud (cloud.js talks to the server; this decides what to send and what to bring down).

     After anything is saved on this phone, Pins compares it with what the server already has and
     sends up what's new: your profile, your posts (with their photos), deleted posts, comments,
     likes and friend changes. Then it brings down everyone else's: real people show up next to the
     sample people, with ids that start with "c_".

     S.cloud remembers what the server already has, so each thing is only sent once:
       accountId   your account's id on the server
       profileSent your profile as it was last sent
       postIds     your posts on the server (their server ids)
       commentIds  your comments on the server (their server ids)
       likes       server ids of the posts you've liked
       following   server ids of the people you follow
       followers   server ids of the people who follow you (from the last time it looked)
     ====================================================================== */
  const CLOUD_ID_START = 'c_';
  const CLOUD_CHECK_EVERY_MS = 60 * 1000; // bring down new posts once a minute
  const CLOUD_SEND_DELAY_MS = 1500;       // wait for a moment of calm after a change before sending it
  let cloudBusy = false;
  let cloudAgain = false;
  let cloudSendTimer = null;
  let cloudApplying = false;              // bringing things down: those saves don't need sending back up

  const cloudOn = () => Boolean(window.PinsCloud && window.PinsCloud.ready && S.me && S.cloud && S.cloud.accountId);
  const localIdFor = serverId => CLOUD_ID_START + serverId;
  const serverIdOf = localId => String(localId).startsWith(CLOUD_ID_START) ? String(localId).slice(CLOUD_ID_START.length) : null;

  function freshCloudMemory(accountId) {
    return { accountId, profileSent: '', postIds: [], commentIds: [], likes: [], following: [], followers: [] };
  }

  // a change was saved: send it soon
  function sendToCloudSoon() {
    if (cloudApplying || !cloudOn()) return;
    clearTimeout(cloudSendTimer);
    cloudSendTimer = setTimeout(syncWithCloud, CLOUD_SEND_DELAY_MS);
  }
  window.PinsCloudSync = { soon: sendToCloudSoon };

  // send your changes up, then bring everyone's down (one at a time: a second call waits its turn)
  async function syncWithCloud() {
    if (!cloudOn()) return;
    if (cloudBusy) {
      cloudAgain = true;
      return;
    }
    cloudBusy = true;
    try {
      await sendChangesToCloud();
      const everything = await window.PinsCloud.loadEverything();
      if (everything) bringDownFromCloud(everything);
      await sendWaitingMessages();
      const messages = await window.PinsCloud.loadMessages();
      if (messages && bringDownMessages(messages)) messagesChanged();
      window.PinsCloud.listenForMessages(row => {
        const arrived = bringDownMessages({ me: S.cloud.accountId, messages: [row] });
        if (arrived) messagesChanged(row);
      });
    } catch (problem) {
      console.warn('Pins cloud:', problem.message || problem); // offline or a hiccup: it tries again next time
    }
    cloudBusy = false;
    if (cloudAgain) {
      cloudAgain = false;
      sendToCloudSoon();
    }
  }

  /* ---------- direct messages on the server (cloud.js; tools/server-messages.sql) ----------
     Messages with real people are kept on the server, so they're on every phone you sign in on,
     and they arrive the moment they're sent. (Until the server's messages setup has been run,
     they stay on this phone, as before.) Sample people still answer by themselves. */
  let sendingMessages = false;

  // messages you wrote that the server doesn't have yet (sent offline, or a moment ago)
  async function sendWaitingMessages() {
    if (!cloudOn() || sendingMessages || window.PinsCloud.messagesReady() === false) return;
    sendingMessages = true;
    try {
      for (const [personId, thread] of Object.entries(S.dms)) {
        const theirServerId = serverIdOf(personId);
        if (!theirServerId || isBlocked(personId)) continue;
        for (const message of thread) {
          if (message.from !== 'me' || message.cloudId || message.couldNotSend) continue;
          try {
            const sent = await window.PinsCloud.sendMessage(theirServerId, message.text);
            if (!sent) break; // the server isn't set up for messages yet
            message.cloudId = sent.id;
            keepCloudProgress();
          } catch (problem) {
            // refused (like when they've blocked you): it isn't tried again
            message.couldNotSend = true;
            keepCloudProgress();
          }
        }
      }
    } finally {
      sendingMessages = false;
    }
  }

  // puts the server's messages into the chats here; true when something new came in
  function bringDownMessages(answer) {
    if (!answer || !answer.messages) return false;
    const mine = answer.me;
    let somethingNew = false;
    for (const row of answer.messages) {
      const fromMe = row.from_id === mine;
      const personId = localIdFor(fromMe ? row.to_id : row.from_id);
      if (isBlocked(personId)) continue;
      const thread = S.dms[personId] = S.dms[personId] || [];
      if (thread.some(message => message.cloudId === row.id)) continue;
      const sentAt = Date.parse(row.created_at) || Date.now();
      // one you sent from this phone, now with its server id
      const sameOneFromHere = fromMe && thread.find(message =>
        message.from === 'me' && !message.cloudId && message.text === row.body && Math.abs(message.ts - sentAt) < 5 * 60 * 1000);
      if (sameOneFromHere) {
        sameOneFromHere.cloudId = row.id;
        continue;
      }
      thread.push({ from: fromMe ? 'me' : personId, text: row.body, ts: sentAt, cloudId: row.id });
      somethingNew = true;
      // read on another phone: it counts as read here too
      if (!fromMe && row.read_at) {
        S.dmRead[personId] = Math.max(S.dmRead[personId] || 0, Date.parse(row.read_at) || 0);
      }
    }
    for (const thread of Object.values(S.dms)) {
      thread.sort((first, second) => first.ts - second.ts);
    }
    return somethingNew;
  }

  // new messages came in: saved, the red dot updated, and the chat or the list drawn again
  function messagesChanged(newOne) {
    keepCloudProgress();
    dmBadge();
    if (exMode === 'dm' && !exEl.hidden) {
      renderDM(true);
      return;
    }
    if (newOne && newOne.from_id !== S.cloud.accountId) {
      const sender = U(localIdFor(newOne.from_id));
      toast(`${sender ? '@' + sender.handle : 'New message'}: ${newOne.body}`);
    }
  }

  function markChatReadOnServer(personId) {
    const theirServerId = serverIdOf(personId);
    if (!theirServerId || !cloudOn()) return;
    window.PinsCloud.markMessagesRead(theirServerId).catch(() => {});
  }

  /* ---------- sending your changes up ---------- */

  function profileForCloud() {
    const me = S.me;
    return {
      handle: me.handle,
      name: me.name,
      bio: me.bio,
      color: me.color,
      photo: me.photo || null,
      cover: me.cover || null,
      links: me.links || {},
      home: me.home || null,
      extra: { coverColors: me.coverColors || null, gender: me.gender || null }
    };
  }

  // a photo that's still being read back from this phone's storage isn't ready to send yet
  const photoStillLoading = photo => String(photo).startsWith(PHOTO_LABEL);

  // saves what has been sent so far (without sending it again)
  function keepCloudProgress() {
    cloudApplying = true;
    save();
    cloudApplying = false;
  }

  // each part is sent on its own: a problem with one doesn't hold up the others
  async function sendChangesToCloud() {
    const steps = [
      ['profile', sendProfileToCloud],
      ['posts', sendPostsToCloud],
      ['comments', sendCommentsToCloud],
      ['likes', sendLikesToCloud],
      ['friends', sendFriendsToCloud]
    ];
    for (const [name, step] of steps) {
      try {
        await step(S.cloud, window.PinsCloud);
      } catch (problem) {
        console.warn(`Pins cloud (${name}):`, problem.message || problem);
      }
    }
  }

  async function sendProfileToCloud(cloud, Cloud) {
    const profile = profileForCloud();
    const profileNow = JSON.stringify(profile);
    const photosReady = !photoStillLoading(profile.photo || '') && !photoStillLoading(profile.cover || '');
    if (profileNow === cloud.profileSent || !photosReady) return;
    const links = await Cloud.saveProfile(profile);
    // keep the server's links instead of the big photos, so they aren't sent again
    if (links.photo) S.me.photo = links.photo;
    if (links.cover) S.me.cover = links.cover;
    cloud.profileSent = JSON.stringify(profileForCloud());
    keepCloudProgress();
  }

  // your posts: new ones up (photos first), deleted ones off the server
  async function sendPostsToCloud(cloud, Cloud) {
    const myPosts = S.posts.filter(post => post.userId === 'me');
    for (const post of myPosts) {
      if (post.cloudId || post.photos.some(photoStillLoading)) continue;
      const sent = await Cloud.addPost(post);
      post.cloudId = sent.id;
      post.photos = sent.photos;
      cloud.postIds.push(sent.id);
      keepCloudProgress();
    }
    const myPostIdsNow = new Set(myPosts.map(post => post.cloudId).filter(Boolean));
    for (const serverId of cloud.postIds.slice()) {
      if (myPostIdsNow.has(serverId)) continue;
      await Cloud.deletePost(serverId);
      cloud.postIds = cloud.postIds.filter(id => id !== serverId);
      keepCloudProgress();
    }
  }

  // comments: yours up; deleted ones (yours, or anyone's on your posts) off the server
  async function sendCommentsToCloud(cloud, Cloud) {
    const myCommentIdsNow = new Set();
    for (const post of S.posts) {
      if (!post.cloudId) continue;
      for (const comment of S.comments[post.id] || []) {
        if (comment.userId !== 'me') continue;
        if (!comment.cloudId) {
          comment.cloudId = await Cloud.addComment(post.cloudId, comment.text);
          cloud.commentIds.push(comment.cloudId);
          keepCloudProgress();
        }
        myCommentIdsNow.add(comment.cloudId);
      }
    }
    for (const serverId of cloud.commentIds.slice()) {
      if (myCommentIdsNow.has(serverId)) continue;
      await Cloud.deleteComment(serverId);
      cloud.commentIds = cloud.commentIds.filter(id => id !== serverId);
      keepCloudProgress();
    }
    cloud.deletedSent = cloud.deletedSent || [];
    for (const localId of Object.keys(S.deletedComments || {})) {
      const serverId = serverIdOf(localId);
      if (!serverId || cloud.deletedSent.includes(serverId)) continue;
      await Cloud.deleteComment(serverId);
      cloud.deletedSent.push(serverId);
      keepCloudProgress();
    }
  }

  async function sendLikesToCloud(cloud, Cloud) {
    const likedNow = S.posts.filter(post => post.cloudId && S.likes[post.id]).map(post => post.cloudId);
    for (const serverId of likedNow) {
      if (cloud.likes.includes(serverId)) continue;
      await Cloud.like(serverId);
      cloud.likes.push(serverId);
    }
    for (const serverId of cloud.likes.slice()) {
      const stillOnScreen = S.posts.some(post => post.cloudId === serverId);
      if (likedNow.includes(serverId) || !stillOnScreen) continue;
      await Cloud.unlike(serverId);
      cloud.likes = cloud.likes.filter(id => id !== serverId);
    }
    keepCloudProgress();
  }

  // friends: you follow your friends and the people you've asked; unfriending and declining
  // take away both follows
  async function sendFriendsToCloud(cloud, Cloud) {
    const wantToFollow = S.friends.concat(S.outgoing).map(serverIdOf).filter(Boolean);
    for (const serverId of wantToFollow) {
      if (cloud.following.includes(serverId)) continue;
      await Cloud.follow(serverId);
      cloud.following.push(serverId);
    }
    for (const serverId of cloud.following.slice()) {
      if (wantToFollow.includes(serverId)) continue;
      await Cloud.unfollow(serverId, true);
      cloud.following = cloud.following.filter(id => id !== serverId);
      cloud.followers = cloud.followers.filter(id => id !== serverId);
    }
    const stillAsking = S.incoming.concat(S.friends).map(serverIdOf).filter(Boolean);
    for (const serverId of cloud.followers.slice()) {
      if (stillAsking.includes(serverId)) continue;
      await Cloud.unfollow(serverId, true); // their request was declined
      cloud.followers = cloud.followers.filter(id => id !== serverId);
    }
    keepCloudProgress();
  }

  /* ---------- bringing everyone's down ---------- */

  function userFromCloud(row) {
    const extra = row.extra || {};
    return {
      id: localIdFor(row.id),
      cloud: true,
      name: row.name || row.handle,
      handle: row.handle,
      bio: row.bio || '',
      color: row.color || '#ff3347',
      photo: row.photo_url || undefined,
      cover: row.cover_url || undefined,
      coverColors: extra.coverColors || undefined,
      links: row.links || {},
      live: false
    };
  }

  function postFromCloud(row, userId, likeRows, myAccountId) {
    const likesFromOthers = likeRows.filter(like => like.post_id === row.id && like.user_id !== myAccountId).length;
    return {
      id: userId === 'me' ? localIdFor(row.id) : localIdFor(row.id),
      cloudId: row.id,
      userId,
      place: row.place,
      lat: row.lat,
      lng: row.lng,
      caption: row.caption || '',
      photos: row.photos || [],
      music: row.music || undefined,
      dye: row.dye || undefined,
      cloudLikes: likesFromOthers,
      ts: Date.parse(row.created_at)
    };
  }

  function bringDownFromCloud(everything) {
    const cloud = S.cloud;
    const mine = everything.me;
    const before = JSON.stringify([S.users.length, S.posts.length, S.friends, S.incoming, S.outgoing, S.comments, S.likes]);

    // people
    for (const row of everything.profiles) {
      if (row.id === mine) continue;
      const person = userFromCloud(row);
      const index = S.users.findIndex(user => user.id === person.id);
      if (index >= 0) S.users[index] = { ...S.users[index], ...person };
      else S.users.push(person);
    }

    // friends and requests: following each other = friends; only you = asked; only them = asking you
    const iFollow = new Set(everything.follows.filter(f => f.follower_id === mine).map(f => f.followee_id));
    const followMe = new Set(everything.follows.filter(f => f.followee_id === mine).map(f => f.follower_id));
    cloud.following = [...iFollow];
    cloud.followers = [...followMe];
    const notCloud = id => !String(id).startsWith(CLOUD_ID_START);
    S.friends = S.friends.filter(notCloud);
    S.outgoing = S.outgoing.filter(notCloud);
    S.incoming = S.incoming.filter(notCloud);
    for (const serverId of new Set([...iFollow, ...followMe])) {
      const localId = localIdFor(serverId);
      if (iFollow.has(serverId) && followMe.has(serverId)) S.friends.push(localId);
      else if (iFollow.has(serverId)) S.outgoing.push(localId);
      else S.incoming.push(localId);
    }

    // posts: everyone else's replace what was there; yours from another phone get added
    const postsOnServer = new Set(everything.posts.map(row => row.id));
    S.posts = S.posts.filter(post => !(post.cloudId && post.userId !== 'me' && !postsOnServer.has(post.cloudId)));
    for (const row of everything.posts) {
      const isMine = row.user_id === mine;
      const userId = isMine ? 'me' : localIdFor(row.user_id);
      const fresh = postFromCloud(row, userId, everything.likes, mine);
      const index = S.posts.findIndex(post => post.cloudId === row.id);
      if (index >= 0) {
        const kept = S.posts[index];
        S.posts[index] = { ...kept, ...fresh, id: kept.id }; // same local id, so open windows keep working
      } else {
        S.posts.push(fresh);
        if (isMine && !cloud.postIds.includes(row.id)) cloud.postIds.push(row.id);
      }
    }

    // likes: yours, as the server has them
    cloud.likes = everything.likes.filter(like => like.user_id === mine).map(like => like.post_id);
    // for Notifications: other people's likes on your posts, and when each person followed you
    const myPostsOnServer = new Set(everything.posts.filter(row => row.user_id === mine).map(row => row.id));
    cloud.likesOnMine = everything.likes
      .filter(like => like.user_id !== mine && myPostsOnServer.has(like.post_id))
      .map(like => ({ post: like.post_id, by: like.user_id, ts: Date.parse(like.created_at) || 0 }));
    cloud.followedAt = {};
    for (const row of everything.follows) {
      if (row.followee_id === mine) cloud.followedAt[row.follower_id] = Date.parse(row.created_at) || 0;
    }
    for (const post of S.posts) {
      if (!post.cloudId) continue;
      const likedThere = cloud.likes.includes(post.cloudId);
      if (likedThere && !S.likes[post.id]) S.likes[post.id] = Date.now();
      if (!likedThere && S.likes[post.id]) delete S.likes[post.id];
    }

    // comments: everyone's on the posts you can see (yours from another phone too)
    const localIdOfPost = {};
    for (const post of S.posts) if (post.cloudId) localIdOfPost[post.cloudId] = post.id;
    const commentsByPost = {};
    for (const row of everything.comments) {
      const postId = localIdOfPost[row.post_id];
      if (!postId) continue;
      (commentsByPost[postId] = commentsByPost[postId] || []).push(row);
    }
    for (const postId of Object.values(localIdOfPost)) {
      const rows = commentsByPost[postId] || [];
      const onServer = new Set(rows.map(row => row.id));
      // keep your own comments that haven't been sent yet; drop ones deleted on the server
      const kept = (S.comments[postId] || []).filter(comment => !comment.cloudId || onServer.has(comment.cloudId));
      for (const row of rows) {
        if (kept.some(comment => comment.cloudId === row.id)) continue;
        const isMine = row.user_id === mine;
        kept.push({
          id: localIdFor(row.id),
          cloudId: row.id,
          userId: isMine ? 'me' : localIdFor(row.user_id),
          text: row.body,
          ts: Date.parse(row.created_at)
        });
        if (isMine && !cloud.commentIds.includes(row.id)) cloud.commentIds.push(row.id);
      }
      if (kept.length) S.comments[postId] = kept;
      else delete S.comments[postId];
    }

    const after = JSON.stringify([S.users.length, S.posts.length, S.friends, S.incoming, S.outgoing, S.comments, S.likes]);
    cloudApplying = true;
    if (before !== after) refresh();
    else save();
    cloudApplying = false;
  }

  // an account from before Pins had a server: ask once per visit to save it online
  setTimeout(() => {
    const onlyOnThisPhone = S.me && !S.cloud && window.PinsCloud && window.PinsCloud.ready && !window.PinsCloud.openedFromResetLink;
    const nothingElseOpen = !view;
    if (onlyOnThisPhone && nothingElseOpen) openSheet('connect');
  }, 2500);

  // when you open Pins, and once a minute after that (and whenever you come back to it)
  setTimeout(syncWithCloud, 1200);
  setInterval(syncWithCloud, CLOUD_CHECK_EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncWithCloud();
  });

  /* ---------- making an account and signing in ---------- */

  // a new account on the server (the email and password boxes on the welcome form)
  async function createCloudAccount(form) {
    if (!window.PinsCloud || !window.PinsCloud.ready) {
      toast("Couldn't reach Pins. Check your internet and try again.");
      return false;
    }
    const email = String(new FormData(form).get('email') || '').trim();
    const password = String(new FormData(form).get('password') || '');
    const button = form.querySelector('.btn.big');
    const buttonWords = button ? button.innerHTML : '';
    if (button) {
      button.disabled = true;
      button.textContent = 'Making your account…';
    }
    try {
      const accountId = await window.PinsCloud.signUp(email, password, profileForCloud());
      S.cloud = freshCloudMemory(accountId);
      keepCloudProgress(); // remembered right away: this phone is connected to that account
      return true;
    } catch (problem) {
      toast(problem.message);
      if (button) {
        button.disabled = false;
        button.innerHTML = buttonWords;
      }
      return false;
    }
  }

  // signing in with your email and password: your account comes down from the server
  async function signInToCloud(form) {
    const email = String(new FormData(form).get('email') || '').trim();
    const password = String(new FormData(form).get('password') || '');
    const button = form.querySelector('.btn.big');
    if (button) {
      button.disabled = true;
      button.textContent = 'Signing in…';
    }
    try {
      await window.PinsCloud.signIn(email, password);
      await bringAccountDownAndReload();
    } catch (problem) {
      toast(problem.message);
      if (button) {
        button.disabled = false;
        button.textContent = 'Sign in';
      }
    }
  }

  // signed in on the server: this phone starts fresh with your account in it
  async function bringAccountDownAndReload() {
    const everything = await window.PinsCloud.loadEverything();
    const myRow = everything.profiles.find(row => row.id === everything.me);
    if (!myRow) throw new Error("That account doesn't have a profile yet.");
    // a fresh start on this phone, with your account in it
    const fresh = seed();
    addDemo2(fresh);
    const extra = myRow.extra || {};
    fresh.me = {
      id: 'me',
      live: false,
      name: myRow.name,
      handle: myRow.handle,
      bio: myRow.bio || '',
      color: myRow.color || '#ff3347',
      photo: myRow.photo_url || undefined,
      cover: myRow.cover_url || undefined,
      coverColors: extra.coverColors || undefined,
      gender: extra.gender || undefined,
      links: myRow.links || {},
      home: myRow.home_lat != null ? [myRow.home_lat, myRow.home_lng] : undefined
    };
    fresh.friends = [];
    fresh.incoming = [];
    fresh.outgoing = [];
    fresh.cloud = freshCloudMemory(everything.me);
    localStorage.setItem(KEY, JSON.stringify(fresh));
    flashNext(`Welcome back, @${myRow.handle}.`);
    location.replace(location.pathname); // (clears the sign-in link from the address too)
  }

  // "Send the link"
  async function sendResetEmail(form) {
    const email = String(new FormData(form).get('email') || '').trim();
    const button = form.querySelector('.btn.big');
    button.disabled = true;
    button.textContent = 'Sending…';
    try {
      await window.PinsCloud.sendPasswordReset(email);
      form.outerHTML = `<p class="reset-sent"><b>Check your email.</b> If ${esc(email)} has a Pins account, a link to make a new password is on its way. It can take a minute; check spam too.</p>`;
    } catch (problem) {
      toast(problem.message);
      button.disabled = false;
      button.textContent = 'Send the link';
    }
  }

  // "Save my new password"
  async function saveNewPassword(form) {
    const answers = new FormData(form);
    const password = String(answers.get('password') || '');
    const again = String(answers.get('again') || '');
    if (password !== again) {
      toast("Those passwords don't match. Type the same one twice.");
      return;
    }
    const button = form.querySelector('.btn.big');
    button.disabled = true;
    button.textContent = 'Saving…';
    try {
      await window.PinsCloud.setNewPassword(password);
      await bringAccountDownAndReload();
    } catch (problem) {
      toast(problem.message);
      button.disabled = false;
      button.textContent = 'Save my new password';
    }
  }

  // arriving from the email's link: the new password window opens (over anything else)
  if (window.PinsCloud && window.PinsCloud.ready) {
    window.PinsCloud.onPasswordReset(() => openSheet('newpassword'));
  }

  function signOut() {
    stopWatch();
    if (window.PinsCloud && window.PinsCloud.ready) window.PinsCloud.signOut(); // off the server too
    const a = savedAccounts(),
      h = S.me.handle.toLowerCase();
    a[h] = S;
    const saved = textWithPhotosStoredAway(a);
    try {
      localStorage.setItem(ACCTS, saved.text);
    } catch (e) {
      $('.cf') && $('.cf').remove();
      return toast("This device is out of space, so your account couldn't be saved. You're still signed in.");
    }
    try {
      localStorage.removeItem(KEY);
    } catch (e) {}
    flashNext(`Signed out of @${S.me.handle}. Sign in any time from this screen.`);
    // wait for any new photos to finish saving before the page reloads
    saved.photosWritten.then(() => location.reload());
  }

  function signIn(handle) {
    const a = savedAccounts(),
      h = handle.trim().replace(/^@/, '').toLowerCase(),
      st = a[h];
    if (!st) return false;
    delete a[h];
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
      localStorage.setItem(ACCTS, JSON.stringify(a));
    } catch (e) {
      toast("Couldn't sign in: this device is out of space.");
      return true;
    }
    flashNext(`Welcome back, @${st.me.handle}.`);
    try {
      sessionStorage.setItem('pins-expand', '1');
    } catch (e) {}
    location.reload();
    return true;
  }

  function renderPanel() {
    const top = pnStack.at(-1);
    if (!top) return;
    const {
      title,
      html
    } = PANELS[top.v](top.arg);
    $('#pnTitle').innerHTML = title;
    pnBody.innerHTML = html;
    pnBody.scrollTop = 0;
    $('#pnBack').hidden = pnStack.length < 2;
    if (top.v === 'share') $('#qrBox').appendChild(qrCanvas(`${baseUrl()}#@${S.me.handle}`));
  }

  function openPanel(v, arg, from) {
    pnStack = [{
      v,
      arg
    }];
    renderPanel();
    pnEl.hidden = false;
    pnEl.classList.remove('pn-out', 'pn-in');
    const win = pnEl.querySelector('.pn-win'),
      r = from && from.getBoundingClientRect(),
      w = win.getBoundingClientRect();
    if (r && r.width && !calm()) {
      const s = Math.max(.08, r.width / w.width),
        dx = r.left + r.width / 2 - (w.left + w.width / 2),
        dy = r.top + r.height / 2 - (w.top + w.height / 2);
      pnEl.animate([{
        backgroundColor: 'rgba(0,0,0,0)'
      }, {
        backgroundColor: 'rgba(0,0,0,.55)'
      }], {
        duration: 320
      });
      win.animate([{
        transform: `translate(${dx}px,${dy}px) scale(${s})`,
        opacity: .4
      }, {
        transform: 'none',
        opacity: 1
      }], {
        duration: 380,
        easing: 'cubic-bezier(.2,.8,.2,1)'
      });
    } else {
      void pnEl.offsetWidth;
      pnEl.classList.add('pn-in');
    }
  }
  const pushPanel = (v, arg) => {
    pnStack.push({
      v,
      arg
    });
    renderPanel();
  };

  function closePanel(animate) {
    if (pnEl.hidden) return;
    pnStack = [];
    if (!animate || calm()) {
      pnEl.hidden = true;
      return;
    }
    pnEl.classList.remove('pn-in');
    pnEl.classList.add('pn-out');
    setTimeout(() => {
      if (!pnStack.length) {
        pnEl.hidden = true;
        pnEl.classList.remove('pn-out');
      }
    }, 200);
  }
  $('#pnClose').onclick = () => closePanel(true); $('#pnBack').onclick = () => {
    pnStack.pop();
    renderPanel();
  }; pnEl.addEventListener('click', e => {
    if (e.target === pnEl) closePanel(true);
  }); pnBody.addEventListener('click', onAct);

  function blockUser(id) {
    if (!U(id) || id === 'me' || isBlocked(id)) return;
    if (serverIdOf(id) && cloudOn()) window.PinsCloud.block(serverIdOf(id)).catch(() => {});
    S.blocked.push(id);
    S.friends = S.friends.filter(x => x !== id);
    S.incoming = S.incoming.filter(x => x !== id);
    S.outgoing = S.outgoing.filter(x => x !== id);
    if (following === id) following = null;
    closePop();
    toast(`Blocked @${U(id).handle}. You can unblock them in Settings.`);
    refresh();
  }

  /* ---------- reels: a full-screen feed you swipe through forever ---------- */
  const rlEl = $('#reels'), rlFeed = $('#rlFeed');
  let rlPool = [], rlN = 0;

  function reelPool() {
    const ok = p => shown(p) && p.userId !== 'me' && p.photos.length && isPic(p.photos.find(isVid) || p.photos[0]);
    const mix = a => {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const vids = mix(S.posts.filter(p => ok(p) && p.photos.some(isVid))),
      pics = mix(S.posts.filter(p => ok(p) && !p.photos.some(isVid)));
    const out = [];
    while (vids.length || pics.length) {
      out.push(...vids.splice(0, 2));
      out.push(...pics.splice(0, 1));
    }
    return out;
  }

  function reelItem(p, k) {
    const src = p.photos.find(isVid) || p.photos[0],
      vid = isVid(src),
      u = U(p.userId),
      hide = anon(p);
    return `<article class="reel" data-pid="${esc(p.id)}" data-k="${k}">
    <div class="rl-media">${vid ? `<video src="${esc(src)}" loop muted playsinline preload="metadata"></video>` : `<img class="kb" src="${esc(src)}" alt="">`}</div>
    <div class="rl-info">${hide ? `<span class="rl-who">${avatar(null, 34)}<b>Private account</b></span>` : `<button class="rl-who" data-act="open" data-id="${esc(p.userId)}">${avatar(u, 34)}<b>@${esc(u.handle)}</b></button>`}
      ${p.caption ? `<p>${esc(p.caption)}</p>` : ''}
      <button class="rl-place" data-act="rfly" data-lat="${p.lat}" data-lng="${p.lng}">📍 ${esc(p.place)} · ${when(p)}</button></div>
    ${socialBar(p, 'vert')}</article>`;
  }
  const rlObs = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target.querySelector('video');
    e.target.classList.toggle('on', e.isIntersecting);
    if (v) {
      if (e.isIntersecting) {
        v.currentTime = 0;
        v.play().catch(() => {});
      } else v.pause();
    }
    if (e.isIntersecting && +e.target.dataset.k >= rlN - 3) rlMore();
  }), {
    root: rlFeed,
    threshold: 0.6
  });

  function rlMore() {
    let h = '';
    for (let i = 0; i < 6; i++) {
      if (!rlPool.length) rlPool = reelPool();
      if (!rlPool.length) break;
      h += reelItem(rlPool.shift(), rlN++);
    }
    rlFeed.insertAdjacentHTML('beforeend', h);
    rlFeed.querySelectorAll('.reel:not([data-o])').forEach(el => {
      el.dataset.o = 1;
      rlObs.observe(el);
    });
    // keep the page light: drop reels far above you (each one holds a big photo or a video in
    // the phone's memory, and too many made the phone close the app), letting go of their memory
    const MOST_REELS_KEPT = 14;
    const REELS_DROPPED_AT_ONCE = 6;
    const all = rlFeed.querySelectorAll('.reel');
    if (all.length > MOST_REELS_KEPT) {
      let cut = 0;
      for (const el of [...all].slice(0, REELS_DROPPED_AT_ONCE)) {
        cut += el.offsetHeight;
        rlObs.unobserve(el);
        letGoOfTiles(el);
        el.remove();
      }
      rlFeed.scrollTop -= cut;
    }
  }
  /* Reels open as a window showing one reel at a time; swipe up for the next. Tap the reel and it grows to
     full screen, where you keep swiping; swipe left to right there to shrink back to the window, and swipe
     the window left to right to tuck it back into the Reels button. */
  const rwEl = $('#rlWin'), rwGrid = $('#rwGrid');
  let rwPool = [], rwN = 0;
  const rwObs = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target.querySelector('video');
    e.target.classList.toggle('on', e.isIntersecting);
    if (v) {
      if (e.isIntersecting && rlEl.hidden) {
        v.currentTime = 0;
        v.play().catch(() => {});
      } else v.pause();
    }
    if (e.isIntersecting && +e.target.dataset.k >= rwN - 3) rwMore();
  }), {
    root: rwGrid,
    threshold: 0.6
  });

  function rwTile(p, k) {
    const src = p.photos.find(isVid) || p.photos[0],
      u = U(p.userId),
      hide = anon(p);
    return `<button class="rw-tile" data-act="rwopen" data-pid="${esc(p.id)}" data-k="${k}" aria-label="Watch reel at ${esc(p.place)} full screen">${isVid(src) ? `<video src="${esc(src)}" muted loop playsinline preload="metadata"></video>` : smallPhotoHtml(src, 'kb')}<span class="rw-cap"><b>${hide ? 'Private user' : '@' + esc(u.handle)}</b>${p.caption ? `<span>${esc(p.caption)}</span>` : ''}<small>📍 ${esc(p.place)} · ${when(p)}</small></span></button>`;
  }

  function rwMore() {
    let h = '';
    for (let i = 0; i < 6; i++) {
      if (!rwPool.length) rwPool = reelPool();
      if (!rwPool.length) break;
      h += rwTile(rwPool.shift(), rwN++);
    }
    rwGrid.insertAdjacentHTML('beforeend', h);
    rwGrid.querySelectorAll('.rw-tile:not([data-o])').forEach(el => {
      el.dataset.o = 1;
      rwObs.observe(el);
    });
  }

  function rwPlayVisible() {
    const g = rwGrid.getBoundingClientRect();
    rwGrid.querySelectorAll('video').forEach(v => {
      const r = v.getBoundingClientRect();
      if (r.bottom > g.top && r.top < g.bottom) v.play().catch(() => {});
    });
  }
  const rectInset = (r, round) =>
    `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round ${round}px)`;
  const NO_CLIP = 'inset(0px 0px 0px 0px round 0px)', RL_EASE = 'cubic-bezier(.2,.8,.2,1)';

  function openReels() {
    closePop();
    closeExplore();
    closePanel();
    closeSheet();
    rwGrid.innerHTML = '';
    rwPool = reelPool();
    rwN = 0;
    rwMore();
    rwGrid.scrollTop = 0;
    rwEl.hidden = false;
    rwEl.style.transform = '';
    $('#btnReels').classList.add('on');
    // grow out of the Reels button, like the other windows
    const br = $('#btnReels').getBoundingClientRect(),
      er = rwEl.getBoundingClientRect();
    rwEl.style.transformOrigin = `${br.left + br.width / 2 - er.left}px ${br.top + br.height / 2 - er.top}px`;
    rwEl.classList.remove('ex-in', 'ex-out');
    void rwEl.offsetWidth;
    rwEl.classList.add('ex-in');
  }

  function openReelFull(pid, from) { // the tile you tapped opens out to full screen
    const p = postById(pid);
    if (!p) return;
    rwGrid.querySelectorAll('video').forEach(v => v.pause());
    const after = [...rwGrid.querySelectorAll('.rw-tile')].map(t => t.dataset.pid).slice([...rwGrid.querySelectorAll(
      '.rw-tile')].findIndex(t => t.dataset.pid === pid) + 1).map(postById).filter(Boolean);
    letGoOfTiles(rlFeed); // the videos and photos let go of their memory first
    rlFeed.innerHTML = '';
    rlPool = [p, ...after, ...rwPool];
    rlN = 0;
    rlMore();
    rlEl.classList.remove('rl-in', 'rl-out');
    rlEl.style.transform = '';
    rlEl.hidden = false;
    rlFeed.scrollTop = 0;
    if (calm() || !from) return;
    // the full-screen reel starts exactly over the reel in the window, then grows to fill the screen
    const f = reelFlip(from);
    if (!f) return;
    from.style.visibility = 'hidden';
    rlEl.style.transformOrigin = f.origin;
    const a = rlEl.animate([{
      transform: f.transform,
      clipPath: f.clip
    }, {
      transform: 'none',
      clipPath: NO_CLIP
    }], {
      duration: 560,
      easing: FLUID
    });
    const top = rlEl.querySelector('.rl-top'),
      info = rlFeed.querySelector('.rl-info');
    if (top) top.animate([{
      opacity: 0
    }, {
      opacity: 0,
      offset: 0.5
    }, {
      opacity: 1
    }], {
      duration: 560
    });
    if (info) info.animate([{
      opacity: 0.4
    }, {
      opacity: 1
    }], {
      duration: 560
    });
    a.finished.then(() => {
      from.style.visibility = '';
      rlEl.style.transformOrigin = '';
    }, () => {
      from.style.visibility = '';
    });
  }
  // iOS-like ease: quick start, long soft landing
  const FLUID = 'cubic-bezier(.32,.72,0,1)';
  // the transform and clip that make the full-screen reel sit exactly over a reel in the window
  function reelFlip(tile) {
    const media = rlFeed.querySelector('.reel.on .rl-media') || rlFeed.querySelector('.rl-media');
    if (!media || !tile) return null;
    const F = media.getBoundingClientRect(),
      T = tile.getBoundingClientRect();
    if (!F.height || !T.height) return null;
    const s = T.height / F.height,
      fcx = F.left + F.width / 2,
      fcy = F.top + F.height / 2,
      w = T.width / s;
    return {
      origin: `${fcx}px ${fcy}px`,
      transform: `translate(${T.left + T.width / 2 - fcx}px, ${T.top + T.height / 2 - fcy}px) scale(${s})`,
      clip: `inset(${F.top}px ${innerWidth - (fcx + w / 2)}px ${innerHeight - F.bottom}px ${fcx - w / 2}px round ${18 / s}px)`,
    };
  }

  function backToReelWindow() { // full screen shrinks back into the window
    if (rlEl.hidden) return;
    rlFeed.querySelectorAll('video').forEach(v => v.pause());
    const cur = [...rlFeed.querySelectorAll('.reel.on')][0],
      t = cur && rwGrid.querySelector(`.rw-tile[data-pid="${CSS.escape(cur.dataset.pid)}"]`);
    if (t) rwGrid.scrollTop = t.offsetTop - rwGrid.offsetTop;
    const done = () => {
      rlEl.hidden = true;
      letGoOfTiles(rlFeed); // the videos and photos let go of their memory first
      rlFeed.innerHTML = '';
      rlEl.style.transform = '';
      rlEl.style.transformOrigin = '';
      rlEl.getAnimations().forEach(a => a.cancel());
      if (t) t.style.visibility = '';
      rwPlayVisible();
    };
    if (calm() || rwEl.hidden) return done();
    // shrink from wherever your finger let go straight back into that reel's spot in the window
    const from = rlEl.style.transform || 'none';
    rlEl.style.transform = '';
    const f = t && reelFlip(t);
    if (f) {
      t.style.visibility = 'hidden';
      rlEl.style.transformOrigin = f.origin;
      rlEl.animate([{
        transform: from,
        clipPath: NO_CLIP
      }, {
        transform: f.transform,
        clipPath: f.clip
      }], {
        duration: 480,
        easing: FLUID,
        fill: 'forwards'
      }).finished.then(done, done);
      const top = rlEl.querySelector('.rl-top');
      if (top) top.animate([{
        opacity: 1
      }, {
        opacity: 0
      }], {
        duration: 200,
        fill: 'forwards'
      });
      return;
    }
    rlEl.animate([{
      transform: from,
      clipPath: NO_CLIP,
      opacity: 1
    }, {
      transform: 'none',
      clipPath: rectInset(rwEl.getBoundingClientRect(), 24),
      opacity: 0
    }], {
      duration: 420,
      easing: FLUID,
      fill: 'forwards'
    }).finished.then(done, done);
  }

  function closeReels(dx, dy = 0) { // closes everything: the window and, if open, full screen
    if (rwEl.hidden && rlEl.hidden) return;
    $('#btnReels').classList.remove('on');
    rlFeed.querySelectorAll('video').forEach(v => v.pause());
    rwGrid.querySelectorAll('video').forEach(v => v.pause());
    rlEl.hidden = true;
    letGoOfTiles(rlFeed); // the videos and photos let go of their memory first
    rlFeed.innerHTML = '';
    rlEl.style.transform = '';
    if (rwEl.hidden) return;
    const fin = () => {
      rwEl.hidden = true;
      rwGrid.innerHTML = '';
      rwEl.classList.remove('ex-out');
      rwEl.style.transform = '';
      rwEl.style.opacity = '';
      rwEl.getAnimations().forEach(a => a.cancel());
    };
    if (calm()) return fin();
    if (typeof dx === 'number') { // swiped: shrink from where you let go back into the Reels button
      const from = rwEl.style.transform || 'none',
        fromO = +(rwEl.style.opacity || 1);
      rwEl.style.transform = '';
      rwEl.style.opacity = ''; // measure where the window sits without the drag
      const br = $('#btnReels').getBoundingClientRect(),
        er = rwEl.getBoundingClientRect();
      const tx = br.left + br.width / 2 - (er.left + er.width / 2) + dx,
        ty = br.top + br.height / 2 - (er.top + er.height / 2) + dy;
      rwEl.style.transformOrigin = '50% 50%';
      rwEl.animate([{
        transform: from,
        opacity: fromO
      }, {
        transform: `translate(${tx}px,${ty}px) scale(.08)`,
        opacity: 0
      }], {
        duration: 460,
        easing: FLUID,
        fill: 'forwards'
      }).finished.then(fin, fin);
      return;
    }
    rwEl.classList.remove('ex-in');
    rwEl.classList.add('ex-out');
    setTimeout(fin, 260);
  }
  // swipe any way except straight up or down (that's scrolling): the element follows your finger;
  // far enough and it goes, otherwise it springs back
  const SWIPE_STARTS_AFTER = 20; // pixels the finger moves before a swipe starts (was 14: too touchy)

  // true when the finger started on a row that scrolls sideways (like the faces at the top of
  // Messages), so swiping there scrolls the row instead of moving the whole page
  function insideSidewaysScroller(target, stopAt) {
    let node = target;
    while (node && node !== stopAt && node.nodeType === 1) {
      const sideways = getComputedStyle(node).overflowX;
      const canScroll = sideways === 'auto' || sideways === 'scroll';
      if (canScroll && node.scrollWidth > node.clientWidth + 1) return true;
      node = node.parentElement;
    }
    return false;
  }

  function sideSwipe(el, move, go, back, when) {
    let st = null;
    el.addEventListener('pointerdown', e => {
      if ((when && !when()) || e.target.closest('input, textarea, .pins-map')) {
        st = null;
        return;
      }
      if (insideSidewaysScroller(e.target, el)) {
        st = null;
        return;
      }
      st = {
        x: e.clientX,
        y: e.clientY,
        dx: 0,
        dy: 0,
        on: false
      };
    });
    el.addEventListener('pointermove', e => {
      if (!st) return;
      const dx = e.clientX - st.x,
        dy = e.clientY - st.y;
      if (!st.on) {
        if (Math.hypot(dx, dy) < SWIPE_STARTS_AFTER) return;
        if (Math.abs(dx) < Math.abs(dy) * 0.6) {
          st = null;
          return;
        } // up or down: leave it to scrolling
        st.on = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch (err) {}
      }
      const now = performance.now(),
        dt = Math.max(1, now - (st.t || now - 16));
      st.vx = (dx - st.dx) / dt;
      st.vy = (dy - st.dy) / dt;
      st.t = now; // speed, px per ms
      st.dx = dx;
      st.dy = dy;
      move(dx, dy);
    });
    el.addEventListener('pointerup', () => {
      if (st && st.on) {
        const far = Math.hypot(st.dx, st.dy) > 80,
          flick = Math.hypot(st.vx || 0, st.vy || 0) > 0.45 && Math.hypot(st.dx, st.dy) > 24;
        (far || flick ? go : back)(st.dx, st.dy);
      }
      st = null;
    });
    el.addEventListener('pointercancel', () => {
      if (st && st.on) back(st.dx, st.dy);
      st = null;
    });
  }
  const springBack = (el, backdrop) => {
    const from = el.style.transform,
      o = el.style.opacity || '1';
    el.style.transform = '';
    el.style.opacity = '';
    el.animate([{
      transform: from,
      opacity: o
    }, {
      transform: 'none',
      opacity: 1
    }], {
      duration: 320,
      easing: FLUID
    });
    if (backdrop) {
      const bo = backdrop.style.opacity || '1';
      backdrop.style.opacity = '';
      backdrop.animate([{
        opacity: bo
      }, {
        opacity: 1
      }], {
        duration: 320,
        easing: FLUID
      });
    }
  };
  // one swipe from full screen closes Reels all the way, straight into the Reels button
  function closeReelsNow() {
    $('#btnReels').classList.remove('on');
    rlFeed.querySelectorAll('video').forEach(v => v.pause());
    rwGrid.querySelectorAll('video').forEach(v => v.pause());
    rlEl.hidden = true;
    letGoOfTiles(rlFeed); // the videos and photos let go of their memory first
    rlFeed.innerHTML = '';
    rlEl.style.transform = '';
    rlEl.style.transformOrigin = '';
    rwEl.hidden = true;
    rwGrid.innerHTML = '';
    rwEl.classList.remove('ex-in', 'ex-out');
    rwEl.style.transform = '';
    rwEl.style.opacity = '';
    rwEl.getAnimations().forEach(a => a.cancel());
  }
  sideSwipe(rlFeed, (dx, dy) => {
      const k = Math.min(1, Math.hypot(dx, dy) / innerWidth);
      rlEl.style.transformOrigin = '50% 50%';
      rlEl.style.transform = `translate(${dx}px, ${dy}px) scale(${(1 - k * 0.35).toFixed(3)})`;
    },
    () => backToReelWindow(), () => springBack(rlEl)
    ); // one step: full screen shrinks into the window; swipe the window to close it
  sideSwipe(rwEl, (dx, dy) => {
      const k = Math.min(1, Math.hypot(dx, dy) / innerWidth);
      rwEl.style.transform = `translate(${dx}px, ${dy}px) scale(${(1 - k * 0.2).toFixed(3)})`;
      rwEl.style.opacity = (1 - Math.min(0.6, k)).toFixed(3);
    },
    (dx, dy) => closeReels(dx, dy), () => springBack(rwEl)); rlFeed.addEventListener('click', onAct); rwGrid
  .addEventListener('click', onAct); $('#rlClose').onclick = () => backToReelWindow(); $('#rwClose').onclick = () =>
  tuckReels();
  // double-tap a reel or a post to like it
  let lastTap = 0;

  // turns post sound off or on (the mute button, the song's name, or a tap on the photo)
  function togglePostSound(pid) {
    musicMuted = !musicMuted;
    if (musicMuted) {
      fadeSongOut();
    } else {
      syncPostMusic(pid);
    }
    document.querySelectorAll('.vp-music').forEach(button => {
      button.classList.toggle('muted', musicMuted);
      button.querySelector('.vp-sound').innerHTML = musicMuted ? SOUND_OFF_ICON : SOUND_ON_ICON;
    });
    // the round buttons on the photos cross-fade to the other icon
    document.querySelectorAll('.media-mute').forEach(button => {
      button.classList.toggle('muted', musicMuted);
      button.setAttribute('aria-label', `Turn the sound ${musicMuted ? 'on' : 'off'}`);
    });
  }

  /* One tap on the photo of a post with a song: the sound goes off (or back on), like Instagram,
     and a speaker pops up in the middle of the photo for a moment to show which.
     It waits a moment first, because a second tap means "like" instead (see dblLike). */
  const TAP_OR_DOUBLE_TAP_MS = 320;
  let tapMuteTimer = null;
  function muteSoonFromTap(media) {
    clearTimeout(tapMuteTimer);
    const post = media.closest('.vpost');
    const pid = post && post.id.slice(3);
    const hasASong = pid && postById(pid) && postById(pid).music;
    if (!hasASong) return;
    tapMuteTimer = setTimeout(() => {
      tapMuteTimer = null;
      togglePostSound(pid);
      flashSoundIcon(media);
    }, TAP_OR_DOUBLE_TAP_MS);
  }

  // the speaker that pops up in the middle of the photo, then fades
  function flashSoundIcon(media) {
    const flash = document.createElement('span');
    flash.className = 'sound-flash';
    flash.innerHTML = musicMuted ? SOUND_OFF_ICON : SOUND_ON_ICON;
    media.appendChild(flash);
    flash.addEventListener('animationend', () => flash.remove());
  }

  function dblLike(e) {
    const m = e.target.closest('.rl-media, .vp-media');
    if (!m || e.target.closest('button')) return;
    const now = Date.now();
    if (now - lastTap > TAP_OR_DOUBLE_TAP_MS) {
      lastTap = now;
      if (m.classList.contains('vp-media')) muteSoonFromTap(m); // one tap: sound off or on
      return;
    }
    lastTap = 0;
    clearTimeout(tapMuteTimer); // it was a double tap: a like, not a mute
    const pid = m.closest('[data-pid]')?.dataset.pid || m.closest('.vpost')?.id.slice(3);
    if (!pid) return;
    toggleLike(pid, true);
    heartBurst(m);
  }
  rlFeed.addEventListener('click', dblLike); viewerBody.addEventListener('click', dblLike);

  /* ---------- sheet (trending, places, requests, pin in, profile setup) ---------- */
  /* ---------- profile photo: pick, position, zoom ---------- */
  const CROP = 200, AV_OUT = 2048; // preview size, and saved size in pixels (sharp even when someone zooms in on it)
  let av = {
    img: null,
    removed: false,
    changed: false,
    zoom: 1,
    x: 0,
    y: 0
  };

  function resetAvatarEditor() {
    av = {
      img: null,
      removed: false,
      changed: false,
      zoom: 1,
      x: 0,
      y: 0
    };
  }
  const avScale = () => CROP / Math.min(av.img.naturalWidth, av.img.naturalHeight) * av.zoom;

  function clampCrop() {
    const s = avScale(),
      w = av.img.naturalWidth * s,
      h = av.img.naturalHeight * s;
    av.x = Math.min(0, Math.max(CROP - w, av.x));
    av.y = Math.min(0, Math.max(CROP - h, av.y));
  }

  function readAvatar(file) {
    if (!file.type.startsWith('image/')) return toast('That file isn\'t a photo. Pick a JPEG, PNG or similar image.');
    const url = URL.createObjectURL(file);
    sharpWorkingCopy(url).then(source => {
      URL.revokeObjectURL(url);
      openAvatarEditor(source, null);
    }).catch(() => {
      URL.revokeObjectURL(url);
      toast("Couldn't open that photo. Try a JPEG or PNG.");
    });
  }

  function loadAvatar(src, isNew, done) {
    const img = new Image();
    img.onload = () => {
      if (done) { // shrink big phone photos to a working copy, then release the file
        const m = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)),
          c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * m);
        c.height = Math.round(img.naturalHeight * m);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        done();
        return loadAvatar(c.toDataURL('image/jpeg', 0.92), isNew);
      }
      av = {
        img,
        removed: false,
        changed: isNew,
        zoom: 1,
        x: 0,
        y: 0
      };
      const s = avScale();
      av.x = (CROP - img.naturalWidth * s) / 2;
      av.y = (CROP - img.naturalHeight * s) / 2;
      drawCrop();
    };
    img.onerror = () => {
      if (done) done();
      toast("Couldn't open that photo. Try a JPEG or PNG.");
    };
    img.src = src;
  }

  function drawCrop() {
    const c = $('#avCrop');
    if (!c) return;
    const rm = $('#avRemove'),
      hint = $('#avHint');
    if (av.img) {
      const s = avScale();
      c.innerHTML =
        `<img src="${esc(av.img.src)}" alt="" draggable="false" style="width:${av.img.naturalWidth * s}px;height:${av.img.naturalHeight * s}px;left:${av.x}px;top:${av.y}px">`;
      c.classList.add('live');
      rm.hidden = false;
      hint.textContent = 'Drag the photo to move it. Pinch with two fingers to zoom.';
    } else {
      const f = $('#profileForm'),
        name = f && f.name.value || (S.me && S.me.name) || '?';
      c.innerHTML = `<span class="av-ph">${SIL}</span>`;
      c.classList.remove('live');
      rm.hidden = true;
      hint.textContent = av.removed ? 'Photo removed. Save to keep this change.' :
        'Pick a photo from your camera roll, files or computer.';
    }
  }

  function moveCrop(dx, dy) {
    av.x += dx;
    av.y += dy;
    clampCrop();
    av.changed = true;
    drawCrop();
  }

  function setZoom(z) {
    if (!av.img) return;
    const s0 = avScale(),
      cx = (CROP / 2 - av.x) / s0,
      cy = (CROP / 2 - av.y) / s0; // keep the middle in place
    av.zoom = z;
    const s1 = avScale();
    av.x = CROP / 2 - cx * s1;
    av.y = CROP / 2 - cy * s1;
    clampCrop();
    av.changed = true;
    drawCrop();
  }

  function cropToDataURL() {
    if (av.finished) return av.finished; // made by "Edit profile picture", already at full quality
    const s = avScale(),
      c = document.createElement('canvas');
    c.width = c.height = AV_OUT;
    c.getContext('2d').drawImage(av.img, -av.x / s, -av.y / s, CROP / s, CROP / s, 0, 0, AV_OUT, AV_OUT);
    return c.toDataURL('image/jpeg', 0.9);
  }


  /* ---------- Edit profile picture ----------
     A full screen editor: your photo glides out of the profile circle into the middle of the screen,
     with the circle over it (the part outside the circle is dimmed). Then:
       - drag it with one finger
       - pinch with two fingers to zoom in or out, and twist them to tilt it
       - or use the Zoom and Tilt sliders, ↻ to turn it a quarter turn, and Reset
     Done saves exactly what's in the circle at 2048 × 2048 pixels (the highest quality Pins keeps).
     The photo you started from, and how you placed it, are kept on this phone, so editing it again
     starts right where you left off, from the full photo (not from the already-cut circle). */
  const EDITOR_SAVED_SIZE = AV_OUT;           // pixels across the saved profile picture
  const EDITOR_WORKING_LONGEST_SIDE = 4096;   // the photo is kept this sharp while you edit
  const EDITOR_WORKING_MOST_PIXELS = 12e6;    // (phones refuse to draw much bigger pictures)
  const EDITOR_SMALLEST_ZOOM = 0.5;           // zoom out until the photo is half the circle
  const EDITOR_BIGGEST_ZOOM = 6;
  const EDITOR_MOST_TILT = 45;                // degrees, each way, on the Tilt slider
  const EDITOR_GLIDE_MS = 380;
  const wantsLessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // a sharp copy of a photo to edit (huge phone photos are brought down to a size phones can draw)
  function sharpWorkingCopy(address) {
    return new Promise((resolve, reject) => {
      const photo = new Image();
      if (/^https?:/.test(address)) photo.crossOrigin = 'anonymous'; // a photo on the server: allowed to be read
      photo.onload = () => {
        const width = photo.naturalWidth;
        const height = photo.naturalHeight;
        const bySide = EDITOR_WORKING_LONGEST_SIDE / Math.max(width, height);
        const byPixels = Math.sqrt(EDITOR_WORKING_MOST_PIXELS / (width * height));
        const shrink = Math.min(1, bySide, byPixels);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * shrink);
        canvas.height = Math.round(height * shrink);
        const drawing = canvas.getContext('2d');
        drawing.imageSmoothingQuality = 'high';
        drawing.drawImage(photo, 0, 0, canvas.width, canvas.height);
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.95));
        } catch (notAllowed) {
          reject(notAllowed); // a photo from a site that won't let it be read
        }
      };
      photo.onerror = reject;
      photo.src = address;
    });
  }

  const avatarEditor = document.createElement('div');
  avatarEditor.className = 'avatar-editor';
  avatarEditor.hidden = true;
  avatarEditor.innerHTML = `
    <div class="ae-top">
      <button type="button" class="ae-text-btn" data-ae="cancel">Cancel</button>
      <b>Edit profile picture</b>
      <button type="button" class="ae-text-btn ae-done" data-ae="done">Done</button>
    </div>
    <div class="ae-stage" aria-label="Your profile picture. Drag to move it, pinch to zoom, twist to tilt.">
      <img class="ae-photo" alt="" draggable="false">
      <span class="ae-ring" aria-hidden="true"></span>
    </div>
    <div class="ae-controls">
      <label class="ae-slider"><span>Zoom</span>
        <input type="range" data-ae-slider="zoom" min="${EDITOR_SMALLEST_ZOOM}" max="${EDITOR_BIGGEST_ZOOM}" step="0.01" value="1"></label>
      <label class="ae-slider"><span>Tilt</span>
        <input type="range" data-ae-slider="tilt" min="-${EDITOR_MOST_TILT}" max="${EDITOR_MOST_TILT}" step="0.5" value="0">
        <b class="ae-tilt-number">0°</b></label>
      <div class="ae-buttons">
        <button type="button" class="btn" data-ae="turn" aria-label="Turn a quarter turn">↻ Turn</button>
        <button type="button" class="btn" data-ae="reset">Reset</button>
      </div>
    </div>`;
  document.body.appendChild(avatarEditor);
  const editorStage = avatarEditor.querySelector('.ae-stage');
  const editorPhoto = avatarEditor.querySelector('.ae-photo');
  const zoomSlider = avatarEditor.querySelector('[data-ae-slider="zoom"]');
  const tiltSlider = avatarEditor.querySelector('[data-ae-slider="tilt"]');
  const tiltNumber = avatarEditor.querySelector('.ae-tilt-number');

  /* how the photo sits: x and y are how far its middle is from the circle's middle (as a share of
     the circle's width, so it's the same on any screen), zoom 1 = it just covers the circle,
     turns = quarter turns, tilt = the extra degrees */
  let editing = null; // { source, photo, zoom, x, y, turns, tilt }
  let editorDrawWaiting = false;

  // the circle's real size (offsetWidth ignores the grow-in glide, which shrinks it for a moment)
  function editorCircleSize() {
    return editorStage.offsetWidth;
  }

  // the photo's size at zoom 1, in screen pixels per photo pixel (just covers the circle)
  function editorBaseScale() {
    const photo = editing.photo;
    return editorCircleSize() / Math.min(photo.naturalWidth, photo.naturalHeight);
  }

  function editorAngle() {
    return editing.turns * 90 + editing.tilt;
  }

  function drawEditorSoon() {
    if (editorDrawWaiting) return;
    editorDrawWaiting = true;
    requestAnimationFrame(() => {
      editorDrawWaiting = false;
      drawEditor();
    });
  }

  function drawEditor() {
    if (!editing) return;
    const size = editorCircleSize();
    const scale = editorBaseScale() * editing.zoom;
    const moveX = editing.x * size;
    const moveY = editing.y * size;
    editorPhoto.style.width = editing.photo.naturalWidth + 'px';
    editorPhoto.style.height = editing.photo.naturalHeight + 'px';
    editorPhoto.style.transform =
      `translate(-50%, -50%) translate(${moveX}px, ${moveY}px) rotate(${editorAngle()}deg) scale(${scale})`;
    zoomSlider.value = editing.zoom;
    tiltSlider.value = editing.tilt;
    tiltNumber.textContent = `${Math.round(editing.tilt)}°`;
  }

  function startingPlacement() {
    return { zoom: 1, x: 0, y: 0, turns: 0, tilt: 0 };
  }

  // placement: where it was left last time (or null to start centered)
  function openAvatarEditor(source, placement) {
    const photo = new Image();
    photo.onload = () => {
      editing = Object.assign({ source, photo }, startingPlacement(), placement || {});
      editorPhoto.src = source;
      avatarEditor.hidden = false;
      avatarEditor.classList.remove('closing');
      // everything behind blurs, just like looking at a profile picture
      document.documentElement.classList.add('picture-open');
      drawEditor();
      glideEditorFromCircle();
    };
    photo.onerror = () => toast("Couldn't open that photo. Try a JPEG or PNG.");
    photo.src = source;
  }

  // the photo grows out of the profile circle into the middle of the screen
  function glideEditorFromCircle() {
    const circle = document.getElementById('avCrop');
    const from = circle && circle.getBoundingClientRect();
    const to = editorStage.getBoundingClientRect();
    avatarEditor.classList.add('opening');
    if (!from || !from.width || wantsLessMotion()) {
      requestAnimationFrame(() => avatarEditor.classList.remove('opening'));
      return;
    }
    const scale = from.width / to.width;
    const moveX = (from.left + from.width / 2) - (to.left + to.width / 2);
    const moveY = (from.top + from.height / 2) - (to.top + to.height / 2);
    editorStage.style.transition = 'none';
    editorStage.style.transform = `translate(${moveX}px, ${moveY}px) scale(${scale})`;
    void editorStage.offsetWidth;
    editorStage.style.transition = `transform ${EDITOR_GLIDE_MS}ms var(--ease)`;
    editorStage.style.transform = '';
    requestAnimationFrame(() => avatarEditor.classList.remove('opening'));
  }

  // and shrinks back into the circle when you're done
  function closeAvatarEditor() {
    const circle = document.getElementById('avCrop');
    const from = editorStage.getBoundingClientRect();
    const to = circle && circle.getBoundingClientRect();
    avatarEditor.classList.add('closing');
    document.documentElement.classList.remove('picture-open');
    if (to && to.width && !wantsLessMotion()) {
      const scale = to.width / from.width;
      const moveX = (to.left + to.width / 2) - (from.left + from.width / 2);
      const moveY = (to.top + to.height / 2) - (from.top + from.height / 2);
      editorStage.style.transition = `transform ${EDITOR_GLIDE_MS}ms var(--ease)`;
      editorStage.style.transform = `translate(${moveX}px, ${moveY}px) scale(${scale})`;
    }
    setTimeout(() => {
      avatarEditor.hidden = true;
      avatarEditor.classList.remove('closing');
      editorStage.style.transition = '';
      editorStage.style.transform = '';
      editing = null;
    }, EDITOR_GLIDE_MS);
  }

  // Done: draws exactly what's in the circle, at full size
  function finishAvatarEdit() {
    const size = editorCircleSize();
    const toSaved = EDITOR_SAVED_SIZE / size; // screen pixels → saved pixels
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = EDITOR_SAVED_SIZE;
    const drawing = canvas.getContext('2d');
    drawing.imageSmoothingQuality = 'high';
    drawing.fillStyle = '#000'; // zoomed out past the edges: black behind it
    drawing.fillRect(0, 0, EDITOR_SAVED_SIZE, EDITOR_SAVED_SIZE);
    // the same steps as the photo on screen: move, turn, then grow
    drawing.translate(EDITOR_SAVED_SIZE / 2 + editing.x * size * toSaved, EDITOR_SAVED_SIZE / 2 + editing.y * size * toSaved);
    drawing.rotate(editorAngle() * Math.PI / 180);
    const scale = editorBaseScale() * editing.zoom * toSaved;
    drawing.scale(scale, scale);
    const photo = editing.photo;
    drawing.drawImage(photo, -photo.naturalWidth / 2, -photo.naturalHeight / 2);
    const finished = canvas.toDataURL('image/jpeg', 0.95);
    const placement = {
      zoom: editing.zoom,
      x: editing.x,
      y: editing.y,
      turns: editing.turns,
      tilt: editing.tilt
    };
    const source = editing.source;
    // the circle on the profile shows the finished picture
    const shown = new Image();
    shown.onload = () => {
      av = {
        img: shown,
        removed: false,
        changed: true,
        zoom: 1,
        x: 0,
        y: 0,
        finished,
        source,
        placement
      };
      drawCrop();
      closeAvatarEditor();
    };
    shown.src = finished;
  }

  // "Edit profile picture" in the photo menu: the photo you're showing now, placed where you left it
  function editCurrentAvatar() {
    if (av.finished) {
      openAvatarEditor(av.source, av.placement);
      return;
    }
    const me = S.me || {};
    const keptSource = me.photoSource && !photoStillLoading(me.photoSource) ? me.photoSource : null;
    if (keptSource) {
      openAvatarEditor(keptSource, me.photoEdit || null);
      return;
    }
    const current = av.img ? cropToDataURL() : me.photo;
    if (!current) return;
    sharpWorkingCopy(current)
      .then(source => openAvatarEditor(source, null))
      .catch(() => toast("Couldn't open your photo to edit. Try choosing it from your library."));
  }

  avatarEditor.addEventListener('click', event => {
    const button = event.target.closest('[data-ae]');
    if (!button || !editing) return;
    const what = button.dataset.ae;
    if (what === 'cancel') closeAvatarEditor();
    if (what === 'done') finishAvatarEdit();
    if (what === 'turn') {
      editing.turns = (editing.turns + 1) % 4;
      drawEditorSoon();
    }
    if (what === 'reset') {
      Object.assign(editing, startingPlacement());
      drawEditorSoon();
    }
  });

  zoomSlider.addEventListener('input', () => {
    if (!editing) return;
    editing.zoom = Number(zoomSlider.value);
    drawEditorSoon();
  });
  tiltSlider.addEventListener('input', () => {
    if (!editing) return;
    editing.tilt = Number(tiltSlider.value);
    drawEditorSoon();
  });

  // fingers on the photo: one drags; two pinch (zoom), twist (tilt) and move it together
  const editorFingers = new Map();
  let editorGesture = null;

  function twoFingerShape() {
    const [first, second] = [...editorFingers.values()];
    return {
      distance: Math.hypot(second.x - first.x, second.y - first.y),
      angle: Math.atan2(second.y - first.y, second.x - first.x) * 180 / Math.PI,
      middleX: (first.x + second.x) / 2,
      middleY: (first.y + second.y) / 2
    };
  }

  function startEditorGesture() {
    const placementNow = { zoom: editing.zoom, tilt: editing.tilt, x: editing.x, y: editing.y };
    if (editorFingers.size >= 2) {
      editorGesture = Object.assign({ fingers: 2, shape: twoFingerShape() }, placementNow);
      return;
    }
    const finger = [...editorFingers.values()][0];
    editorGesture = Object.assign({ fingers: 1, startX: finger.x, startY: finger.y }, placementNow);
  }

  avatarEditor.addEventListener('pointerdown', event => {
    if (!editing || event.target.closest('.ae-top, .ae-controls')) return;
    event.preventDefault();
    try {
      avatarEditor.setPointerCapture(event.pointerId);
    } catch (error) {
      // dragging still works without it
    }
    editorFingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    startEditorGesture();
  });

  avatarEditor.addEventListener('pointermove', event => {
    const finger = editorFingers.get(event.pointerId);
    if (!finger || !editing || !editorGesture) return;
    finger.x = event.clientX;
    finger.y = event.clientY;
    const size = editorCircleSize();
    if (editorGesture.fingers === 2 && editorFingers.size >= 2) {
      const shape = twoFingerShape();
      const startShape = editorGesture.shape;
      const zoom = editorGesture.zoom * shape.distance / startShape.distance;
      editing.zoom = Math.min(EDITOR_BIGGEST_ZOOM, Math.max(EDITOR_SMALLEST_ZOOM, zoom));
      let twisted = shape.angle - startShape.angle;
      if (twisted > 180) twisted -= 360;
      if (twisted < -180) twisted += 360;
      editing.tilt = editorGesture.tilt + twisted;
      editing.x = editorGesture.x + (shape.middleX - startShape.middleX) / size;
      editing.y = editorGesture.y + (shape.middleY - startShape.middleY) / size;
    } else if (editorGesture.fingers === 1) {
      editing.x = editorGesture.x + (finger.x - editorGesture.startX) / size;
      editing.y = editorGesture.y + (finger.y - editorGesture.startY) / size;
    }
    drawEditorSoon();
  });

  function liftEditorFinger(event) {
    if (!editorFingers.has(event.pointerId)) return;
    editorFingers.delete(event.pointerId);
    if (!editing) return;
    // twisting can go past the slider's ends: the extra is kept, and the slider shows the closest it can
    if (editorFingers.size > 0) startEditorGesture();
    else editorGesture = null;
  }
  avatarEditor.addEventListener('pointerup', liftEditorFinger);
  avatarEditor.addEventListener('pointercancel', liftEditorFinger);

  // a mouse wheel or trackpad pinch zooms
  avatarEditor.addEventListener('wheel', event => {
    if (!editing) return;
    event.preventDefault();
    const zoomSpeed = event.ctrlKey ? 0.01 : 0.002;
    const zoom = editing.zoom * (1 - event.deltaY * zoomSpeed);
    editing.zoom = Math.min(EDITOR_BIGGEST_ZOOM, Math.max(EDITOR_SMALLEST_ZOOM, zoom));
    drawEditorSoon();
  }, { passive: false });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && editing) closeAvatarEditor();
  });

  /* ---------- who can join: people who live in Virginia or Florida ----------
     Signing up asks for your ZIP code. The first three digits of a ZIP code say where it is:
     Virginia's start with 201 or 220 to 246, Florida's with 320 to 339, 341, 342, 344, 346, 347 or 349.
     Anyone else can't join until Pins opens to the whole world (early 2027). */
  const ZIP_STARTS_BY_STATE = {
    Virginia: [[201, 201], [220, 246]],
    Florida: [[320, 339], [341, 342], [344, 344], [346, 347], [349, 349]]
  };

  // the state a 5-digit ZIP code is in (Virginia or Florida), or null
  function stateForZip(zip) {
    const isFiveDigits = /^[0-9]{5}$/.test(zip);
    if (!isFiveDigits) {
      return null;
    }
    const firstThree = Number(zip.slice(0, 3));
    for (const [state, ranges] of Object.entries(ZIP_STARTS_BY_STATE)) {
      for (const [lowest, highest] of ranges) {
        if (firstThree >= lowest && firstThree <= highest) {
          return state;
        }
      }
    }
    return null;
  }

  // under the ZIP code box: why it didn't work
  function showZipProblem(zip) {
    const note = $('#zipNote');
    const isFiveDigits = /^[0-9]{5}$/.test(zip);
    const message = isFiveDigits
      ? "Sorry, Pins isn't available in your area yet. It opens to everyone in early 2027."
      : 'Enter your 5-digit ZIP code.';
    if (note) {
      note.textContent = message;
      note.classList.add('zip-problem');
      note.closest('label').querySelector('input').focus();
    } else {
      toast(message);
    }
  }

  /* ---------- checking that you really live where your ZIP code says ----------
     Anyone could type a Virginia or Florida ZIP code, so right after signing up Pins asks the
     device where it is. If that spot isn't in the same state as the ZIP code (or location is off),
     the new account is erased and you're back at the sign-up screen. */
  const NO_LOCATION_MESSAGE =
    "Pins needs your location to finish making your account. Turn location on for this site and try again.";
  const WRONG_PLACE_MESSAGE =
    "The ZIP code you entered doesn't match your location, so your account wasn't made.";

  // rough boxes around each state, only used if the map service can't be reached
  const ROUGH_STATE_BOXES = {
    Virginia: { south: 36.54, north: 39.47, west: -83.68, east: -75.16 },
    Florida: { south: 24.3, north: 31.0, west: -87.64, east: -79.8 }
  };

  // the state a spot is in, by the rough boxes above (or null)
  function roughStateAt(lat, lng) {
    for (const [state, box] of Object.entries(ROUGH_STATE_BOXES)) {
      const insideNorthSouth = lat >= box.south && lat <= box.north;
      const insideEastWest = lng >= box.west && lng <= box.east;
      if (insideNorthSouth && insideEastWest) {
        return state;
      }
    }
    return null;
  }

  // Asks Mapbox which state a spot is in. Calls back with 'Virginia', 'Florida' or null
  // (somewhere else). If Mapbox can't be reached, uses the rough boxes instead.
  function findStateAt(lat, lng, callback) {
    const key = window.PINS_MAPBOX_KEY;
    if (!key) {
      callback(roughStateAt(lat, lng));
      return;
    }
    const address = 'https://api.mapbox.com/geocoding/v5/mapbox.places/' +
      lng + ',' + lat + '.json?types=region&limit=1&access_token=' + encodeURIComponent(key);
    fetch(address)
      .then(response => response.json())
      .then(answer => {
        const region = answer.features && answer.features[0];
        const code = region && region.properties ? region.properties.short_code : '';
        if (code === 'US-VA') {
          callback('Virginia');
        } else if (code === 'US-FL') {
          callback('Florida');
        } else {
          callback(null);
        }
      })
      .catch(() => callback(roughStateAt(lat, lng)));
  }

  // erases the account that was just being made, and goes back to the sign-up screen
  function turnAwayNewAccount(message) {
    try {
      localStorage.removeItem(KEY);
    } catch (e) {}
    flashNext(message);
    location.reload();
  }

  function profileForm(isNew) {
    const u = S.me || {
      name: '',
      handle: '',
      bio: ''
    };
    return `${isNew ? `<div class="hero-pin" aria-hidden="true">${LOGO_SVG}</div><h2 class="hero">Welcome to <span class="hero-brand">Pins</span></h2>
    <p>Whether you're new or native, explore your city like never before. Every place you <em>pin in</em> becomes a post on your map, and only friends you accept can see it.</p>` : '<h2>Edit profile</h2>'}
  <form id="profileForm" class="form">
    ${isNew ? '' : coverPickerHtml(u)}
    <div class="av-edit">
      <div class="av-crop" id="avCrop" tabindex="0" aria-label="Profile photo preview. Drag or use the arrow keys to move it; pinch, or press plus and minus, to zoom.">${hasPhoto(u) ? `<img src="${esc(u.photo)}" alt="">` : `<span class="av-ph">${SIL}</span>`}</div>
      <div class="av-ctrls">
        <span class="av-btns"><button type="button" class="btn primary" data-act="photomenu" data-kind="avatar">${hasPhoto(u) ? 'Change photo' : 'Choose photo'}</button>
        <button type="button" class="btn" data-act="avremove" id="avRemove" ${hasPhoto(u) ? '' : 'hidden'}>Remove</button></span>
        <small class="muted" id="avHint">${hasPhoto(u) ? 'Drag the photo to reposition it.' : 'Pick a photo from your camera roll, files or computer.'}</small>
      </div>
    </div>
    ${isNew ? `<label>Email<input name="email" type="email" required maxlength="120" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="you@example.com"></label>
    <label>Password<input name="password" type="password" required minlength="8" maxlength="72" autocomplete="new-password" placeholder="At least 8 characters"></label>` : ''}
    <label>Name<input name="name" required maxlength="40" value="${esc(nameOf(u))}" autocomplete="name"></label>
    <label>Username<input name="handle" required maxlength="24" pattern="@?[A-Za-z0-9._]+" value="${esc(u.handle)}" autocapitalize="off" spellcheck="false" placeholder="letters, numbers, . and _"></label>
    <label>Bio<textarea name="bio" maxlength="120" rows="2">${esc(u.bio)}</textarea></label>
    ${isNew ? `<label>ZIP code<input name="zip" required inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="postal-code" placeholder="5 digits">
      <small class="muted" id="zipNote"></small></label>` : ''}
    ${isNew ? '' : `<label>Gender<input name="gender" list="genders" maxlength="30" value="${esc(u.gender || '')}" placeholder="Prefer not to say">
      <datalist id="genders"><option value="Woman"><option value="Man"><option value="Non-binary"><option value="Prefer not to say"></datalist><small class="muted">Only you can see this.</small></label>
    <fieldset class="links-f"><legend>Links</legend>${LINKS.map(([k, label]) => `<label class="lk"><span>${label}</span><input name="lk_${k}" maxlength="${k === 'website' ? 120 : 40}" value="${esc((u.links || {})[k] || '')}" placeholder="${k === 'website' ? 'https://…' : 'username'}" autocapitalize="off" spellcheck="false"${k === 'website' ? ' inputmode="url"' : ''}></label>`).join('')}</fieldset>`}
    <button class="btn primary big">${isNew ? 'Create my pin' : 'Save'}</button>
  </form>`;
  }

  // a camera, for the "Add photos" button when pinning in
  const CAMERA_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/>' +
    '<circle cx="12" cy="13" r="3.5"/></svg>';

  // three frames in a row, for the "Burst camera" button
  const BURST_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="7" y="5" width="13" height="14" rx="2.5"/><path d="M4 7.5v9M1.5 9.5v5"/>' +
    '<circle cx="13.5" cy="12" r="3"/></svg>';

  // a picture of a stack of photos, for the cover photo buttons
  const CAMERA_ROLL_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">' +
    '<rect x="3" y="5" width="15" height="14" rx="3"/><path d="M7 3h11a3 3 0 0 1 3 3v10"/>' +
    '<circle cx="8.5" cy="10" r="1.5" fill="currentColor" stroke="none"/><path d="M3 16l4.5-4 4 3.5 2.5-2 4 3.5"/></svg>';

  // the cover photo at the top of Edit profile: tap it to pick a new one from your photos
  let pendingCover;  // a new cover picked but not saved yet ('' means "remove it"); undefined = no change
  function coverPickerHtml(u) {
    pendingCover = undefined;
    const coverPhoto = u.cover ? ` style="background-image:url('${esc(u.cover)}')"` : '';
    return `<button type="button" class="cover-pick${u.cover ? ' has-photo' : ''}" id="coverPreview"${coverPhoto}
      data-act="photomenu" data-kind="cover">
      <span class="cover-pick-btn">${CAMERA_ROLL_ICON}<span id="coverPickText">${u.cover ? 'Change cover photo' : 'Add a cover photo'}</span></span>
    </button>
    <button type="button" class="link cover-remove" data-act="coverremove" id="coverRemove" ${u.cover ? '' : 'hidden'}>Remove cover photo</button>`;
  }

  // shows a picked (or removed) cover in Edit profile; it's saved when you tap Save
  function showPendingCover(photo) {
    pendingCover = photo;
    const preview = $('#coverPreview');
    if (!preview) {
      return;
    }
    preview.style.backgroundImage = photo ? `url('${photo}')` : '';
    preview.classList.toggle('has-photo', Boolean(photo));
    $('#coverPickText').textContent = photo ? 'Change cover photo' : 'Add a cover photo';
    $('#coverRemove').hidden = !photo;
  }

  /* ---------- photo menu: slides up from the bottom when you change your profile photo or cover photo ----------
     Shows your current photo, then: Choose from library, Import from Facebook, Take photo, and
     Remove current photo (in red). At the bottom, a note that profile photos are public. */
  const photoMenu = document.createElement('div');
  photoMenu.className = 'photo-menu';
  photoMenu.hidden = true;
  photoMenu.innerHTML = `
    <div class="photo-menu-panel" role="dialog" aria-modal="true" aria-label="Change photo">
      <div class="photo-menu-current"></div>
      <button type="button" data-photo-choice="editavatar">Edit profile picture</button>
      <button type="button" data-photo-choice="adjust">Adjust cover photo</button>
      <button type="button" data-photo-choice="library">Choose from library</button>
      <button type="button" data-photo-choice="facebook">Import from Facebook</button>
      <button type="button" data-photo-choice="camera">Take photo</button>
      <button type="button" class="photo-menu-remove" data-photo-choice="remove">Remove current photo</button>
      <p class="photo-menu-note"></p>
    </div>
    <input type="file" class="vh" id="photoMenuLibrary" accept="image/*">
    <input type="file" class="vh" id="photoMenuCamera" accept="image/*" capture="user">`;
  document.body.appendChild(photoMenu);
  let photoMenuKind = 'avatar';  // 'avatar' (profile photo) or 'cover' (cover photo)
  let photoMenuCurrentPhoto = '';  // the photo showing at the top of the menu

  function openPhotoMenu(kind) {
    photoMenuKind = kind;
    const isCover = kind === 'cover';
    // what's there now (including a photo picked but not saved yet)
    let currentPhoto = '';
    if (isCover) {
      currentPhoto = pendingCover !== undefined ? pendingCover : (S.me && S.me.cover) || '';
    } else if (av.img) {
      currentPhoto = cropToDataURL();
    } else if (!av.removed && S.me && hasPhoto(S.me)) {
      currentPhoto = S.me.photo;
    }
    const current = photoMenu.querySelector('.photo-menu-current');
    current.className = 'photo-menu-current ' + (isCover ? 'is-cover' : 'is-avatar');
    if (currentPhoto) {
      current.innerHTML = `<img src="${esc(currentPhoto)}" alt="Your current ${isCover ? 'cover' : 'profile'} photo">`;
    } else {
      current.innerHTML = isCover ? '<span>No cover photo yet</span>' : `<span class="av-ph">${SIL}</span>`;
    }
    photoMenu.querySelector('.photo-menu-remove').hidden = !currentPhoto;
    // a cover you already have can be moved and zoomed again
    photoMenu.querySelector('[data-photo-choice="adjust"]').hidden = !(isCover && currentPhoto);
    // a profile picture you already have can be moved, zoomed and tilted again
    photoMenu.querySelector('[data-photo-choice="editavatar"]').hidden = isCover || !currentPhoto;
    photoMenuCurrentPhoto = currentPhoto;
    photoMenu.querySelector('.photo-menu-note').textContent = isCover
      ? 'Your cover photo is public. Anyone can see it, on Pins and anywhere your profile is shared.'
      : 'Your profile photo is public. Anyone can see it, on Pins and anywhere your profile is shared.';
    photoMenu.hidden = false;
    photoMenu.classList.remove('closing');
  }

  function closePhotoMenu() {
    if (photoMenu.hidden) {
      return;
    }
    photoMenu.classList.add('closing');
    setTimeout(() => {
      photoMenu.hidden = true;
      photoMenu.classList.remove('closing');
    }, 220);
  }

  // a photo picked from the library or the camera goes to the profile photo or the cover
  function usePickedPhoto(file) {
    if (photoMenuKind === 'cover') {
      const fileAddress = URL.createObjectURL(file);
      openCoverCropper(fileAddress, () => URL.revokeObjectURL(fileAddress));
    } else {
      readAvatar(file);
    }
  }

  photoMenu.addEventListener('click', event => {
    // tapping the dark space above the menu closes it
    if (event.target === photoMenu) {
      closePhotoMenu();
      return;
    }
    const choiceButton = event.target.closest('[data-photo-choice]');
    if (!choiceButton) {
      return;
    }
    const choice = choiceButton.dataset.photoChoice;
    if (choice === 'adjust') {
      openCoverCropper(photoMenuCurrentPhoto);
    } else if (choice === 'editavatar') {
      editCurrentAvatar();
    } else if (choice === 'library') {
      $('#photoMenuLibrary').click();
    } else if (choice === 'camera') {
      $('#photoMenuCamera').click();
    } else if (choice === 'facebook') {
      toast('Importing from Facebook is coming soon.');
    } else if (choice === 'remove') {
      if (photoMenuKind === 'cover') {
        showPendingCover('');
      } else {
        $('#avRemove').click();
      }
    }
    closePhotoMenu();
  });

  for (const input of photoMenu.querySelectorAll('input[type="file"]')) {
    input.addEventListener('change', () => {
      const file = input.files[0];
      input.value = '';
      if (file) {
        usePickedPhoto(file);
      }
    });
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closePhotoMenu();
    }
  });

  /* ---------- cover photo cropper ----------
     After you pick a cover photo, it opens in a wide frame shaped like the top of your profile.
     Drag it to choose which part shows, pinch with two fingers (or use the mouse wheel) to zoom,
     then tap Done. */
  const COVER_SHAPE = 2.5;          // the frame is 2.5 times as wide as it is tall, like the profile's cover
  const COVER_SAVED_WIDTH = 1250;   // the saved cover photo's size in pixels
  const COVER_SAVED_HEIGHT = 500;
  const COVER_BIGGEST_ZOOM = 4;

  const coverCropper = document.createElement('div');
  coverCropper.className = 'cover-crop';
  coverCropper.hidden = true;
  coverCropper.innerHTML = `
    <div class="cover-crop-panel" role="dialog" aria-modal="true" aria-label="Adjust cover photo">
      <h3>Adjust cover photo</h3>
      <div class="cover-crop-frame" tabindex="0"
        aria-label="Cover photo. Drag or use the arrow keys to move it; pinch, or press plus and minus, to zoom.">
        <img alt="" draggable="false">
      </div>
      <p class="muted">Drag to move it. Pinch with two fingers to zoom.</p>
      <div class="cover-crop-buttons">
        <button type="button" class="btn" data-cover-crop="cancel">Cancel</button>
        <button type="button" class="btn primary" data-cover-crop="done">Done</button>
      </div>
    </div>`;
  document.body.appendChild(coverCropper);
  const coverFrame = coverCropper.querySelector('.cover-crop-frame');
  const coverImage = coverFrame.querySelector('img');
  // the photo being cropped: how much it's zoomed, and where its top left corner sits inside the frame
  let coverCrop = null;
  let whenCoverCropperCloses = null;

  function openCoverCropper(photoAddress, whenClosed) {
    whenCoverCropperCloses = whenClosed || null;
    const photo = new Image();
    photo.onload = () => {
      coverCrop = { photo, zoom: 1, x: 0, y: 0 };
      coverImage.src = photoAddress;
      coverCropper.hidden = false;
      // start centered
      const frameSize = coverFrameSize();
      const scale = coverScale();
      coverCrop.x = (frameSize.width - photo.naturalWidth * scale) / 2;
      coverCrop.y = (frameSize.height - photo.naturalHeight * scale) / 2;
      drawCoverCrop();
      coverFrame.focus({ preventScroll: true });
    };
    photo.onerror = () => {
      closeCoverCropper();
      toast('Couldn’t open that photo. Try another one.');
    };
    photo.src = photoAddress;
  }

  function closeCoverCropper() {
    coverCropper.hidden = true;
    coverCrop = null;
    if (whenCoverCropperCloses) {
      whenCoverCropperCloses();
      whenCoverCropperCloses = null;
    }
  }

  function coverFrameSize() {
    const box = coverFrame.getBoundingClientRect();
    return { width: box.width, height: box.height };
  }

  // how many screen pixels one photo pixel takes up: at zoom 1 the photo just covers the frame
  function coverScale() {
    const frameSize = coverFrameSize();
    const photo = coverCrop.photo;
    const coverAtZoom1 = Math.max(frameSize.width / photo.naturalWidth, frameSize.height / photo.naturalHeight);
    return coverAtZoom1 * coverCrop.zoom;
  }

  // keeps the photo covering the whole frame (no empty edges)
  function keepCoverInFrame() {
    const frameSize = coverFrameSize();
    const scale = coverScale();
    const shownWidth = coverCrop.photo.naturalWidth * scale;
    const shownHeight = coverCrop.photo.naturalHeight * scale;
    coverCrop.x = Math.min(0, Math.max(frameSize.width - shownWidth, coverCrop.x));
    coverCrop.y = Math.min(0, Math.max(frameSize.height - shownHeight, coverCrop.y));
  }

  function drawCoverCrop() {
    keepCoverInFrame();
    const scale = coverScale();
    coverImage.style.width = coverCrop.photo.naturalWidth * scale + 'px';
    coverImage.style.height = coverCrop.photo.naturalHeight * scale + 'px';
    coverImage.style.left = coverCrop.x + 'px';
    coverImage.style.top = coverCrop.y + 'px';
  }

  function moveCover(movedX, movedY) {
    coverCrop.x += movedX;
    coverCrop.y += movedY;
    drawCoverCrop();
  }

  // zooms while keeping the middle of the frame in place
  function zoomCoverTo(zoom) {
    const frameSize = coverFrameSize();
    const scaleBefore = coverScale();
    const middleX = (frameSize.width / 2 - coverCrop.x) / scaleBefore;
    const middleY = (frameSize.height / 2 - coverCrop.y) / scaleBefore;
    coverCrop.zoom = Math.min(COVER_BIGGEST_ZOOM, Math.max(1, zoom));
    const scaleAfter = coverScale();
    coverCrop.x = frameSize.width / 2 - middleX * scaleAfter;
    coverCrop.y = frameSize.height / 2 - middleY * scaleAfter;
    drawCoverCrop();
  }

  // Done: saves exactly what's inside the frame
  function finishCoverCrop() {
    const frameSize = coverFrameSize();
    const scale = coverScale();
    const canvas = document.createElement('canvas');
    canvas.width = COVER_SAVED_WIDTH;
    canvas.height = COVER_SAVED_HEIGHT;
    canvas.getContext('2d').drawImage(
      coverCrop.photo,
      -coverCrop.x / scale, -coverCrop.y / scale,          // where the frame starts on the photo
      frameSize.width / scale, frameSize.height / scale,   // how much of the photo the frame shows
      0, 0, COVER_SAVED_WIDTH, COVER_SAVED_HEIGHT);
    showPendingCover(canvas.toDataURL('image/jpeg', 0.85));
    closeCoverCropper();
  }

  coverCropper.addEventListener('click', event => {
    const button = event.target.closest('[data-cover-crop]');
    if (!button) {
      return;
    }
    if (button.dataset.coverCrop === 'done') {
      finishCoverCrop();
    } else {
      closeCoverCropper();
    }
  });

  // one finger drags, two fingers pinch to zoom
  const fingersOnCover = new Map();
  let coverPinchStart = null;

  function distanceBetweenCoverFingers() {
    const [first, second] = [...fingersOnCover.values()];
    return Math.hypot(first.x - second.x, first.y - second.y);
  }

  coverFrame.addEventListener('pointerdown', event => {
    if (!coverCrop) {
      return;
    }
    event.preventDefault();
    try {
      coverFrame.setPointerCapture(event.pointerId);
    } catch (error) {
      // dragging still works without it
    }
    fingersOnCover.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingersOnCover.size === 2) {
      coverPinchStart = { distance: distanceBetweenCoverFingers(), zoom: coverCrop.zoom };
    }
  });

  coverFrame.addEventListener('pointermove', event => {
    const finger = fingersOnCover.get(event.pointerId);
    if (!finger || !coverCrop) {
      return;
    }
    const movedX = event.clientX - finger.x;
    const movedY = event.clientY - finger.y;
    finger.x = event.clientX;
    finger.y = event.clientY;
    if (fingersOnCover.size >= 2 && coverPinchStart) {
      zoomCoverTo(coverPinchStart.zoom * distanceBetweenCoverFingers() / coverPinchStart.distance);
      moveCover(movedX / 2, movedY / 2);
      return;
    }
    moveCover(movedX, movedY);
  });

  function liftCoverFinger(event) {
    fingersOnCover.delete(event.pointerId);
    if (fingersOnCover.size < 2) {
      coverPinchStart = null;
    }
  }
  coverFrame.addEventListener('pointerup', liftCoverFinger);
  coverFrame.addEventListener('pointercancel', liftCoverFinger);

  coverFrame.addEventListener('wheel', event => {
    if (!coverCrop) {
      return;
    }
    event.preventDefault();
    const zoomSpeed = event.ctrlKey ? 0.01 : 0.002;  // a trackpad pinch sends small steps, a wheel big ones
    zoomCoverTo(coverCrop.zoom * (1 - event.deltaY * zoomSpeed));
  }, { passive: false });

  coverFrame.addEventListener('keydown', event => {
    if (!coverCrop) {
      return;
    }
    const arrowMoves = { ArrowLeft: [8, 0], ArrowRight: [-8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] };
    const move = arrowMoves[event.key];
    if (move) {
      event.preventDefault();
      moveCover(move[0], move[1]);
    } else if (event.key === '+' || event.key === '=') {
      zoomCoverTo(coverCrop.zoom * 1.1);
    } else if (event.key === '-') {
      zoomCoverTo(coverCrop.zoom / 1.1);
    } else if (event.key === 'Enter') {
      finishCoverCrop();
    } else if (event.key === 'Escape') {
      closeCoverCropper();
    }
  });

  const VIEWS = {
    // (accounts live on the server now, so "Sign in" is always offered)
    onboard: () => profileForm(true) +
      '<p class="signin-alt">Already have an account? <button type="button" class="link" data-act="signin">Sign in</button></p>',
    signin() {
      const list = Object.values(savedAccounts()).filter(st => st && st.me);
      return `<h2 class="hero">Welcome back</h2>
    <p>Sign in with your email and password.</p>
    <div class="ex-list signin-list">${list.map(st => `<button class="ex-row" data-act="signinas" data-h="${esc(st.me.handle)}">${avatar(st.me, 44)}<span><b>@${esc(st.me.handle)}</b><small>${esc(st.me.name)}</small></span></button>`).join('')}</div>
    <form id="cloudSigninForm" class="form">
      <label>Email<input name="email" type="email" required autocomplete="email" autocapitalize="off" spellcheck="false"></label>
      <label>Password<input name="password" type="password" required autocomplete="current-password"></label>
      <button class="btn primary big">Sign in</button>
    </form>
    <p class="signin-alt"><button type="button" class="link" data-act="forgotpw">Forgot password?</button></p>
    <p class="signin-alt">New here? <button type="button" class="link" data-act="tosignup">Create an account</button></p>`;
    },
    edit: () => profileForm(false),

    // forgot password: we email a link to make a new one
    forgot: () => `<h2 class="hero">Forgot password?</h2>
    <p>Type the email you signed up with. We'll send a link to make a new password.</p>
    <form id="forgotForm" class="form">
      <label>Email<input name="email" type="email" required autocomplete="email" autocapitalize="off" spellcheck="false"></label>
      <button class="btn primary big">Send the link</button>
    </form>
    <p class="signin-alt"><button type="button" class="link" data-act="signin">Back to sign in</button></p>`,

    // opened from that email's link
    newpassword: () => `<h2 class="hero">Make a new password</h2>
    <p>Pick a new password for your Pins account. You'll be signed in right after.</p>
    <form id="newPasswordForm" class="form">
      <label>New password<input name="password" type="password" required minlength="8" maxlength="72" autocomplete="new-password" placeholder="At least 8 characters"></label>
      <label>Type it again<input name="again" type="password" required minlength="8" maxlength="72" autocomplete="new-password"></label>
      <button class="btn primary big">Save my new password</button>
    </form>`,

    // an account made on this phone before Pins had a server: add an email and password to keep it
    connect: () => `<h2 class="hero">Keep your account</h2>
    <p>Pins now saves accounts online, so you can sign in on any phone and friends can find you.
      Add an email and password, and your profile and pins go with you.</p>
    <form id="cloudConnectForm" class="form">
      <label>Email<input name="email" type="email" required maxlength="120" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="you@example.com"></label>
      <label>Password<input name="password" type="password" required minlength="8" maxlength="72" autocomplete="new-password" placeholder="At least 8 characters"></label>
      <button class="btn primary big">Save my account</button>
    </form>
    <p class="signin-alt">Already made one online? <button type="button" class="link" data-act="signin">Sign in</button></p>`,

    compose() {
      /* Pin in, in the same style as the events feed, the profile and the city page:
         a page over the blurred map, its name floating at the top, and each part (where you are,
         photos, music, caption, when) on its own dark glass card with a small title. */
      const me = S.me;
      return `<header class="pin-head">
        <p class="pin-kicker">Pin in</p>
        <h2 class="pin-title" id="pinTitle">Where are you?</h2>
        <p class="pin-who">${avatar(me, 22)}<span>@${esc(me.handle)} · pinned right where you are now</span></p>
      </header>
      <form id="composeForm" class="form pin-form">
        <section class="pin-card">
          <h3 class="pin-card-title">Place</h3>
          <input name="place" id="placeIn" type="search" required maxlength="60" placeholder="Search places near you"
            aria-label="Where are you?" autocomplete="off" enterkeyhint="search" role="combobox"
            aria-controls="placeSuggest" aria-autocomplete="list">
          <div class="place-suggest" id="placeSuggest" role="listbox" aria-label="Places near you"></div>
        </section>
        <section class="pin-card">
          <h3 class="pin-card-title">Photos</h3>
          <div class="compose-photos" id="composePhotos">
            <input type="file" id="photoIn" class="vh" accept="image/*" multiple>
            <label class="add-photo-big" for="photoIn">
              ${CAMERA_ICON}
              <b>Add photos</b>
              <small>Up to 20</small>
            </label>
            <button type="button" class="add-photo-big burst-cam-btn" data-act="burstcam">
              ${BURST_ICON}
              <b>Burst camera</b>
              <small>GIFs and vintage looks</small>
            </button>
            <div class="draft-preview" id="draftPhotos"></div>
          </div>
        </section>
        <section class="pin-card">
          <h3 class="pin-card-title">Music</h3>
          <div class="compose-music" id="composeMusic"></div>
        </section>
        <section class="pin-card">
          <h3 class="pin-card-title">Color</h3>
          ${pinColorsHtml()}
          ${postColorPanelHtml()}
        </section>
        <section class="pin-card">
          <h3 class="pin-card-title">Caption</h3>
          <textarea name="caption" maxlength="300" rows="3" placeholder="What's happening?" aria-label="Caption"></textarea>
        </section>
        <section class="pin-card">
          <h3 class="pin-card-title">When</h3>
          ${whenToPostHtml()}
        </section>
        <button class="btn primary big" id="pinInButton">Pin in here</button>
      </form>
      ${scheduledListHtml()}`;
    },

    trending() {
      const cs = places().filter(c => c.week.size > 0);
      const max = Math.max(1, ...cs.map(c => c.week.size));
      return `<h2>Trending this week</h2><p class="muted">Where the most people pinned in over the last 7 days.</p>
      <ol class="trend">${cs.map((c, i) => `<li><button data-act="place" data-key="${esc(c.key)}"><span class="rank">${i + 1}</span>
        <span class="tn"><b>${esc(c.name)}</b><span class="bar"><i style="width:${(c.week.size / max * 100).toFixed(0)}%"></i></span>
        <small>${c.week.size} ${c.week.size === 1 ? 'person' : 'people'} · ${c.weekPins} pins</small></span>${c.week.size >= 3 ? '<span class="fire">🔥</span>' : ''}</button></li>`).join('')}</ol>`;
    },

    place(key) {
      const c = places().find(x => x.key === key);
      if (!c) return '<p>Place not found.</p>';
      const vis = c.posts.filter(p => p.userId === 'me' || isFriend(p.userId)).sort((a, b) => b.ts - a.ts);
      const others = [...c.all].filter(id => id !== 'me' && !isFriend(id)).length;
      return `<h2>${esc(c.name)}</h2>
      <p class="muted">${c.week.size} ${c.week.size === 1 ? 'person' : 'people'} pinned in this week · ${c.n} pins all time</p>
      ${c.week.size >= 3 ? '<div class="actions"><span class="chip">🔥 Trending</span></div>' : ''}
      <h3>Friends who pinned in here</h3>
      <div class="feed">${vis.map(p => postCard(p, true)).join('') || '<p class="muted">None of your friends have pinned in here yet.</p>'}</div>
      ${others ? `<p class="muted">Plus ${others} ${others === 1 ? 'person' : 'people'} you're not friends with.</p>` : ''}`;
    },

    inbox() {
      return `<h2>Friend requests</h2>
      ${S.incoming.map(id => { const u = U(id); return `<div class="row"><button class="who grow" data-act="open" data-id="${id}">${avatar(u, 44)}<span><b>${esc(nameOf(u))}</b><span class="muted">@${esc(u.handle)}</span></span></button>
        <button class="btn primary" data-act="accept" data-id="${id}">Accept</button><button class="btn" data-act="decline" data-id="${id}">Decline</button></div>`; }).join('') || '<p class="muted">No new requests.</p>'}
      ${S.outgoing.length ? '<h3>Sent</h3>' + S.outgoing.map(id => `<div class="row"><button class="who grow" data-act="open" data-id="${id}">${avatar(U(id), 36)}<span><b>${esc(nameOf(U(id)))}</b></span></button><span class="muted">Pending</span></div>`).join('') : ''}`;
    },
  };

  function openSheet(v, arg) {
    closeExplore();
    closePanel();
    closeReels();
    if (view && view.v === 'compose' && v !== 'compose') endDraft();
    closePop();
    view = {
      v,
      arg
    };
    if (v === 'edit' || v === 'onboard') resetAvatarEditor();
    renderSheet();
    $('#sheet').scrollTop = 0;
    if (v === 'edit' && hasPhoto(S.me)) loadAvatar(S.me.photo, false);
  }

  const SHEET_X_ICON = $('#sheetClose').innerHTML;
  const SHEET_BACK_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  function renderSheet() {
    if (!view) return;
    $('#sheetBody').innerHTML = VIEWS[view.v](view.arg);
    $('#sheetClose').hidden = view.v === 'onboard' || view.v === 'signin';
    $('#sheet').classList.toggle('compact', view.v === 'onboard' || view.v ===
    'signin'); // small window on phones, map shows around it
    // hotspots use the same window as the other side bar buttons; Pin in is a page like the city page
    const isPinIn = view.v === 'compose';
    $('#sheet').classList.toggle('win', view.v === 'place');
    $('#sheet').classList.toggle('pin-page', isPinIn);
    document.documentElement.classList.toggle('pin-in-open', isPinIn); // the side bar steps away, the map blurs
    // Pin in has a back arrow in the top left instead of the X
    const closeButton = $('#sheetClose');
    closeButton.innerHTML = isPinIn ? SHEET_BACK_ICON : SHEET_X_ICON;
    closeButton.setAttribute('aria-label', isPinIn ? 'Back' : 'Close');
    $('#sheet').hidden = false;
  }

  /* a hotspot's window (who pinned in at that place). It grows out of the spot that was tapped,
     like every other window grows out of its button. */
  function openPlaceWindow(key, tapPoint) {
    openSheet('place', key);
    const sheet = $('#sheet');
    if (tapPoint) {
      const box = sheet.getBoundingClientRect();
      sheet.style.transformOrigin = `${tapPoint.x - box.left}px ${tapPoint.y - box.top}px`;
    }
  }

  function hideSheet() {
    if (view && view.v === 'compose') endDraft();
    document.documentElement.classList.remove('pin-in-open'); // the side bar glides back
    $('#sheet').style.transformOrigin = '';
    view = null;
    $('#sheet').hidden = true;
  }

  function closeSheet() {
    if (view && view.v === 'compose' && composeHasWork()) {
      // something else opened over Pin in: keep the post as a draft so it isn't lost
      saveDraftOfPinIn();
      toast('Your post was saved as a draft.');
    }
    if (view && view.v !== 'onboard' && view.v !== 'signin') hideSheet();
  }

  function refresh() {
    save();
    // your own color, for the windows that are always yours (Settings and activity)
    if (S.me && S.me.color) {
      document.documentElement.style.setProperty('--my-c', S.me.color);
    }
    drawPins();
    drawHeat();
    dmBadge();
    notifBadge();
    const n = S.incoming.length,
      me = $('#btnMe');
    me.innerHTML = (hasPhoto(S.me) ? `<img src="${esc(faceCopyOf(S.me.photo))}" alt="">` : SIL) + (n ?
      `<span class="badge">${badgeText(n)}</span>` : '');
    me.setAttribute('aria-label', n ? `Profile, ${n} friend request${n > 1 ? 's' : ''}` : 'Profile');
    if (view && !['compose', 'onboard', 'signin', 'edit'].includes(view.v)) renderSheet();
    if (pop) {
      renderPop();
      placePop();
    }
  }

  /* ---------- pin in (compose) ---------- */
  function nearestName(p) {
    let best = '',
      bd = 180; // metres
    for (const c of places()) {
      const d = map.distance(p, [c.lat, c.lng]);
      if (d < bd) {
        bd = d;
        best = c.name;
      }
    }
    return best;
  }

  /* ---------- "Where are you?" search ----------
     With nothing typed, it lists the places closest to you. As you type, places near you show up
     at every letter, from three places at once, each shown the moment it answers:
       1. the businesses already on Pins' map (instant: they're in this app's own files)
       2. Mapbox's place search (the same company as the map: accurate and quick)
       3. Photon, a free place finder built on OpenStreetMap
     Names that start with what you typed come first, then the closest. Tap one to fill it in. */
  const NEARBY_PLACE_COUNT = 8;
  const NEARBY_RADIUS_KM = 0.5;     // with nothing typed: places within about a third of a mile
  const PLACE_TYPING_WAIT_MS = 60;  // just long enough to skip letters typed in a burst
  const FARTHEST_PLACE_KM = 80;     // places farther away than this are left out
  let placeSearchWait = 0;
  let placeSearchNumber = 0;        // only the newest search's answer is shown

  // with nothing typed yet: list the places closest to you.
  // Only while you're in the "Where are you?" box: tap the box to see them.
  function suggest() {
    if (!draft) return;
    const input = $('#placeIn');
    const boxIsActive = input && document.activeElement === input;
    if (boxIsActive && !input.value.trim()) {
      searchPlacesNearMe('');
    }
  }
  // tapping into the box drops the list down; leaving it folds the list away
  const LIST_CLOSE_DELAY_MS = 250; // long enough for a tap on a place to land first
  document.addEventListener('focusin', event => {
    if (event.target.id !== 'placeIn') return;
    const typed = event.target.value.trim();
    searchPlacesNearMe(typed);
  });
  document.addEventListener('focusout', event => {
    if (event.target.id !== 'placeIn') return;
    setTimeout(() => {
      const list = $('#placeSuggest');
      const stillInBox = document.activeElement && document.activeElement.id === 'placeIn';
      if (list && !stillInBox) list.innerHTML = '';
    }, LIST_CLOSE_DELAY_MS);
  });

  function onPlaceTyping() {
    clearTimeout(placeSearchWait);
    const typed = $('#placeIn').value.trim();
    placeSearchWait = setTimeout(() => searchPlacesNearMe(typed), PLACE_TYPING_WAIT_MS);
  }

  // the businesses on Pins' map around a spot, from the same files the map uses (kept once loaded)
  const businessSquaresForSearch = new Map(); // square name → promise of its businesses
  let businessSquareNames = null;              // promise of the list of squares that exist
  function businessesAround(spot) {
    const SQUARE = 0.5; // degrees, the same squares as the map's business files
    if (!businessSquareNames) {
      businessSquareNames = fetch('businesses/index.json').then(answer => answer.json()).then(names => new Set(names))
        .catch(() => new Set());
    }
    return businessSquareNames.then(existing => {
      const asking = [];
      // this square, plus the next one over if you're near its edge
      const NEAR_EDGE = 0.08;
      for (const latShift of [-NEAR_EDGE, 0, NEAR_EDGE]) {
        for (const lngShift of [-NEAR_EDGE, 0, NEAR_EDGE]) {
          const south = Math.floor((spot.lat + latShift) / SQUARE) * SQUARE;
          const west = Math.floor((spot.lng + lngShift) / SQUARE) * SQUARE;
          const name = `${south.toFixed(1)}_${west.toFixed(1)}`;
          if (!existing.has(name) || asking.some(item => item.name === name)) continue;
          if (!businessSquaresForSearch.has(name)) {
            businessSquaresForSearch.set(name, fetch(`businesses/${name}.json`).then(answer => answer.json()).catch(() => {
              businessSquaresForSearch.delete(name);
              return [];
            }));
          }
          asking.push({ name, businesses: businessSquaresForSearch.get(name) });
        }
      }
      return Promise.all(asking.map(item => item.businesses)).then(lists => lists.flat());
    });
  }

  // how well a name matches what you typed: 3 starts with it, 2 a word starts with it, 1 has every word, 0 no
  function nameMatch(name, typed) {
    const cleanName = name.toLowerCase().replace(/[’']/g, '');
    const cleanTyped = typed.toLowerCase().replace(/[’']/g, '').trim();
    if (!cleanTyped) return 1;
    if (cleanName.startsWith(cleanTyped)) return 3;
    if (cleanName.includes(' ' + cleanTyped)) return 2;
    const nameWords = cleanName.split(/[^a-z0-9&]+/);
    const typedWords = cleanTyped.split(/\s+/);
    const everyWordFound = typedWords.every(word => nameWords.some(nameWord => nameWord.startsWith(word)));
    return everyWordFound ? 1 : 0;
  }

  // source 1: businesses on Pins' map
  async function placesFromOurMap(typed, spot) {
    const businesses = await businessesAround(spot);
    const found = [];
    for (const business of businesses) {
      const match = nameMatch(business.name, typed);
      if (!match) continue;
      const meters = map.distance(spot, [business.lat, business.lng]);
      if (!typed && meters > NEARBY_RADIUS_KM * 1000) continue;
      found.push({ name: business.name, kind: String(business.kind || '').replace(/_/g, ' '), meters, match });
    }
    return found;
  }

  // source 2: Mapbox's place search. A "session" number ties one round of typing together (Mapbox counts by those)
  let mapboxSearchSession = '';
  function newMapboxSearchSession() {
    const hex = () => Math.floor(Math.random() * 16).toString(16);
    mapboxSearchSession = 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, hex);
  }
  async function placesFromMapbox(typed, spot) {
    const key = window.PINS_MAPBOX_KEY;
    if (!key || !typed) return [];
    if (!mapboxSearchSession) newMapboxSearchSession();
    const address = new URL('https://api.mapbox.com/search/searchbox/v1/suggest');
    address.searchParams.set('q', typed);
    address.searchParams.set('proximity', `${spot.lng.toFixed(5)},${spot.lat.toFixed(5)}`);
    address.searchParams.set('limit', '10');
    address.searchParams.set('types', 'poi,address,street,neighborhood,place');
    address.searchParams.set('language', 'en');
    address.searchParams.set('session_token', mapboxSearchSession);
    address.searchParams.set('access_token', key);
    const answer = await (await fetch(address)).json();
    return (answer.suggestions || [])
      .filter(place => place.name && place.feature_type !== 'brand' && place.feature_type !== 'category')
      .map(place => {
        const category = place.poi_category && place.poi_category[0];
        const kind = category || place.feature_type || '';
        const meters = typeof place.distance === 'number' ? place.distance : Infinity;
        return { name: place.name, kind, meters, match: nameMatch(place.name, typed) || 1, street: place.address || '' };
      });
  }

  // source 3: Photon (OpenStreetMap)
  async function placesFromPhoton(typed, spot) {
    let address;
    if (typed) {
      address = new URL('https://photon.komoot.io/api/');
      address.searchParams.set('q', typed);
      address.searchParams.set('limit', 12);
      address.searchParams.set('location_bias_scale', 0.1);  // strongly prefer places near you
      address.searchParams.set('zoom', 15);
    } else {
      address = new URL('https://photon.komoot.io/reverse');
      address.searchParams.set('limit', 12);
      address.searchParams.set('radius', NEARBY_RADIUS_KM);
      for (const kind of ['amenity', 'shop', 'leisure', 'tourism']) {
        address.searchParams.append('osm_tag', kind);
      }
    }
    address.searchParams.set('lat', spot.lat.toFixed(5));
    address.searchParams.set('lon', spot.lng.toFixed(5));
    address.searchParams.set('lang', 'en');
    const answer = await (await fetch(address)).json();
    return answer.features
      .filter(feature => feature.properties.name && feature.properties.osm_value !== 'parking')
      .map(feature => {
        const [lng, lat] = feature.geometry.coordinates;
        const kind = String(feature.properties.osm_value || '').replace(/_/g, ' ');
        return { name: feature.properties.name, kind, meters: map.distance(spot, [lat, lng]), match: nameMatch(feature.properties.name, typed) || 1 };
      });
  }

  function searchPlacesNearMe(typed) {
    if (!draft) return;
    const searchNumber = ++placeSearchNumber;
    const spot = draft.getLatLng();
    if (!typed) newMapboxSearchSession(); // an empty box starts a new round of typing
    let everyPlace = [];
    let sourcesDone = 0;
    const SOURCE_COUNT = 3;

    function arrived(places) {
      if (searchNumber !== placeSearchNumber) return;  // a newer search already started
      sourcesDone += 1;
      everyPlace = everyPlace.concat(places);
      const input = $('#placeIn');
      if (!input || document.activeElement !== input) return; // you've left the box: keep the list closed
      // closest good matches first; each name only once (the best one kept)
      const near = everyPlace.filter(place => place.meters <= FARTHEST_PLACE_KM * 1000 || !isFinite(place.meters) && place.match);
      // a weaker name match counts as if the place were farther away
      const DISTANCE_TIMES_FOR_MATCH = { 3: 1, 2: 2, 1: 4 };
      const rank = place => (isFinite(place.meters) ? place.meters : FARTHEST_PLACE_KM * 1000) * DISTANCE_TIMES_FOR_MATCH[place.match];
      near.sort((a, b) => rank(a) - rank(b));
      const listed = [];
      const namesListed = new Set();
      for (const place of near) {
        const key = place.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (namesListed.has(key)) continue;
        namesListed.add(key);
        listed.push(place);
      }
      const allAnswered = sourcesDone >= SOURCE_COUNT;
      if (!listed.length && !allAnswered) return; // wait for the others before saying "none found"
      showPlaceChoices(listed.slice(0, NEARBY_PLACE_COUNT), typed);
    }
    const nothing = () => arrived([]); // a source that can't be reached just adds nothing
    placesFromOurMap(typed, spot).then(arrived, nothing);
    placesFromMapbox(typed, spot).then(arrived, nothing);
    placesFromPhoton(typed, spot).then(arrived, nothing);
  }

  // "Coffee shop · 141 Granby Street · 0.4 mi"
  function placeDetails(place) {
    const parts = [];
    if (place.kind) parts.push(place.kind.charAt(0).toUpperCase() + place.kind.slice(1));
    if (place.street) parts.push(place.street);
    if (isFinite(place.meters)) parts.push(readableDistance(place.meters));
    return esc(parts.join(' · '));
  }

  function showPlaceChoices(places, typed) {
    const list = $('#placeSuggest');
    if (!list) return;
    if (!places.length) {
      list.innerHTML = typed ? '<p class="muted">No places found nearby. You can still use what you typed.</p>' : '';
      return;
    }
    list.innerHTML = places.map(place => `
      <button type="button" class="place-choice" role="option" data-place-name="${esc(place.name)}">
        <b>${esc(place.name)}</b>
        <small>${placeDetails(place)}</small>
      </button>`).join('');
  }

  // tapping a place fills in "Where are you?"
  document.addEventListener('click', event => {
    const choice = event.target.closest('.place-choice');
    if (!choice) return;
    const input = $('#placeIn');
    input.value = choice.dataset.placeName;
    placeTyped = true;
    $('#placeSuggest').innerHTML = '';
    showPlaceInTitle();
  });
  // Pin in's big title: "Where are you?" until you've picked or typed the place, then the place
  function showPlaceInTitle() {
    const title = $('#pinTitle');
    const input = $('#placeIn');
    if (!title || !input) {
      return;
    }
    const place = input.value.trim();
    title.textContent = place || 'Where are you?';
  }
  document.addEventListener('input', event => {
    if (event.target.id === 'placeIn') {
      showPlaceInTitle();
    }
  });
  /* Leaving Pin in: only the back button, or a swipe in from the left edge of the screen (a tap
     on the empty space around the cards or on the map doesn't close it anymore: too easy by accident).
     The page follows your finger to the right; let go far enough (or flick) and it slides away. If
     you've started a post, it asks first (save a draft, discard, or keep editing). */
  const PIN_IN_EDGE = 28;            // a swipe has to start this close to the left edge
  const PIN_IN_SWIPE_AWAY = 90;      // pixels to the right that close it
  const PIN_IN_FLICK = 0.5;          // or a quick flick (pixels per millisecond)
  let pinInSwipe = null;

  document.addEventListener('touchstart', event => {
    const isPinIn = view && view.v === 'compose' && !$('#sheet').hidden;
    if (!isPinIn || event.touches.length !== 1) return;
    const touch = event.touches[0];
    if (touch.clientX > PIN_IN_EDGE) return;
    pinInSwipe = { x: touch.clientX, y: touch.clientY, following: false, lastX: touch.clientX, lastTime: event.timeStamp, speed: 0 };
  }, { passive: true });

  document.addEventListener('touchmove', event => {
    if (!pinInSwipe) return;
    const touch = event.touches[0];
    const movedRight = touch.clientX - pinInSwipe.x;
    const movedUpOrDown = Math.abs(touch.clientY - pinInSwipe.y);
    if (!pinInSwipe.following) {
      if (movedUpOrDown > 14 && movedUpOrDown > movedRight) {
        pinInSwipe = null; // scrolling, not a swipe
        return;
      }
      if (movedRight < 10) return;
      pinInSwipe.following = true;
      $('#sheet').style.transition = 'none';
    }
    event.preventDefault();
    const timePassed = Math.max(1, event.timeStamp - pinInSwipe.lastTime);
    pinInSwipe.speed = pinInSwipe.speed * 0.4 + ((touch.clientX - pinInSwipe.lastX) / timePassed) * 0.6;
    pinInSwipe.lastX = touch.clientX;
    pinInSwipe.lastTime = event.timeStamp;
    $('#sheet').style.translate = Math.max(0, movedRight) + 'px 0';
  }, { passive: false });

  function endPinInSwipe(event) {
    if (!pinInSwipe) return;
    const swipe = pinInSwipe;
    pinInSwipe = null;
    if (!swipe.following) return;
    const sheet = $('#sheet');
    const touch = event.changedTouches && event.changedTouches[0];
    const movedRight = touch ? touch.clientX - swipe.x : 0;
    const farEnough = event.type !== 'touchcancel' && (movedRight > PIN_IN_SWIPE_AWAY || (swipe.speed > PIN_IN_FLICK && movedRight > 30));
    const GLIDE = 'translate .3s cubic-bezier(.2, .8, .2, 1)';
    sheet.style.transition = GLIDE;
    if (farEnough && !composeHasWork()) {
      // nothing started: it slides away to the right, and the side bar glides back
      sheet.style.translate = window.innerWidth + 'px 0';
      document.documentElement.classList.remove('pin-in-open');
      setTimeout(() => {
        hideSheet();
        sheet.style.transition = '';
        sheet.style.translate = '';
      }, 300);
      return;
    }
    // springs back (and if you swiped far enough with a post started, it asks what to do with it)
    sheet.style.translate = '';
    setTimeout(() => {
      sheet.style.transition = '';
    }, 300);
    if (farEnough) askBeforeLeavingPinIn();
  }
  document.addEventListener('touchend', endPinInSwipe, { passive: true });
  document.addEventListener('touchcancel', endPinInSwipe, { passive: true });

  function onMapClick(e) {
    if (draft) {
      draft.setLatLng(e.latlng);
      suggest();
    }
  }
  // fast but smooth trip across the map: quicker for short hops, a little longer for far ones
  function glideTo(ll) {
    const z = Math.max(map.getZoom(), 15),
      d = map.distance(map.getCenter(), ll);
    if (calm() || d < 30) return map.setView(ll, z, {
      animate: !calm()
    });
    map.flyTo(ll, z, {
      duration: Math.min(1.6, 0.7 + d / 20000),
      easeLinearity: 0.15
    });
  }
  // tapping a post's place: the open windows close in a circle toward your finger,
  // the map shows through around it and glides off to that spot, then a soft ring marks it
  function flyOut(btn, ll) {
    const shut = () => {
      closeViewer();
      closePop();
      closeExplore();
    };
    if (calm()) {
      shut();
      return glideTo(ll);
    }
    if (flyOut.busy) return;
    flyOut.busy = true;
    const r = btn.getBoundingClientRect(),
      x = r.left + r.width / 2,
      y = r.top + r.height / 2;
    const layers = [viewer, popEl, exEl].filter(el => !el.hidden);
    const anims = layers.map(el => {
      const b = el.getBoundingClientRect(),
        lx = x - b.left,
        ly = y - b.top;
      const R = Math.hypot(Math.max(lx, b.width - lx), Math.max(ly, b.height - ly)) + 20;
      return el.animate([{
        clipPath: `circle(${R}px at ${lx}px ${ly}px)`,
        opacity: 1
      }, {
        clipPath: `circle(0px at ${lx}px ${ly}px)`,
        opacity: .5
      }], {
        duration: 560,
        easing: 'cubic-bezier(.55,0,.2,1)',
        fill: 'forwards'
      });
    });
    if (!scrim.hidden) scrim.animate([{
      opacity: 1
    }, {
      opacity: 0
    }], {
      duration: 300,
      easing: 'ease-out',
      fill: 'forwards'
    });
    setTimeout(() => {
      map.once('moveend', () => setTimeout(() => {
        const p = map.latLngToContainerPoint(ll);
        slamFX.ring(p.x, p.y);
      }, 60));
      glideTo(ll);
    }, 160);
    setTimeout(() => {
      shut();
      anims.forEach(a => a.cancel());
      scrim.getAnimations().forEach(a => a.cancel());
      flyOut.busy = false;
    }, 580);
  }

  function startCompose() {
    if (!S.me) return;
    endDraft();
    const c = map.getCenter(),
      mine = posOf('me'),
      start = myGeo || mine || [c.lat, c.lng];
    draftPhotos = [];
    draftEdits = [];
    draftMusic = null;
    placeTyped = false;
    // the spot you're pinning, kept on the map but not drawn (no extra teardrop)
    draft = L.marker(start, {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: 'pinwrap',
        iconSize: [0, 0],
        html: ''
      })
    }).addTo(map);
    const tok = ++composeTok;
    const open = () => {
      if (tok !== composeTok || !draft) return;
      openSheet('compose');
      paintPinInTieDye();
      // grow out of the Pin in button, like the other side bar windows
      const sh = $('#sheet'),
        br = $('#btnPin').getBoundingClientRect(),
        r = sh.getBoundingClientRect();
      sh.style.transformOrigin = `${br.left + br.width / 2 - r.left}px ${br.top + br.height / 2 - r.top}px`;
      bringBackSavedDraft();
      showPlaceInTitle();
      drawDraftMusic();
      suggest();
      setUpWhenToPost();
    };
    // first your pin pops up and slams onto your spot, then the window comes up
    const slam = () => {
      if (tok !== composeTok || !draft) return;
      const pt = map.latLngToContainerPoint(draft.getLatLng()),
        m = map.getContainer().getBoundingClientRect();
      popSlam(m.left + pt.x, m.top + pt.y, 90, open);
    };
    // travel over to your area at a normal pace, then zoom in quickly, then drop the pin
    const NEARBY_FOR_PIN_IN_METERS = 3000;  // closer than this: no zooming out to get there
    const Z_IN = Math.max(18, map.getZoom()),
      zArea = Math.min(map.getZoom(), 14),
      d = map.distance(map.getCenter(), start);
    const zoomIn = () => {
      if (tok !== composeTok || !draft) return;
      if (map.getZoom() >= Z_IN && map.distance(map.getCenter(), draft.getLatLng()) < 30) return slam();
      map.once('moveend', () => setTimeout(slam, 60));
      map.flyTo(draft.getLatLng(), Z_IN, {
        duration: 0.6,
        easeLinearity: 0.5
      });
    };
    if (calm()) {
      map.setView(start, Z_IN, {
        animate: false
      });
      open();
    } else if (d < NEARBY_FOR_PIN_IN_METERS) zoomIn(); // nearby: just glide over and zoom in, no zooming out first
    else {
      map.once('moveend', () => setTimeout(zoomIn, 350)); // arrive, pause briefly, then zoom in
      map.flyTo(start, zArea, {
        duration: Math.min(2.2, 1 + d / 40000),
        easeLinearity: 0.25
      });
    }
    if (!myGeo) locateOnce(p => {
      if (draft && tok === composeTok) {
        draft.setLatLng(p);
        suggest();
      }
    });
  }
  let composeTok = 0;
  // a pin pops up out of the spot, hangs for a beat, then slams into the map; then() runs once it settles
  function popSlam(x, y, lift, then) {
    const pin = document.createElement('div');
    pin.className = 'slam-pin';
    pin.innerHTML = LOGO_SVG;
    pin.style.cssText = `left:${x - 13}px;top:${y - 43}px`;
    document.body.append(pin);
    // the pin falls out of the sky: it starts above the top of the screen and drops straight down
    // onto your spot, speeding up as it falls, then squashes, bounces once and settles
    const aboveTheScreen = -(y + 80);
    const T = 1000,
      hit = 0.55;
    const a = pin.animate([{
        transform: `translateY(${aboveTheScreen}px) scale(.9,1.15)`,
        opacity: 1,
        easing: 'cubic-bezier(.5,0,1,.6)'   // falling: slow at first, faster and faster
      },
      {
        transform: 'translateY(0) scale(.88,1.22)',
        opacity: 1,
        offset: hit - .015
      }, // stretched as it falls
      {
        transform: 'translateY(0) scale(1.5,.5)',
        opacity: 1,
        offset: hit,
        easing: 'cubic-bezier(.2,.8,.3,1)'
      }, // impact
      {
        transform: 'translateY(-7px) scale(.92,1.1)',
        opacity: 1,
        offset: .8,
        easing: 'ease-in'
      }, {
        transform: 'translateY(0) scale(1)',
        opacity: 1
      }
    ], {
      duration: T,
      fill: 'forwards'
    });
    setTimeout(() => slamFX(x, y), T * hit);
    a.onfinish = () => {
      then && then();
      setTimeout(() => pin.remove(), 120);
    };
    return pin;
  }
  // a slow sightseeing trip at city height: glide across the city you're looking at, visit a couple of
  // other famous cities on the way, then glide in to your spot. Far-apart places are joined with a quick
  // fade instead of zooming the whole map out.
  // touch the dock and it grows; glide your finger up and down to highlight each button and see its name,
  // then let go to open the one you're on
  (() => {
    const dock = $('.dock');
    let on = null,
      nap = null;
    // after you let go it stays big for a few seconds, then shrinks; touching anywhere else shrinks it right away
    const sleep = () => {
      clearTimeout(nap);
      dock.classList.remove('awake');
    };
    const wake = () => {
      clearTimeout(nap);
      dock.classList.add('awake');
      nap = setTimeout(sleep, 3000);
    };
    document.addEventListener('pointerdown', e => {
      if (!dock.contains(e.target)) sleep();
    }, true);
    const pick = y => [...dock.querySelectorAll('.dk')].filter(b => b.offsetParent).find(b => {
      const r = b.getBoundingClientRect();
      return y >= r.top - 5 && y <= r.bottom + 5;
    });
    const mark = b => {
      if (b === on) return;
      if (on) on.classList.remove('scrub');
      on = b || null;
      if (on) {
        on.classList.add('scrub');
        if (navigator.vibrate) navigator.vibrate(6);
      }
    };
    let handledAt = 0; // when a press-and-slide last picked a button
    // a quick flick up from your profile picture opens your friends list in the side bar
    // (see "friends in the side bar" below); a slow slide still picks a button like before
    const FLICK_UP_PIXELS = 30;
    const FLICK_MS = 400;
    let flickStart = null;
    dock.addEventListener('pointermove', e => {
      if (!flickStart) return;
      const wentUp = flickStart.y - e.clientY;
      const quickEnough = performance.now() - flickStart.time < FLICK_MS;
      if (!quickEnough) {
        flickStart = null;
        return;
      }
      if (wentUp > FLICK_UP_PIXELS) {
        flickStart = null;
        mark(null);
        dock.classList.remove('pressed');
        handledAt = performance.now(); // so the tap at the end doesn't also open your profile
        document.dispatchEvent(new CustomEvent('pins:friends-in-dock'));
      }
    });
    dock.addEventListener('pointerup', () => {
      flickStart = null;
    });
    dock.addEventListener('pointerdown', e => {
      const onMyPicture = e.target.closest('#btnMe') && !dock.classList.contains('friends-mode');
      flickStart = onMyPicture ? { y: e.clientY, time: performance.now() } : null;
      // the friends list scrolls and is tapped like a normal list
      if (e.target.closest('.dock-friends')) return;
      // the pin dial handles its own scrolling (see "pin dial")
      if (e.target.closest('.dock-dial')) return;
      if (e.pointerType === 'mouse') return; // mouse: ordinary hover and click
      e.preventDefault();
      clearTimeout(nap);
      dock.classList.add('pressed', 'awake');
      mark(pick(e.clientY));
      try {
        dock.setPointerCapture(e.pointerId);
      } catch (err) {}
    });
    dock.addEventListener('pointermove', e => {
      if (dock.classList.contains('pressed')) mark(pick(e.clientY));
    });
    const end = go => {
      if (!dock.classList.contains('pressed')) return;
      const b = on;
      mark(null);
      dock.classList.remove('pressed');
      wake();
      handledAt = performance.now();
      if (go && b) b.click();
    };
    // the browser's own tap, right after we already handled it. It's caught on the whole page, not
    // just the side bar: the page the button opened is now under the finger, and the tap would
    // otherwise land on whatever is there (like a message row, opening a random chat)
    document.addEventListener('click', e => {
      if (e.isTrusted && performance.now() - handledAt < 600) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);
    dock.addEventListener('pointerup', () => end(true));
    dock.addEventListener('pointercancel', () => end(false));
  })();
  /* ---------- pin dial ----------
     When someone's profile is open and their pins have dropped onto the map, the side bar's
     buttons make way for a dial: up to 6 dots (one per pin, or 6 for more than 6 pins), a soft
     white glow above and below, and a faded "2/5" underneath.
     Press it and it grows. Slide your finger up or down: a bright bubble follows your finger
     smoothly along the dots, and each dot it passes takes the map to that pin.
     With more than 6 pins, keep sliding past the end and it keeps going.
     Tap a dot to jump straight to that pin. When their pins go away, the normal side bar comes back. */
  (() => {
    const dock = $('.dock');
    const dial = document.createElement('div');
    dial.className = 'dock-dial';
    dial.setAttribute('role', 'slider');
    dial.setAttribute('aria-label', 'Scroll through their pins');
    dial.tabIndex = 0;
    dock.appendChild(dial);

    const MOST_DOTS = 6;
    const DOT_SPACING = 34;        // pixels between dots, and how far to slide to move one pin
    const TAP_SLIDE_LIMIT = 8;     // a finger that slides less than this is a tap
    const WHEEL_STEP = 60;         // this much mouse wheel or trackpad scrolling moves one pin
    const WHEEL_PAUSE_MS = 220;    // ...and at most one pin this often, so a long scroll doesn't race ahead


    let count = 0;   // how many pins
    let index = -1;  // which pin is showing (-1: none yet)
    let builtForCount = -1;

    // ask the map part of the app to move to another pin
    function step(by) {
      document.dispatchEvent(new CustomEvent('pins:pin-dial-step', { detail: { by } }));
    }
    function jumpTo(to) {
      document.dispatchEvent(new CustomEvent('pins:pin-dial-step', { detail: { to } }));
    }

    function dotCount() {
      return Math.min(count, MOST_DOTS);
    }

    // which dot is lit, counted from the bottom (the newest pin is the bottom dot).
    // With more than 6 pins the lit dot moves along in proportion.
    function litDot() {
      if (index < 0) return -1;
      if (count <= MOST_DOTS) return index;
      return Math.round(index / (count - 1) * (dotCount() - 1));
    }

    // the pin a dot stands for
    function pinForDot(dotFromBottom) {
      if (count <= MOST_DOTS) return dotFromBottom;
      return Math.round(dotFromBottom / (dotCount() - 1) * (count - 1));
    }

    // how far down from the top of the dots a dot sits, in pixels
    function dotY(dotFromBottom) {
      const fromTop = dotCount() - 1 - dotFromBottom;
      return fromTop * DOT_SPACING + DOT_SPACING / 2;
    }

    function build() {
      const dots = [];
      for (let dotFromBottom = dotCount() - 1; dotFromBottom >= 0; dotFromBottom -= 1) {
        const pin = pinForDot(dotFromBottom);
        dots.push(`<button class="dd-dot" type="button" data-dot="${dotFromBottom}" tabindex="-1"
          aria-label="Pin ${pin + 1} of ${count}"><i></i></button>`);
      }
      // a soft white glow above and below the dots hints that it scrolls
      dial.innerHTML = `
        <span class="dd-glow" aria-hidden="true"></span>
        <span class="dd-dots" style="height:${dotCount() * DOT_SPACING}px">
          <span class="dd-bubble" aria-hidden="true"></span>
          ${dots.join('')}
        </span>
        <span class="dd-glow" aria-hidden="true"></span>
        <span class="dd-count"></span>`;
      builtForCount = count;
    }

    // the bright bubble sits on a spot along the dots (pixels from the top), or hides
    function placeBubble(y, glide) {
      const bubble = dial.querySelector('.dd-bubble');
      if (!bubble) return;
      bubble.classList.toggle('gliding', Boolean(glide));
      bubble.classList.toggle('hidden', y === null);
      if (y !== null) {
        bubble.style.transform = `translateY(${y}px)`;
      }
    }

    // only rebuilt when the number of pins changes, so a dot isn't swapped out from under a finger
    function draw() {
      if (count !== builtForCount) {
        build();
      }
      const lit = litDot();
      dial.querySelectorAll('.dd-dot').forEach(dot => {
        dot.classList.toggle('on', Number(dot.dataset.dot) === lit);
      });
      if (!sliding) {
        placeBubble(lit < 0 ? null : dotY(lit), true);
      }
      const countText = dial.querySelector('.dd-count');
      countText.innerHTML = index < 0 ?
        `<b>${count}</b> ${count === 1 ? 'pin' : 'pins'}` :
        `<b>${index + 1}</b><span>/${count}</span>`;
      dial.setAttribute('aria-valuemin', '0');
      dial.setAttribute('aria-valuemax', String(count));
      dial.setAttribute('aria-valuenow', String(index + 1));
    }

    document.addEventListener('pins:pin-dial', event => {
      count = event.detail.count;
      index = event.detail.index;
      const showDial = count > 0;
      if (showDial) {
        // the friends list gives way to the dial too
        dock.classList.remove('friends-mode');
      } else {
        builtForCount = -1;
      }
      dock.classList.toggle('dial-mode', showDial);
      if (showDial) {
        draw();
      }
    });

    /* sliding a finger along the dial.
       The bubble follows the finger exactly; every DOT_SPACING pixels moves one pin. */
    let sliding = null;
    dial.addEventListener('pointerdown', event => {
      event.preventDefault();
      // the dot under the finger is remembered now: once the dial holds on to the finger,
      // the browser reports the finger lifting from the dial, not from the dot
      const dotPressed = event.target.closest('.dd-dot');
      const lit = litDot();
      sliding = {
        startY: event.clientY,
        bubbleStartY: lit < 0 ? dotY(0) : dotY(lit),
        stepped: 0,
        moved: false,
        dotPressed
      };
      dock.classList.add('dial-pressed');
      try {
        dial.setPointerCapture(event.pointerId);
      } catch (err) {}
      haptic();
    });
    dial.addEventListener('pointermove', event => {
      if (!sliding) return;
      const wentUp = sliding.startY - event.clientY;
      if (Math.abs(wentUp) > TAP_SLIDE_LIMIT) {
        sliding.moved = true;
      }
      if (!sliding.moved) return;
      // the bubble rides along under the finger, kept between the top and bottom dots
      const lowest = dotY(0);
      const highest = dotY(dotCount() - 1);
      const bubbleY = Math.min(lowest, Math.max(highest, sliding.bubbleStartY - wentUp));
      placeBubble(bubbleY, false);
      // each dot's worth of sliding moves one pin
      const stepsSoFar = Math.round(wentUp / DOT_SPACING);
      if (stepsSoFar !== sliding.stepped) {
        step(stepsSoFar - sliding.stepped);
        sliding.stepped = stepsSoFar;
        haptic();
      }
    });
    const letGo = () => {
      if (!sliding) return;
      const tappedDot = !sliding.moved && sliding.dotPressed;
      sliding = null;
      dock.classList.remove('dial-pressed');
      if (tappedDot) {
        jumpTo(pinForDot(Number(tappedDot.dataset.dot)));
      }
      draw(); // the bubble glides onto the lit dot
    };
    dial.addEventListener('pointerup', letGo);
    dial.addEventListener('pointercancel', letGo);

    // a mouse wheel or trackpad: scrolling up goes forward, down goes back
    let wheelTotal = 0;
    let lastWheelStep = 0;
    dial.addEventListener('wheel', event => {
      event.preventDefault();
      wheelTotal += event.deltaY;
      const now = performance.now();
      if (Math.abs(wheelTotal) < WHEEL_STEP || now - lastWheelStep < WHEEL_PAUSE_MS) return;
      step(wheelTotal < 0 ? 1 : -1);
      wheelTotal = 0;
      lastWheelStep = now;
    }, { passive: false });

    // arrow keys work too
    dial.addEventListener('keydown', event => {
      if (event.key === 'ArrowUp') {
        step(1);
        event.preventDefault();
      }
      if (event.key === 'ArrowDown') {
        step(-1);
        event.preventDefault();
      }
    });
  })();

  /* ---------- friends in the side bar ----------
     Flick up from your profile picture: the side bar's buttons make way for your friends' pictures.
     Scroll through them, tap one to fly to where they are and see their card.
     Tap the map (or your own picture again) to get the normal side bar back. */
  (() => {
    const dock = $('.dock');
    const list = document.createElement('div');
    list.className = 'dock-friends';
    list.setAttribute('role', 'list');
    list.setAttribute('aria-label', 'Your friends');
    dock.insertBefore(list, $('#btnMe'));

    // live friends first, then the closest
    function friendsInOrder() {
      const here = myPositionNow();
      const howFar = id => {
        const there = posOf(id);
        return here && there ? metersBetween(here, there) : Infinity;
      };
      return S.friends
        .filter(id => U(id) && !isBlocked(id))
        .sort((a, b) => Number(showsLive(b)) - Number(showsLive(a)) || howFar(a) - howFar(b));
    }

    // the bar's height glides from the old size to the new one instead of jumping
    function glideDockHeight(change) {
      const heightBefore = dock.offsetHeight;
      change();
      const heightAfter = dock.offsetHeight;
      if (calm() || heightBefore === heightAfter) return;
      dock.animate(
        [{ height: `${heightBefore}px` }, { height: `${heightAfter}px` }],
        { duration: 300, easing: 'cubic-bezier(.2, .8, .2, 1)' }
      );
    }

    const ICONS_OUT_MS = 180;    // the buttons roll up and out
    const FRIENDS_OUT_MS = 180;  // the friends roll down and out
    let switching = false;

    function showFriends() {
      if (!S.me || switching || dock.classList.contains('friends-mode')) return;
      const friends = friendsInOrder();
      if (!friends.length) {
        toast('Add some friends to see them here.');
        return;
      }
      list.innerHTML = friends.map((id, index) => {
        const user = U(id);
        const liveDot = showsLive(id) ? '<i class="df-live" aria-hidden="true"></i>' : '';
        return `<button class="df-friend" role="listitem" data-friend="${esc(id)}" style="--n:${index}"
          aria-label="Go to @${esc(user.handle)}" data-label="@${esc(user.handle)}">${avatar(user, 38)}${liveDot}</button>`;
      }).join('');
      list.scrollTop = 0;
      // first the buttons slide away, then the friends rise up out of your picture
      switching = true;
      dock.classList.add('icons-leaving');
      setTimeout(() => {
        dock.classList.remove('icons-leaving');
        glideDockHeight(() => dock.classList.add('friends-mode'));
        switching = false;
      }, calm() ? 0 : ICONS_OUT_MS);
    }

    function hideFriends() {
      if (switching || !dock.classList.contains('friends-mode')) return;
      switching = true;
      dock.classList.add('friends-leaving');
      setTimeout(() => {
        dock.classList.remove('friends-leaving');
        glideDockHeight(() => dock.classList.remove('friends-mode'));
        // the buttons come back, bottom one first
        dock.classList.add('icons-returning');
        setTimeout(() => dock.classList.remove('icons-returning'), 500);
        switching = false;
      }, calm() ? 0 : FRIENDS_OUT_MS);
    }

    // number the buttons from the top down, so they roll back in one after another
    const buttonsTopFirst = [...dock.querySelectorAll('.dk:not(#btnMe)')];
    buttonsTopFirst.forEach((button, index) => button.style.setProperty('--back-n', index));

    document.addEventListener('pins:friends-in-dock', showFriends);
    list.addEventListener('click', event => {
      const button = event.target.closest('[data-friend]');
      if (!button) return;
      closeAllWindows('pop');
      openPop(button.dataset.friend); // flies to them and opens their card
    });
    // your own picture takes you back to the normal side bar while the list is showing
    $('#btnMe').addEventListener('click', event => {
      if (!dock.classList.contains('friends-mode')) return;
      event.stopImmediatePropagation();
      hideFriends();
    }, true);
    map.on('click', hideFriends);
    // tapping anywhere outside the side bar closes the friends too
    document.addEventListener('pointerdown', event => {
      if (!dock.contains(event.target)) hideFriends();
    }, true);
    // moving the map yourself (drag, pinch, turn) brings the normal side bar back too
    map.on('dragstart', hideFriends);
    map.on('zoomstart rotatestart pitchstart', event => {
      if (event.originalEvent) hideFriends();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') hideFriends();
    });
  })();

  // the side dock: signed out it only has Trending, Reels and Search; with an account it grows the rest in
  function expandDock(animate) {
    const dock = $('.dock');
    notifBadge();
    if (!dock.classList.contains('guest')) return;
    dock.classList.remove('guest');
    if (!animate || calm()) return;
    const items = [...dock.querySelectorAll('.dk.acct')];
    items.forEach((b, i) => {
      const h = b.offsetHeight;
      b.animate([{
        height: '0px',
        marginBottom: '-6px',
        opacity: 0,
        transform: 'scale(.3)'
      }, {
        height: h + 'px',
        marginBottom: '0px',
        opacity: 1,
        transform: 'scale(1.12)',
        offset: 0.7
      }, {
        height: h + 'px',
        marginBottom: '0px',
        opacity: 1,
        transform: 'scale(1)'
      }], {
        duration: 520,
        delay: i * 110,
        easing: 'cubic-bezier(.2,.8,.2,1)',
        fill: 'backwards'
      });
    });
    dock.animate([{
      boxShadow: '0 0 0 0 rgba(255,51,71,.55)'
    }, {
      boxShadow: '0 0 0 14px rgba(255,51,71,0)'
    }], {
      duration: 700,
      delay: 200 + items.length * 110
    });
  }
  // A new account: "Finding you" while the globe keeps turning, then the flight down to where
  // you are (see "opening the app"), and your pin drops onto your spot.
  function landNewAccount(form) {
    const btn = form.querySelector('.btn.big');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = 'Finding you' + FINDING_DOTS;
    }
    // (the account isn't saved until your location has been checked: see land below)
    const findingSince = performance.now();
    let landed = false;
    const land = (p, note) => {
      if (landed) return;
      landed = true;
      S.me.home = p;
      save();
      map.setWelcomeMode(false); // signed up: the whole map is yours (and the flight can come down)
      whenReadyToFlyDown(p, findingSince, () => {
        hideSheet(); // out of the way, so the whole flight shows
        refresh();   // your pin waits on your spot
        flyDownTo(p, () => {
          dropPinEmoji(p);
          expandDock(true);
          toast(note || 'Your pin is down. Tap the pin button to post your first spot.');
        });
      });
    };
    // no location: we can't check where you live, so no account
    if (!navigator.geolocation) {
      turnAwayNewAccount(NO_LOCATION_MESSAGE);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => {
        const p = [pos.coords.latitude, pos.coords.longitude];
        findStateAt(p[0], p[1], stateHere => {
          const matchesZip = stateHere !== null && stateHere === S.me.homeState;
          if (!matchesZip) {
            turnAwayNewAccount(WRONG_PLACE_MESSAGE);
            return;
          }
          setYou(p);
          land(p);
        });
      },
      () => turnAwayNewAccount(NO_LOCATION_MESSAGE), {
        enableHighAccuracy: true,
        timeout: 10000
      });
  }
  // the pin-in window folds down into a pin, then drops onto the spot it was made
  function dropPinFromSheet(ll, done, quiet) {
    const sheet = $('#sheet'),
      m = map.getContainer().getBoundingClientRect();
    const pt = map.latLngToContainerPoint(ll),
      tx = m.left + pt.x,
      ty = m.top + pt.y; // pin tip on screen
    const onScreen = tx > m.left && tx < m.right && ty > m.top + 50 && ty < m.bottom;
    if (calm() || sheet.hidden || !onScreen || !Element.prototype.animate) {
      hideSheet();
      return done();
    }

    const r = sheet.getBoundingClientRect(),
      scroll = sheet.scrollTop;
    const ghost = sheet.cloneNode(true);
    ghost.removeAttribute('id');
    ghost.removeAttribute('aria-live');
    ghost.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    ghost.classList.add('morph');
    Object.assign(ghost.style, {
      left: r.left + 'px',
      top: r.top + 'px',
      width: r.width + 'px',
      height: r.height + 'px'
    });
    hideSheet();
    document.body.append(ghost);
    ghost.scrollTop = scroll;

    // where the pin hangs before it falls: above the spot, but never off the top
    const lift = Math.max(40, Math.min(170, ty - 70)),
      d = 46,
      cx = tx,
      cy = ty - 46 + 16.5 - lift;
    for (const c of ghost.children) c.animate([{
      opacity: 1
    }, {
      opacity: 0
    }], {
      duration: 180,
      fill: 'forwards'
    });
    const fold = ghost.animate([{
      left: r.left + 'px',
      top: r.top + 'px',
      width: r.width + 'px',
      height: r.height + 'px',
      borderRadius: '24px',
      opacity: 1
    }, {
      left: cx - d / 2 + 'px',
      top: cy - d / 2 + 'px',
      width: d + 'px',
      height: d + 'px',
      borderRadius: '50%',
      opacity: 1,
      offset: .85
    }, {
      left: cx - d / 2 + 'px',
      top: cy - d / 2 + 'px',
      width: d + 'px',
      height: d + 'px',
      borderRadius: '50%',
      opacity: 0
    }], {
      duration: 480,
      easing: 'cubic-bezier(.65,0,.35,1)',
      fill: 'forwards'
    });

    setTimeout(() => {
      if (quiet) { // Pin in already slammed the pin down when the window opened: just settle onto the spot
        slamFX.ring(tx, ty);
        return setTimeout(() => {
          ghost.remove();
          done();
        }, 120);
      }
      popSlam(tx, ty, lift, () => {
        ghost.remove();
        done();
      });
    }, 400);
    fold.onfinish = () => {
      ghost.style.visibility = 'hidden';
    };
  }
  // smoke billowing out from the bottom of the pin: puffs roll out along the ground both ways, swell, drift up and fade
  function smokeAt(x, y, strength = 1) {
    if (calm()) return;
    const n = Math.round(14 * strength);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1,
        spread = (0.35 + Math.random() * 0.65) * 70 * strength;
      const size = (16 + Math.random() * 14) * (0.8 + strength * 0.3),
        rise = 10 + Math.random() * 26 * strength;
      const dur = 1100 + Math.random() * 700,
        delay = Math.random() * 120;
      const puff = document.createElement('div');
      puff.className = 'smoke';
      puff.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
      document.body.append(puff);
      puff.animate([{
        transform: 'translate(-50%,-60%) scale(.3)',
        opacity: 0
      }, {
        transform: `translate(calc(-50% + ${side * spread * 0.45}px), calc(-60% - ${rise * 0.2}px)) scale(1)`,
        opacity: 0.85,
        offset: 0.18
      }, {
        transform: `translate(calc(-50% + ${side * spread}px), calc(-60% - ${rise}px)) scale(${2 + Math.random()})`,
        opacity: 0
      }], {
        duration: dur,
        delay,
        easing: 'cubic-bezier(.15,.7,.3,1)',
        fill: 'backwards'
      }).onfinish = () => puff.remove();
    }
    // a thicker puff right at the foot of the pin that lifts slowly
    const core = document.createElement('div');
    core.className = 'smoke core';
    core.style.cssText = `left:${x}px;top:${y}px;width:${34 * strength}px;height:${22 * strength}px`;
    document.body.append(core);
    core.animate([{
      transform: 'translate(-50%,-50%) scale(.4)',
      opacity: 0
    }, {
      transform: 'translate(-50%,-60%) scale(1.2)',
      opacity: 0.9,
      offset: 0.15
    }, {
      transform: `translate(-50%, calc(-60% - ${40 * strength}px)) scale(2.6)`,
      opacity: 0
    }], {
      duration: 1600,
      easing: 'cubic-bezier(.2,.6,.3,1)'
    }).onfinish = () => core.remove();
  }
  // a single soft ring where something lands (with a little smoke)
  slamFX.ring = (x, y) => {
    smokeAt(x, y, 0.6);
    const ring = document.createElement('div');
    ring.className = 'pin-ripple';
    ring.style.cssText = `left:${x}px;top:${y}px`;
    document.body.append(ring);
    ring.animate([{
      transform: 'translate(-50%,-50%) scale(.3)',
      opacity: .9
    }, {
      transform: 'translate(-50%,-50%) scale(2.4)',
      opacity: 0
    }], {
      duration: 550,
      easing: 'ease-out'
    }).onfinish = () => ring.remove();
  };
  // the impact: the map jolts, shockwaves ring out, and a little dust kicks up
  function slamFX(x, y) {
    if (navigator.vibrate) navigator.vibrate(25);
    smokeAt(x, y, 1);
    const m = map.getContainer();
    m.animate([{
      transform: 'translate(0,0)'
    }, {
      transform: 'translate(0,7px)'
    }, {
      transform: 'translate(-4px,-3px)'
    }, {
      transform: 'translate(3px,2px)'
    }, {
      transform: 'translate(-1px,-1px)'
    }, {
      transform: 'translate(0,0)'
    }], {
      duration: 320,
      easing: 'ease-out'
    });
    [
      [0, 3.2, 520, 0.95],
      [90, 5, 760, 0.6]
    ].forEach(([delay, size, dur, o]) => {
      const ring = document.createElement('div');
      ring.className = 'pin-ripple';
      ring.style.cssText = `left:${x}px;top:${y}px`;
      document.body.append(ring);
      ring.animate([{
        transform: 'translate(-50%,-50%) scale(.2)',
        opacity: o
      }, {
        transform: `translate(-50%,-50%) scale(${size})`,
        opacity: 0
      }], {
        duration: dur,
        delay,
        easing: 'cubic-bezier(.1,.7,.3,1)',
        fill: 'backwards'
      }).onfinish = () => ring.remove();
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.random() * 0.4,
        dist = 26 + Math.random() * 22,
        dot = document.createElement('div');
      dot.className = 'pin-dust';
      dot.style.cssText = `left:${x}px;top:${y}px`;
      document.body.append(dot);
      dot.animate([{
        transform: 'translate(-50%,-50%) scale(1)',
        opacity: 0.9
      }, {
        transform: `translate(calc(-50% + ${Math.cos(a) * dist}px), calc(-50% + ${Math.sin(a) * dist * 0.5 - 8}px)) scale(.3)`,
        opacity: 0
      }], {
        duration: 420 + Math.random() * 160,
        easing: 'cubic-bezier(.1,.7,.3,1)'
      }).onfinish = () => dot.remove();
    }
  }

  function endDraft() {
    if (draft) {
      map.removeLayer(draft);
      draft = null;
    }
    map.off('click', onMapClick);
  }

  // reads a photo file into a JPEG, no longer than longestSide on its long side
  function shrink(file, longestSide = PHOTO_LONGEST_SIDE) {
    return new Promise((res, rej) => {
      const img = new Image(),
        url = URL.createObjectURL(file);
      img.onload = () => {
        // PHOTO_LONGEST_SIDE (the default) keeps photos sharp on any phone screen (Instagram uses 1080)
        const s = Math.min(1, longestSide / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        const drawing = c.getContext('2d');
        drawing.imageSmoothingEnabled = true;
        drawing.imageSmoothingQuality = 'high'; // the sharpest way to make a big photo smaller
        drawing.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        const JPEG_QUALITY = 0.9;
        res(c.toDataURL('image/jpeg', JPEG_QUALITY));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        rej();
      };
      img.src = url;
    });
  }
  // for each photo you're about to post: the photo as it came in, and how you've edited it
  // (so editing again starts from the original, not from an already-edited copy)
  let draftEdits = [];

  async function addPhotos(files) {
    const roomLeft = MOST_PHOTOS - draftPhotos.length;
    if (files.length > roomLeft) {
      toast(`A post can have up to ${MOST_PHOTOS} photos. Added the first ${roomLeft}.`);
    }
    for (const f of [...files].slice(0, roomLeft)) {
      try {
        const photo = await shrink(f);
        draftPhotos.push(photo);
        draftEdits.push({ original: photo, settings: null });
      } catch (e) {
        toast("Couldn't read that photo. Try a JPEG or PNG.");
      }
    }
    drawDraftPhotos();
  }

  // the burst camera (burst-camera.js): what it takes is added to the post like a picked photo
  function openBurstCamera() {
    if (draftPhotos.length >= MOST_PHOTOS) {
      toast(`A post can have up to ${MOST_PHOTOS} photos.`);
      return;
    }
    if (!window.PinsBurstCamera) return;
    window.PinsBurstCamera.open(picture => {
      if (draftPhotos.length >= MOST_PHOTOS) return;
      draftPhotos.push(picture);
      draftEdits.push({ original: picture, settings: null });
      drawDraftPhotos();
    });
  }

  /* the photos you're about to post, shown big: side to side across the window.
     Swipe between them, tap one to see the whole photo, ⋯ to edit or remove it. */
  const MOST_PHOTOS = 20; // the most photos one post can have
  function drawDraftPhotos() {
    const el = $('#draftPhotos');
    const holder = $('#composePhotos');
    if (!el || !holder) return;
    holder.classList.toggle('has-photos', draftPhotos.length > 0);
    if (!draftPhotos.length) {
      el.innerHTML = '';
      return;
    }
    const slides = draftPhotos.map((photo, index) => `
      <div class="dp-slide">
        <button type="button" class="dp-photo" data-act="viewdraftphoto" data-i="${index}" aria-label="See photo ${index + 1} in full">
          <img src="${esc(photo)}" alt="">
        </button>
        <button type="button" class="dp-menu" data-act="draftphotomenu" data-i="${index}" aria-label="Photo options">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>
        </button>
        ${draftPhotos.length > 1 ? `<span class="dp-count">${index + 1}/${draftPhotos.length}</span>` : ''}
      </div>`).join('');
    const addMore = draftPhotos.length < MOST_PHOTOS
      ? `<label class="dp-add-more" for="photoIn">${CAMERA_ICON}<span>Add more</span></label>
         <button type="button" class="dp-add-more" data-act="burstcam">${BURST_ICON}<span>Burst camera</span></button>`
      : '';
    el.innerHTML = `<div class="dp-strip">${slides}</div>${addMore}`;
  }

  // tap a photo you're about to post: it opens full screen
  function viewDraftPhoto(index) {
    if (!draftPhotos[index]) return;
    const tapped = document.querySelector(`.dp-photo[data-i="${index}"] img`);
    openFullPhoto(draftPhotos, index, tapped);
  }

  /* ---------- seeing a photo full screen ----------
     The photo grows out of where you tapped it until it fills the screen. Swipe sideways to see
     the others. To leave, swipe the photo away up or down: it follows your finger while the black
     fades, and letting go closes it (a short drag springs back). Escape closes it on a computer. */
  const SWIPE_AWAY_DISTANCE = 110;   // pixels dragged up or down that close the photo
  const SWIPE_AWAY_SPEED = 0.6;      // or a quick flick: pixels per millisecond
  const FULL_PHOTO_GROW_MS = 280;

  function openFullPhoto(photos, index, tappedElement) {
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const box = document.createElement('div');
    box.className = 'full-photo';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Photo. Swipe up or down to close.');
    box.tabIndex = -1;
    const slides = photos.map(photo => `<div class="fp-slide"><img src="${esc(photo)}" alt="" draggable="false"></div>`).join('');
    const counter = photos.length > 1 ? `<span class="fp-count">${index + 1} / ${photos.length}</span>` : '';
    box.innerHTML = `<div class="fp-strip">${slides}</div>${counter}`;
    document.body.appendChild(box);
    const strip = box.querySelector('.fp-strip');
    strip.scrollLeft = index * strip.clientWidth;
    box.focus({ preventScroll: true });

    const slideShowing = () => Math.round(strip.scrollLeft / Math.max(1, strip.clientWidth));
    const imageShowing = () => strip.children[slideShowing()].querySelector('img');
    strip.addEventListener('scroll', () => {
      const count = box.querySelector('.fp-count');
      if (count) count.textContent = `${slideShowing() + 1} / ${photos.length}`;
    }, { passive: true });

    // where the photo really sits inside its slide (it's shrunk to fit, keeping its shape)
    function photoRectangle(image) {
      const slide = image.parentElement.getBoundingClientRect();
      const fit = Math.min(slide.width / image.naturalWidth, slide.height / image.naturalHeight);
      const width = image.naturalWidth * fit;
      const height = image.naturalHeight * fit;
      return { left: slide.left + (slide.width - width) / 2, top: slide.top + (slide.height - height) / 2, width, height };
    }
    // the transform that puts the full-screen photo over another rectangle
    function transformOnto(image, target) {
      const full = photoRectangle(image);
      const scale = target.width / full.width;
      const moveX = target.left + target.width / 2 - (full.left + full.width / 2);
      const moveY = target.top + target.height / 2 - (full.top + full.height / 2);
      return `translate(${moveX}px, ${moveY}px) scale(${scale})`;
    }

    // grow out of the tapped photo
    const firstImage = imageShowing();
    if (tappedElement && !reduceMotion) {
      const grow = () => {
        const from = tappedElement.getBoundingClientRect();
        firstImage.style.transition = 'none';
        firstImage.style.transform = transformOnto(firstImage, from);
        box.style.setProperty('--fp-dark', '0');
        requestAnimationFrame(() => requestAnimationFrame(() => {
          firstImage.style.transition = `transform ${FULL_PHOTO_GROW_MS}ms cubic-bezier(.2, .8, .2, 1)`;
          firstImage.style.transform = '';
          box.style.setProperty('--fp-dark', '1');
        }));
      };
      if (firstImage.complete && firstImage.naturalWidth) grow();
      else firstImage.addEventListener('load', grow, { once: true });
    }

    let closing = false;
    function close(direction) {
      if (closing) return;
      closing = true;
      document.removeEventListener('keydown', onKey);
      const image = imageShowing();
      const showingTheTappedOne = slideShowing() === index && tappedElement && document.body.contains(tappedElement);
      image.style.transition = `transform ${FULL_PHOTO_GROW_MS}ms cubic-bezier(.2, .8, .2, 1), opacity ${FULL_PHOTO_GROW_MS}ms ease`;
      if (showingTheTappedOne && !reduceMotion && !direction) {
        // shrink back into the photo it came from
        image.style.transform = transformOnto(image, tappedElement.getBoundingClientRect());
      } else {
        // carry on off the screen the way it was swiped
        const offScreen = (direction || 1) * innerHeight;
        image.style.transform = `translateY(${offScreen}px) scale(.8)`;
        image.style.opacity = '0';
      }
      box.style.setProperty('--fp-dark', '0');
      box.classList.add('closing');
      setTimeout(() => box.remove(), FULL_PHOTO_GROW_MS + 20);
    }
    function onKey(event) {
      if (event.key === 'Escape') close();
    }
    document.addEventListener('keydown', onKey);

    // swiping the photo away
    let drag = null;
    box.addEventListener('pointerdown', event => {
      if (closing || (event.pointerType === 'mouse' && event.button !== 0)) return;
      drag = { x: event.clientX, y: event.clientY, time: performance.now(), pulling: false, id: event.pointerId };
    });
    box.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const movedDown = event.clientY - drag.y;
      const movedAcross = event.clientX - drag.x;
      if (!drag.pulling) {
        const clearlyUpOrDown = Math.abs(movedDown) > 10 && Math.abs(movedDown) > Math.abs(movedAcross) * 1.2;
        if (!clearlyUpOrDown) return;
        drag.pulling = true;
        try {
          box.setPointerCapture(event.pointerId);
        } catch (error) {}
      }
      const image = imageShowing();
      const shrinkBy = Math.min(0.25, Math.abs(movedDown) / innerHeight * 0.5);
      image.style.transition = 'none';
      image.style.transform = `translate(${movedAcross * 0.4}px, ${movedDown}px) scale(${1 - shrinkBy})`;
      box.style.setProperty('--fp-dark', String(Math.max(0, 1 - Math.abs(movedDown) / 350)));
    });
    function letGo(event) {
      if (!drag || event.pointerId !== drag.id) return;
      const wasPulling = drag.pulling;
      const movedDown = event.clientY - drag.y;
      const speed = Math.abs(movedDown) / Math.max(1, performance.now() - drag.time);
      drag = null;
      if (!wasPulling) return;
      if (Math.abs(movedDown) > SWIPE_AWAY_DISTANCE || speed > SWIPE_AWAY_SPEED) {
        close(Math.sign(movedDown) || 1);
        return;
      }
      // not far enough: spring back
      const image = imageShowing();
      image.style.transition = 'transform .25s cubic-bezier(.2, .8, .2, 1)';
      image.style.transform = '';
      box.style.setProperty('--fp-dark', '1');
    }
    box.addEventListener('pointerup', letGo);
    box.addEventListener('pointercancel', letGo);
    return { close };
  }

  // ⋯ on a photo: edit it, or take it off the post
  function openDraftPhotoMenu(index) {
    // a GIF isn't edited here (the photo editor would turn it into one still photo)
    const isGif = String(draftPhotos[index] || '').startsWith('data:image/gif');
    const buttons = `
      ${isGif ? '' : '<button type="button" data-draft-choice="edit">Edit photo</button>'}
      <button type="button" data-draft-choice="remove" class="photo-menu-remove">Remove photo</button>`;
    const { menu, close } = openSlideUpMenu(buttons, 'Photo options');
    menu.addEventListener('click', event => {
      const choice = event.target.closest('[data-draft-choice]');
      if (!choice) return;
      close();
      if (choice.dataset.draftChoice === 'edit') {
        openPhotoEditor(index);
      } else {
        draftPhotos.splice(index, 1);
        draftEdits.splice(index, 1);
        drawDraftPhotos();
      }
    });
  }

  /* ---------- scheduling a pin for later ----------
     Not everyone wants to drop a pin while they're still there. In Pin in, "Later" shows a time
     dial: scroll the day, hour, minutes and AM/PM to when the pin should post. The pin is saved
     where you are now, and posts by itself at that time (with that time on it).
     FOR NOW, with no server, a scheduled pin posts the next time the app is open at or after
     its time. Your scheduled pins are listed under the Pin in form, where you can cancel them. */
  const DIAL_ROW_HEIGHT = 40;           // pixels: one row of the dial (matches style.css)
  const DAYS_AHEAD = 7;                 // you can schedule up to a week ahead
  const MINUTE_STEP = 1;                // minutes go 00, 01, 02 ... 59, so the dial can show the clock exactly

  // a time that's already gone by (this minute still counts: it posts right away)
  function timeHasPassed(time) {
    const thisMinute = new Date();
    thisMinute.setSeconds(0, 0);
    return time < thisMinute.getTime();
  }
  const CHECK_SCHEDULED_EVERY_MS = 30 * 1000;

  // the choices on each wheel of the dial
  function dialDays() {
    const days = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let ahead = 0; ahead <= DAYS_AHEAD; ahead++) {
      const day = new Date(today);
      day.setDate(today.getDate() + ahead);
      let label = day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      if (ahead === 0) label = 'Today';
      if (ahead === 1) label = 'Tomorrow';
      days.push({ label, value: day.getTime() });
    }
    return days;
  }

  function dialHours() {
    const hours = [];
    for (let hour = 1; hour <= 12; hour++) {
      hours.push({ label: String(hour), value: hour });
    }
    return hours;
  }

  function dialMinutes() {
    const minutes = [];
    for (let minute = 0; minute < 60; minute += MINUTE_STEP) {
      minutes.push({ label: String(minute).padStart(2, '0'), value: minute });
    }
    return minutes;
  }

  function dialHalves() {
    return [{ label: 'AM', value: 'AM' }, { label: 'PM', value: 'PM' }];
  }

  function wheelHtml(name, choices, label) {
    const rows = choices.map((choice, index) =>
      `<div class="dial-row" data-index="${index}">${esc(choice.label)}</div>`).join('');
    return `<div class="dial-wheel" data-wheel="${name}" tabindex="0" role="listbox" aria-label="${label}">${rows}</div>`;
  }

  // Now / Later, and the dial (hidden until Later is picked)
  function whenToPostHtml() {
    return `<div class="when-to-post">
      <div class="when-choice" role="radiogroup" aria-label="When to post">
        <button type="button" class="when-btn on" data-when="now" role="radio" aria-checked="true">Now</button>
        <button type="button" class="when-btn" data-when="later" role="radio" aria-checked="false">Later</button>
      </div>
      <div class="time-dial" id="timeDial" hidden>
        <div class="dial-wheels">
          ${wheelHtml('day', dialDays(), 'Day')}
          ${wheelHtml('hour', dialHours(), 'Hour')}
          ${wheelHtml('minute', dialMinutes(), 'Minutes')}
          ${wheelHtml('half', dialHalves(), 'AM or PM')}
          <div class="dial-band" aria-hidden="true"></div>
        </div>
        <p class="dial-summary" id="dialSummary"></p>
      </div>
    </div>`;
  }

  // which row each wheel is on, and the time that makes
  const dialPicked = { day: 0, hour: 0, minute: 0, half: 0 };

  function pickedTime() {
    const day = dialDays()[dialPicked.day].value;
    const hour12 = dialHours()[dialPicked.hour].value;
    const minute = dialMinutes()[dialPicked.minute].value;
    const isPM = dialHalves()[dialPicked.half].value === 'PM';
    // 12 AM is midnight (0), 12 PM is noon (12)
    let hour24 = hour12 % 12;
    if (isPM) hour24 += 12;
    const time = new Date(day);
    time.setHours(hour24, minute, 0, 0);
    return time.getTime();
  }

  // "Tomorrow at 7:30 PM", "Today at 9:05 AM", "Sat, Dec 27 at 8:00 PM"
  function whenText(time) {
    const moment = new Date(time);
    const clock = moment.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const thatDay = new Date(moment);
    thatDay.setHours(0, 0, 0, 0);
    const daysAway = Math.round((thatDay - today) / (24 * 60 * 60 * 1000));
    let day = moment.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    if (daysAway === 0) day = 'Today';
    if (daysAway === 1) day = 'Tomorrow';
    return `${day} at ${clock}`;
  }

  function showDialSummary() {
    const summary = $('#dialSummary');
    if (!summary) return;
    const time = pickedTime();
    const tooSoon = timeHasPassed(time);
    summary.textContent = tooSoon
      ? 'That time has already gone by. Pick a later one.'
      : `Your pin posts ${whenText(time)}.`;
    summary.classList.toggle('too-soon', tooSoon);
  }

  // turn a wheel to a row (smoothly, or at once)
  function turnWheel(wheel, index, smoothly) {
    const rows = wheel.querySelectorAll('.dial-row');
    const safeIndex = Math.max(0, Math.min(rows.length - 1, index));
    wheel.scrollTo({ top: safeIndex * DIAL_ROW_HEIGHT, behavior: smoothly ? 'smooth' : 'auto' });
    settleWheel(wheel, safeIndex);
  }

  // a wheel has stopped on a row: remember it, and light it up
  function settleWheel(wheel, index) {
    dialPicked[wheel.dataset.wheel] = index;
    wheel.querySelectorAll('.dial-row').forEach((row, rowIndex) => {
      row.classList.toggle('picked', rowIndex === index);
    });
    showDialSummary();
  }

  // the dial starts at the time on your clock right now; you scroll it ahead from there
  function startDialAtTheTimeNow(dial) {
    const start = new Date();
    start.setSeconds(0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startDay = new Date(start);
    startDay.setHours(0, 0, 0, 0);
    const dayIndex = Math.round((startDay - today) / (24 * 60 * 60 * 1000));
    const hour24 = start.getHours();
    const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    const starting = {
      day: dayIndex,
      hour: hour12 - 1,
      minute: start.getMinutes() / MINUTE_STEP,
      half: hour24 >= 12 ? 1 : 0
    };
    for (const wheel of dial.querySelectorAll('.dial-wheel')) {
      turnWheel(wheel, starting[wheel.dataset.wheel], false);
    }
  }

  function setUpWhenToPost() {
    const form = $('#composeForm');
    const dial = $('#timeDial');
    if (!form || !dial) return;
    form.dataset.when = 'now';

    // Now / Later
    for (const button of form.querySelectorAll('.when-btn')) {
      button.addEventListener('click', () => {
        const later = button.dataset.when === 'later';
        form.dataset.when = later ? 'later' : 'now';
        for (const other of form.querySelectorAll('.when-btn')) {
          const isThisOne = other === button;
          other.classList.toggle('on', isThisOne);
          other.setAttribute('aria-checked', String(isThisOne));
        }
        dial.hidden = !later;
        $('#pinInButton').textContent = later ? 'Schedule pin' : 'Pin in here';
        if (later) startDialAtTheTimeNow(dial);
      });
    }

    for (const wheel of dial.querySelectorAll('.dial-wheel')) {
      // scrolling: once the wheel stops, it settles on the row in the middle
      let stopTimer = null;
      wheel.addEventListener('scroll', () => {
        clearTimeout(stopTimer);
        stopTimer = setTimeout(() => {
          const index = Math.round(wheel.scrollTop / DIAL_ROW_HEIGHT);
          settleWheel(wheel, index);
        }, 120);
      });
      // tapping a row turns the wheel to it
      wheel.addEventListener('click', event => {
        const row = event.target.closest('.dial-row');
        if (row) turnWheel(wheel, Number(row.dataset.index), true);
      });
      // arrow keys turn it one row at a time
      wheel.addEventListener('keydown', event => {
        const current = dialPicked[wheel.dataset.wheel];
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          turnWheel(wheel, current + 1, true);
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          turnWheel(wheel, current - 1, true);
        }
      });
    }
  }

  // "Schedule pin": the pin waits until its time
  function schedulePin(form, place) {
    const time = pickedTime();
    if (timeHasPassed(time)) {
      toast('That time has already gone by. Pick a later one.');
      return;
    }
    const ll = draft.getLatLng();
    const waiting = {
      id: uid(),
      userId: 'me',
      place,
      lat: ll.lat,
      lng: ll.lng,
      caption: form.get('caption').trim(),
      photos: draftPhotos.slice(),
      music: draftMusic,
      dye: pinInHues.slice(),
      ts: time,
      scheduledFor: time
    };
    S.scheduled.push(waiting);
    const savedDraftBefore = S.pinDraft;
    delete S.pinDraft; // scheduled: the saved draft isn't needed anymore
    if (!save()) {
      S.scheduled.pop();
      S.pinDraft = savedDraftBefore;
      return;
    }
    stopSong();
    tuckPin();
    toast(`Scheduled: your pin at ${place} posts ${whenText(time)}.`);
  }

  // your scheduled pins, under the Pin in form
  function scheduledListHtml() {
    const waiting = (S.scheduled || []).slice().sort((a, b) => a.scheduledFor - b.scheduledFor);
    if (waiting.length === 0) return '';
    const rows = waiting.map(pin => `<li class="sched-row">
        <span class="sched-clock" aria-hidden="true">🕒</span>
        <span class="sched-words"><b>${esc(pin.place)}</b><small>Posts ${esc(whenText(pin.scheduledFor))}</small></span>
        <button type="button" class="btn sched-cancel" data-act="cancelscheduled" data-id="${esc(pin.id)}">Cancel</button>
      </li>`).join('');
    return `<section class="scheduled-pins"><h3>Scheduled pins</h3><ul>${rows}</ul></section>`;
  }

  function cancelScheduledPin(id) {
    S.scheduled = S.scheduled.filter(pin => pin.id !== id);
    save();
    const row = document.querySelector(`.sched-cancel[data-id="${CSS.escape(id)}"]`);
    const list = row && row.closest('.scheduled-pins');
    if (row) row.closest('.sched-row').remove();
    if (list && !list.querySelector('.sched-row')) list.remove();
    toast('Scheduled pin canceled.');
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-act="cancelscheduled"]');
    if (button) cancelScheduledPin(button.dataset.id);
  });

  // pins whose time has come get posted
  function postScheduledPins() {
    if (!S.me || !S.scheduled || S.scheduled.length === 0) return;
    const now = Date.now();
    const due = S.scheduled.filter(pin => pin.scheduledFor <= now);
    if (due.length === 0) return;
    S.scheduled = S.scheduled.filter(pin => pin.scheduledFor > now);
    for (const pin of due) {
      const post = { ...pin };
      delete post.scheduledFor;
      S.posts.push(post);
    }
    refresh();
    const names = due.map(pin => pin.place).join(', ');
    toast(due.length === 1 ? `Your scheduled pin at ${names} just posted.` : `Your scheduled pins just posted: ${names}.`);
  }
  setInterval(postScheduledPins, CHECK_SCHEDULED_EVERY_MS);
  setTimeout(postScheduledPins, 1500); // and soon after the app opens

  /* ---------- leaving Pin in: save a draft, discard, or keep editing ---------- */
  // is there anything in the Pin in window worth keeping?
  function composeHasWork() {
    if (!view || view.v !== 'compose') return false;
    const form = $('#composeForm');
    if (!form) return false;
    const place = form.elements.place.value.trim();
    const caption = form.elements.caption.value.trim();
    return Boolean(place || caption || draftPhotos.length || draftMusic);
  }

  function saveDraftOfPinIn() {
    const form = $('#composeForm');
    if (!form) return false;
    S.pinDraft = {
      place: form.elements.place.value.trim(),
      caption: form.elements.caption.value.trim(),
      photos: draftPhotos.slice(),
      edits: draftEdits.slice(),
      music: draftMusic,
      savedAt: Date.now()
    };
    return save();
  }

  // a saved draft fills the Pin in window back in
  function bringBackSavedDraft() {
    const saved = S.pinDraft;
    const form = $('#composeForm');
    if (!saved || !form) return;
    form.elements.place.value = saved.place || '';
    form.elements.caption.value = saved.caption || '';
    placeTyped = Boolean(saved.place);
    draftPhotos = (saved.photos || []).slice();
    draftEdits = (saved.edits || draftPhotos.map(photo => ({ original: photo, settings: null }))).slice();
    draftMusic = saved.music || null;
    drawDraftPhotos();
    toast('Your draft is back.');
  }

  function askBeforeLeavingPinIn() {
    if (!composeHasWork()) {
      tuckPin();
      return;
    }
    const choices = `
      <p class="leave-question"><b>Leave this post?</b><small>Save it as a draft to finish later, or discard it.</small></p>
      <button type="button" data-leave="save">Save draft</button>
      <button type="button" data-leave="discard" class="photo-menu-remove">Discard</button>
      <button type="button" data-leave="stay">Keep editing</button>`;
    const { menu, close } = openSlideUpMenu(choices, 'Leave this post?');
    menu.addEventListener('click', event => {
      const choice = event.target.closest('[data-leave]');
      if (!choice) return;
      close();
      const answer = choice.dataset.leave;
      if (answer === 'stay') return;
      stopSong();
      if (answer === 'save') {
        if (saveDraftOfPinIn()) toast('Draft saved. It will be here next time you pin in.');
      } else {
        delete S.pinDraft;
        save();
      }
      tuckPin();
    });
  }

  /* ---------- music on posts and stories ----------
     Search any song (Apple's free music search) and add it to a post or a story.
     Apple lets apps play a 30-second clip of each song, so that's what plays. */
  let draftMusic = null;          // the song picked for the post you're making
  let musicMuted = false;         // tap a post's song to turn its sound off or on
  const songPlayer = new Audio();
  songPlayer.loop = true;
  songPlayer.preload = 'auto';
  let songOn = null;              // the song playing right now
  const SONG_FADE_IN_MS = 450;    // a new song comes in gently (where the device lets a page change the volume)

  function playSong(song) {
    if (!song || !song.preview || musicMuted) return;
    const sameSong = songOn && songOn.preview === song.preview;
    songOn = song;
    if (!sameSong) {
      // "#t=" asks for the picked part of the song straight away, so it starts there
      // (instead of playing the beginning for a moment and then jumping)
      const start = song.start || 0;
      songPlayer.src = start ? `${song.preview}#t=${start}` : song.preview;
      songPlayer.addEventListener('loadedmetadata', () => {
        if (Math.abs(songPlayer.currentTime - start) > 1) songPlayer.currentTime = start;
      }, { once: true });
      // a Deezer song whose preview link has run out: get a fresh one and play that
      if (song.deezerId && !song.gotFreshLink) {
        songPlayer.addEventListener('error', async () => {
          if (songOn !== song) return;
          const fresh = await freshDeezerPreview(song.deezerId);
          if (!fresh || songOn !== song) return;
          song.preview = fresh;
          song.gotFreshLink = true;
          songOn = null;
          playSong(song);
        }, { once: true });
      }
      fadeSongIn();
    }
    songPlayer.play().catch(() => {});
  }

  // the volume rises from quiet to full (phones that don't let pages change the volume just play it)
  function fadeSongIn() {
    const startedAt = performance.now();
    songPlayer.volume = 0;
    function louder() {
      const share = Math.min(1, (performance.now() - startedAt) / SONG_FADE_IN_MS);
      songPlayer.volume = share;
      if (share < 1) requestAnimationFrame(louder);
    }
    requestAnimationFrame(louder);
  }

  function stopSong() {
    songPlayer.pause();
    songOn = null;
  }

  /* ---------- finding songs ----------
     Two music catalogs are searched at once, so almost any song can be found:
       - Apple's (iTunes) search, shown first
       - Deezer's search (90+ million songs), which fills in anything Apple doesn't have
     Both give a 30-second preview of each song. Searches already done are remembered, so typing
     the same words again (or going back) doesn't ask again. If one catalog can't be reached
     (Apple's limits how often one phone can search), the other one's songs still show. */
  const SONGS_FROM_EACH_CATALOG = 40;
  const MOST_SONGS_SHOWN = 60;
  const songSearchesDone = new Map(); // the words searched → the songs found

  // Some services only answer the old-fashioned way: a <script> tag that calls back with the
  // answer (called JSONP). Apple's and Deezer's music searches both do. Gives back the answer.
  let callbackNumber = 0;
  function askWithScriptTag(address, callbackWord = 'callback') {
    return new Promise((resolve, reject) => {
      callbackNumber += 1;
      const callbackName = `pinsMusicAnswer${callbackNumber}`;
      const script = document.createElement('script');
      const WAIT_MS = 8000;
      const cleanUp = () => {
        clearTimeout(timer);
        delete window[callbackName];
        script.remove();
      };
      const timer = setTimeout(() => {
        cleanUp();
        reject(new Error('no answer'));
      }, WAIT_MS);
      window[callbackName] = answer => {
        cleanUp();
        resolve(answer);
      };
      script.onerror = () => {
        cleanUp();
        reject(new Error('could not load'));
      };
      const joiner = address.includes('?') ? '&' : '?';
      script.src = `${address}${joiner}${callbackWord}=${callbackName}`;
      document.head.appendChild(script);
    });
  }

  // Apple's songs: asked the normal way first, and the old-fashioned way if that's refused
  async function appleSongs(words) {
    const search = new URL('https://itunes.apple.com/search');
    search.searchParams.set('term', words);
    search.searchParams.set('media', 'music');
    search.searchParams.set('entity', 'song');
    search.searchParams.set('limit', String(SONGS_FROM_EACH_CATALOG));
    let answer;
    try {
      const response = await fetch(search);
      if (!response.ok) throw new Error('Apple answered ' + response.status);
      answer = await response.json();
    } catch (error) {
      answer = await askWithScriptTag(search.toString());
    }
    return (answer.results || [])
      .filter(result => result.previewUrl)
      .map(result => ({
        title: result.trackName,
        artist: result.artistName,
        art: String(result.artworkUrl100 || '').replace('100x100', '200x200'),
        preview: result.previewUrl,
        start: 0
      }));
  }

  // Deezer's songs. Their preview links stop working after a few hours, so each song keeps its
  // Deezer number too: playing it later gets a fresh link (see freshDeezerPreview).
  async function deezerSongs(words) {
    const address = `https://api.deezer.com/search?q=${encodeURIComponent(words)}&limit=${SONGS_FROM_EACH_CATALOG}&output=jsonp`;
    const answer = await askWithScriptTag(address);
    return (answer.data || [])
      .filter(track => track.preview)
      .map(track => ({
        title: track.title,
        artist: track.artist ? track.artist.name : '',
        art: track.album ? track.album.cover_medium : '',
        preview: track.preview,
        start: 0,
        deezerId: track.id
      }));
  }

  // a fresh preview link for a Deezer song (or null)
  async function freshDeezerPreview(deezerId) {
    try {
      const track = await askWithScriptTag(`https://api.deezer.com/track/${deezerId}?output=jsonp`);
      return track.preview || null;
    } catch (error) {
      return null;
    }
  }

  // one catalog's songs for these words, remembered so the same words are never asked twice
  function songsFrom(catalog, words) {
    const key = `${catalog}:${words}`;
    if (!songSearchesDone.has(key)) {
      const asking = catalog === 'apple' ? appleSongs(words) : deezerSongs(words);
      // a failed search is forgotten, so it can be tried again
      asking.catch(() => songSearchesDone.delete(key));
      songSearchesDone.set(key, asking);
    }
    return songSearchesDone.get(key);
  }

  // Deezer's songs first (they answer fastest), then Apple's, leaving out the same song found twice
  function mergeSongs(fromDeezer, fromApple) {
    const songs = [];
    const alreadyListed = new Set();
    const songKey = song => `${song.title}|${song.artist}`.toLowerCase().replace(/[^a-z0-9|]/g, '');
    for (const list of [fromDeezer, fromApple]) {
      for (const song of list) {
        const key = songKey(song);
        if (alreadyListed.has(key)) continue;
        alreadyListed.add(key);
        songs.push(song);
      }
    }
    return songs.slice(0, MOST_SONGS_SHOWN);
  }

  // the song picker: search, tap ▶ to hear it, tap the song to add it
  function openMusicPicker(whenPicked) {
    const picker = document.createElement('div');
    picker.className = 'photo-menu music-picker';
    picker.innerHTML = `<div class="photo-menu-panel mp-panel" role="dialog" aria-modal="true" aria-label="Add music">
        <div class="mp-top"><b>Add music</b><button type="button" class="ic mp-close" aria-label="Close">×</button></div>
        <input type="search" class="mp-search" placeholder="Search any song or artist" enterkeyhint="search" autocomplete="off">
        <div class="mp-list" role="list"><p class="muted mp-note">Loading songs…</p></div>
      </div>`;
    document.body.appendChild(picker);
    const input = picker.querySelector('.mp-search');
    const list = picker.querySelector('.mp-list');
    let songs = [];
    let searchNumber = 0;
    let appleWait = null;
    /* Songs show up while you type: Deezer is asked at every letter (it answers fast and doesn't
       mind), and Apple once you slow down for a moment (Apple only allows about 20 searches a
       minute from one phone). Each catalog's songs show the moment they arrive. */
    const APPLE_WAIT_MS = 350;

    function show(words) {
      const thisSearch = ++searchNumber;
      const searchWords = (words || 'top hits').trim().toLowerCase();
      let fromDeezer = [];
      let fromApple = [];
      let answered = 0;
      let failed = 0;
      const catalogsAsked = 2; // Deezer now, Apple in a moment
      const isCurrent = () => thisSearch === searchNumber;

      function arrived(catalog, found) {
        if (!isCurrent()) return; // a newer search started
        answered += 1;
        if (catalog === 'apple') fromApple = found;
        else fromDeezer = found;
        drawSongs(mergeSongs(fromDeezer, fromApple), answered + failed >= catalogsAsked);
      }
      function failedToAnswer() {
        if (!isCurrent()) return;
        failed += 1;
        const everyCatalogDone = answered + failed >= catalogsAsked;
        if (everyCatalogDone && !answered) {
          list.innerHTML = '<p class="muted mp-note">Couldn’t reach the music search. Check your connection.</p>';
        } else if (everyCatalogDone) {
          drawSongs(mergeSongs(fromDeezer, fromApple), true);
        }
      }

      songsFrom('deezer', searchWords).then(found => arrived('deezer', found), failedToAnswer);
      clearTimeout(appleWait);
      appleWait = setTimeout(() => {
        if (!isCurrent()) return;
        songsFrom('apple', searchWords).then(found => arrived('apple', found), failedToAnswer);
      }, APPLE_WAIT_MS);
    }

    function drawSongs(found, finished) {
        songs = found;
        if (!songs.length && !finished) return; // keep the last list up until someone has songs
        list.innerHTML = songs.length ? songs.map((song, index) => `
          <div class="mp-song" role="listitem">
            <button type="button" class="mp-pick" data-pick="${index}">
              <img src="${esc(song.art)}" alt="" loading="lazy">
              <span><b>${esc(song.title)}</b><small>${esc(song.artist)}</small></span>
            </button>
            <button type="button" class="mp-play" data-play="${index}" aria-label="Play a bit of ${esc(song.title)}">${SONG_PLAY_ICON}</button>
          </div>`).join('') : '<p class="muted mp-note">No songs found. Try other words.</p>';
    }

    function closePicker() {
      stopSong();
      picker.classList.add('closing');
      setTimeout(() => picker.remove(), 220);
    }

    input.addEventListener('input', () => {
      show(input.value.trim());
    });
    picker.addEventListener('click', event => {
      if (event.target === picker || event.target.closest('.mp-close')) {
        closePicker();
        return;
      }
      const playButton = event.target.closest('[data-play]');
      if (playButton) {
        const song = songs[Number(playButton.dataset.play)];
        const alreadyPlaying = songOn && songOn.preview === song.preview && !songPlayer.paused;
        list.querySelectorAll('.mp-play').forEach(button => {
          button.innerHTML = SONG_PLAY_ICON;
        });
        if (alreadyPlaying) {
          stopSong();
        } else {
          const wasMuted = musicMuted;
          musicMuted = false; // you asked to hear it
          playSong(song);
          musicMuted = wasMuted;
          playButton.innerHTML = PAUSE_ICON;
        }
        return;
      }
      const pickButton = event.target.closest('[data-pick]');
      if (pickButton) {
        const song = { ...songs[Number(pickButton.dataset.pick)] };
        closePicker();
        whenPicked(song);
      }
    });
    show('');
    setTimeout(() => input.focus({ preventScroll: true }), 250);
  }

  const SONG_PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>';
  const PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5.5" width="4" height="13" rx="1" fill="currentColor"/><rect x="13.5" y="5.5" width="4" height="13" rx="1" fill="currentColor"/></svg>';
  const NOTE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6" cy="18" r="3" fill="currentColor"/><circle cx="17" cy="16" r="3" fill="currentColor"/></svg>';
  const SOUND_ON_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const SOUND_OFF_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

  // the music row in Pin in: "Add music", or the song you picked
  function drawDraftMusic() {
    const row = $('#composeMusic');
    if (!row) return;
    drawSongRowInto(row);
  }

  // the song row's insides: "Add music", or the picked song (draftMusic) with ▶, × and its waveform.
  // Pin in uses it, and so does Edit post.
  function drawSongRowInto(row) {
    if (!draftMusic) {
      row.innerHTML = `<button type="button" class="add-music" data-act="addmusic">${NOTE_ICON}<span>Add music</span></button>`;
      return;
    }
    const playing = songOn && songOn.preview === draftMusic.preview && !songPlayer.paused;
    row.innerHTML = `<div class="music-chip">
        <img src="${esc(draftMusic.art)}" alt="">
        <span class="mc-text"><b>${esc(draftMusic.title)}</b><small>${esc(draftMusic.artist)}</small></span>
        <button type="button" class="mc-btn" data-act="previewmusic" aria-label="${playing ? 'Pause' : 'Play'}">${playing ? PAUSE_ICON : SONG_PLAY_ICON}</button>
        <button type="button" class="mc-btn" data-act="removemusic" aria-label="Remove song">×</button>
      </div>
      ${songWaveHtml(draftMusic)}`;
    drawSongShape(draftMusic);
    followThePlayhead();
  }

  // the song row's buttons (add, play/pause, remove, a length). redraw: draws the row again afterwards.
  function doSongButton(act, redraw, button) {
    if (act === 'addmusic') {
      openMusicPicker(song => {
        draftMusic = song;
        redraw();
      });
      return;
    }
    if (act === 'previewmusic') {
      const playing = songOn && songOn.preview === draftMusic.preview && !songPlayer.paused;
      if (playing) {
        stopSong();
      } else {
        const wasMuted = musicMuted;
        musicMuted = false; // you asked to hear it
        playSong(draftMusic);
        songPlayer.currentTime = draftMusic.start || 0;
        musicMuted = wasMuted;
      }
      redraw();
      return;
    }
    if (act === 'removemusic') {
      stopSong();
      draftMusic = null;
      redraw();
      return;
    }
    if (act === 'songlength' && button) pickSongLength(button);
  }

  // a length button (5s, 10s...): the box grows or shrinks, staying inside the clip, and you hear it
  function pickSongLength(button) {
    if (!draftMusic) return;
    draftMusic.length = Number(button.dataset.length);
    draftMusic.start = Math.min(draftMusic.start || 0, latestStartOf(draftMusic));
    const row = button.closest('.song-wave-row');
    for (const other of row.querySelectorAll('.sw-length')) other.classList.toggle('on', other === button);
    const wave = row.querySelector('.song-wave');
    wave.setAttribute('aria-valuemax', latestStartOf(draftMusic));
    showSongStart(wave, draftMusic.start);
    hearSongAt(draftMusic.start);
  }

  /* ---------- the song's waveform ----------
     Under the song you picked: the shape of the song's sound, drawn as bars (worked out from
     the song itself). Slide your finger along it to hear any part. The bright box is the part
     that plays on your post: where you leave it is where the song starts.
     Apple and Deezer only let apps play a 30-second clip of each song, so the waveform is that clip. */
  const SONG_CLIP_SECONDS = 30;
  const SONG_PART_SECONDS = 15;                  // how long the song plays on a post, unless you pick another length
  const SONG_LENGTH_CHOICES = [5, 10, 15, 20, 30]; // the lengths you can pick (like Instagram's)
  const WAVE_BARS = 72;
  const SEEK_EVERY_MS = 220;    // while sliding, jump the song at most this often (jumping more often stutters)
  const songShapes = new Map(); // a song's preview address → its bar heights (0 to 1)

  // how long a song plays on its post, and the latest it can start so that whole part fits in the clip
  function partLengthOf(song) {
    return song.length || SONG_PART_SECONDS;
  }
  function latestStartOf(song) {
    return SONG_CLIP_SECONDS - partLengthOf(song);
  }

  // 0:03, or 0:03.4 when it starts part way through a second
  function clockTime(seconds) {
    const tenths = Math.max(0, Math.round(seconds * 10));
    const wholeSeconds = Math.floor(tenths / 10);
    const minutes = Math.floor(wholeSeconds / 60);
    const secondsText = String(wholeSeconds % 60).padStart(2, '0');
    const tenthText = tenths % 10 ? `.${tenths % 10}` : '';
    return `${minutes}:${secondsText}${tenthText}`;
  }

  // made-up bars to show until the real shape has been worked out
  function standInShape(song) {
    let seed = 7;
    for (const letter of `${song.title}${song.artist}`) seed = (seed * 31 + letter.charCodeAt(0)) | 0;
    const heights = [];
    for (let bar = 0; bar < WAVE_BARS; bar++) {
      seed = (Math.imul(seed ^ (seed >>> 15), 2246822507) + 1) | 0;
      heights.push(0.3 + ((seed >>> 0) % 1000) / 1000 * 0.5);
    }
    return heights;
  }

  // downloads the clip and measures how loud each slice of it is
  async function measureSongShape(song) {
    if (songShapes.has(song.preview)) return songShapes.get(song.preview);
    const response = await fetch(song.preview);
    const sound = await response.arrayBuffer();
    const AudioMaker = window.AudioContext || window.webkitAudioContext;
    const audio = new AudioMaker();
    const decoded = await new Promise((resolve, reject) => {
      const decoding = audio.decodeAudioData(sound, resolve, reject);
      // newer browsers also hand back a promise: its failure is already handled by reject above
      if (decoding && decoding.catch) decoding.catch(() => {});
    });
    if (audio.close) audio.close();
    const samples = decoded.getChannelData(0);
    const samplesPerBar = Math.floor(samples.length / WAVE_BARS);
    const SAMPLE_SKIP = 16; // every 16th sample is plenty to measure loudness
    const loudness = [];
    for (let bar = 0; bar < WAVE_BARS; bar++) {
      let total = 0;
      let counted = 0;
      for (let i = bar * samplesPerBar; i < (bar + 1) * samplesPerBar; i += SAMPLE_SKIP) {
        total += samples[i] * samples[i];
        counted += 1;
      }
      loudness.push(Math.sqrt(total / Math.max(1, counted)));
    }
    const loudest = Math.max(...loudness, 0.0001);
    const heights = loudness.map(level => 0.12 + 0.88 * Math.sqrt(level / loudest));
    songShapes.set(song.preview, heights);
    return heights;
  }

  function barsHtml(heights) {
    return heights.map(height => `<i style="height:${Math.round(height * 100)}%"></i>`).join('');
  }

  function songWaveHtml(song) {
    const heights = songShapes.get(song.preview) || standInShape(song);
    const start = Math.min(song.start || 0, latestStartOf(song));
    const length = partLengthOf(song);
    const lengthButtons = SONG_LENGTH_CHOICES.map(seconds => {
      const picked = seconds === length ? ' on' : '';
      return `<button type="button" class="sw-length${picked}" data-act="songlength" data-length="${seconds}">${seconds}s</button>`;
    }).join('');
    return `<div class="song-wave-row">
        <div class="song-wave" id="songWave" role="slider" tabindex="0" aria-label="Where the song starts on your post"
          aria-valuemin="0" aria-valuemax="${latestStartOf(song)}" aria-valuenow="${start}" aria-valuetext="${clockTime(start)}"
          style="--part-start:${start / SONG_CLIP_SECONDS * 100}%;--part-end:${(start + length) / SONG_CLIP_SECONDS * 100}%">
          <div class="sw-bars">${barsHtml(heights)}</div>
          <div class="sw-bars lit" aria-hidden="true">${barsHtml(heights)}</div>
          <div class="sw-part" aria-hidden="true"><span class="sw-bubble">${clockTime(start)}</span></div>
          <span class="sw-playhead" aria-hidden="true"></span>
        </div>
        <div class="sw-times"><span>Starts at <b class="sw-start">${clockTime(start)}</b></span><span>Drag the box to pick the part</span></div>
        <div class="sw-lengths" role="group" aria-label="How long the song plays">${lengthButtons}</div>
      </div>`;
  }

  // swaps the stand-in bars for the song's real shape once it's measured
  function drawSongShape(song) {
    if (songShapes.has(song.preview)) return;
    measureSongShape(song).then(heights => {
      const wave = document.getElementById('songWave');
      if (!wave || !draftMusic || draftMusic.preview !== song.preview) return;
      for (const bars of wave.querySelectorAll('.sw-bars')) bars.innerHTML = barsHtml(heights);
    }).catch(() => {
      // couldn't download it (an old link, or no connection): the stand-in bars stay
    });
  }

  function showSongStart(wave, start) {
    const length = draftMusic ? partLengthOf(draftMusic) : SONG_PART_SECONDS;
    wave.style.setProperty('--part-start', `${start / SONG_CLIP_SECONDS * 100}%`);
    wave.style.setProperty('--part-end', `${(start + length) / SONG_CLIP_SECONDS * 100}%`);
    wave.setAttribute('aria-valuenow', start);
    wave.setAttribute('aria-valuetext', clockTime(start));
    const timeText = clockTime(start);
    const label = wave.parentElement.querySelector('.sw-start');
    if (label) label.textContent = timeText;
    const bubble = wave.querySelector('.sw-bubble');
    if (bubble) bubble.textContent = timeText;
  }

  // the thin line that shows where the song is while it plays
  let playheadRunning = false;
  function followThePlayhead() {
    if (playheadRunning) return;
    playheadRunning = true;
    function step() {
      const wave = document.getElementById('songWave');
      if (!wave || !draftMusic) {
        playheadRunning = false;
        return;
      }
      const playingThisSong = songOn && songOn.preview === draftMusic.preview && !songPlayer.paused;
      wave.classList.toggle('playing', playingThisSong);
      if (playingThisSong) {
        const where = Math.min(1, songPlayer.currentTime / SONG_CLIP_SECONDS);
        wave.style.setProperty('--playhead', `${where * 100}%`);
      }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // hears the song from a moment in the clip
  function hearSongAt(seconds) {
    const wasMuted = musicMuted;
    musicMuted = false; // you asked to hear it
    playSong(draftMusic);
    musicMuted = wasMuted;
    try {
      songPlayer.currentTime = seconds;
    } catch (error) {
      // not loaded far enough yet: it starts from the beginning
    }
  }

  // sliding along the waveform
  let waveSlide = null;
  document.addEventListener('pointerdown', event => {
    const wave = event.target.closest('#songWave');
    if (!wave || !draftMusic) return;
    event.preventDefault();
    const box = wave.getBoundingClientRect();
    const secondsAt = clientX => Math.max(0, Math.min(SONG_CLIP_SECONDS, (clientX - box.left) / box.width * SONG_CLIP_SECONDS));
    const startNow = draftMusic.start || 0;
    const touched = secondsAt(event.clientX);
    const grabbedThePart = touched >= startNow && touched <= startNow + partLengthOf(draftMusic);
    waveSlide = { wave, secondsAt, x: event.clientX, width: box.width, startNow, grabbedThePart, lastSeek: 0, frame: 0 };
    draftMusic.scrubbing = true;
    wave.classList.add('sliding');
    try {
      wave.setPointerCapture(event.pointerId);
    } catch (error) {}
    moveWaveSlide(event.clientX, true);
  });
  function moveWaveSlide(clientX, rightAway) {
    const slide = waveSlide;
    const fingerSeconds = slide.secondsAt(clientX);
    let start;
    let hearFrom;
    if (slide.grabbedThePart) {
      // dragging the bright box: it moves exactly with your finger, and you hear where it starts
      const moved = (clientX - slide.x) / slide.width * SONG_CLIP_SECONDS;
      start = slide.startNow + moved;
      hearFrom = null;
    } else {
      // sliding anywhere else: you hear right where your finger is, and the box follows
      start = fingerSeconds;
      hearFrom = fingerSeconds;
    }
    // to the tenth of a second, so it lands exactly where you leave it
    const latestStart = latestStartOf(draftMusic);
    start = Math.round(Math.max(0, Math.min(latestStart, start)) * 10) / 10;
    if (hearFrom === null) hearFrom = start;
    draftMusic.start = start;
    showSongStart(slide.wave, start);
    slide.wave.style.setProperty('--playhead', `${hearFrom / SONG_CLIP_SECONDS * 100}%`);
    const now = Date.now();
    if (rightAway || now - slide.lastSeek > SEEK_EVERY_MS) {
      slide.lastSeek = now;
      hearSongAt(hearFrom);
    }
  }
  // the box is moved once per screen frame (phones send finger moves faster than that), so it glides
  document.addEventListener('pointermove', event => {
    if (!waveSlide) return;
    waveSlide.fingerX = event.clientX;
    if (waveSlide.frame) return;
    waveSlide.frame = requestAnimationFrame(() => {
      if (!waveSlide) return;
      waveSlide.frame = 0;
      moveWaveSlide(waveSlide.fingerX, false);
    });
  });
  function endWaveSlide() {
    if (!waveSlide) return;
    const slide = waveSlide;
    cancelAnimationFrame(slide.frame);
    if (slide.fingerX != null) moveWaveSlide(slide.fingerX, false); // the very last spot your finger was
    slide.wave.classList.remove('sliding');
    waveSlide = null;
    if (!draftMusic) return;
    delete draftMusic.scrubbing;
    hearSongAt(draftMusic.start || 0); // you hear your part from its start
  }
  document.addEventListener('pointerup', endWaveSlide);
  document.addEventListener('pointercancel', endWaveSlide);
  // arrow keys move the start a second at a time
  document.addEventListener('keydown', event => {
    const wave = event.target.closest && event.target.closest('#songWave');
    if (!wave || !draftMusic) return;
    const keySteps = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    if (!(event.key in keySteps)) return;
    event.preventDefault();
    const latestStart = latestStartOf(draftMusic);
    draftMusic.start = Math.max(0, Math.min(latestStart, Math.round((draftMusic.start || 0) + keySteps[event.key])));
    showSongStart(wave, draftMusic.start);
    hearSongAt(draftMusic.start);
  });

  // on a post, the song plays just its part (from where it starts, for its length) over and over
  songPlayer.addEventListener('timeupdate', () => {
    if (!songOn || songOn.scrubbing) return;
    const pickingASong = document.querySelector('.music-picker'); // the picker plays the whole clip
    if (pickingASong) return;
    const start = songOn.start || 0;
    const pastThePart = songPlayer.currentTime >= start + partLengthOf(songOn);
    const beforeThePart = songPlayer.currentTime < start - 0.5; // the clip looped back to 0:00
    if (pastThePart || beforeThePart) songPlayer.currentTime = start;
  });

  // playing the right song for the post on screen (see followPost)
  function syncPostMusic(pid) {
    const post = postById(pid);
    if (post && post.music) {
      playSong(post.music);
    } else {
      stopSong();
    }
  }

  /* ---------- warped glass (Chrome only) ----------
     Chrome can bend what's behind the glass buttons through an SVG filter: a gentle ripple, like
     looking through thick poured glass (style.css "Dark glass on the home screen"). Safari and
     iPhones can't, so they skip this and keep the blurred dark glass. */
  const canWarpGlass = /Chrome\//.test(navigator.userAgent) && !/Edg\/|CriOS|iPhone|iPad/.test(navigator.userAgent);
  if (canWarpGlass) {
    const warpFilter = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    warpFilter.setAttribute('width', '0');
    warpFilter.setAttribute('height', '0');
    warpFilter.setAttribute('aria-hidden', 'true');
    warpFilter.style.position = 'absolute';
    warpFilter.innerHTML = `<filter id="pinsGlassWarp" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves="2" seed="7" result="ripples"/>
        <feDisplacementMap in="SourceGraphic" in2="ripples" scale="22" xChannelSelector="R" yChannelSelector="G"/>
      </filter>`;
    document.body.appendChild(warpFilter);
    document.documentElement.classList.add('warp-glass');
  }

  /* ---------- a song only plays while you can see what it belongs to ----------
     A post's song plays while the post window is open, a story's while the story is open, and a
     picked song while the song picker, Pin in or Edit post shows it. When none of those is on
     screen, or Pins is in the background (another app, or the phone locked), the song stops right away.
     Coming back to Pins: the post or story you were on plays its song again. */
  const SONG_CHECK_EVERY_MS = 400;
  let songBeforeLeaving = null; // the post or story song that was playing when Pins went to the background

  function postOrStoryOpen() {
    const viewerOpen = !$('#viewer').hidden;
    const storyOpen = !$('#story').hidden;
    return viewerOpen || storyOpen;
  }

  function somethingShowsTheSong() {
    if (document.visibilityState !== 'visible') return false;
    const pickerOpen = Boolean(document.querySelector('.music-picker'));
    const sheetEl = $('#sheet');
    const pinInShowsSong = !sheetEl.hidden && Boolean(sheetEl.querySelector('#composeMusic .music-chip'));
    const editShowsSong = Boolean(document.querySelector('.photo-menu:not(.closing) .edit-song-row .music-chip'));
    return postOrStoryOpen() || pickerOpen || pinInShowsSong || editShowsSong;
  }

  function stopSongNobodySees() {
    const nothingPlaying = !songOn && songPlayer.paused;
    if (nothingPlaying) return;
    if (somethingShowsTheSong()) return;
    stopSong();
  }
  setInterval(stopSongNobodySees, SONG_CHECK_EVERY_MS); // a backup check

  // the moment a window opens or closes (something's "hidden" changes, or a menu comes or goes),
  // the check runs right away, so the song stops with no delay
  const watchWindowsForSongs = new MutationObserver(stopSongNobodySees);
  // (two different elements: watching the same element twice would replace the first watch)
  watchWindowsForSongs.observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeFilter: ['hidden']
  });
  watchWindowsForSongs.observe(document.body, { childList: true });

  function whenPinsHidesOrShows() {
    if (document.visibilityState !== 'visible') {
      // remember the post's song, so it can come back
      songBeforeLeaving = postOrStoryOpen() ? songOn : null;
      stopSong();
      return;
    }
    const songToBringBack = songBeforeLeaving;
    songBeforeLeaving = null;
    if (songToBringBack && postOrStoryOpen()) playSong(songToBringBack);
  }
  document.addEventListener('visibilitychange', whenPinsHidesOrShows);
  window.addEventListener('pagehide', () => stopSong());

  /* Instagram's little round sound button, in the bottom right corner of a post's photo.
     It only shows on posts with a song. Both icons are inside it, and the CSS cross-fades between them. */
  function photoMuteButtonHtml(post) {
    if (!post.music) return '';
    const stateClass = musicMuted ? ' muted' : '';
    const turnTo = musicMuted ? 'on' : 'off';
    return `<button type="button" class="media-mute${stateClass}" data-act="postmusic" data-pid="${esc(post.id)}" aria-label="Turn the sound ${turnTo}">` +
      `<span class="mm-icon mm-on">${SOUND_ON_ICON}</span><span class="mm-icon mm-off">${SOUND_OFF_ICON}</span></button>`;
  }

  // the song goes quiet gently instead of cutting off (phones that don't let pages change the volume just stop it)
  const SONG_FADE_OUT_MS = 280;
  function fadeSongOut() {
    songOn = null;
    const startVolume = songPlayer.volume;
    songPlayer.volume = startVolume / 2;
    const canChangeVolume = Math.abs(songPlayer.volume - startVolume / 2) < 0.01;
    if (!canChangeVolume || startVolume === 0) {
      songPlayer.pause();
      return;
    }
    const startedAt = performance.now();
    function quieter() {
      if (songOn) return; // you turned the sound back on while it was fading
      const share = Math.min(1, (performance.now() - startedAt) / SONG_FADE_OUT_MS);
      songPlayer.volume = startVolume * (1 - share);
      if (share < 1) {
        requestAnimationFrame(quieter);
        return;
      }
      songPlayer.pause();
    }
    requestAnimationFrame(quieter);
  }

  function postMusicHtml(post) {
    if (!post.music) return '';
    return `<button type="button" class="vp-music${musicMuted ? ' muted' : ''}" data-act="postmusic" data-pid="${esc(post.id)}"
      aria-label="${esc(post.music.title)} by ${esc(post.music.artist)}. Tap to turn the sound ${musicMuted ? 'on' : 'off'}">
      ${NOTE_ICON}<span class="vp-music-name">${esc(post.music.title)} · ${esc(post.music.artist)}</span>
      <span class="vp-sound">${musicMuted ? SOUND_OFF_ICON : SOUND_ON_ICON}</span></button>`;
  }

  // a new story: offer to add a song to it
  function offerMusicForStory(storyItem) {
    const choices = `
      <p class="leave-question"><b>Add music to your story?</b></p>
      <button type="button" data-story-music="add">Add music</button>
      <button type="button" data-story-music="skip">Not now</button>`;
    const { menu, close } = openSlideUpMenu(choices, 'Add music to your story');
    menu.addEventListener('click', event => {
      const choice = event.target.closest('[data-story-music]');
      if (!choice) return;
      close();
      if (choice.dataset.storyMusic !== 'add') return;
      openMusicPicker(song => {
        storyItem.music = song;
        if (save()) toast(`Added “${song.title}” to your story`);
      });
    });
  }

  /* ---------- the dial slider ----------
     A ruler of tick marks that slides under a fixed needle in the middle, like the dial on a camera.
     Drag it left or right (or use the arrow keys) and the number above the needle changes.
     The ticks between the resting point and the value light up. Double-tap puts it back to rest.
     Every slider in the photo editor is one of these. */
  const DIAL_TICK_GAP = 9;        // pixels between tick marks
  const DIAL_TICKS_WANTED = 80;   // about how many ticks a dial has from end to end
  const DIAL_MAJOR_EVERY = 5;     // every fifth tick is a taller one
  const DOUBLE_TAP_MS = 300;

  function dialHtml(name, label) {
    return `<div class="dial" data-dial="${name}" role="slider" tabindex="0" aria-label="${esc(label)}">
        <span class="dial-label">${esc(label)}</span>
        <output class="dial-number"></output>
        <div class="dial-window"><div class="dial-ruler"></div><span class="dial-needle"></span></div>
      </div>`;
  }

  // brings a dial to life. options: min, max, step, value, rest (where it lights up from and
  // double-tap goes back to), format(value) for the number, onChange(value) while it moves
  function setUpDial(dial, options) {
    const { min, max, step, format, onChange } = options;
    const rest = options.rest === undefined ? Math.max(min, Math.min(max, 0)) : options.rest;
    let value = options.value;
    const ruler = dial.querySelector('.dial-ruler');
    const number = dial.querySelector('.dial-number');
    dial.setAttribute('aria-valuemin', min);
    dial.setAttribute('aria-valuemax', max);

    // the gap between ticks, in the dial's own units: a round number near the wanted tick count
    const roughTickStep = (max - min) / DIAL_TICKS_WANTED;
    let tickStep = step;
    for (const times of [1, 2, 5, 10, 20, 25, 50, 100]) {
      tickStep = step * times;
      if (tickStep >= roughTickStep) break;
    }
    const tickCount = Math.round((max - min) / tickStep);
    const ticks = [];
    let ticksHtml = '';
    for (let k = 0; k <= tickCount; k++) {
      const tickValue = min + k * tickStep;
      const major = k % DIAL_MAJOR_EVERY === 0;
      const atRest = Math.abs(tickValue - rest) < tickStep / 2;
      ticksHtml += `<i class="dial-tick${major ? ' major' : ''}${atRest ? ' rest' : ''}" style="left:${k * DIAL_TICK_GAP}px"></i>`;
      ticks.push(tickValue);
    }
    ruler.innerHTML = ticksHtml;
    ruler.style.width = `${tickCount * DIAL_TICK_GAP}px`;
    const tickElements = [...ruler.children];

    function roundToStep(raw) {
      const stepped = Math.round((raw - min) / step) * step + min;
      const tidy = Number(stepped.toFixed(4)); // no 0.30000000000000004
      return Math.max(min, Math.min(max, tidy));
    }

    function show() {
      const offset = (value - min) / tickStep * DIAL_TICK_GAP;
      ruler.style.transform = `translateX(${-offset}px)`;
      number.textContent = format(value);
      dial.setAttribute('aria-valuenow', value);
      dial.setAttribute('aria-valuetext', format(value));
      const low = Math.min(rest, value);
      const high = Math.max(rest, value);
      tickElements.forEach((tick, k) => {
        tick.classList.toggle('lit', ticks[k] >= low - 1e-9 && ticks[k] <= high + 1e-9 && value !== rest);
      });
      dial.classList.toggle('moved', value !== rest);
    }

    function change(newValue) {
      if (newValue === value) return;
      const crossedRest = (value - rest) * (newValue - rest) <= 0 && newValue !== value;
      value = newValue;
      if (crossedRest && navigator.vibrate) navigator.vibrate(6); // a little click at the middle (Android)
      show();
      onChange(value);
    }

    // dragging: the ruler follows your finger
    let drag = null;
    let lastTapTime = 0;
    dial.addEventListener('pointerdown', event => {
      const now = Date.now();
      if (now - lastTapTime < DOUBLE_TAP_MS) {
        change(rest);
        lastTapTime = 0;
        return;
      }
      lastTapTime = now;
      drag = { x: event.clientX, startValue: value };
      dial.classList.add('dragging');
      try {
        dial.setPointerCapture(event.pointerId);
      } catch (error) {}
    });
    dial.addEventListener('pointermove', event => {
      if (!drag) return;
      const moved = event.clientX - drag.x;
      if (Math.abs(moved) > 4) lastTapTime = 0; // a drag, not a tap
      let raw = drag.startValue - moved / DIAL_TICK_GAP * tickStep;
      // the resting point is a little sticky, so it's easy to land on
      if (Math.abs(raw - rest) < tickStep * 0.6) raw = rest;
      change(roundToStep(raw));
    });
    const letGo = () => {
      drag = null;
      dial.classList.remove('dragging');
    };
    dial.addEventListener('pointerup', letGo);
    dial.addEventListener('pointercancel', letGo);
    dial.addEventListener('keydown', event => {
      const keySteps = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
      if (!(event.key in keySteps)) return;
      event.preventDefault();
      change(roundToStep(value + keySteps[event.key] * step));
    });

    show();
    return {
      set(newValue) {
        value = roundToStep(newValue);
        show();
      }
    };
  }

  /* ---------- photo editor ----------
     Filters, adjustments (brightness, contrast, saturation, warmth, tint, highlights, shadows,
     fade, vignette, grain, sharpness) and cropping. Cropping: drag any side of the box (or a
     corner) to cut the photo down, pinch the photo to zoom, drag it to move it, turn it, straighten it.
     Everything is worked out from the original photo each time, so you can change your mind as often as you like. */
  const EDIT_DEFAULTS = {
    filter: 'none',
    brightness: 0, contrast: 0, saturation: 0, warmth: 0, tint: 0, highlights: 0, shadows: 0,
    fade: 0, vignette: 0, grain: 0, sharpness: 0,
    shape: 'original', zoom: 1, moveX: 0, moveY: 0, turns: 0, straighten: 0,
    // the crop box: how far each side is pulled in, as a part of the photo's width or height
    cropLeft: 0, cropTop: 0, cropRight: 0, cropBottom: 0
  };
  // the settings that change the photo's shape and framing (not its colors)
  const FRAMING_KEYS = ['shape', 'zoom', 'moveX', 'moveY', 'turns', 'straighten', 'cropLeft', 'cropTop', 'cropRight', 'cropBottom'];
  // each filter nudges the same sliders you can move yourself
  const PHOTO_FILTERS = [
    ['none', 'Original', {}],
    ['bright', 'Bright', { brightness: 12, contrast: 8, saturation: 8 }],
    ['vivid', 'Vivid', { contrast: 18, saturation: 35 }],
    ['pop', 'Pop', { contrast: 25, saturation: 45, highlights: -15, shadows: 10 }],
    ['crisp', 'Crisp', { sharpness: 45, contrast: 15, highlights: -10, shadows: 12 }],
    ['warm', 'Golden', { warmth: 35, saturation: 10, brightness: 4 }],
    ['tropic', 'Tropic', { saturation: 30, warmth: 15, tint: -10, brightness: 5 }],
    ['cool', 'Breeze', { warmth: -30, brightness: 4 }],
    ['coast', 'Coast', { warmth: -15, contrast: 20, saturation: 20, highlights: 10 }],
    ['ocean', 'Ocean', { warmth: -40, saturation: 15, contrast: 10 }],
    ['sunset', 'Sunset', { warmth: 45, contrast: 12, saturation: 18, vignette: 30 }],
    ['dusk', 'Dusk', { warmth: 20, tint: 25, contrast: 10, vignette: 20 }],
    ['dreamy', 'Dreamy', { brightness: 10, fade: 30, highlights: 20, saturation: -5, tint: 10 }],
    ['fade', 'Faded', { fade: 45, contrast: -10, saturation: -15 }],
    ['matte', 'Matte', { fade: 40, contrast: -20, shadows: 15 }],
    ['film', 'Film', { fade: 25, grain: 35, warmth: 10, contrast: -5 }],
    ['retro', 'Retro', { warmth: 30, fade: 30, tint: 15, saturation: -10, grain: 20 }],
    ['moody', 'Moody', { contrast: 15, shadows: -20, saturation: -25, warmth: -10, vignette: 35 }],
    ['mono', 'Mono', { saturation: -100 }],
    ['silver', 'Silver', { saturation: -100, highlights: 20, fade: 20, grain: 20 }],
    ['noir', 'Noir', { saturation: -100, contrast: 35, vignette: 40 }]
  ];
  const ADJUST_TOOLS = [
    ['brightness', 'Brightness', -100, 100],
    ['contrast', 'Contrast', -100, 100],
    ['saturation', 'Saturation', -100, 100],
    ['warmth', 'Warmth', -100, 100],
    ['tint', 'Tint', -100, 100],
    ['highlights', 'Highlights', -100, 100],
    ['shadows', 'Shadows', -100, 100],
    ['fade', 'Fade', 0, 100],
    ['vignette', 'Vignette', 0, 100],
    ['grain', 'Grain', 0, 100],
    ['sharpness', 'Sharpen', 0, 100]
  ];
  // [key, name, width per height]. "Free" is any shape you drag the sides to.
  const CROP_SHAPES = [
    ['free', 'Free', null],
    ['original', 'Original', null],
    ['square', 'Square', 1],
    ['portrait', '4:5', 4 / 5],
    ['tall', '3:4', 3 / 4],
    ['story', '9:16', 9 / 16],
    ['wide', '16:9', 16 / 9]
  ];
  const PREVIEW_SIZE = 720;     // the longest side of the preview while you edit (kept small so it's quick)
  const LARGEST_SAVED_SIZE = PHOTO_LONGEST_SIDE; // the most a finished photo's longest side can be
  const SMALLEST_CROP = 0.12;   // the crop box can't get narrower or shorter than this part of the photo
  const MOST_ZOOM = 5;

  // the sliders' total: what you set yourself plus what the filter adds
  function totalAdjustments(settings) {
    const filter = PHOTO_FILTERS.find(item => item[0] === settings.filter) || PHOTO_FILTERS[0];
    const extra = filter[2];
    const total = {};
    for (const [key] of ADJUST_TOOLS) {
      total[key] = (settings[key] || 0) + (extra[key] || 0);
    }
    return total;
  }

  // the photo's own shape (width per height) once turned
  function turnedShape(image, settings) {
    const turnedSideways = settings.turns % 2 === 1;
    const photoWide = turnedSideways ? image.naturalHeight : image.naturalWidth;
    const photoTall = turnedSideways ? image.naturalWidth : image.naturalHeight;
    return photoWide / photoTall;
  }

  // draws the photo turned, cropped and edited, onto a new canvas no longer than longestSide.
  // wholeFrame: draw everything, ignoring the crop box (the Crop tab shows the box on top instead)
  function drawEditedPhoto(image, settings, longestSide, wholeFrame) {
    const angle = (settings.turns * 90 + settings.straighten) * Math.PI / 180;
    const frameShape = turnedShape(image, settings);
    const cropLeft = wholeFrame ? 0 : settings.cropLeft;
    const cropTop = wholeFrame ? 0 : settings.cropTop;
    const keptWide = wholeFrame ? 1 : 1 - settings.cropLeft - settings.cropRight;
    const keptTall = wholeFrame ? 1 : 1 - settings.cropTop - settings.cropBottom;
    const widthPerHeight = frameShape * keptWide / keptTall;
    // the finished size
    const width = widthPerHeight >= 1 ? longestSide : Math.round(longestSide * widthPerHeight);
    const height = widthPerHeight >= 1 ? Math.round(longestSide / widthPerHeight) : longestSide;
    // the size the whole (uncropped) frame would be at this scale
    const frameWidth = width / keptWide;
    const frameHeight = height / keptTall;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const pen = canvas.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    // how big the photo has to be so it fills the frame even when tilted
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    const fillScale = Math.max(
      (frameWidth * cos + frameHeight * sin) / image.naturalWidth,
      (frameWidth * sin + frameHeight * cos) / image.naturalHeight
    );
    const scale = fillScale * settings.zoom;
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, width, height);
    // slide the frame so the crop box's corner is at the canvas's corner
    pen.translate(-cropLeft * frameWidth, -cropTop * frameHeight);
    pen.translate(frameWidth / 2 + settings.moveX * frameWidth, frameHeight / 2 + settings.moveY * frameHeight);
    pen.rotate(angle);
    pen.scale(scale, scale);
    pen.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
    pen.setTransform(1, 0, 0, 1, 0, 0);
    adjustColors(pen, width, height, totalAdjustments(settings));
    return canvas;
  }

  // the longest side the finished photo can have without making up pixels the photo doesn't have
  function fullQualitySize(image, settings) {
    const turnedSideways = settings.turns % 2 === 1;
    const photoWide = turnedSideways ? image.naturalHeight : image.naturalWidth;
    const photoTall = turnedSideways ? image.naturalWidth : image.naturalHeight;
    const keptWide = 1 - settings.cropLeft - settings.cropRight;
    const keptTall = 1 - settings.cropTop - settings.cropBottom;
    const realPixels = Math.max(photoWide * keptWide, photoTall * keptTall) / settings.zoom;
    return Math.round(Math.min(LARGEST_SAVED_SIZE, realPixels));
  }

  // how far the photo can be moved before an edge would show (as a part of the frame's size)
  function farthestMove(settings) {
    const room = (settings.zoom - 1) / 2;
    return { x: room, y: room };
  }

  // the same random-looking number for the same pixel every time, so grain doesn't flicker
  function grainNoise(pixelNumber) {
    let hash = Math.imul(pixelNumber ^ 0x9e3779b9, 0x85ebca6b);
    hash ^= hash >>> 13;
    hash = Math.imul(hash, 0xc2b2ae35);
    hash ^= hash >>> 16;
    return ((hash >>> 0) % 1000) / 1000 - 0.5; // between -0.5 and 0.5
  }

  // every color adjustment, pixel by pixel
  function adjustColors(pen, width, height, adjust) {
    const nothingToDo = ADJUST_TOOLS.every(([key]) => !adjust[key]);
    if (nothingToDo) return;
    const picture = pen.getImageData(0, 0, width, height);
    const pixels = picture.data;
    const brightness = adjust.brightness * 1.1;
    const contrastLevel = adjust.contrast * 1.28;
    const contrast = (259 * (contrastLevel + 255)) / (255 * (259 - contrastLevel));
    const saturation = 1 + adjust.saturation / 100;
    const warmth = adjust.warmth * 0.35;
    const tint = adjust.tint * 0.3;           // more than 0: pinker. Less than 0: greener
    const highlights = adjust.highlights * 0.6;
    const shadows = adjust.shadows * 0.6;
    const fade = adjust.fade / 100 * 0.3;
    const vignette = adjust.vignette / 100 * 0.7;
    // grain is measured against the photo's size, so it looks the same in the preview and the saved photo
    const grain = adjust.grain * 0.9;
    const grainSize = Math.max(1, Math.round(Math.max(width, height) / 900));
    const middleX = width / 2;
    const middleY = height / 2;
    const cornerDistance = Math.hypot(middleX, middleY);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        let red = pixels[i];
        let green = pixels[i + 1];
        let blue = pixels[i + 2];
        // brightness
        red += brightness;
        green += brightness;
        blue += brightness;
        // highlights and shadows: only the bright parts, or only the dark parts, get lighter or darker
        if (highlights || shadows) {
          const light = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
          const brightShare = Math.max(0, Math.min(1, (light - 0.45) / 0.55));
          const darkShare = Math.max(0, Math.min(1, (0.55 - light) / 0.55));
          const lift = highlights * brightShare * brightShare + shadows * darkShare * darkShare;
          red += lift;
          green += lift;
          blue += lift;
        }
        // contrast: push away from (or toward) the middle grey
        red = contrast * (red - 128) + 128;
        green = contrast * (green - 128) + 128;
        blue = contrast * (blue - 128) + 128;
        // saturation: away from (or toward) the pixel's own grey
        const grey = 0.299 * red + 0.587 * green + 0.114 * blue;
        red = grey + (red - grey) * saturation;
        green = grey + (green - grey) * saturation;
        blue = grey + (blue - grey) * saturation;
        // warmth: more orange, or more blue
        red += warmth;
        blue -= warmth;
        // tint: more magenta, or more green
        red += tint * 0.4;
        green -= tint;
        blue += tint * 0.4;
        // fade: lifts the darks and softens the brights, like an old print
        red = red * (1 - fade) + 75 * fade;
        green = green * (1 - fade) + 75 * fade;
        blue = blue * (1 - fade) + 75 * fade;
        // vignette: darker toward the corners
        if (vignette) {
          const distance = Math.hypot(x - middleX, y - middleY) / cornerDistance;
          const darken = 1 - vignette * distance * distance;
          red *= darken;
          green *= darken;
          blue *= darken;
        }
        // grain: a fine speckle, like film
        if (grain) {
          const speck = grainNoise(Math.floor(y / grainSize) * 65536 + Math.floor(x / grainSize)) * grain;
          red += speck;
          green += speck;
          blue += speck;
        }
        pixels[i] = red;      // the canvas keeps every value between 0 and 255 by itself
        pixels[i + 1] = green;
        pixels[i + 2] = blue;
      }
    }
    if (adjust.sharpness) sharpenPixels(pixels, width, height, adjust.sharpness / 100);
    pen.putImageData(picture, 0, 0);
  }

  // sharpen: each pixel moves away from the average of its four neighbours
  function sharpenPixels(pixels, width, height, amount) {
    const before = new Uint8ClampedArray(pixels);
    const strength = amount * 0.8;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const i = (y * width + x) * 4;
        for (let channel = 0; channel < 3; channel++) {
          const here = before[i + channel];
          const neighbours = before[i - 4 + channel] + before[i + 4 + channel] +
            before[i - width * 4 + channel] + before[i + width * 4 + channel];
          pixels[i + channel] = here + strength * (here * 4 - neighbours);
        }
      }
    }
  }

  function loadImage(source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = source;
    });
  }

  async function openPhotoEditor(index) {
    const edit = draftEdits[index];
    if (!edit) return;
    const image = await loadImage(edit.original);
    // work on a copy, so Cancel leaves the photo as it was
    const settings = { ...EDIT_DEFAULTS, ...(edit.settings || {}) };
    let tab = 'filters';
    let tool = 'brightness';

    const editor = document.createElement('div');
    editor.className = 'photo-editor';
    editor.setAttribute('role', 'dialog');
    editor.setAttribute('aria-label', 'Edit photo');
    editor.innerHTML = `
      <header class="pe-top">
        <button type="button" class="pe-cancel">Cancel</button>
        <b>Edit photo</b>
        <button type="button" class="pe-done">Done</button>
      </header>
      <div class="pe-stage">
        <div class="pe-frame">
          <canvas class="pe-canvas"></canvas>
          <div class="pe-crop" aria-hidden="true">
            <div class="pe-crop-box">
              <div class="pe-grid"></div>
              <span class="pe-handle side" data-sides="top"></span>
              <span class="pe-handle side" data-sides="bottom"></span>
              <span class="pe-handle side" data-sides="left"></span>
              <span class="pe-handle side" data-sides="right"></span>
              <span class="pe-handle corner" data-sides="top left"></span>
              <span class="pe-handle corner" data-sides="top right"></span>
              <span class="pe-handle corner" data-sides="bottom left"></span>
              <span class="pe-handle corner" data-sides="bottom right"></span>
            </div>
          </div>
        </div>
        <p class="pe-hint"></p>
      </div>
      <div class="pe-tools"></div>
      <nav class="pe-tabs">
        <button type="button" data-tab="filters">Filters</button>
        <button type="button" data-tab="adjust">Adjust</button>
        <button type="button" data-tab="crop">Crop</button>
      </nav>`;
    document.body.appendChild(editor);
    const canvas = editor.querySelector('.pe-canvas');
    const frame = editor.querySelector('.pe-frame');
    const cropBox = editor.querySelector('.pe-crop-box');
    const tools = editor.querySelector('.pe-tools');
    const hint = editor.querySelector('.pe-hint');
    let zoomDial = null; // the Crop tab's zoom dial, so pinching can move it too

    // redraw the preview, at most once per screen refresh
    let drawWaiting = false;
    let showingOriginal = false;
    function redraw() {
      if (drawWaiting) return;
      drawWaiting = true;
      requestAnimationFrame(() => {
        drawWaiting = false;
        let shown = settings;
        if (showingOriginal) {
          // the original colors, with the same framing
          shown = { ...EDIT_DEFAULTS };
          for (const key of FRAMING_KEYS) shown[key] = settings[key];
        }
        const cropping = tab === 'crop';
        const drawn = drawEditedPhoto(image, shown, PREVIEW_SIZE, cropping);
        canvas.width = drawn.width;
        canvas.height = drawn.height;
        canvas.getContext('2d').drawImage(drawn, 0, 0);
        placeCropBox();
      });
    }

    // the crop box sits over the whole photo, with each side pulled in
    function placeCropBox() {
      cropBox.style.left = `${settings.cropLeft * 100}%`;
      cropBox.style.top = `${settings.cropTop * 100}%`;
      cropBox.style.right = `${settings.cropRight * 100}%`;
      cropBox.style.bottom = `${settings.cropBottom * 100}%`;
    }

    // a shape button: the biggest box of that shape, in the middle
    function useShape(shapeKey) {
      settings.shape = shapeKey;
      const shape = CROP_SHAPES.find(item => item[0] === shapeKey);
      if (shapeKey === 'free') return;
      if (shapeKey === 'original') {
        settings.cropLeft = 0;
        settings.cropTop = 0;
        settings.cropRight = 0;
        settings.cropBottom = 0;
        return;
      }
      const frameShape = turnedShape(image, settings);
      const wanted = shape[2];
      let keptWide = 1;
      let keptTall = 1;
      if (wanted > frameShape) {
        keptTall = frameShape / wanted;
      } else {
        keptWide = wanted / frameShape;
      }
      settings.cropLeft = settings.cropRight = (1 - keptWide) / 2;
      settings.cropTop = settings.cropBottom = (1 - keptTall) / 2;
    }

    function filterButtonsHtml() {
      return PHOTO_FILTERS.map(([key, name]) => `
        <button type="button" class="pe-filter${settings.filter === key ? ' on' : ''}" data-filter="${key}">
          <canvas data-filter-preview="${key}"></canvas><span>${name}</span></button>`).join('');
    }
    // small previews of every filter on your photo
    function drawFilterPreviews() {
      const SMALL_SIZE = 120;
      for (const small of tools.querySelectorAll('[data-filter-preview]')) {
        const look = { ...EDIT_DEFAULTS, turns: settings.turns, straighten: settings.straighten,
          filter: small.dataset.filterPreview };
        const drawn = drawEditedPhoto(image, look, SMALL_SIZE);
        small.width = drawn.width;
        small.height = drawn.height;
        small.getContext('2d').drawImage(drawn, 0, 0);
      }
    }

    function showAdjust() {
      const [key, name, lowest, highest] = ADJUST_TOOLS.find(item => item[0] === tool);
      const chips = ADJUST_TOOLS.map(([toolKey, toolName]) =>
        `<button type="button" class="pe-chip${toolKey === tool ? ' on' : ''}${settings[toolKey] ? ' changed' : ''}" data-tool="${toolKey}">${toolName}</button>`).join('');
      tools.innerHTML = `<div class="pe-chips">${chips}</div>${dialHtml(key, name)}`;
      setUpDial(tools.querySelector('.dial'), {
        min: lowest,
        max: highest,
        step: 1,
        value: settings[key],
        rest: 0,
        format: value => value > 0 && lowest < 0 ? `+${value}` : String(value),
        onChange: value => {
          settings[key] = value;
          const chip = tools.querySelector(`[data-tool="${key}"]`);
          if (chip) chip.classList.toggle('changed', value !== 0);
          redraw();
        }
      });
      // the chosen tool scrolls into view
      const chosenChip = tools.querySelector('.pe-chip.on');
      if (chosenChip) chosenChip.scrollIntoView({ inline: 'center', block: 'nearest' });
    }

    function showCrop() {
      const shapes = CROP_SHAPES.map(([key, name]) =>
        `<button type="button" class="pe-chip${settings.shape === key ? ' on' : ''}" data-shape="${key}">${name}</button>`).join('');
      tools.innerHTML = `<div class="pe-chips">${shapes}
          <button type="button" class="pe-chip" data-turn aria-label="Turn a quarter turn">↻ Turn</button>
          <button type="button" class="pe-chip" data-reset-crop>Reset</button></div>
        <div class="pe-dials">${dialHtml('straighten', 'Straighten')}${dialHtml('zoom', 'Zoom')}</div>`;
      setUpDial(tools.querySelector('[data-dial="straighten"]'), {
        min: -15,
        max: 15,
        step: 0.5,
        value: settings.straighten,
        rest: 0,
        format: value => `${value > 0 ? '+' : ''}${value}°`,
        onChange: value => {
          settings.straighten = value;
          redraw();
        }
      });
      zoomDial = setUpDial(tools.querySelector('[data-dial="zoom"]'), {
        min: 1,
        max: MOST_ZOOM,
        step: 0.05,
        value: settings.zoom,
        rest: 1,
        format: value => `${value.toFixed(1)}×`,
        onChange: value => {
          settings.zoom = value;
          keepInside();
          redraw();
        }
      });
    }

    function markShapeChips() {
      tools.querySelectorAll('[data-shape]').forEach(chip => {
        chip.classList.toggle('on', chip.dataset.shape === settings.shape);
      });
    }

    function showTab() {
      for (const button of editor.querySelectorAll('[data-tab]')) {
        button.classList.toggle('on', button.dataset.tab === tab);
      }
      editor.classList.toggle('cropping', tab === 'crop');
      zoomDial = null;
      if (tab === 'filters') {
        tools.innerHTML = `<div class="pe-filters">${filterButtonsHtml()}</div>`;
        drawFilterPreviews();
        hint.textContent = 'Press and hold the photo to see the original';
      } else if (tab === 'adjust') {
        showAdjust();
        hint.textContent = 'Press and hold the photo to see the original';
      } else {
        showCrop();
        hint.textContent = 'Drag the sides or corners to crop · pinch to zoom · drag to move';
      }
      redraw();
    }

    // keeps the photo from being moved past its edges
    function keepInside() {
      const room = farthestMove(settings);
      settings.moveX = Math.max(-room.x, Math.min(room.x, settings.moveX));
      settings.moveY = Math.max(-room.y, Math.min(room.y, settings.moveY));
    }

    editor.addEventListener('click', event => {
      const tabButton = event.target.closest('[data-tab]');
      if (tabButton) {
        tab = tabButton.dataset.tab;
        showTab();
        return;
      }
      const filterButton = event.target.closest('[data-filter]');
      if (filterButton) {
        settings.filter = filterButton.dataset.filter;
        tools.querySelectorAll('.pe-filter').forEach(button => button.classList.toggle('on', button === filterButton));
        redraw();
        return;
      }
      const toolButton = event.target.closest('[data-tool]');
      if (toolButton) {
        tool = toolButton.dataset.tool;
        showAdjust();
        return;
      }
      const shapeButton = event.target.closest('[data-shape]');
      if (shapeButton) {
        useShape(shapeButton.dataset.shape);
        markShapeChips();
        redraw();
        return;
      }
      if (event.target.closest('[data-turn]')) {
        settings.turns = (settings.turns + 1) % 4;
        settings.moveX = 0;
        settings.moveY = 0;
        // the photo's shape just flipped: fit the crop box to it again
        useShape(settings.shape === 'free' ? 'original' : settings.shape);
        markShapeChips();
        redraw();
        return;
      }
      if (event.target.closest('[data-reset-crop]')) {
        for (const key of FRAMING_KEYS) settings[key] = EDIT_DEFAULTS[key];
        showCrop();
        redraw();
        return;
      }
      if (event.target.closest('.pe-cancel')) {
        closeEditor();
        return;
      }
      if (event.target.closest('.pe-done')) {
        // full quality: as many pixels as the photo really has in the part you kept
        const finished = drawEditedPhoto(image, settings, fullQualitySize(image, settings));
        const JPEG_QUALITY = 0.9;
        draftPhotos[index] = finished.toDataURL('image/jpeg', JPEG_QUALITY);
        edit.settings = { ...settings };
        drawDraftPhotos();
        closeEditor();
      }
    });

    /* touching the photo.
       Crop tab: a side or corner of the box → move that side. One finger on the photo → move it.
       Two fingers → pinch to zoom (and move). Other tabs: press and hold to see the original. */
    const HOLD_TO_COMPARE_MS = 220;
    const fingers = new Map(); // pointer id → where it is
    let gesture = null;
    let holdTimer = null;

    function distanceBetweenFingers() {
      const [first, second] = [...fingers.values()];
      return Math.hypot(first.x - second.x, first.y - second.y);
    }
    function middleOfFingers() {
      const points = [...fingers.values()];
      const x = points.reduce((sum, point) => sum + point.x, 0) / points.length;
      const y = points.reduce((sum, point) => sum + point.y, 0) / points.length;
      return { x, y };
    }
    // starts moving or pinching from wherever the fingers are now
    function startMoveOrPinch() {
      const middle = middleOfFingers();
      gesture = {
        kind: fingers.size >= 2 ? 'pinch' : 'move',
        x: middle.x,
        y: middle.y,
        moveX: settings.moveX,
        moveY: settings.moveY,
        zoom: settings.zoom,
        distance: fingers.size >= 2 ? distanceBetweenFingers() : 0
      };
    }

    frame.addEventListener('pointerdown', event => {
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      try {
        frame.setPointerCapture(event.pointerId);
      } catch (error) {}
      if (tab !== 'crop') {
        holdTimer = setTimeout(() => {
          showingOriginal = true;
          redraw();
        }, HOLD_TO_COMPARE_MS);
        return;
      }
      const handle = event.target.closest('.pe-handle');
      if (handle && fingers.size === 1) {
        gesture = {
          kind: 'sides',
          sides: handle.dataset.sides.split(' '),
          x: event.clientX,
          y: event.clientY,
          start: {
            left: settings.cropLeft, top: settings.cropTop, right: settings.cropRight, bottom: settings.cropBottom
          }
        };
        editor.classList.add('pulling-side');
        return;
      }
      startMoveOrPinch();
    });

    frame.addEventListener('pointermove', event => {
      if (!fingers.has(event.pointerId)) return;
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (!gesture) return;
      const box = canvas.getBoundingClientRect();
      if (gesture.kind === 'sides') {
        pullSides((event.clientX - gesture.x) / box.width, (event.clientY - gesture.y) / box.height);
      } else {
        const middle = middleOfFingers();
        if (gesture.kind === 'pinch' && fingers.size >= 2) {
          const zoom = gesture.zoom * distanceBetweenFingers() / gesture.distance;
          settings.zoom = Math.max(1, Math.min(MOST_ZOOM, zoom));
          if (zoomDial) zoomDial.set(settings.zoom);
        }
        settings.moveX = gesture.moveX + (middle.x - gesture.x) / box.width;
        settings.moveY = gesture.moveY + (middle.y - gesture.y) / box.height;
        keepInside();
      }
      redraw();
    });

    // dragging a side (or two sides, at a corner) of the crop box
    function pullSides(acrossShare, downShare) {
      const start = gesture.start;
      const crop = { ...start };
      const sides = gesture.sides;
      if (sides.includes('left')) crop.left = start.left + acrossShare;
      if (sides.includes('right')) crop.right = start.right - acrossShare;
      if (sides.includes('top')) crop.top = start.top + downShare;
      if (sides.includes('bottom')) crop.bottom = start.bottom - downShare;
      // never past the photo's edge, never smaller than the smallest box
      for (const side of ['left', 'top', 'right', 'bottom']) crop[side] = Math.max(0, crop[side]);
      if (1 - crop.left - crop.right < SMALLEST_CROP) {
        if (sides.includes('left')) crop.left = 1 - crop.right - SMALLEST_CROP;
        else crop.right = 1 - crop.left - SMALLEST_CROP;
      }
      if (1 - crop.top - crop.bottom < SMALLEST_CROP) {
        if (sides.includes('top')) crop.top = 1 - crop.bottom - SMALLEST_CROP;
        else crop.bottom = 1 - crop.top - SMALLEST_CROP;
      }
      const lockedShape = CROP_SHAPES.find(item => item[0] === settings.shape)[2];
      const atCorner = sides.length === 2;
      if (lockedShape && atCorner) {
        // a corner of a fixed shape (like Square): the box grows and shrinks but keeps its shape
        const frameShape = turnedShape(image, settings);
        const keptWide = 1 - crop.left - crop.right;
        let keptTall = keptWide * frameShape / lockedShape;
        const roomTall = sides.includes('top') ? 1 - start.bottom : 1 - start.top;
        keptTall = Math.min(keptTall, roomTall);
        const fittedWide = keptTall * lockedShape / frameShape;
        if (sides.includes('left')) crop.left = 1 - crop.right - fittedWide;
        else crop.right = 1 - crop.left - fittedWide;
        if (sides.includes('top')) crop.top = 1 - crop.bottom - keptTall;
        else crop.bottom = 1 - crop.top - keptTall;
      } else if (settings.shape !== 'free') {
        // pulling one side changes the shape: it's a free crop now
        settings.shape = 'free';
        markShapeChips();
      }
      settings.cropLeft = crop.left;
      settings.cropTop = crop.top;
      settings.cropRight = crop.right;
      settings.cropBottom = crop.bottom;
    }

    function letGo(event) {
      fingers.delete(event.pointerId);
      clearTimeout(holdTimer);
      if (showingOriginal) {
        showingOriginal = false;
        redraw();
      }
      editor.classList.remove('pulling-side');
      // one finger still down after a pinch: carry on moving from here
      if (fingers.size && tab === 'crop' && gesture && gesture.kind !== 'sides') {
        startMoveOrPinch();
      } else if (!fingers.size) {
        gesture = null;
      }
    }
    frame.addEventListener('pointerup', letGo);
    frame.addEventListener('pointercancel', letGo);

    // a trackpad pinch (or ctrl + scroll wheel) zooms too
    frame.addEventListener('wheel', event => {
      if (tab !== 'crop' || !event.ctrlKey) return;
      event.preventDefault();
      settings.zoom = Math.max(1, Math.min(MOST_ZOOM, settings.zoom * Math.exp(-event.deltaY / 100)));
      keepInside();
      if (zoomDial) zoomDial.set(settings.zoom);
      redraw();
    }, { passive: false });

    function closeEditor() {
      editor.classList.add('closing');
      setTimeout(() => editor.remove(), 220);
    }

    showTab();
  }

  /* ---------- friend requests ---------- */
  // Demo only: sample people accept your request after a few seconds.
  function demoAccept(id) {
    if (String(id).startsWith('c_')) return; // a real person answers for themselves
    setTimeout(() => {
      if (!S.outgoing.includes(id)) return;
      S.outgoing = S.outgoing.filter(x => x !== id);
      if (!isFriend(id)) S.friends.push(id);
      refresh();
      toast(`${first(id)} accepted your request. Their profile is open to you now.`);
    }, 4000);
  }

  /* ---------- events ---------- */
  const body = $('#sheetBody');
  const NEEDS_ACCOUNT = new Set(['fol', 'request', 'accept', 'decline', 'follow', 'dm', 'block', 'unblock', 'like',
    'cmts', 'share', 'frmenu', 'unfriend'
  ]);

  function onAct(e) {
    const b = e.target.closest('[data-act]');
    if (!b) {
      // tapping anywhere on the small card widens it
      if (e.currentTarget === popBody && pop && !pop.big && !e.target.closest('a,button,input,label')) setPopBig(true);
      return;
    }
    const {
      act,
      id
    } = b.dataset;
    if (!S.me && NEEDS_ACCOUNT.has(act)) return toast('Create an account first to do that.');
    switch (act) {
      case 'seemap':
        startPinTour(b.dataset.id);
        break;
      case 'profback':
        // the same as closing it any other way (your own tucks into your button)
        $('#popClose').click();
        break;
      case 'openevent': {
        const eventId = b.dataset.eventId;
        closeExplore(true);
        const opened = window.PinsOpenEvent && window.PinsOpenEvent(eventId);
        if (!opened) toast('That event isn’t on the map right now.');
        break;
      }
      case 'rateevent':
        window.PinsEventSocial.rate(b.dataset.eventId, Number(b.dataset.stars));
        if (exMode === 'alerts') renderAlerts();
        break;
      case 'realisticmap':
        switchMapLook();
        break;
      case 'likedeventsvisible':
        S.me.showLikedEvents = !S.me.showLikedEvents;
        save();
        renderPanel();
        break;
      case 'request':
        if (!S.outgoing.includes(id)) S.outgoing.push(id);
        refresh();
        toast(`Request sent to ${first(id)}`);
        demoAccept(id);
        break;
      case 'accept':
        S.incoming = S.incoming.filter(x => x !== id);
        if (!isFriend(id)) S.friends.push(id);
        refresh();
        toast(`You and ${first(id)} are now friends`);
        break;
      case 'decline':
        S.incoming = S.incoming.filter(x => x !== id);
        refresh();
        break;
      case 'follow':
        following = following === id ? null : id;
        if (following) {
          // zoom in onto their pin quickly and smoothly, instead of jumping straight there
          const FOLLOW_ZOOM = 16.5;
          const ZOOM_IN_SECONDS = 0.9;
          map.flyTo(livePos(id), Math.max(map.getZoom(), FOLLOW_ZOOM), { duration: ZOOM_IN_SECONDS });
          // the every-second "keep up with them" nudge waits until the zoom-in is done
          followZoomEndsAt = performance.now() + ZOOM_IN_SECONDS * 1000 + 100;
        }
        renderSheet();
        renderPop();
        placePop();
        break;
      case 'fly':
        flyOut(b, [+b.dataset.lat, +b.dataset.lng]);
        break;
      case 'open':
        openPop(id);
        break;
      case 'fol': {
        if (isFriend(id)) break;
        const on = S.follows.includes(id);
        S.follows = on ? S.follows.filter(x => x !== id) : [...S.follows, id];
        save();
        refresh();
        if (typeof pnStack !== 'undefined' && !pnEl.hidden) renderPanel();
        if (exMode === 'alerts' && !exEl.hidden) {
          const t = exBody.scrollTop;
          exBody.innerHTML = notifBody();
          exBody.scrollTop = t;
        }
        toast(on ? `Unfollowed @${U(id).handle}` : `Following @${U(id).handle}`);
        break;
      }
      case 'grow':
        setPopBig(true);
        break;
      case 'post':
        openViewer(b.dataset.pid, b);
        break;
      case 'vback': {
        if (!viewing || viewing.mode !== 'explore') {
          closeViewer(true);
          break;
        }
        // from Explore: travel to that person's pin and open their profile
        const art = b.closest('.vpost'),
          post = art && S.posts.find(x => x.id === art.id.slice(3));
        closeViewer();
        closeExplore();
        if (post && markers.has(post.userId)) {
          glideTo(markers.get(post.userId).getLatLng());
          map.once('moveend', () => openPop(post.userId, true));
        } else if (post) openPop(post.userId, true);
        break;
      }
      case 'dm':
        closePanel();
        closeReels();
        if (exMode === 'dm' && !dmPeer && !exEl.hidden && exBody.contains(b)) openThreadFrom(b, b.dataset
        .id); // tapped in the inbox
        else openExplore('dm', b.dataset.id);
        break;
      case 'story':
        openStory(b.dataset.id, b);
        break;
      case 'viewcover':
        openStory(b.dataset.id, b, { cover: true });
        break;
      case 'dmback':
        closeThreadToRow();
        break;
      case 'likedplace': {
        const place = likedPlacesList().find(liked => liked.key === b.dataset.key);
        if (!place) break;
        closePop(true);
        document.dispatchEvent(new CustomEvent('pins:open-business', { detail: place }));
        break;
      }
      case 'expost':
        openViewer(b.dataset.pid, b, 'explore');
        break;
      case 'goplace':
        goToWorldPlace(
          Number(b.dataset.lat),
          Number(b.dataset.lng),
          Number(b.dataset.zoom),
          b.dataset.name,
          b.dataset.inTown === 'true'
        );
        break;
      case 'explace': {
        const c = places().find(x => x.key === b.dataset.key);
        closeExplore();
        if (c) glideTo([c.lat, c.lng]);
        openSheet('place', b.dataset.key);
        break;
      }
      case 'pdot':
        slideToPhoto(b);
        break;
      case 'place': {
        const c = places().find(x => x.key === b.dataset.key);
        if (c) map.flyTo([c.lat, c.lng], 15);
        openSheet('place', b.dataset.key);
        break;
      }
      case 'edit': {
        // your profile turns into Edit profile right where it is (see "Edit profile, right on your profile")
        if (!pop || pop.id !== 'me' || !pop.big) {
          openPop('me', true);
        }
        startEditingInPlace();
        break;
      }
      case 'editcancel':
        cancelEditingInPlace();
        break;
      case 'editlinkmenu': {
        // "+ Add link": pick which one, and its chip appears right before the button, ready to type in
        const chips = popBody.querySelector('.edit-plinks');
        if (!chips) break;
        const missing = LINKS.filter(([key]) => !chips.querySelector(`[data-link="${key}"]`));
        if (!missing.length) {
          toast('You already have every kind of link.');
          break;
        }
        const choices = '<p class="leave-question"><b>Add a link</b></p>' +
          missing.map(([key, label]) => `<button type="button" data-add-link="${key}">${label}</button>`).join('');
        const { menu, close } = openSlideUpMenu(choices, 'Add a link');
        menu.addEventListener('click', event => {
          const choice = event.target.closest('[data-add-link]');
          if (!choice) return;
          close();
          const key = choice.dataset.addLink;
          const label = LINKS.find(([linkKey]) => linkKey === key)[1];
          b.insertAdjacentHTML('beforebegin', editLinkChipHtml(key, label, ''));
          const newChip = b.previousElementSibling;
          if (!calm()) {
            newChip.animate([{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }],
              { duration: 220, easing: 'cubic-bezier(.2, .9, .3, 1.2)' });
          }
          newChip.querySelector('input').focus();
        });
        break;
      }
      case 'editlinkremove': {
        // asks first, then the chip shrinks away
        const chip = b.closest('.edit-plink');
        if (!chip) break;
        const linkName = chip.querySelector('b').textContent;
        askToMakeSure(`Delete your ${linkName} link?`, 'It comes off your profile when you tap Done.', 'Delete link', () => {
          if (calm()) {
            chip.remove();
            return;
          }
          chip.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.85)' }],
            { duration: 180, easing: 'ease-in' }).onfinish = () => chip.remove();
        });
        break;
      }
      case 'editdelpin': {
        // asks first; then it dims with an Undo, and is deleted when you tap Done
        const tile = b.closest('.edit-tile');
        if (!tile || tile.classList.contains('will-delete')) break;
        const pinId = b.dataset.pid;
        askToMakeSure('Delete this pin?', 'It will be deleted for good when you tap Done.', 'Delete pin', () => {
          tile.classList.add('will-delete');
          const marker = document.createElement('input');
          marker.type = 'hidden';
          marker.name = 'delete_pin';
          marker.value = pinId;
          tile.appendChild(marker);
        });
        break;
      }
      case 'storysheet':
        openStorySheet();
        break;
      case 'editundelpin': {
        const tile = b.closest('.edit-tile');
        if (!tile) break;
        tile.classList.remove('will-delete');
        const marker = tile.querySelector('input[name="delete_pin"]');
        if (marker) marker.remove();
        break;
      }
      case 'friends':
        if (pop) {
          pop.friends = !pop.friends;
          const keepScroll = popBody.scrollTop;
          renderPop();
          popBody.scrollTop = keepScroll;
        }
        break;
      case 'stat': {
        const k = b.dataset.k;
        const dropsDown = ['followers', 'following', 'friends'].includes(k) && pop && pop.id === 'me';
        if (dropsDown) {
          // tap again to fold it back up; tapping another one swaps the list
          pop.statList = pop.statList === k ? null : k;
          const keepScroll = popBody.scrollTop;
          renderPop();
          popBody.scrollTop = keepScroll;
          break;
        }
        if (k === 'pins' || k === 'last') {
          const l = postsOf(id)[0];
          if (l) openViewer(l.id, null);
        } else openPanel(k, id, b);
        break;
      }
      case 'sharepro':
        openPanel('share', null, b);
        break;
      case 'settings':
        openPanel('settings', null, b);
        break;
      case 'pnopen':
        pushPanel(b.dataset.v);
        break;
      case 'delacct':
        confirmDeleteAccount();
        break;
      case 'frmenu': {
        const d = b.nextElementSibling,
          open = d.hidden;
        closeFriendMenus();
        d.hidden = !open;
        b.setAttribute('aria-expanded', open);
        break;
      }
      case 'unfriend':
        closeFriendMenus();
        confirmUnfriend(id);
        break;
      case 'signout':
        confirmSignOut();
        break;
      case 'signin':
        openSheet('signin');
        break;
      case 'forgotpw':
        openSheet('forgot');
        break;
      case 'tosignup':
        openSheet('onboard');
        break;
      case 'signinas':
        signIn(b.dataset.h);
        break;
      case 'pnplace':
        closePanel();
        closePop();
        glideTo([+b.dataset.lat, +b.dataset.lng]);
        openSheet('place', b.dataset.key);
        break;
      case 'lpost':
        viewList = pnList;
        openViewer(b.dataset.pid, b, 'list');
        break;
      case 'lpost1': {
        const p = postById(b.dataset.pid);
        if (p) {
          viewList = [p];
          viewTitle = p.place;
          openViewer(p.id, null, 'list');
        }
        break;
      }
      case 'pncmts':
        openComments(b.dataset.pid);
        break;
      // Settings › Profile color
      case 'colortab':
        colorTab = b.dataset.tab;
        renderPanel();
        break;
      case 'setcolor':
        S.me.color = b.dataset.color;
        delete S.me.dye;
        save();
        refresh();
        renderPanel();
        break;
      case 'usedye': {
        const colors = DYE_MIXES[Number(b.dataset.mix)][1];
        S.me.dye = colors.slice();
        S.me.color = colors[0];
        save();
        refresh();
        renderPanel();
        break;
      }
      case 'mixadd': {
        const color = b.dataset.color;
        if (mixDraft.includes(color)) {
          mixDraft = mixDraft.filter(other => other !== color);
        } else if (mixDraft.length < MOST_IN_A_MIX) {
          mixDraft = [...mixDraft, color];
        } else {
          toast(`A mix can have up to ${MOST_IN_A_MIX} colors.`);
        }
        renderPanel();
        break;
      }
      case 'mixremove':
        mixDraft = mixDraft.filter((color, index) => index !== Number(b.dataset.index));
        renderPanel();
        break;
      case 'mixclear':
        mixDraft = [];
        renderPanel();
        break;
      case 'mixuse':
        if (mixDraft.length >= 2) {
          S.me.dye = mixDraft.slice();
          S.me.color = mixDraft[0];
          save();
          refresh();
          renderPanel();
          toast('Your tie-dye is on your profile.');
        }
        break;
      case 'unarchive': {
        const p = postById(b.dataset.pid);
        if (p) {
          delete p.archived;
          save();
          refresh();
          renderPanel();
          toast('Restored to your profile');
        }
        break;
      }
      case 'archive': {
        const p = postById(b.dataset.pid);
        if (p) {
          p.archived = true;
          save();
          closeViewer();
          refresh();
          toast('Archived. Find it in Settings and activity › Archive.');
        }
        break;
      }
      case 'block':
        blockUser(id);
        break;
      case 'unblock':
        if (serverIdOf(id) && cloudOn()) window.PinsCloud.unblock(serverIdOf(id)).catch(() => {});
        S.blocked = S.blocked.filter(x => x !== id);
        save();
        refresh();
        renderPanel();
        toast(`Unblocked @${U(id).handle}`);
        break;
      case 'like':
        toggleLike(b.dataset.pid);
        break;
      case 'cmts':
        openComments(b.dataset.pid);
        break;
      case 'postmenu':
        openPostMenu(b.dataset.pid);
        break;
      case 'share':
        sharePost(b.dataset.pid);
        break;
      case 'livedrop': {
        // open or close the live pin drop-down, staying where you'd scrolled to
        const scrolledTo = popBody.scrollTop;
        pop.liveDrop = !pop.liveDrop;
        renderPop();
        popBody.scrollTop = scrolledTo;
        break;
      }
      case 'mapvisible':
        if (iAmInvisible()) {
          becomeVisible(false);
        } else if (friendsHiddenFrom().length > 0) {
          hideMySpotFrom([]);
        }
        break;
      case 'mapexcept':
        openHideFromMenu();
        break;
      case 'mapinvisible':
        if (!iAmInvisible()) openInvisibleMenu();
        break;
      case 'rwopen':
        openReelFull(b.dataset.pid, b);
        break;
      case 'rfly':
        closeReels();
        glideTo([+b.dataset.lat, +b.dataset.lng]);
        break;
      case 'qrcopy':
        navigator.clipboard.writeText(`${baseUrl()}#@${S.me.handle}`).then(() => toast('Profile link copied'), () =>
          toast(`${baseUrl()}#@${S.me.handle}`));
        break;
      case 'qrshare':
        shareUrl(`${baseUrl()}#@${S.me.handle}`, `@${S.me.handle} on Pins`);
        break;
      case 'qrsave':
        qrCanvas(`${baseUrl()}#@${S.me.handle}`, '@' + S.me.handle).toBlob(bl => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(bl);
          a.download = `pins-${S.me.handle}-qr.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          toast('QR code saved');
        });
        break;

      case 'pref':
        S.prefs[b.dataset.k] = b.dataset.v;
        pinScale();
        refresh();
        break;
      case 'coverremove':
        showPendingCover('');
        break;
      case 'livemenu':
        openLiveMenu();
        break;
      case 'photomenu':
        // a new profile photo is in the circle: taps and drags move it instead
        if (b.id === 'avCrop' && av.img && !av.finished) break;
        openPhotoMenu(b.dataset.kind);
        break;
      case 'avremove':
        av = {
          img: null,
          removed: true,
          changed: true,
          zoom: 1,
          x: 0,
          y: 0
        };
        drawCrop();
        break;
      case 'rmphoto':
        draftPhotos.splice(+b.dataset.i, 1);
        draftEdits.splice(+b.dataset.i, 1);
        drawDraftPhotos();
        break;
      case 'addmusic':
      case 'previewmusic':
      case 'removemusic':
      case 'songlength':
        doSongButton(act, drawDraftMusic, b);
        break;
      case 'postmusic':
        togglePostSound(b.dataset.pid);
        break;
      case 'viewdraftphoto':
        viewDraftPhoto(Number(b.dataset.i));
        break;
      case 'draftphotomenu':
        openDraftPhotoMenu(Number(b.dataset.i));
        break;
      case 'burstcam':
        openBurstCamera();
        break;
      case 'reset':
        if (b.dataset.sure) {
          try {
            localStorage.removeItem(KEY);
          } catch (e) {}
          location.reload();
        } else {
          b.dataset.sure = '1';
          b.textContent = 'Tap again to erase your profile, pins and friends';
        }
        break;
    }
  }

  // turns your live pin on (friends see you move) or off (they see your last pin)
  // hours: how long to share (a number), or null/undefined for "until I turn it off"
  function setMyLivePin(turnOn, hours) {
    if (turnOn && iAmInvisible()) {
      toast("Turn off Invisible first, so friends can see your live pin.");
      refresh();
      return;
    }
    S.me.live = turnOn;
    S.me.liveUntil = turnOn && hours ? Date.now() + hours * 60 * 60 * 1000 : null;
    if (turnOn) {
      startWatch();
    } else {
      stopWatch();
      if (following === 'me') following = null;
    }
    refresh();
  }

  /* ---------- who sees you on the map: friends only, friends except some, or invisible ----------
     Your spot on the map is only ever shared with friends (people you aren't friends with never
     see it). On your profile, "On the map" has three choices:
       All friends:      every friend can see your pin on the map (the way it's always been)
       Friends except…:  pick friends who can't see you; everyone else in your friends can
                         (S.me.hiddenFrom is the list of friends you've picked)
       Invisible:        nobody can see you on the map, not even your friends. You can still see
                         everyone else, and still post. Your live pin turns off while you're invisible.
     Going invisible asks for how long: 3 hours, 24 hours, or until you turn it off.
     When the time is up, you're visible again by yourself.
     (S.me.invisible is true while you're invisible; S.me.invisibleUntil is when it ends,
     or null for "until I turn it off".) */
  const INVISIBLE_CHECK_EVERY_MS = 60 * 1000;

  function iAmInvisible() {
    if (!S.me || !S.me.invisible) return false;
    const until = S.me.invisibleUntil;
    return !until || until > Date.now();
  }

  // "until 9:30 PM", "until tomorrow at 9:30 PM", or "until you turn it off"
  function invisibleUntilText() {
    const until = S.me.invisibleUntil;
    if (!until) return 'until you turn it off';
    const end = new Date(until);
    const clock = end.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    const endsToday = end.toDateString() === new Date().toDateString();
    return endsToday ? `until ${clock}` : `until tomorrow at ${clock}`;
  }

  // the friends you've picked not to share your spot with (only ones who are still friends)
  function friendsHiddenFrom() {
    return (S.me.hiddenFrom || []).filter(id => isFriend(id));
  }

  // 'friends', 'except' or 'invisible'
  function mapSharingChoice() {
    if (iAmInvisible()) return 'invisible';
    if (friendsHiddenFrom().length > 0) return 'except';
    return 'friends';
  }

  function mapVisibilityHtml() {
    const choice = mapSharingChoice();
    const hiddenCount = friendsHiddenFrom().length;
    let note = 'Only your friends can see your live pin. Nobody else can.';
    if (choice === 'except') {
      const friendWord = hiddenCount === 1 ? 'friend' : 'friends';
      note = `Your friends can see your live pin, except ${hiddenCount} ${friendWord} you picked. ` +
        '<button type="button" class="link" data-act="mapexcept">Change</button>';
    }
    if (choice === 'invisible') {
      note = `Nobody can see where you are, not even friends, ${invisibleUntilText()}.`;
    }
    const button = (act, value, label) =>
      `<button type="button" class="vis-btn${choice === value ? ' on' : ''}" data-act="${act}" role="radio" aria-checked="${choice === value}">${label}</button>`;
    return `<div class="map-visibility">
        <b>Who sees your live pin</b>
        <div class="vis-choice" role="radiogroup" aria-label="Who can see your live pin">
          ${button('mapvisible', 'friends', 'All friends')}
          ${button('mapexcept', 'except', 'Friends except…')}
          ${button('mapinvisible', 'invisible', 'Invisible')}
        </div>
        <small>${note}</small>
      </div>`;
  }

  // "Friends except…": a list of your friends; tick the ones who shouldn't see you
  function openHideFromMenu() {
    const friends = S.friends.filter(id => U(id) && !isBlocked(id));
    if (friends.length === 0) {
      toast("You don't have any friends on Pins yet.");
      return;
    }
    const hiddenNow = new Set(friendsHiddenFrom());
    const rows = friends.map(id => `<label class="hide-from-row">
        ${avatar(U(id), 36)}
        <span><b>@${esc(U(id).handle)}</b><small>${esc(nameOf(U(id)))}</small></span>
        <input type="checkbox" value="${esc(id)}" ${hiddenNow.has(id) ? 'checked' : ''} aria-label="Hide from @${esc(U(id).handle)}">
      </label>`).join('');
    const menu = document.createElement('div');
    menu.className = 'photo-menu';
    menu.innerHTML = `
      <div class="photo-menu-panel hide-from-panel" role="dialog" aria-modal="true" aria-label="Hide your spot from friends">
        <p class="live-menu-title">🙈 Hide your spot from…</p>
        <p class="photo-menu-note">Tick the friends who shouldn't see you on the map. Your other friends still can.</p>
        <div class="hide-from-list">${rows}</div>
        <button type="button" class="hide-from-done" data-hide-from="done">Done</button>
        <button type="button" data-hide-from="cancel">Cancel</button>
      </div>`;
    document.body.appendChild(menu);
    const closeMenu = () => {
      menu.classList.add('closing');
      setTimeout(() => menu.remove(), 220);
    };
    menu.addEventListener('click', event => {
      if (event.target === menu) {
        closeMenu();
        return;
      }
      const choice = event.target.closest('[data-hide-from]');
      if (!choice) return;
      if (choice.dataset.hideFrom === 'done') {
        const picked = [...menu.querySelectorAll('.hide-from-list input:checked')].map(box => box.value);
        hideMySpotFrom(picked);
      }
      closeMenu();
    });
  }

  function hideMySpotFrom(friendIds) {
    S.me.hiddenFrom = friendIds;
    // picking who to hide from means you're on the map again (not invisible)
    S.me.invisible = false;
    S.me.invisibleUntil = null;
    refresh();
    if (friendIds.length === 0) {
      toast('All your friends can see you on the map.');
    } else {
      const friendWord = friendIds.length === 1 ? 'friend' : 'friends';
      toast(`Hidden from ${friendIds.length} ${friendWord}. Your other friends can still see you.`);
    }
  }

  // how long to stay invisible: a small menu slides up
  function openInvisibleMenu() {
    const menu = document.createElement('div');
    menu.className = 'photo-menu';
    menu.innerHTML = `
      <div class="photo-menu-panel" role="dialog" aria-modal="true" aria-label="Go invisible">
        <p class="live-menu-title">👻 Go invisible</p>
        <button type="button" data-invisible-hours="3">For 3 hours</button>
        <button type="button" data-invisible-hours="24">For 24 hours</button>
        <button type="button" data-invisible-hours="forever">Until I turn it off</button>
        <button type="button" data-invisible-hours="cancel">Cancel</button>
        <p class="photo-menu-note">Nobody will see you on the map, not even your friends. You can still see them.</p>
      </div>`;
    document.body.appendChild(menu);
    const closeMenu = () => {
      menu.classList.add('closing');
      setTimeout(() => menu.remove(), 220);
    };
    menu.addEventListener('click', event => {
      if (event.target === menu) {
        closeMenu();
        return;
      }
      const choice = event.target.closest('[data-invisible-hours]');
      if (!choice) return;
      const hours = choice.dataset.invisibleHours;
      if (hours === 'forever') goInvisible(null);
      else if (hours !== 'cancel') goInvisible(Number(hours));
      closeMenu();
    });
  }

  // hours: how long (a number), or null for "until I turn it off"
  function goInvisible(hours) {
    S.me.invisible = true;
    S.me.invisibleUntil = hours ? Date.now() + hours * 60 * 60 * 1000 : null;
    // nobody sees you, so your live pin turns off too
    if (S.me.live) setMyLivePin(false);
    refresh();
    toast(`You're invisible on the map ${invisibleUntilText()}.`);
  }

  // quietly: the time ran out (a different message)
  function becomeVisible(timeRanOut) {
    if (!S.me || !S.me.invisible) return;
    S.me.invisible = false;
    S.me.invisibleUntil = null;
    refresh();
    toast(timeRanOut ? "You're visible on the map again." : 'Your friends can see you on the map again.');
  }

  // when the time is up, you're visible again by yourself
  setInterval(() => {
    const timeIsUp = S.me && S.me.invisible && S.me.invisibleUntil && S.me.invisibleUntil <= Date.now();
    if (timeIsUp) becomeVisible(true);
  }, INVISIBLE_CHECK_EVERY_MS);

  /* ---------- sharing where you are for a while (the live pin) ----------
     Turning on your live pin asks how long to share: 15 minutes, 1 hour, 8 hours, or until you
     turn it off. When the time is up, it turns itself off and friends see your last pin again.
     (S.me.liveUntil is when it ends, or null for "until I turn it off".) */
  const LIVE_CHECK_EVERY_MS = 30 * 1000;

  // "until 9:30 PM", "until tomorrow at 9:30 PM", or "until you turn it off"
  function liveUntilText() {
    const until = S.me && S.me.liveUntil;
    if (!until) return 'until you turn it off';
    const end = new Date(until);
    const clock = end.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    const endsToday = end.toDateString() === new Date().toDateString();
    return endsToday ? `until ${clock}` : `until tomorrow at ${clock}`;
  }

  function openLiveForHowLongMenu() {
    if (iAmInvisible()) {
      toast("Turn off Invisible first, so friends can see your live pin.");
      return;
    }
    const menu = document.createElement('div');
    menu.className = 'photo-menu';
    menu.innerHTML = `
      <div class="photo-menu-panel" role="dialog" aria-modal="true" aria-label="Share your live pin">
        <p class="live-menu-title"><span class="livetag">●</span> Share where you are</p>
        <button type="button" data-live-hours="0.25">For 15 minutes</button>
        <button type="button" data-live-hours="1">For 1 hour</button>
        <button type="button" data-live-hours="8">For 8 hours</button>
        <button type="button" data-live-hours="forever">Until I turn it off</button>
        <button type="button" data-live-hours="cancel">Cancel</button>
        <p class="photo-menu-note">Your friends see your pin move with you. When the time is up, it turns off by itself.</p>
      </div>`;
    document.body.appendChild(menu);
    const closeMenu = () => {
      menu.classList.add('closing');
      setTimeout(() => menu.remove(), 220);
    };
    menu.addEventListener('click', event => {
      if (event.target === menu) {
        closeMenu();
        return;
      }
      const choice = event.target.closest('[data-live-hours]');
      if (!choice) return;
      const hours = choice.dataset.liveHours;
      if (hours !== 'cancel') {
        setMyLivePin(true, hours === 'forever' ? null : Number(hours));
        toast(`Your live pin is on ${liveUntilText()}.`);
      }
      closeMenu();
    });
  }

  // when the time is up, the live pin turns itself off
  setInterval(() => {
    const timeIsUp = S.me && S.me.live && S.me.liveUntil && S.me.liveUntil <= Date.now();
    if (timeIsUp) {
      setMyLivePin(false);
      toast("Your live pin's time is up, so it's off now.");
    }
  }, LIVE_CHECK_EVERY_MS);

  // tapping "● Live now" on your profile: a small menu slides up to turn it off
  function openLiveMenu() {
    const menu = document.createElement('div');
    menu.className = 'photo-menu';
    menu.innerHTML = `
      <div class="photo-menu-panel" role="dialog" aria-modal="true" aria-label="Live pin">
        <p class="live-menu-title"><span class="livetag">●</span> You're live</p>
        <button type="button" class="photo-menu-remove" data-live-choice="off">Turn off live pin</button>
        <button type="button" data-live-choice="keep">Keep it on</button>
        <p class="photo-menu-note">When it's off, friends see your last pin instead of where you are right now.</p>
      </div>`;
    document.body.appendChild(menu);
    const closeMenu = () => {
      menu.classList.add('closing');
      setTimeout(() => menu.remove(), 220);
    };
    menu.addEventListener('click', event => {
      if (event.target === menu) {
        closeMenu();
        return;
      }
      const choice = event.target.closest('[data-live-choice]');
      if (!choice) {
        return;
      }
      if (choice.dataset.liveChoice === 'off') {
        setMyLivePin(false);
        toast('Your live pin is off.');
      }
      closeMenu();
    });
  }

  function onChange(e) {
    if (e.target.id === 'storyFile') {
      addStoryFile(e.target.files[0]);
      e.target.value = '';
      return;
    }
    if (e.target.id === 'liveToggle') {
      if (e.target.checked) {
        // not on yet: first pick how long to share (the switch shows on once you've picked)
        e.target.checked = false;
        openLiveForHowLongMenu();
      } else {
        setMyLivePin(false);
      }
    }
    if (e.target.id === 'photoIn') addPhotos(e.target.files).then(() => {
      e.target.value = '';
    });
  }
  body.addEventListener('click', onAct); popBody.addEventListener('click', onAct); viewerBody.addEventListener('click',
    onAct); $('#viewerBack').onclick = () => closeViewer(true); viewer.addEventListener('click', e => {
    if (e.target === viewer) closeViewer(true);
  }); body.addEventListener('change', onChange); popBody.addEventListener('change', onChange); body.addEventListener(
    'input', e => {
      if (e.target.id === 'placeIn') {
        placeTyped = true;
        onPlaceTyping();
      }
      if (e.target.id === 'avZoom') setZoom(+e.target.value);
    }); body.addEventListener('change', e => {
    if (e.target.id === 'avIn' && e.target.files[0]) {
      const f = e.target.files[0];
      e.target.value = '';
      readAvatar(f);
    }
    if (e.target.id === 'coverIn' && e.target.files[0]) {
      const coverFile = e.target.files[0];
      e.target.value = '';
      const COVER_SIZE = 2048; // a cover photo doesn't need to be bigger than this
      shrink(coverFile, COVER_SIZE)
        .then(showPendingCover)
        .catch(() => toast('Couldn’t open that photo. Try another one.'));
    }
  });

  /* profile photo editor: one finger (or the mouse) drags the photo around inside the circle,
     two fingers pinch to zoom in and out. On a computer, the mouse wheel or a trackpad pinch zooms. */
  const AVATAR_SMALLEST_ZOOM = 1;   // the photo always fills the circle
  const AVATAR_BIGGEST_ZOOM = 4;
  const fingersOnPhoto = new Map(); // finger id → where that finger is now
  let pinchStart = null;            // how far apart the two fingers were, and the zoom, when the pinch began
  let cropCircleScale = 1;          // how big the circle is drawn, compared with the editor's full size

  function distanceBetweenFingers() {
    const [first, second] = [...fingersOnPhoto.values()];
    return Math.hypot(first.x - second.x, first.y - second.y);
  }

  function zoomAvatarTo(zoom) {
    const keptInRange = Math.min(AVATAR_BIGGEST_ZOOM, Math.max(AVATAR_SMALLEST_ZOOM, zoom));
    setZoom(keptInRange);
  }

  document.addEventListener('pointerdown', event => {
    const cropBox = event.target.closest('#avCrop');
    if (!cropBox || !av.img || av.finished) {
      return;
    }
    event.preventDefault();
    try {
      cropBox.setPointerCapture(event.pointerId);
    } catch (error) {
      // some browsers refuse for certain pointers; dragging still works without it
    }
    fingersOnPhoto.set(event.pointerId, { x: event.clientX, y: event.clientY });
    // the circle on your profile is drawn smaller than the editor's, so finger moves count for more
    cropCircleScale = cropBox.getBoundingClientRect().width / CROP || 1;
    if (fingersOnPhoto.size === 2) {
      pinchStart = { distance: distanceBetweenFingers(), zoom: av.zoom };
    }
  });

  document.addEventListener('pointermove', event => {
    const finger = fingersOnPhoto.get(event.pointerId);
    if (!finger || !av.img) {
      return;
    }
    const movedX = event.clientX - finger.x;
    const movedY = event.clientY - finger.y;
    finger.x = event.clientX;
    finger.y = event.clientY;
    if (fingersOnPhoto.size >= 2 && pinchStart) {
      // two fingers: zoom by how much farther apart (or closer) they are than when the pinch began,
      // and slide the photo along with the fingers (half of each finger's move, since there are two)
      const distanceNow = distanceBetweenFingers();
      zoomAvatarTo(pinchStart.zoom * distanceNow / pinchStart.distance);
      moveCrop(movedX / 2 / cropCircleScale, movedY / 2 / cropCircleScale);
      return;
    }
    // one finger or the mouse: drag the photo
    moveCrop(movedX / cropCircleScale, movedY / cropCircleScale);
  });

  function liftFinger(event) {
    fingersOnPhoto.delete(event.pointerId);
    if (fingersOnPhoto.size < 2) {
      pinchStart = null;
    }
  }
  document.addEventListener('pointerup', liftFinger);
  document.addEventListener('pointercancel', liftFinger);

  // the mouse wheel, or pinching on a trackpad, zooms the photo
  document.addEventListener('wheel', event => {
    if (!event.target.closest('#avCrop') || !av.img) {
      return;
    }
    event.preventDefault();
    const zoomSpeed = event.ctrlKey ? 0.01 : 0.002;  // a trackpad pinch sends small steps, a wheel big ones
    zoomAvatarTo(av.zoom * (1 - event.deltaY * zoomSpeed));
  }, { passive: false });

  document.addEventListener('keydown', e => {
    if (e.target.id !== 'avCrop' || !av.img) return;
    const d = {
      ArrowLeft: [8, 0],
      ArrowRight: [-8, 0],
      ArrowUp: [0, 8],
      ArrowDown: [0, -8]
    } [e.key];
    if (d) {
      e.preventDefault();
      moveCrop(d[0], d[1]);
    }
    // + and - zoom in and out
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoomAvatarTo(av.zoom * 1.1);
    }
    if (e.key === '-') {
      e.preventDefault();
      zoomAvatarTo(av.zoom / 1.1);
    }
  });
  // saves Edit profile: from the sign-up sheet, or straight from your profile (editing in place)
  function saveProfileForm(form) {
      const f = new FormData(form);
      const name = f.get('name').trim(),
        handle = f.get('handle').trim().replace(/^@/, ''),
        bio = f.get('bio').trim();
      if (!name || !handle) return;
      const isNew = !S.me;
      // signing up: only people who live in Virginia or Florida can join for now (see "who can join")
      let homeState = null;
      if (isNew) {
        const zip = (f.get('zip') || '').trim();
        homeState = stateForZip(zip);
        if (!homeState) {
          showZipProblem(zip);
          return;
        }
      }
      if (isNew && savedAccounts()[handle.toLowerCase()]) return toast(
        `@${handle} is already an account on this device. Sign in instead, or pick another handle.`);
      if (!isNew && usernameTaken(handle)) {
        toast(`@${handle} is taken. Try another username.`);
        const handleBox = form.querySelector('[name="handle"]');
        if (handleBox) handleBox.focus({ preventScroll: true });
        return;
      }
      S.me = {
        ...(S.me || {
          id: 'me',
          color: '#ff3347',
          live: false
        }),
        name,
        handle,
        bio
      };
      if (isNew) {
        S.me.zip = (f.get('zip') || '').trim();
        S.me.homeState = homeState;
      }
      if (f.has('gender')) {
        S.me.gender = f.get('gender').trim().slice(0, 30);
        const links = {};
        for (const [k] of LINKS) {
          let v = (f.get('lk_' + k) || '').trim();
          if (!v) continue;
          if (k === 'website') {
            if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
            try {
              const url = new URL(v);
              if (/^https?:$/.test(url.protocol)) links[k] = url.href;
            } catch (e) {}
          } else {
            v = v.replace(/^@/, '').replace(/^https?:\/\/[^/]+\/(@|add\/)?/i, '').replace(/[/?#].*$/, '');
            if (/^[A-Za-z0-9._-]{1,40}$/.test(v)) links[k] = v;
          }
        }
        S.me.links = links;
      }
      if (av.removed && !av.img) {
        delete S.me.photo;
        delete S.me.photoSource;
        delete S.me.photoEdit;
      } else if (av.img && av.changed) {
        S.me.photo = cropToDataURL();
        // the full photo and how it was placed, so editing it again starts from there
        if (av.finished) {
          S.me.photoSource = av.source;
          S.me.photoEdit = av.placement;
        } else {
          delete S.me.photoSource;
          delete S.me.photoEdit;
        }
      }
      // the cover photo: a new one, or removed
      if (pendingCover === '') {
        delete S.me.cover;
      } else if (pendingCover) {
        S.me.cover = pendingCover;
      }
      if (isNew) {
        // the account is made on the server first; then your pin lands
        createCloudAccount(form).then(made => {
          if (made) landNewAccount(form);
          else S.me = null;
        });
        return;
      }
      if (form.dataset.inPlace) {
        finishEditingInPlace(f.getAll('delete_pin'));
        return;
      }
      hideSheet();
      refresh();
      openPop('me', true);
  }
  // typing: the bio grows with its lines, and the @name and link boxes widen with what's typed
  popBody.addEventListener('input', event => {
    const box = event.target;
    if (box.classList.contains('inline-bio')) {
      fitBioBox();
    } else if (box.matches('input.inline-edit') && box.hasAttribute('size')) {
      box.size = Math.max(box.name === 'handle' ? 3 : 6, box.value.length);
    }
    // your username: the label says right away if someone already has it
    if (box.name === 'handle') {
      const field = box.closest('.inline-field');
      const taken = usernameTaken(box.value.trim());
      field.dataset.what = taken ? 'Username · taken' : 'Username';
      field.classList.toggle('taken', taken);
    }
  });
  /* ---------- pull down to refresh a profile (like Instagram) ----------
     At the top of a full profile, pulling down drags the profile down. In the gap above it, a pin
     rises out of the profile's top edge, lights up once it's far enough, and keeps lifting into the
     air (its shadow shrinking) the farther you pull. Let go, and the pin drops from wherever it is:
     a quick fall, a squash and a puff of dust. The fresh posts, comments and friends are asked for
     the moment you let go, so the profile refreshes and springs back as soon as the pin has landed. */
  const PULL_RESISTANCE = 0.5;     // the profile moves half as far as your finger, so it feels heavy
  const PULL_TO_REFRESH = 80;      // pixels (after resistance) that count as "far enough"
  const PULL_FARTHEST = 140;       // it doesn't go down farther than this
  const PULL_HOLD_AT = 64;         // where the profile waits while the pin lands
  const PIN_HIDDEN_BELOW = 44;     // pixels: the pin starts tucked under the profile's top edge
  const LIFT_STARTS_AT = 70;       // pulled past this, the pin lifts off the edge into the air
  const LIFT_PER_PIXEL = 0.8;      // how much higher it floats for each pixel pulled past that
  const PIN_FALL_MS = 230;         // the drop (falling faster and faster, like a real pin)
  const PIN_SQUASH_MS = 170;       // the squash and little bounce when it lands
  const SHORTEST_FALL = 22;        // pixels: the least the pin drops
  const LONGEST_REFRESH_WAIT_MS = 1500; // a slow connection: the profile goes back up anyway, and updates when it's in
  let pull = null;                 // { startY, startX, down, following }
  let refreshingProfile = false;

  const pullPin = document.createElement('div');
  pullPin.className = 'pull-pin';
  pullPin.setAttribute('aria-hidden', 'true');
  pullPin.innerHTML = `<span class="pull-pin-shadow"></span>
    <svg class="pull-pin-icon" viewBox="0 0 24 40"><line x1="12" y1="16" x2="12" y2="38" stroke="#e8e8ea" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="12" cy="11" r="9" fill="#ff3347"/><circle cx="9" cy="8" r="2.6" fill="#fff" opacity=".55"/></svg>`;
  popEl.appendChild(pullPin);
  const pullPinIcon = pullPin.querySelector('.pull-pin-icon');
  const pullPinShadow = pullPin.querySelector('.pull-pin-shadow');

  // how high the pin is above the profile's edge (negative: still tucked under it)
  function pinHeightFor(down) {
    const risen = Math.min(1, down / PULL_TO_REFRESH);
    const tucked = (1 - risen) * PIN_HIDDEN_BELOW;
    const lifted = Math.max(0, down - LIFT_STARTS_AT) * LIFT_PER_PIXEL;
    return lifted - tucked;
  }

  function placePin(height) {
    pullPinIcon.style.transform = `translateY(${-height}px)`;
    // the shadow on the edge: smaller and fainter the higher the pin floats
    const floating = Math.max(0, height);
    const shadowSize = Math.max(0.35, 1 - floating / 70);
    pullPinShadow.style.transform = `scale(${shadowSize})`;
    pullPinShadow.style.opacity = String(0.8 * shadowSize);
  }

  function showPull(down) {
    const ready = down >= PULL_TO_REFRESH;
    popBody.style.transform = down > 0 ? `translateY(${down}px)` : '';
    // the pin's box rides on the profile's top edge (moved with a transform, so it stays smooth)
    pullPin.style.transform = `translateY(${down}px)`;
    placePin(pinHeightFor(down));
    pullPin.style.opacity = String(Math.min(1, down / (PULL_TO_REFRESH * 0.6)));
    pullPin.classList.toggle('ready', ready);
  }

  popBody.addEventListener('touchstart', event => {
    // (profiles now use the spotlight pull from pull-refresh.js, set up further down)
    const PROFILES_USE_THE_SIGNAL_PULL = true;
    const canPull = !PROFILES_USE_THE_SIGNAL_PULL && pop && pop.big && !pop.editing && !refreshingProfile && popBody.scrollTop <= 0 && event.touches.length === 1;
    if (!canPull) {
      pull = null;
      return;
    }
    const touch = event.touches[0];
    pull = { startY: touch.clientY, startX: touch.clientX, down: 0, following: false };
  }, { passive: true });

  popBody.addEventListener('touchmove', event => {
    if (!pull) return;
    const touch = event.touches[0];
    const movedDown = touch.clientY - pull.startY;
    const movedSideways = Math.abs(touch.clientX - pull.startX);
    if (!pull.following) {
      const clearlyDown = movedDown > 8 && movedDown > movedSideways * 1.5;
      if (movedDown < 0 || movedSideways > 12) {
        pull = null; // scrolling down the profile, or swiping it away sideways
        return;
      }
      if (!clearlyDown) return;
      pull.following = true;
      popBody.style.transition = 'none';
      pullPin.classList.remove('leaving');
    }
    event.preventDefault(); // the profile follows your finger instead of the page bouncing
    pull.down = Math.min(PULL_FARTHEST, movedDown * PULL_RESISTANCE);
    showPull(pull.down);
  }, { passive: false });

  popBody.addEventListener('touchend', () => {
    if (!pull || !pull.following) {
      pull = null;
      return;
    }
    const pulledTo = pull.down;
    const farEnough = pulledTo >= PULL_TO_REFRESH;
    pull = null;
    popBody.style.transition = '';
    if (farEnough) {
      refreshProfile(pulledTo);
    } else {
      putProfileBack();
    }
  }, { passive: true });

  // the profile glides back up, and the pin goes away
  function putProfileBack() {
    popBody.classList.add('pull-returning');
    pullPin.classList.add('pull-returning');
    showPull(0);
    pullPin.classList.add('leaving');
    setTimeout(() => {
      popBody.classList.remove('pull-returning');
      pullPin.classList.remove('ready', 'leaving', 'pull-returning');
    }, 380);
  }

  // the pin drops from where it floats onto the edge: falling, then a squash and a little bounce
  function dropPin(fromHeight) {
    placePin(0);
    if (!pullPinIcon.animate) return Promise.resolve();
    const fall = pullPinIcon.animate([
      { transform: `translateY(${-fromHeight}px)` },
      { transform: 'translateY(0)' }
    ], { duration: PIN_FALL_MS, easing: 'cubic-bezier(.55, 0, 1, .45)' }); // speeds up as it falls
    return fall.finished.then(() => {
      kickUpPullDust();
      if (navigator.vibrate) navigator.vibrate(8);
      const squash = pullPinIcon.animate([
        { transform: 'translateY(0) scale(1.14, .8)' },
        { transform: 'translateY(-4px) scale(.96, 1.05)', offset: 0.55 },
        { transform: 'translateY(0) scale(1)' }
      ], { duration: PIN_SQUASH_MS, easing: 'ease-out' });
      return squash.finished;
    }).catch(() => {});
  }

  // let go far enough: the pin drops, and fresh posts and comments come from the server meanwhile
  async function refreshProfile(pulledTo) {
    refreshingProfile = true;
    const getFresh = (cloudOn() ? syncWithCloud() : Promise.resolve()).catch(() => {});
    const floatingAt = pinHeightFor(pulledTo);
    // the profile settles to where the pin lands, while the pin falls
    popBody.classList.add('pull-returning');
    pullPin.classList.add('pull-returning');
    popBody.style.transform = `translateY(${PULL_HOLD_AT}px)`;
    pullPin.style.transform = `translateY(${PULL_HOLD_AT}px)`;
    // (it always falls at least a little, so you see the drop even on a short pull)
    await dropPin(Math.max(SHORTEST_FALL, floatingAt));
    const tooLong = new Promise(resolve => setTimeout(resolve, LONGEST_REFRESH_WAIT_MS));
    await Promise.race([getFresh, tooLong]);
    showFreshProfile();
    putProfileBack();
    refreshingProfile = false;
    // a slow connection: the profile updates once the fresh things are in
    getFresh.then(showFreshProfile);
  }

  function showFreshProfile() {
    if (!pop || pull) return;
    const scrolledTo = popBody.scrollTop;
    renderPop();
    popBody.scrollTop = scrolledTo;
  }

  // a little puff of dust where the pin lands
  function kickUpPullDust() {
    const DUST_COUNT = 7;
    for (let index = 0; index < DUST_COUNT; index++) {
      const speck = document.createElement('span');
      speck.className = 'pull-dust';
      const angle = (index / (DUST_COUNT - 1)) * Math.PI; // spread across the half circle above the ground
      speck.style.setProperty('--fly-x', `${Math.cos(angle) * 26}px`);
      speck.style.setProperty('--fly-y', `${-Math.sin(angle) * 12 - 4}px`);
      pullPin.appendChild(speck);
      setTimeout(() => speck.remove(), 600);
    }
  }

  popBody.addEventListener('submit', event => {
    if (event.target.id !== 'profileForm') return;
    event.preventDefault();
    saveProfileForm(event.target);
  });
  body.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (e.target.id === 'profileForm') {
      saveProfileForm(e.target);
    }
    if (e.target.id === 'cloudConnectForm') {
      createCloudAccount(e.target).then(made => {
        if (!made) return;
        hideSheet();
        toast('Your account is saved online. Your pins are going up now.');
        syncWithCloud();
      });
      return;
    }
    if (e.target.id === 'cloudSigninForm') {
      signInToCloud(e.target);
      return;
    }
    if (e.target.id === 'forgotForm') {
      sendResetEmail(e.target);
      return;
    }
    if (e.target.id === 'newPasswordForm') {
      saveNewPassword(e.target);
      return;
    }
    if (e.target.id === 'signinForm') {
      const h = (f.get('handle') || '').trim();
      if (h && !signIn(h)) toast(`There's no account @${h.replace(/^@/, '')} on this device.`);
      return;
    }
    if (e.target.id === 'composeForm' && draft) {
      const place = f.get('place').trim();
      if (!place) return;
      // "Later" picked: the pin waits and posts by itself at the time on the dial
      if (e.target.dataset.when === 'later') {
        schedulePin(f, place);
        return;
      }
      const ll = draft.getLatLng();
      const post = {
        id: uid(),
        userId: 'me',
        place,
        lat: ll.lat,
        lng: ll.lng,
        caption: f.get('caption').trim(),
        photos: draftPhotos.slice(),
        music: draftMusic,
        dye: pinInHues.slice(), // its tie-dye colors (shown while scrolling through posts)
        ts: Date.now()
      };
      S.posts.push(post);
      const savedDraftBefore = S.pinDraft;
      delete S.pinDraft; // posted: the saved draft isn't needed anymore
      if (!save()) {
        S.posts.pop();
        S.pinDraft = savedDraftBefore;
        return;
      }
      stopSong();
      dropPinFromSheet(ll, () => {
        refresh();
        openPop('me');
        toast(`Pinned in at ${place}`);
      }, true);
    }
  });

  $('#sheetClose').onclick = () => {
    if (view && view.v === 'compose') return askBeforeLeavingPinIn();
    const goBackToMyProfile = view && view.v === 'edit' && view.backToMyProfile;
    closeSheet();
    if (goBackToMyProfile) {
      openPop('me', true);
      growOutOfButton(popEl, $('#btnMe'));
    }
  }; $('#popClose').onclick =
() => pop && pop.editing ? cancelEditingInPlace() : pop && pop.id === 'me' && pop.big ? tuckProfile() : closePop(true); growBtn.onclick = () => pop && setPopBig(!pop
    .big); scrim.onclick = () => {
    // your own profile: tapping outside it tucks it back into your profile button.
    // Someone else's: it closes, shrinking back into their pin.
    const myProfileOpen = pop && pop.id === 'me' && pop.big;
    if (myProfileOpen && pop.editing) {
      return; // editing: only Cancel or Done leave it
    }
    // the Live pin drop-down open: this tap only closes it
    if (myProfileOpen && pop.liveDrop) {
      closeLiveDrop();
      return;
    }
    if (myProfileOpen) {
      tuckProfile();
      return;
    }
    closePop(true);
  };
  // the Live pin drop-down closes on its own (the profile stays open)
  function closeLiveDrop() {
    const scrolledTo = popBody.scrollTop;
    pop.liveDrop = false;
    renderPop();
    popBody.scrollTop = scrolledTo;
  }

  // a widened profile: a tap on the see-through space between its cards (where you see the map)
  // shrinks it back, the same as a tap outside it.
  // With the Live pin drop-down open, a tap anywhere outside it (that isn't a button or a link)
  // only closes the drop-down.
  popBody.addEventListener('click', event => {
    if (!pop || !pop.big || pop.editing) {
      return;
    }
    if (pop.liveDrop) {
      const insideTheDropDown = event.target.closest('.live-drop-panel, .live-drop');
      const onAnotherButton = event.target.closest('button, a, input, label, [data-act]');
      if (!insideTheDropDown && !onAnotherButton) {
        closeLiveDrop();
      }
      return;
    }
    const onTheMap = event.target === popBody || event.target.matches('.prof, .grid, .prof-top');
    if (!onTheMap) {
      return;
    }
    if (pop.id === 'me') {
      tuckProfile();
      return;
    }
    if (markers.has(pop.id)) {
      setPopBig(false);
      return;
    }
    closePop(true);
  });
  document.addEventListener('keydown', e => {
    if (story && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && document.activeElement !== $('#stIn'))
    return stStep(e.key === 'ArrowRight' ? 1 : -1);
    if (e.key !== 'Escape') return;
    if (!cmEl.hidden) return closeComments();
    if (story) return closeStory();
    if (viewing) return closeViewer(true);
    if (!pnEl.hidden) return closePanel(true);
    if (!rlEl.hidden) return backToReelWindow();
    if (!rwEl.hidden) return closeReels();
    if (!exEl.hidden) return closeExplore(true);
    if (pop && pop.editing) return cancelEditingInPlace();
    if (pop) pop.big && markers.has(pop.id) ? setPopBig(false) : closePop(true);
    else if (view && view.v === 'compose') askBeforeLeavingPinIn();
    else closeSheet();
  });
  // opening anything from the side bar first closes whatever else is open, however deep you are in it
  function closeAllWindows(keep) {
    const box = $('.cf');
    if (box) box.remove();
    if (story) closeStory();
    closeComments();
    closeViewer();
    closePanel();
    if (keep !== 'reels') closeReels();
    if (keep !== 'explore') closeExplore();
    if (keep !== 'pop') closePop();
    if (keep !== 'city' && window.PinsCityPage) window.PinsCityPage.close();
    if (view && view.v !== 'onboard' && view.v !== 'signin') hideSheet();
  }
  // closing a side bar window, by its button again or its X, tucks it back into that button
  // closing: the map sharpens and the side bar glides back the moment you leave (like the city
  // page), while the page shrinks and fades away quickly where it is. (It used to fly into its
  // button first, which is hidden off the edge while the page is open, so the map waited.)
  const tuckExplore = () => {
    letTheMapBackNow();
    const closingOpening = exploreOpenings;
    tuckInto(exEl, null, 0, 0, () => closeUnlessReopened(closingOpening));
  };
  // a close finishing late only closes the page if no new page has opened since it started
  function closeUnlessReopened(closingOpening) {
    if (closingOpening === exploreOpenings) {
      closeExplore();
    }
  }
  const tuckPin = () => {
    const root = document.documentElement;
    const pinButton = $('#btnPin');
    // jump the button back for a moment (unseen) to measure where it will be, then away again
    pinButton.style.transition = 'none';
    root.classList.remove('pin-in-open');
    tuckInto($('#sheet'), pinButton, 0, 0, () => hideSheet());
    root.classList.add('pin-in-open');
    void pinButton.offsetWidth;
    pinButton.style.transition = '';
    root.classList.remove('pin-in-open'); // now it glides back in while the page tucks into it
  };
  const tuckProfile = () => {
    // tuckInto measures the button right away: measured with the side bar back where it will be
    window.PinsMeasureWithTheSideBarBack(() => tuckInto(popEl, $('#btnMe'), 0, 0, () => closePop(), scrim));
    document.documentElement.classList.remove('profile-open'); // the side bar glides back in
  };

  /* ---------- what the map focuses on ----------
     Each side bar button gives the map one focus, so it never floods with everything at once:
       - your profile ("me"): just you and your friends (where they are and what they've pinned).
         The events, city pins, landmarks and businesses step aside (the city pins fly up out of sight).
       - Events: just the events (explore-places.js)
       - City page: just the city pins (city-page.js)
     Closing the profile brings everything back. */
  // (the focus is kept on the page itself, so this works even while the app is still starting up)
  function setMapFocus(focus) {
    const root = document.documentElement;
    const focusNow = root.classList.contains('focus-me') ? 'me' : null;
    if (focusNow === focus) return;
    root.classList.toggle('focus-me', focus === 'me');
    root.classList.toggle('city-pins-up', focus === 'me');
    const lookingAtOnePerson = root.classList.contains('one-person-map');
    map.setBusinessesVisible(focus !== 'me' && !lookingAtOnePerson);
  }

  function tuckReels() {
    if (!rlEl.hidden) { // full screen open: it goes in, and the window behind fades with it
      if (!rwEl.hidden) rwEl.animate([{
        opacity: 1
      }, {
        opacity: 0
      }], {
        duration: 180,
        fill: 'forwards'
      });
      return tuckInto(rlEl, $('#btnReels'), 0, 0, closeReelsNow);
    }
    tuckInto(rwEl, $('#btnReels'), 0, 0, closeReelsNow);
  }
  const exToggle = mode => {
    if (exMode === mode && !exEl.hidden) return tuckExplore();
    closeAllWindows('explore');
    openExplore(mode);
  };
  /* ---------- tie-dye colors for Pin in and for posts ----------
     A post's colors are three hues (0 to 360 around the color wheel). They're drawn as soft glows
     (stronger) and washes (fainter) through CSS variables, e.g. --pin-glow-1 and --pin-wash-1. */
  const DYE_GLOW_ALPHA = 0.42;
  const DYE_WASH_ALPHA = 0.16;
  const PICKABLE_HUES = [0, 25, 48, 110, 165, 195, 225, 265, 300, 330]; // red, orange, gold, green, teal, sky, blue, purple, magenta, pink
  const HUE_NEIGHBOR = 28; // a picked color is mixed with its two neighbors on the wheel, so it's still a tie-dye

  function hueColor(hue, alpha) {
    return `hsl(${Math.round(hue)} 90% 60% / ${alpha})`;
  }

  function setDyeColors(element, name, hues) {
    hues.forEach((hue, index) => {
      element.style.setProperty(`--${name}-glow-${index + 1}`, hueColor(hue, DYE_GLOW_ALPHA));
      element.style.setProperty(`--${name}-wash-${index + 1}`, hueColor(hue, DYE_WASH_ALPHA));
    });
  }

  // three colors spread evenly around the wheel from a random start, so they always go together
  function randomDyeHues() {
    const firstHue = Math.floor(Math.random() * 360);
    return [firstHue, (firstHue + 120) % 360, (firstHue + 240) % 360];
  }

  // a picked color, with its two neighbors on the wheel
  function dyeHuesAround(hue) {
    return [hue, (hue + HUE_NEIGHBOR) % 360, (hue + 360 - HUE_NEIGHBOR) % 360];
  }

  let pinInHues = randomDyeHues(); // the colors of the post being made

  // which swatch a post's colors came from ('mix' for surprise colors, or none picked yet)
  function swatchOfHues(hues) {
    if (!Array.isArray(hues)) return 'mix';
    const matching = PICKABLE_HUES.find(hue => dyeHuesAround(hue).join() === hues.join());
    return matching === undefined ? 'mix' : matching;
  }

  // the swatch a tap landed on, lit up (and the others in its row turned off)
  function lightUpSwatch(swatch) {
    for (const other of swatch.closest('.pin-colors').querySelectorAll('.pin-color')) {
      const isThisOne = other === swatch;
      other.classList.toggle('on', isThisOne);
      other.setAttribute('aria-checked', String(isThisOne));
    }
  }

  // Pin in gets a new random tie-dye every time it opens (until you pick a color)
  function paintPinInTieDye(hues) {
    pinInHues = hues || randomDyeHues();
    setDyeColors($('#sheet'), 'pin', pinInHues);
  }

  // the color swatches in Pin in: "Mix" (a surprise tie-dye) and the colors to pick from
  // picked: the hue that starts out chosen, or 'mix' (the surprise tie-dye)
  function pinColorsHtml(picked = 'mix') {
    const mixOn = picked === 'mix';
    const mixSwatch = `<button type="button" class="pin-color pin-color-mix${mixOn ? ' on' : ''}" data-pin-hue="mix" role="radio" aria-checked="${mixOn}" aria-label="More colors" aria-haspopup="true" aria-expanded="false"></button>`;
    const swatches = PICKABLE_HUES.map(hue => {
      const [main, after, before] = dyeHuesAround(hue);
      const look = `background: radial-gradient(circle at 30% 30%, ${hueColor(after, 1)}, transparent 60%), radial-gradient(circle at 75% 75%, ${hueColor(before, 1)}, transparent 60%), ${hueColor(main, 1)}`;
      const isOn = picked === hue;
      return `<button type="button" class="pin-color${isOn ? ' on' : ''}" data-pin-hue="${hue}" role="radio" aria-checked="${isOn}" aria-label="Color" style="${look}"></button>`;
    }).join('');
    return `<div class="pin-colors" role="radiogroup" aria-label="Your post's color">${mixSwatch}${swatches}</div>`;
  }

  // tapping a swatch: Pin in turns that color. The first one (the colorful one) opens the color
  // dropdown instead, with the same choices as your profile's color page.
  document.addEventListener('click', event => {
    const swatch = event.target.closest('#sheet .pin-color');
    if (!swatch) return;
    const picked = swatch.dataset.pinHue;
    if (picked === 'mix') {
      togglePostColorPanel();
      return;
    }
    paintPinInTieDye(dyeHuesAround(Number(picked)));
    lightUpSwatch(swatch);
    togglePostColorPanel(false);
  });

  /* ---------- the color dropdown in Pin in ----------
     The same choices as your profile's color page: Solid (every color around the wheel), Tie-dye
     (the ready-made mixes), and Mix your own (pick up to three). A post's colors are kept as spots
     on the color wheel (so they can blend while you scroll from post to post), so each choice is
     turned into those: a solid color is that color three times, a mix is its colors' spots. */
  const POST_SOLID_HUES = [];
  const POST_HUE_STEP = 15; // the profile's color wheel goes in steps of 15
  for (let hue = 0; hue < 360; hue += POST_HUE_STEP) POST_SOLID_HUES.push(hue);
  const MOST_IN_A_POST_MIX = 3; // a post's tie-dye has three colors
  let postColorTab = 'solid';
  let postMixDraft = [];        // the hues picked so far for your own mix

  // "#ff5f6d" → its spot on the color wheel (0 to 360)
  function hueOfColor(hex) {
    const digits = String(hex).replace('#', '');
    const red = parseInt(digits.slice(0, 2), 16) / 255;
    const green = parseInt(digits.slice(2, 4), 16) / 255;
    const blue = parseInt(digits.slice(4, 6), 16) / 255;
    const biggest = Math.max(red, green, blue);
    const spread = biggest - Math.min(red, green, blue);
    if (!spread) return 0;
    let hue;
    if (biggest === red) hue = ((green - blue) / spread) % 6;
    else if (biggest === green) hue = (blue - red) / spread + 2;
    else hue = (red - green) / spread + 4;
    return Math.round((hue * 60 + 360) % 360);
  }

  // a list of hues made into the post's three colors (two colors: the first comes back as the third)
  function threeHues(hues) {
    if (hues.length === 1) return [hues[0], hues[0], hues[0]];
    if (hues.length === 2) return [hues[0], hues[1], hues[0]];
    return hues.slice(0, MOST_IN_A_POST_MIX);
  }

  function postSwatchHtml(hue, action, isOn) {
    return `<button type="button" class="color-swatch${isOn ? ' on' : ''}" style="background:${hueColor(hue, 1)}"
      data-post-color="${action}" data-hue="${hue}" aria-label="Color"></button>`;
  }

  function postMixLook(hues) {
    return `background: radial-gradient(circle at 25% 30%, ${hueColor(hues[0], 1)}, transparent 62%),
      radial-gradient(circle at 78% 35%, ${hueColor(hues[1], 1)}, transparent 62%),
      radial-gradient(circle at 50% 85%, ${hueColor(hues[2], 1)}, transparent 62%), ${hueColor(hues[0], 1)}`;
  }

  // what's inside the dropdown (drawn again when you switch tabs or pick colors for your mix)
  function postColorPanelInside() {
    const current = pinInHues.join();
    const tabs = `<div class="color-tabs">
      <button type="button" data-post-color="tab" data-tab="solid" aria-pressed="${postColorTab === 'solid'}">Solid</button>
      <button type="button" data-post-color="tab" data-tab="dye" aria-pressed="${postColorTab === 'dye'}">Tie-dye</button>
    </div>`;
    const surprise = '<button type="button" class="btn post-color-surprise" data-post-color="surprise">Surprise me</button>';
    if (postColorTab === 'solid') {
      const swatches = POST_SOLID_HUES.map(hue => postSwatchHtml(hue, 'solid', threeHues([hue]).join() === current)).join('');
      return `${tabs}<div class="color-grid">${swatches}</div>${surprise}`;
    }
    const mixes = DYE_MIXES.map(([name, colors], index) => {
      const hues = threeHues(colors.map(hueOfColor));
      return `<button type="button" class="dye-mix${hues.join() === current ? ' on' : ''}" data-post-color="mix" data-mix="${index}">
        <span style="${postMixLook(hues)}"></span><small>${esc(name)}</small></button>`;
    }).join('');
    const slots = [];
    for (let index = 0; index < MOST_IN_A_POST_MIX; index++) {
      const hue = postMixDraft[index];
      slots.push(hue === undefined
        ? '<span class="mix-slot empty"></span>'
        : `<button type="button" class="mix-slot" style="background:${hueColor(hue, 1)}" data-post-color="mixremove" data-index="${index}" aria-label="Take this color out"></button>`);
    }
    const palette = POST_SOLID_HUES.map(hue => postSwatchHtml(hue, 'mixadd', postMixDraft.includes(hue))).join('');
    return `${tabs}<div class="dye-mixes">${mixes}</div>
      <h3 class="ex-h">Mix your own</h3>
      <div class="mix-slots">${slots.join('')}
        <button type="button" class="btn primary" data-post-color="mixuse"${postMixDraft.length >= 2 ? '' : ' disabled'}>Use this mix</button>
      </div>
      <div class="color-grid">${palette}</div>${surprise}`;
  }

  function postColorPanelHtml() {
    return `<div class="post-color-panel" id="postColorPanel" aria-hidden="true"><div class="post-color-inner">${postColorPanelInside()}</div></div>`;
  }

  function drawPostColorPanel() {
    const inner = document.querySelector('#postColorPanel .post-color-inner');
    if (inner) inner.innerHTML = postColorPanelInside();
  }

  // opens or closes the dropdown (open: true or false; left out: the other way)
  function togglePostColorPanel(open) {
    const panel = $('#postColorPanel');
    if (!panel) return;
    const opening = open === undefined ? !panel.classList.contains('open') : open;
    if (opening) drawPostColorPanel();
    panel.classList.toggle('open', opening);
    panel.setAttribute('aria-hidden', String(!opening));
    const mixSwatch = document.querySelector('#sheet .pin-color-mix');
    if (mixSwatch) mixSwatch.setAttribute('aria-expanded', String(opening));
  }

  // a color from the dropdown: Pin in turns that color, and the colorful swatch lights up
  function usePostColors(hues) {
    paintPinInTieDye(hues);
    const mixSwatch = document.querySelector('#sheet .pin-color-mix');
    if (mixSwatch) lightUpSwatch(mixSwatch);
    drawPostColorPanel();
  }

  document.addEventListener('click', event => {
    const control = event.target.closest('#postColorPanel [data-post-color]');
    if (!control) return;
    const action = control.dataset.postColor;
    if (action === 'tab') {
      postColorTab = control.dataset.tab;
      drawPostColorPanel();
    } else if (action === 'solid') {
      usePostColors(threeHues([Number(control.dataset.hue)]));
    } else if (action === 'mix') {
      const colors = DYE_MIXES[Number(control.dataset.mix)][1];
      usePostColors(threeHues(colors.map(hueOfColor)));
    } else if (action === 'mixadd') {
      const hue = Number(control.dataset.hue);
      if (postMixDraft.includes(hue)) postMixDraft = postMixDraft.filter(other => other !== hue);
      else if (postMixDraft.length < MOST_IN_A_POST_MIX) postMixDraft.push(hue);
      drawPostColorPanel();
    } else if (action === 'mixremove') {
      postMixDraft.splice(Number(control.dataset.index), 1);
      drawPostColorPanel();
    } else if (action === 'mixuse' && postMixDraft.length >= 2) {
      usePostColors(threeHues(postMixDraft));
    } else if (action === 'surprise') {
      usePostColors(randomDyeHues());
    }
  });

  // a tap on Pin in: start a post (or put Pin in away again)
  function pinInTapped() {
    if (!S.me) return openSheet('onboard');
    if (view && view.v === 'compose') return; // Pin in closes with its back button (or a swipe from the left)
    closeAllWindows();
    startCompose();
  }
  /* a tap on the Pin in button brings out the two choices ("Pin in" and "Pin story"); nothing is
     pinned until you pick "Pin in". Tapping the button again puts the choices away. */
  $('#btnPin').onclick = () => {
    if (pinChoices.justChose) {
      pinChoices.justChose = false; // the hold menu already did something: this click is the finger lifting
      return;
    }
    if (!S.me) return openSheet('onboard');
    if (view && view.v === 'compose') return; // Pin in closes with its back button (or a swipe from the left)
    if (pinChoices.open) {
      closePinChoices();
      return;
    }
    openPinChoices();
  };

  /* ---------- holding Pin in down: "Pin in" or "Pin story" ----------
     Tap or hold the Pin in button and two choices come out of its left side in a V, each on a thin
     stick, like a pin sticking out of the ground. Holding: slide your finger onto one and let go to pick it.
     Let go anywhere else and they stay out, so you can tap one; a tap anywhere else puts them away. */
  const HOLD_MS = 320;            // how long a press counts as a hold
  const MOVE_CANCELS_HOLD = 14;   // moving this far before the hold starts is a scroll, not a hold
  const pinChoices = { timer: null, open: false, start: null, picked: null, justChose: false, el: null };

  function pinChoicesHtml() {
    return `<div class="pin-choices" role="menu" aria-label="Pin in or pin a story">
      <button type="button" class="pin-choice" data-pin-choice="post" role="menuitem" style="--arm: 28deg">
        <span class="pin-choice-stick" aria-hidden="true"></span><span class="pin-choice-word">Pin in</span>
      </button>
      <button type="button" class="pin-choice" data-pin-choice="story" role="menuitem" style="--arm: -8deg">
        <span class="pin-choice-stick" aria-hidden="true"></span><span class="pin-choice-word">Pin story</span>
      </button>
    </div>`;
  }

  function openPinChoices() {
    if (!S.me) return;
    const button = $('#btnPin');
    const box = button.getBoundingClientRect();
    const holder = document.createElement('div');
    holder.innerHTML = pinChoicesHtml();
    const choices = holder.firstElementChild;
    // the V starts at the middle of the button
    choices.style.left = (box.left + box.width / 2) + 'px';
    choices.style.top = (box.top + box.height / 2) + 'px';
    document.body.appendChild(choices);
    void choices.offsetWidth;
    choices.classList.add('out');   // the words slide out along their sticks
    button.classList.add('holding');
    pinChoices.el = choices;
    pinChoices.open = true;
    pinChoices.picked = null;
  }

  function closePinChoices() {
    const choices = pinChoices.el;
    pinChoices.open = false;
    pinChoices.picked = null;
    pinChoices.el = null;
    $('#btnPin').classList.remove('holding');
    if (!choices) return;
    choices.classList.remove('out');  // back into the button
    setTimeout(() => choices.remove(), 260);
  }

  // which choice the finger is on (or nearest to, once it has left the button), or null
  function pinChoiceUnder(x, y) {
    if (!pinChoices.el) return null;
    let nearest = null;
    let nearestDistance = Infinity;
    for (const choice of pinChoices.el.querySelectorAll('.pin-choice-word')) {
      const box = choice.getBoundingClientRect();
      const dx = Math.max(box.left - x, 0, x - box.right);
      const dy = Math.max(box.top - y, 0, y - box.bottom);
      const distance = Math.hypot(dx, dy);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = choice.closest('.pin-choice');
      }
    }
    const CLOSE_ENOUGH = 34; // pixels around a word that still count as on it
    return nearestDistance <= CLOSE_ENOUGH ? nearest : null;
  }

  function highlightPinChoice(choice) {
    if (pinChoices.picked === choice) return;
    pinChoices.picked = choice;
    pinChoices.el.querySelectorAll('.pin-choice').forEach(each => each.classList.toggle('on', each === choice));
  }

  function choosePin(choice) {
    const which = choice.dataset.pinChoice;
    closePinChoices();
    if (which === 'post') {
      if (view && view.v === 'compose') return; // already open
      pinInTapped();
      return;
    }
    closeAllWindows();
    openStorySheet();
  }

  const pinInButton = $('#btnPin');
  pinInButton.addEventListener('pointerdown', event => {
    if (pinChoices.open || event.button > 0) return;
    pinChoices.start = { x: event.clientX, y: event.clientY };
    clearTimeout(pinChoices.timer);
    pinChoices.timer = setTimeout(() => {
      pinChoices.timer = null;
      openPinChoices();
    }, HOLD_MS);
  });
  document.addEventListener('pointermove', event => {
    if (pinChoices.timer && pinChoices.start) {
      const moved = Math.hypot(event.clientX - pinChoices.start.x, event.clientY - pinChoices.start.y);
      if (moved > MOVE_CANCELS_HOLD) {
        clearTimeout(pinChoices.timer);
        pinChoices.timer = null;
      }
      return;
    }
    if (pinChoices.open && pinChoices.start) {
      highlightPinChoice(pinChoiceUnder(event.clientX, event.clientY));
    }
  });
  document.addEventListener('pointerup', event => {
    if (pinChoices.timer) { // let go before the hold: a plain tap (the click does the rest)
      clearTimeout(pinChoices.timer);
      pinChoices.timer = null;
      pinChoices.start = null;
      return;
    }
    if (!pinChoices.start) return;
    pinChoices.start = null;
    if (!pinChoices.open) return;
    pinChoices.justChose = true; // the click that follows this finger lift isn't a tap
    setTimeout(() => { pinChoices.justChose = false; }, 400);
    const choice = pinChoiceUnder(event.clientX, event.clientY);
    if (choice) choosePin(choice);
    // let go anywhere else: the choices stay out to be tapped
  });
  document.addEventListener('pointercancel', () => {
    clearTimeout(pinChoices.timer);
    pinChoices.timer = null;
    pinChoices.start = null;
  });
  // with the choices out: tap one to pick it, tap anywhere else to put them away
  document.addEventListener('click', event => {
    if (!pinChoices.open || pinChoices.start) return;
    const choice = event.target.closest('.pin-choice');
    if (choice) {
      choosePin(choice);
      return;
    }
    if (!event.target.closest('#btnPin')) closePinChoices();
  }, true);
  // a long press shouldn't pop up the phone's own menu on the button
  pinInButton.addEventListener('contextmenu', event => event.preventDefault()); $('#btnMe').onclick = () => {
    if (!S.me) return openSheet('onboard');
    if (pop && pop.id === 'me' && pop.big) return tuckProfile();
    closeAllWindows('pop');
    openPop('me', true);
    growOutOfButton(popEl, $('#btnMe'));
    setMapFocus('me');
  }; $('#btnTrending').onclick = () => exToggle('trending'); $('#btnDM').onclick = () => exToggle('dm'); $('#btnAlerts')
  .onclick = () => exToggle('alerts'); $('#btnSearch').onclick = () => exToggle('search');
  // Events: close any open window, then explore-places.js clears the map down to just the events
  $('#btnEvents').onclick = () => {
    closeAllWindows();
    document.dispatchEvent(new CustomEvent('pins:events-button'));
  };

  /* ---------- the City button ----------
     Opens your city's page (city-page.js): the map flies over to your city, and the page grows
     out of the button like the side bar's other windows. It's the city closest to where you're
     looking on the map. Pressing the button again tucks it back in. */
  const CITY_ZOOM = 12.5;
  $('#btnCity').onclick = () => {
    const cityPages = window.PinsCityPage;
    const cityNews = window.PinsCityNews;
    if (!cityPages || !cityNews) return;
    if (cityPages.isOpen()) {
      cityPages.close();
      return;
    }
    // the city page closest to where you're looking on the map
    const middle = map.getCenter();
    const nearest = cityNews.cityPinNear(middle.lat, middle.lng);
    if (!nearest) return toast("There's no City Hub near you yet.");
    closeAllWindows('city');
    // only fly over if that city isn't already in view (moving the map you're looking at is jarring)
    const cityOnScreen = spotIsOnScreen([nearest.city.lat, nearest.city.lng]);
    if (!cityOnScreen) {
      map.flyTo([nearest.city.lat, nearest.city.lng], Math.max(map.getZoom(), CITY_ZOOM), { duration: 1.4 });
    }
    cityPages.open(nearest.city, nearest.pinHead, null, $('#btnCity'));
  }; $('#btnReels').onclick =
() => {
    if (!rwEl.hidden || !rlEl.hidden) return tuckReels();
    closeAllWindows('reels');
    openReels();
  };

  // a window pops out of the side bar button that opened it, fast and smooth (see "grow-out" in style.css)
  function growOutOfButton(windowEl, button) {
    if (calm()) return;
    requestAnimationFrame(() => {
      const buttonBox = button.getBoundingClientRect();
      const windowBox = windowEl.getBoundingClientRect();
      const originX = buttonBox.left + buttonBox.width / 2 - windowBox.left;
      const originY = buttonBox.top + buttonBox.height / 2 - windowBox.top;
      windowEl.style.transformOrigin = `${originX}px ${originY}px`;
      windowEl.classList.remove('in', 'grow-out');
      void windowEl.offsetWidth; // restart the animation
      windowEl.classList.add('grow-out');
      windowEl.addEventListener('animationend', () => windowEl.classList.remove('grow-out'), { once: true });
    });
  }

  // every side bar window swipes away like Reels: drag it any way but up or down and it follows your
  // finger; let go far enough and it tucks back into its button
  function tuckInto(el, btn, dx, dy, done, backdrop) {
    if (el.dataset.tucking) return;
    el.dataset.tucking = 1;
    const from = el.style.transform || 'none',
      fromO = +(el.style.opacity || 1);
    el.style.transform = '';
    el.style.opacity = '';
    if (backdrop) { // let the map show and work right away
      const bo = backdrop.style.opacity || '1';
      backdrop.style.pointerEvents = 'none';
      backdrop.animate([{
        opacity: bo
      }, {
        opacity: 0
      }], {
        duration: 140,
        fill: 'forwards'
      });
    }
    const fin = () => {
      done();
      el.getAnimations().forEach(a => a.cancel());
      el.style.transformOrigin = '';
      delete el.dataset.tucking;
      if (backdrop) {
        backdrop.getAnimations().forEach(a => a.cancel());
        backdrop.style.opacity = '';
        backdrop.style.pointerEvents = '';
      }
    };
    if (calm()) return fin();
    const b = btn && btn.offsetParent ? btn.getBoundingClientRect() : null,
      r = el.getBoundingClientRect();
    el.style.transformOrigin = '50% 50%';
    const to = b ? {
        transform: `translate(${b.left + b.width / 2 - (r.left + r.width / 2) + dx}px, ${b.top + b.height / 2 - (r.top + r.height / 2) + dy}px) scale(.08)`,
        opacity: 0
      } :
      {
        transform: `translate(${dx * 2}px, ${dy * 2}px) scale(.8)`,
        opacity: 0
      }; // no button to go into: carry on and fade
    el.animate([{
      transform: from,
      opacity: fromO
    }, to], {
      duration: b ? 400 : 260,
      easing: FLUID,
      fill: 'forwards'
    }).finished.then(fin, fin);
  }
  const followFinger = (el, backdrop) => (dx, dy) => {
    const k = Math.min(1, Math.hypot(dx, dy) / innerWidth);
    el.style.transformOrigin = '50% 50%';
    el.style.transform = `translate(${dx}px, ${dy}px) scale(${(1 - k * 0.25).toFixed(3)})`;
    el.style.opacity = (1 - Math.min(0.5, k * 0.8)).toFixed(3);
    if (backdrop && !backdrop.hidden) backdrop.style.opacity = Math.max(0, 1 - k * 3).toFixed(
    3); // the dimming clears quickly as you pull
  };
  // swiping the Search / Messages / Trending / Alerts window away tucks it into its button.
  // Inside a chat, a swipe to the right only leaves that chat (back to all your messages);
  // swipe again to close the whole window.
  function swipedExploreAway(dx, dy) {
    const swipedRight = dx > 0 && Math.abs(dx) > Math.abs(dy);
    const inAChat = exMode === 'dm' && dmPeer;
    if (inAChat && swipedRight) {
      slideChatAway();
      return;
    }
    if (inAChat) {
      springBack(exEl);
      return;
    }
    letTheMapBackNow();
    const closingOpening = exploreOpenings;
    tuckInto(exEl, null, dx, dy, () => closeUnlessReopened(closingOpening));
  }
  // while a finger drags: in a chat the page just slides right with it (no shrinking, no fading
  // window); anywhere else the page follows the finger and shrinks, like the other windows
  const followFingerOnExplore = followFinger(exEl);
  function dragExplore(dx, dy) {
    const inAChat = exMode === 'dm' && dmPeer;
    if (!inAChat) {
      followFingerOnExplore(dx, dy);
      return;
    }
    const sideways = Math.max(0, dx);
    exEl.style.transformOrigin = '';
    exEl.style.transform = `translateX(${sideways}px)`;
    exEl.style.opacity = '';
  }
  sideSwipe(exEl, dragExplore, swipedExploreAway, () => springBack(exEl));

  /* ---------- pull down to refresh, with a pin (pull-refresh.js) ----------
     Search, Messages, Notifications and Trending share one page, so its animation depends on
     which one is open: a ring (Notifications), typing dots (Messages), a magnifying glass
     (Search and Trending). Each one really loads again: your account's posts, likes, comments
     and friends from the server (when you're signed in to it), then the page is drawn fresh.
     Inside a chat there's no pull (pulling down there is for reading older messages). */
  const EXPLORE_PULL_LOOK = { alerts: 'buzz', dm: 'chat', search: 'lens', trending: 'lens' };
  const freshFromTheServer = () => (cloudOn() ? syncWithCloud() : Promise.resolve()).catch(() => {});

  async function refreshExplorePage() {
    const mode = exMode;
    await freshFromTheServer();
    if (exEl.hidden || exMode !== mode) return; // closed, or switched pages, while it loaded
    if (mode === 'alerts') {
      renderAlerts();
      S.notifSeen = Date.now();
      save();
      notifBadge();
    } else if (mode === 'dm') {
      renderDM();
      dmBadge();
    } else if (mode === 'search') {
      const searchBox = $('#exQ');
      const words = searchBox ? searchBox.value : '';
      letGoOfTiles(exBody);
      exBody.innerHTML = searchBody(words);
      if (words) searchWorldPlaces(words); // the places around the world, looked up again
    } else if (mode === 'trending') {
      exBody.innerHTML = trendBody();
    }
  }

  window.PinsPullRefresh.attach({
    scroller: exBody,
    boxIn: exEl,
    style: () => EXPLORE_PULL_LOOK[exMode] || 'buzz',
    canStart: () => !exEl.hidden && Boolean(exMode) && !(exMode === 'dm' && dmPeer),
    refresh: refreshExplorePage
  });

  const MOST_PULL_ROOM = 104;     // pull-refresh.js MOST_DOWN
  const PIN_DRAWING_HEIGHT = 74;  // pull-refresh.js PIN_BOX_HEIGHT
  /* profiles: pulling down puts the pin in a spotlight (pull-refresh.js "spotlight"), and the profile's
     posts, comments and friends come fresh from the server */
  window.PinsPullRefresh.attach({
    scroller: popBody,
    boxIn: popEl,
    style: 'spotlight',
    canStart: () => Boolean(pop && pop.big && !pop.editing),
    // the profile starts at the very top of the screen: the pin shows below the notch and the back arrow
    roomAbove: () => {
      const backArrow = popEl.querySelector('.prof-back');
      if (!backArrow) return 0;
      const SPACE_UNDER_ARROW = 4;
      const PIN_ROOM_ALREADY = MOST_PULL_ROOM - PIN_DRAWING_HEIGHT; // the pull already leaves this much above the pin
      const covered = backArrow.getBoundingClientRect().bottom - popBody.getBoundingClientRect().top + SPACE_UNDER_ARROW;
      return covered - PIN_ROOM_ALREADY;
    },
    refresh: async () => {
      await freshFromTheServer();
      showFreshProfile();
    }
  }); sideSwipe(popEl, followFinger(popEl, scrim), (dx, dy) => tuckInto(popEl,
      pop && pop.id === 'me' ? $('#btnMe') : null, dx, dy, () => closePop(), scrim), () => springBack(popEl, scrim),
    () => pop && pop.big); sideSwipe($('#sheet'), followFinger($('#sheet')), (dx, dy) => tuckInto($('#sheet'), null, dx, dy, () => hideSheet()),
    () => springBack($('#sheet')),
    () => Boolean(view && view.v === 'place')); // only hotspot windows swipe away. Pin in only closes with its X or a map tap

  /* hotspot window: at the top, pulling down (or a quick flick down) drops the window away
     and you're back on the map */
  (() => {
    const sheet = $('#sheet');
    const PULL_DOWN_DISTANCE = 90;   // pixels down that close it
    const FLICK_SPEED = 0.6;         // pixels per millisecond: a fast flick closes it even if short
    const FLICK_SHORTEST = 30;       // ...as long as it moved at least this far
    let pull = null;
    sheet.addEventListener('touchstart', event => {
      const isPlaceWindow = view && view.v === 'place';
      const atTheTop = sheet.scrollTop <= 0;
      if (!isPlaceWindow || !atTheTop || event.touches.length !== 1) {
        pull = null;
        return;
      }
      const touch = event.touches[0];
      pull = { x: touch.clientX, y: touch.clientY, time: performance.now(), following: false };
    }, { passive: true });
    sheet.addEventListener('touchmove', event => {
      if (!pull) {
        return;
      }
      const touch = event.touches[0];
      const movedDown = touch.clientY - pull.y;
      const movedSideways = Math.abs(touch.clientX - pull.x);
      if (!pull.following) {
        if (movedDown < -12 || movedSideways > 12) {
          pull = null; // scrolling down the list, or a sideways swipe: not a pull
          return;
        }
        if (movedDown < 12) {
          return;
        }
        pull.following = true;
      }
      const slide = Math.max(0, movedDown);
      sheet.style.transform = `translateY(${slide}px) scale(${Math.max(0.85, 1 - slide / 1500)})`;
    }, { passive: true });
    sheet.addEventListener('touchend', event => {
      if (!pull || !pull.following) {
        pull = null;
        return;
      }
      const movedDown = event.changedTouches[0].clientY - pull.y;
      const speed = movedDown / Math.max(1, performance.now() - pull.time);
      pull = null;
      const farEnough = movedDown > PULL_DOWN_DISTANCE;
      const quickFlick = speed > FLICK_SPEED && movedDown > FLICK_SHORTEST;
      if (farEnough || quickFlick) {
        dropSheetDown();
      } else {
        springBack(sheet);
      }
    }, { passive: true });

    // the window keeps sliding down and fades out, then closes
    function dropSheetDown() {
      const from = sheet.style.transform || 'none';
      sheet.style.transform = '';
      if (calm()) {
        hideSheet();
        return;
      }
      sheet.animate([
        { transform: from, opacity: 1 },
        { transform: 'translateY(60vh) scale(.85)', opacity: 0 }
      ], { duration: 260, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' }).finished.then(() => {
        hideSheet();
        sheet.getAnimations().forEach(animation => animation.cancel());
      });
    }
  })();
  // the back arrow: in a chat, back to all your messages; otherwise the page tucks into its button
  $('#exClose').onclick = () => {
    const inAChat = exMode === 'dm' && dmPeer;
    if (inAChat) {
      slideChatAway();
      return;
    }
    tuckExplore();
  };
  exBody.addEventListener('click', onAct);
  // (there's no "my location" arrow button anymore: the Pin in button sits in that corner now,
  //  and your profile button already takes you to where you are)
  // tapping the map outside a side bar window closes it
  map.on('click', () => {
    if (!exEl.hidden) closeExplore(true);
    const reelsWindowOpen = !rwEl.hidden && rlEl.hidden; // not while a reel plays full screen
    if (reelsWindowOpen) tuckReels();
    if (!pnEl.hidden) closePanel(true);
    const myBigProfileOpen = pop && pop.id === 'me' && pop.big;
    if (myBigProfileOpen) tuckProfile();
    const placeWindowOpen = view && view.v === 'place';
    if (placeWindowOpen) tuckInto($('#sheet'), null, 0, 0, () => hideSheet());
  });
  // when the map was just turning or moving, the "click" at the end of it isn't a real tap
  const JUST_MOVED_MS = 250;
  let lastMapMoveTime = 0;
  // (only moves you made yourself count: the globe turning on its own or the map sliding a pin
  //  into place shouldn't stop a tap on the map from closing a profile card)
  map.on('move', event => {
    const movedByYou = event && event.originalEvent;
    if (movedByYou) lastMapMoveTime = performance.now();
  });
  map.on('click', () => {
    if (draft) {
      return; // Pin in only closes with its back button or a swipe from the left edge
    }
    const mapJustMoved = performance.now() - lastMapMoveTime < JUST_MOVED_MS;
    if (mapJustMoved) return;
    // a pin's post window was open: this tap only closed that. The next tap closes the profile.
    const SAME_TAP_MS = 600;
    const postWindow = document.querySelector('.post-peek');
    const postWindowJustClosed = postWindow &&
      performance.now() - Number(postWindow.dataset.closedAt || 0) < SAME_TAP_MS;
    if (postWindowJustClosed) return;
    // tapped into a cluster of dots earlier: tapping the map again takes you back out to where you were
    if (clusterBack && !(pop && pop.big)) {
      const back = clusterBack;
      clusterBack = null;
      if (pop) closePop(true);
      return map.flyTo(back.center, back.zoom, {
        duration: 0.7
      });
    }
    if (pop && !pop.big) closePop(true);
  });
  // zooming back out yourself past where you started counts as leaving the cluster
  map.on('zoomend', () => {
    if (clusterBack && map.getZoom() <= clusterBack.zoom) clusterBack = null;
  });
  // the profile card stays up while the map moves, zooms or turns: it follows the person's pin
  map.on('move', () => placePop());
  // your @username shows while the map is near your pin
  map.on('move', updateMyName);
  // people far off in the distance fade and shrink to dots as the map moves
  map.on('move', fadeFarPins);
  // while the map is moving, the buttons fade back so the map feels full screen;
  // a moment after it stops, they come back
  const FADE_AFTER_MS = 120;   // tiny nudges don't flicker the buttons
  const RETURN_AFTER_MS = 250; // wait a beat after the map stops
  let fadeTimer = null;
  map.on('movestart', () => {
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => document.body.classList.add('map-moving'), FADE_AFTER_MS);
  });
  map.on('moveend', () => {
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => document.body.classList.remove('map-moving'), RETURN_AFTER_MS);
  });
  map.on('zoomstart', () => {
    zooming = true;
  });
  map.on('zoom', pinScale); // sizes follow the zoom as it happens
  map.on('zoomend', () => {
    zooming = false;
    pinScale();
    spreadPins();
    placePop();
  }); map.on('dragstart', () => {
    if (following) {
      following = null;
      renderSheet();
      renderPop();
    }
  }); addEventListener('resize', () => {
    if (pop) {
      pop.dirty = true;
      placePop();
    }
  });

  /* ---------- businesses: tap a dot to see the business's card ----------
     The map only shows businesses from the businesses/ folder. That list was made ahead of time
     (tools/build_business_list.py): every business with a website was tested, and only the ones
     whose website is allowed to show inside another app (and isn't a spam page) were kept.

     Tapping a dot opens a small card beside it, styled like a person's profile card:
     the business's logo, its name, a blue check if it's a verified business, how many people
     liked it, how many pins are nearby, and buttons for directions and its website.
     The website opens in a bigger window, right inside the app. */
  (() => {
    // same colors as the business dots on the map (map3d.js)
    const GROUP_COLORS = {
      food: '#ff8a3d',
      drinks: '#c86bff',
      shop: '#3da5ff',
      stay: '#8a7dff',
      fun: '#2fc98b'
    };
    // posts pinned this close to a business count as "pins here"
    const PINS_NEARBY_METERS = 75;
    // businesses that have proven they own their Pins page get a blue check.
    // Add a business's web address here (without "www.") once it's verified, like 'tautogs.com'.
    const VERIFIED_BUSINESS_WEBSITES = new Set([
    ]);
    const CLOSE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

    /* ----- small helpers ----- */

    // "fast_food" → "Fast food"
    function readableKind(kind) {
      const words = String(kind || '').replace(/_/g, ' ');
      return words.charAt(0).toUpperCase() + words.slice(1);
    }

    // "+1 757-491-0363" or "+17574910363" → "(757) 491-0363"; other numbers stay as they are
    function readablePhone(phone) {
      const digits = String(phone || '').replace(/\D/g, '');
      const usNumber = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;
      if (usNumber.length !== 10) {
        return phone || '';
      }
      return `(${usNumber.slice(0, 3)}) ${usNumber.slice(3, 6)}-${usNumber.slice(6)}`;
    }

    // Apple Maps on iPhones, iPads and Macs; Google Maps everywhere else
    function directionsAddress(business) {
      const destination = `${business.lat},${business.lng}`;
      const onAppleDevice = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
      if (onAppleDevice) {
        return `https://maps.apple.com/?daddr=${destination}&dirflg=d`;
      }
      return `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
    }

    /* ----- the website window (opens from the card's Website button) ----- */

    const panel = document.createElement('section');
    panel.className = 'biz-panel';
    panel.hidden = true;
    panel.setAttribute('aria-label', 'Business website');
    panel.innerHTML = `
      <header class="biz-head">
        <div class="biz-title"><b class="biz-name"></b><small class="biz-kind"></small></div>
        <button class="biz-close" aria-label="Close">✕</button>
      </header>
      <div class="biz-body"></div>
      <footer class="biz-foot">
        <a class="biz-open" target="_blank" rel="noopener">Open in browser</a>
        <a class="biz-directions" target="_blank" rel="noopener">Directions</a>
      </footer>`;
    document.body.append(panel);
    const nameEl = panel.querySelector('.biz-name');
    const kindEl = panel.querySelector('.biz-kind');
    const bodyEl = panel.querySelector('.biz-body');
    const openLink = panel.querySelector('.biz-open');
    const directionsLink = panel.querySelector('.biz-directions');
    panel.querySelector('.biz-close').addEventListener('click', closeWebsite);

    function closeWebsite() {
      panel.hidden = true;
      bodyEl.innerHTML = ''; // stops the website (and any sound or video on it)
    }

    function openWebsite(business) {
      nameEl.textContent = business.name;
      kindEl.textContent = readableKind(business.kind);
      directionsLink.href = directionsAddress(business);
      openLink.href = business.website;
      bodyEl.innerHTML = `
        <iframe class="biz-site" src="${esc(business.website)}" title="${esc(business.name)} website"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerpolicy="no-referrer"></iframe>`;
      panel.hidden = false;
    }

    /* ----- the business card (looks like a person's profile card) ----- */

    const card = document.createElement('article');
    card.className = 'pop biz-card';
    card.hidden = true;
    card.setAttribute('role', 'dialog');
    card.innerHTML = `
      <span class="arrow" aria-hidden="true"></span>
      <div class="pop-tools"><button class="ic biz-card-close" aria-label="Close">${CLOSE_ICON}</button></div>
      <div class="pop-body biz-card-body"></div>`;
    document.body.append(card);
    // while the business card is open, the rest of the map blurs back
    new MutationObserver(() => setPicked('business', !card.hidden)).observe(card, { attributes: true, attributeFilter: ['hidden'] });
    const cardBody = card.querySelector('.biz-card-body');
    let cardBusiness = null;   // the business whose card is open
    let showingVoteButtons = false;  // true after you tap your vote to change it
    let cardStuckSpot = null;   // where the card sits next to the business's dot (see placeCard)

    card.querySelector('.biz-card-close').addEventListener('click', closeCard);

    // the buttons inside the card
    cardBody.addEventListener('click', event => {
      const voteButton = event.target.closest('[data-vote]');
      if (voteButton) {
        showingVoteButtons = false;  // voted: the buttons tuck away again
        vote(voteButton.dataset.vote);
        return;
      }
      // tapping "You liked it" brings the 👍 / 👎 buttons back, to change or take back your vote
      if (event.target.closest('[data-vote-change]')) {
        showingVoteButtons = true;
        renderCard();
        return;
      }
      const websiteButton = event.target.closest('[data-biz-action="website"]');
      if (websiteButton) {
        openWebsite(cardBusiness);
        closeCard();
      }
    });

    function openCard(business) {
      closePop(false);            // only one card at a time: close a person's card if one is open
      const sameBusiness = cardBusiness && cardBusiness.name === business.name
        && cardBusiness.lat === business.lat;
      cardBusiness = business;
      showingVoteButtons = false;
      if (!sameBusiness) {
        cardStuckSpot = null;  // a new business: find the best spot for its card again
      }
      renderCard();
      card.hidden = false;
      placeCard();
      if (!sameBusiness) {
        // pop in, the same way a person's card does
        card.classList.remove('in');
        void card.offsetWidth;
        card.classList.add('in');
      }
    }

    function closeCard() {
      card.hidden = true;
      cardBusiness = null;
    }

    // The Website button: opens the site inside the app, or (for a site that can't show inside
    // another app) in the browser. A business with no website gets no button.
    function websiteButtonHtml(business) {
      if (!business.website) {
        return '';
      }
      if (business.outside) {
        return `<a class="btn" href="${esc(business.website)}" target="_blank" rel="noopener">Website ↗</a>`;
      }
      return '<button class="btn" data-biz-action="website">Website</button>';
    }

    function renderCard() {
      const business = cardBusiness;
      const rating = ratingFor(business);
      const pinCount = pinsNear(business);
      const verified = isVerified(business);
      const verifiedCheck = verified ? '<span class="biz-check" title="Verified business" aria-label="Verified">✓</span>' : '';
      // "Verified business" only shows for verified ones; the rest just show what kind of place it is
      const verifiedText = verified ? ' · <span class="biz-verified">Verified business</span>' : '';
      const pinWord = pinCount === 1 ? 'pin' : 'pins';
      // "3 pins here" only shows when someone has pinned in there
      const pinsHereHtml = pinCount > 0 ? `<span><b>${pinCount}</b> ${pinWord} here</span>` : '';
      // how far it is from you, like "0.4 mi away" (left out when we don't know where you are)
      const myPosition = myPositionNow();
      const distanceText = myPosition
        ? ` · ${readableDistance(map.distance(myPosition, [business.lat, business.lng]))} away`
        : '';

      // opening hours and phone number, when the business lists them
      const facts = [];
      if (business.hours) {
        facts.push(`<span>🕒 ${esc(business.hours)}</span>`);
      }
      if (business.phone) {
        const phoneDigits = String(business.phone).replace(/[^\d+]/g, '');
        facts.push(`<a href="tel:${esc(phoneDigits)}">📞 ${esc(readablePhone(business.phone))}</a>`);
      }

      card.setAttribute('aria-label', business.name);
      cardBody.innerHTML = `
        <div class="pc-head">
          ${logoTileHtml(business)}
          <div class="pc-id">
            <span class="biz-name-row"><b>${esc(business.name)}</b>${verifiedCheck}</span>
            <span class="muted">${esc(readableKind(business.kind))}${distanceText}${verifiedText}</span>
          </div>
        </div>
        <div class="pc-stats">
          <span>${ratingHtml(rating)}</span>
          ${pinsHereHtml}
        </div>
        ${voteAreaHtml(business, rating.myVote)}
        ${facts.length ? `<div class="biz-facts">${facts.join('')}</div>` : ''}
        <div class="actions">
          <a class="btn primary" href="${esc(directionsAddress(business))}" target="_blank" rel="noopener">Directions</a>
          ${websiteButtonHtml(business)}
        </div>`;
      useLetterIfLogoFails();
    }

    // puts the card beside the business's dot (right, left, above or below, wherever it fits),
    // with the little pointer aimed at the dot, the same way a person's card sits beside their pin
    function placeCard() {
      if (!cardBusiness || card.hidden) {
        return;
      }
      const screenWidth = innerWidth;
      const screenHeight = innerHeight;
      const margin = screenWidth < 600 ? 8 : 16;
      const gap = 20;   // space between the dot and the card
      const cardWidth = Math.min(310, screenWidth - 2 * margin);
      card.style.width = cardWidth + 'px';
      card.style.maxHeight = (screenHeight - 2 * margin) + 'px';
      const cardHeight = card.offsetHeight;
      const dot = map.latLngToContainerPoint([cardBusiness.lat, cardBusiness.lng]);
      const keepBetween = (value, lowest, highest) => Math.max(lowest, Math.min(highest, value));

      let side;
      if (dot.x + gap + cardWidth <= screenWidth - margin) {
        side = 'right';
      } else if (dot.x - gap - cardWidth >= margin) {
        side = 'left';
      } else if (dot.y - gap - cardHeight >= margin) {
        side = 'above';
      } else {
        side = 'below';
      }

      let left;
      let top;
      if (side === 'right' || side === 'left') {
        left = side === 'right' ? dot.x + gap : dot.x - gap - cardWidth;
        top = dot.y - cardHeight / 2;
      } else {
        left = dot.x - cardWidth / 2;
        top = side === 'above' ? dot.y - gap - cardHeight : dot.y + gap;
      }

      // The card stays with the business's dot, like it's stuck to the map.
      // While it fits on the screen beside the dot, it sits in the best spot (and that spot is remembered).
      // Once you drag or turn the map away, it keeps that same spot next to the dot and moves with it,
      // so it gets left behind (even off the screen). Come back and it's right there.
      // (It never jumps to the other side of the dot: once the card is open, its spot is kept.)
      if (cardStuckSpot) {
        side = cardStuckSpot.side;
        left = dot.x + cardStuckSpot.fromDotX;
        top = dot.y + cardStuckSpot.fromDotY;
      } else {
        // just opened: find the best spot inside the screen, and remember it
        left = keepBetween(left, margin, screenWidth - margin - cardWidth);
        top = keepBetween(top, margin, screenHeight - margin - cardHeight);
        cardStuckSpot = { side, fromDotX: left - dot.x, fromDotY: top - dot.y };
      }

      // where the pointer sits along the card's edge
      const pointerX = keepBetween(dot.x - left, 24, cardWidth - 24);
      const pointerY = keepBetween(dot.y - top, 24, cardHeight - 24);
      // moved with "translate", which the graphics chip does smoothly every frame
      card.style.left = '0px';
      card.style.top = '0px';
      card.style.translate = `${left}px ${top}px`;
      card.dataset.side = side;
      card.style.setProperty('--ax', pointerX + 'px');
      card.style.setProperty('--ay', pointerY + 'px');
      // it shrinks and grows toward the dot itself, so it never jumps
      card.style.transformOrigin = `${dot.x - left}px ${dot.y - top}px`;
    }

    /* ----- logo ----- */

    // the business's logo on a tile. With no logo, the tile shows the first letter of the name.
    function logoTileHtml(business) {
      const nameWithoutThe = business.name.replace(/^the\s+/i, '');
      const firstCharacter = nameWithoutThe.match(/[A-Za-z0-9]/);
      const letter = firstCharacter ? firstCharacter[0].toUpperCase() : '?';
      const tileColor = GROUP_COLORS[business.group] || GROUP_COLORS.fun;
      if (!business.logo) {
        return `<span class="biz-logo letter" style="--tile:${tileColor}">${esc(letter)}</span>`;
      }
      // a white logo goes on a dark tile, so it doesn't disappear
      const darkTile = business.logoBackground === 'dark' ? ' dark' : '';
      return `<span class="biz-logo${darkTile}" style="--tile:${tileColor}" data-letter="${esc(letter)}">`
        + `<img src="${esc(business.logo)}" alt="${esc(business.name)} logo" referrerpolicy="no-referrer"></span>`;
    }

    // if the logo can't load (the website moved it), show the first letter of the name instead
    function useLetterIfLogoFails() {
      const tile = cardBody.querySelector('.biz-logo');
      const image = tile && tile.querySelector('img');
      if (!image) {
        return;
      }
      image.addEventListener('error', () => {
        tile.classList.remove('dark');
        tile.classList.add('letter');
        tile.textContent = tile.dataset.letter;
      });
    }

    /* ----- verified, likes and pins ----- */

    function isVerified(business) {
      try {
        const websiteHost = new URL(business.website).hostname.replace(/^www\./, '');
        return VERIFIED_BUSINESS_WEBSITES.has(websiteHost);
      } catch (error) {
        return false;
      }
    }

    // your vote for each business is saved with the rest of your app data
    S.businessVotes = S.businessVotes || {};

    // one name per business, so a vote stays with the right place
    function businessKey(business) {
      return `${business.name}|${Number(business.lat).toFixed(5)}|${Number(business.lng).toFixed(5)}`;
    }

    // how many people liked it. For now only the votes made on this phone or computer are known;
    // once Pins has a server, everyone's votes would be added together here.
    function ratingFor(business) {
      const myVote = S.businessVotes[businessKey(business)] || null;
      // FOR NOW: made-up sample ratings, so the card shows what ratings will look like.
      // Each business always gets the same made-up numbers. Remove this once real votes are collected.
      const sample = sampleRatingFor(business);
      const likes = sample.likes + (myVote === 'up' ? 1 : 0);
      const dislikes = sample.dislikes + (myVote === 'down' ? 1 : 0);
      return {
        likes,
        dislikes,
        total: likes + dislikes,
        myVote
      };
    }

    // FOR NOW: made-up ratings for a business (between 8 and 247 ratings, 68% to 98% liked).
    // The numbers come from the business's name and spot, so they stay the same every time.
    function sampleRatingFor(business) {
      const key = businessKey(business);
      let hash = 0;
      for (let index = 0; index < key.length; index++) {
        hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
      }
      const total = 8 + (hash % 240);
      const percentLiked = 68 + ((hash >>> 8) % 31);
      const likes = Math.round(total * percentLiked / 100);
      return { likes, dislikes: total - likes };
    }

    // "92% liked · 25 ratings", or "No ratings yet"
    function ratingHtml(rating) {
      if (rating.total === 0) {
        return 'No ratings yet';
      }
      const percentLiked = Math.round(rating.likes / rating.total * 100);
      const ratingWord = rating.total === 1 ? 'rating' : 'ratings';
      return `<b>${percentLiked}%</b> liked · ${rating.total} ${ratingWord}`;
    }

    // before you vote: 👍 and 👎. After you vote: just your vote, which you can tap to change it.
    function voteAreaHtml(business, myVote) {
      if (myVote && !showingVoteButtons) {
        const yourVote = myVote === 'up' ? '👍 You like it' : '👎 Not for you';
        return `<div class="biz-rate">
          <button class="btn biz-voted" data-vote-change aria-label="${yourVote}. Tap to change your vote">${yourVote}</button>
        </div>`;
      }
      return `<div class="biz-rate" role="group" aria-label="Rate ${esc(business.name)}">
          ${voteButtonHtml('up', '👍 Like it', myVote)}
          ${voteButtonHtml('down', '👎 Not for me', myVote)}
        </div>`;
    }

    function voteButtonHtml(choice, label, myVote) {
      const chosen = myVote === choice;
      return `<button class="btn" data-vote="${choice}" aria-pressed="${chosen}">${label}</button>`;
    }

    // tap 👍 or 👎; tapping the same one again takes your vote back
    function vote(choice) {
      if (!S.me) {
        toast('Create an account to rate places.');
        return;
      }
      const key = businessKey(cardBusiness);
      if (S.businessVotes[key] === choice) {
        delete S.businessVotes[key];
      } else {
        S.businessVotes[key] = choice;
      }
      // remember the place's details too, so "Places you liked" on your profile can open its card again
      S.businessVoteInfo = S.businessVoteInfo || {};
      S.businessVoteInfo[key] = { ...cardBusiness, likedAt: Date.now() };
      save();
      renderCard();
    }

    // "Places you liked" on your profile asks for a business card to open (see likedPlacesHtml)
    document.addEventListener('pins:open-business', event => {
      const business = event.detail;
      const spot = [Number(business.lat), Number(business.lng)];
      const CLOSE_UP_ZOOM = 16.5;
      map.flyTo(spot, Math.max(map.getZoom(), CLOSE_UP_ZOOM), { duration: 1.2 });
      map.once('moveend', () => openCard(business));
    });

    // how many posts were pinned within a short walk of the business
    function pinsNear(business) {
      const businessPosition = [Number(business.lat), Number(business.lng)];
      let count = 0;
      for (const post of S.posts) {
        if (!shown(post) || post.lat == null || post.lng == null) {
          continue;
        }
        const distance = metersBetween([post.lat, post.lng], businessPosition);
        if (distance <= PINS_NEARBY_METERS) {
          count++;
        }
      }
      return count;
    }

    /* ----- closing ----- */

    // the card follows its dot as the map moves
    map.on('move', placeCard);
    // tapping empty map closes the card
    map.on('click', closeCard);
    // opening a person's card closes the business card
    document.addEventListener('pins:profile-opened', closeCard);
    // flying off to a friend from the friend wheel closes the card too
    document.addEventListener('pins:flying-to-friend', closeCard);
    addEventListener('keydown', event => {
      if (event.key !== 'Escape') {
        return;
      }
      if (!panel.hidden) {
        closeWebsite();
      } else if (!card.hidden) {
        closeCard();
      }
    });
    addEventListener('resize', placeCard);

    /* The business list is split into squares of the map (half a degree, about 35 miles across),
       in businesses/<south>_<west>.json. businesses/index.json lists the squares that exist.
       Only squares that are on screen get loaded, and only when zoomed in to street level. */
    const BUSINESS_FOLDER = 'businesses/';
    const SQUARE_SIZE = 0.5;
    let squaresThatExist = null;          // filled from index.json
    const loadedSquares = new Set();      // squares already downloaded (or downloading)
    let businessesOnMap = [];

    function squareName(south, west) {
      return `${south.toFixed(1)}_${west.toFixed(1)}`;
    }

    // the names of every square touching the visible part of the map
    function squaresInView(area) {
      const names = [];
      const firstSouth = Math.floor(area.south / SQUARE_SIZE) * SQUARE_SIZE;
      const firstWest = Math.floor(area.west / SQUARE_SIZE) * SQUARE_SIZE;
      for (let south = firstSouth; south < area.north; south += SQUARE_SIZE) {
        for (let west = firstWest; west < area.east; west += SQUARE_SIZE) {
          names.push(squareName(south, west));
        }
      }
      return names;
    }

    async function loadSquare(name) {
      loadedSquares.add(name);
      try {
        const response = await fetch(`${BUSINESS_FOLDER}${name}.json`);
        const businesses = await response.json();
        businessesOnMap = businessesOnMap.concat(businesses);
        map.showBusinesses(businessesOnMap);
      } catch (error) {
        loadedSquares.delete(name); // try again next time the map moves
        console.warn('Could not load businesses for', name, error);
      }
    }

    function loadBusinessesInView() {
      if (!squaresThatExist) {
        return;
      }
      const area = map.getVisibleArea();
      if (!area.nearStreetLevel) {
        return;
      }
      for (const name of squaresInView(area)) {
        if (squaresThatExist.has(name) && !loadedSquares.has(name)) {
          loadSquare(name);
        }
      }
    }

    // once the map is up, learn which squares exist, then load whatever is on screen as the map moves
    async function startLoadingBusinesses() {
      try {
        const response = await fetch(`${BUSINESS_FOLDER}index.json`);
        squaresThatExist = new Set(await response.json());
      } catch (error) {
        console.warn('Could not load the business list', error);
        return;
      }
      map.showBusinesses([]);
      loadBusinessesInView();
      map.on('moveend', loadBusinessesInView);
    }
    map.once('pins-map-ready', startLoadingBusinesses);

    map.onBusinessTap(business => {
      // while placing a new pin, a tap moves the pin instead
      if (draft) {
        return false;
      }
      openCard(business);
      return true;
    });
  })();

  /* ---------- loading cover ----------
     The map opens behind a cover, and the cover only fades away once everything in view has
     finished loading. People's pins stay hidden until then too, and fade in with the map.
     So the map comes up complete and smooth, instead of buildings, streets and pins popping in. */
  (() => {
    // a safety net only: on a very slow connection, show the map after this long anyway
    const LONGEST_WAIT_MS = 15000;
    const CHECK_EVERY_MS = 250;
    const container = map.getContainer();
    container.classList.add('map-loading'); // hides the pins (see .map-loading in style.css)
    const cover = document.createElement('div');
    cover.className = 'map-cover';
    cover.innerHTML = `${LOGO_SVG}<p>Loading the map…</p>`;
    container.appendChild(cover);

    let ready = false;
    const reveal = () => {
      if (ready) {
        return;
      }
      ready = true;
      window.mapRevealedAt = Math.round(performance.now()); // for checking in the browser console
      cover.classList.add('gone');
      container.classList.remove('map-loading'); // pins fade in with the map
      setTimeout(() => cover.remove(), 600);
      map.fire('pins-map-ready');
    };
    // the map is ready when it says it's "idle" (everything in view loaded and drawn),
    // or when every map piece in view has arrived, whichever comes first
    map.gl.once('idle', () => {
      window.mapRevealedBy = 'finished loading'; // for checking in the browser console
      reveal();
    });
    // "all pieces arrived" only counts once the map has started loading pieces at all
    // (right at the start, before it has asked for any, there's nothing missing yet)
    let firstPieceArrived = false;
    map.gl.on('data', event => {
      if (event.dataType === 'source' && event.tile) {
        firstPieceArrived = true;
      }
    });
    const loadingCheck = setInterval(() => {
      if (ready) {
        clearInterval(loadingCheck);
        return;
      }
      if (firstPieceArrived && map.gl.areTilesLoaded()) {
        window.mapRevealedBy = 'all map pieces arrived';
        clearInterval(loadingCheck);
        reveal();
      }
    }, CHECK_EVERY_MS);
    setTimeout(reveal, LONGEST_WAIT_MS);
  })();

  // Opening the app and the location button both land here: close enough to see the buildings,
  // tilted well back (but not all the way) so you can look out across the area and see the
  // event windows standing over other parts of town.
  // (both are set in map-settings.js: cityZoom and cityTilt)
  const MAP_SETTINGS = window.PINS_SETTINGS || {};
  const LOOK_OUT_ZOOM = MAP_SETTINGS.cityZoom || 16.4;
  const LOOK_OUT_TILT = MAP_SETTINGS.cityTilt || 60;   // degrees (the most the map tilts is 85)

  /* ---------- friends going to an event (asked for by explore-places.js) ----------
     The event markers show the faces of friends who are going.
     FOR NOW (sample data): there's no "Going" button yet, so each event gets a few of your friends,
     picked the same way every time from the event's id. Replace this with people's real answers
     once they can say they're going. Signed out, nobody is your friend yet, so nobody shows. */
  window.PinsFriendsGoing = function friendsGoingTo(eventId) {
    const MOST_GOING = 5;
    const nobody = { count: 0, faces: [] };
    if (!S.me) {
      return nobody;
    }
    const friendIds = S.friends.filter(id => U(id) && !isBlocked(id));
    if (friendIds.length === 0) {
      return nobody;
    }
    // how many friends are going (0 to 5), and which friend in the list they start from
    const eventName = String(eventId);
    const howMany = Math.min(hsh(eventName, 3) % (MOST_GOING + 1), friendIds.length);
    const startAt = hsh(eventName, 5) % friendIds.length;
    const goingIds = [];
    for (let step = 0; step < howMany; step++) {
      goingIds.push(friendIds[(startAt + step) % friendIds.length]);
    }
    // a face for each friend going who has a photo
    const faces = [];
    for (const id of goingIds) {
      const photo = facePic(U(id));
      if (photo) {
        faces.push({ name: first(id), photo: photo });
      }
    }
    return { count: goingIds.length, faces: faces };
  };

  /* ---------- people, for event-social.js (going, crowds, questions and liked events) ---------- */
  window.PinsPeople = {
    signedIn: () => Boolean(S.me),
    friends: () => S.friends.filter(id => U(id) && !isBlocked(id)),
    // everyone else (the sample people for now), leaving out anyone you blocked
    everyone: () => S.users.filter(user => user.id !== 'me' && !isBlocked(user.id)).map(user => user.id),
    person(id) {
      const user = U(id);
      if (!user) {
        return null;
      }
      return { id, handle: user.handle };
    },
    avatarHtml: (id, size) => (U(id) ? avatar(U(id), size) : ''),
    isBlocked: id => isBlocked(id),
    toast: words => toast(words),
    // your choice in Settings: friends can see the events you like (off unless you turn it on)
    myLikedEventsVisible: () => Boolean(S.me && S.me.showLikedEvents),
    // a friend's choice (sample friends: about half of them allow it, the same ones every time)
    letsFriendsSeeLikedEvents: id => hsh(String(id), 77) % 2 === 0,
    // a hello from an event's crowd: one message in their chat with you
    sendHello: (id, text) => sendDM(text, id),
    report: (what, id, done) => openReportMenu({ what, who: '@' + U(id).handle, onReported: done }),
    // the ⋯ next to someone: block them or report them
    blockOrReport(id, what, done) {
      const user = U(id);
      if (!user) {
        return;
      }
      const choices = `
        <p class="leave-question"><b>@${esc(user.handle)}</b></p>
        <button type="button" class="photo-menu-remove" data-person-choice="block">Block @${esc(user.handle)}</button>
        <button type="button" class="photo-menu-remove" data-person-choice="report">Report @${esc(user.handle)}</button>
        <button type="button" data-person-choice="cancel">Cancel</button>`;
      const { menu, close } = openSlideUpMenu(choices, 'Block or report');
      menu.addEventListener('click', event => {
        const choice = event.target.closest('[data-person-choice]');
        if (!choice) {
          return;
        }
        close();
        if (choice.dataset.personChoice === 'block') {
          blockUser(id);
          done();
        }
        if (choice.dataset.personChoice === 'report') {
          openReportMenu({ what, who: '@' + user.handle, onReported: done });
        }
      });
    }
  };

  /* ---------- opening the app: the spinning globe, then the flight down to you ----------
     The app opens on the whole planet, turning slowly, while it finds where you are and loads.
     Signing up, the sign-up window sits over the turning globe; press the button and it says
     "Finding you" (with dots that keep going) while the globe keeps turning.
     Once you're found and things have loaded, the planet turns to you, the camera comes down
     over your state, tilts back over the land there, and travels in over the buildings to your
     spot (see flyDownFromGlobe in map3d.js). */
  const GLOBE_TURNS_AT_LEAST_MS = 2500;  // "Finding you" shows at least this long, so you see the globe turn
  const LOADING_AHEAD_AT_LEAST_MS = 2000; // the map pieces for the flight get at least this long to load
  const LONGEST_WAIT_TO_LOAD_MS = 6000;  // once you're found, the flight never waits longer than this
  const OPENING_LOCATION_WAIT_MS = 10000; // give up on finding you after this long
  const SAME_SPOT_AS_PIN_METERS = 150;   // you're this close to your pin: the flight lands on your pin
  const FINDING_DOTS = '<span class="finding-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>';

  // "Finding you" over the globe while the app opens (signed in), with its moving dots
  function showFindingYou(show) {
    let note = document.getElementById('findingYou');
    if (!show) {
      if (note) {
        note.remove();
      }
      return;
    }
    if (!note) {
      note = document.createElement('div');
      note.id = 'findingYou';
      note.className = 'finding-you';
      note.setAttribute('role', 'status');
      note.innerHTML = 'Finding you' + FINDING_DOTS;
      document.body.appendChild(note);
    }
  }

  // How much of the screen the sign-up window covers, so the globe turns in the open part.
  // On a computer the window is on the left, so the globe turns to its right.
  // On a phone the globe stays in the middle of the screen, behind the window (the welcome
  // screen is for signing up, not for turning the globe).
  function screenCoveredBySignUpWindow() {
    const sheetBox = $('#sheet').getBoundingClientRect();
    const isWideScreen = innerWidth >= 800;
    if (isWideScreen) {
      return { left: Math.round(sheetBox.right) };
    }
    return {};
  }

  // Asks the phone where you are. Calls back once with [lat, lng], or with null if location is
  // off, not allowed, or takes too long.
  function findMeForTheOpening(callback) {
    let answered = false;
    const answer = here => {
      if (answered) {
        return;
      }
      answered = true;
      callback(here);
    };
    if (!navigator.geolocation) {
      answer(null);
      return;
    }
    const ask = () => navigator.geolocation.getCurrentPosition(
      found => answer([found.coords.latitude, found.coords.longitude]),
      () => answer(null),
      { enableHighAccuracy: true, timeout: OPENING_LOCATION_WAIT_MS, maximumAge: 30000 }
    );
    // don't ask again if location was turned off for this site
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'geolocation' })
        .then(status => {
          if (status.state === 'denied') {
            answer(null);
          } else {
            ask();
          }
        })
        .catch(ask);
    } else {
      ask();
    }
    // a safety net: some browsers never answer at all
    const SAFETY_MS = 2000;
    setTimeout(() => answer(null), OPENING_LOCATION_WAIT_MS + SAFETY_MS);
  }

  // Waits until it's time to fly down to a spot: the globe has turned for a moment since
  // "Finding you" showed (findingSince), the map pieces for the flight have had time to load,
  // the map is up, and the events have loaded (but never waits too long for those).
  function whenReadyToFlyDown(destination, findingSince, callback) {
    map.loadFlightDownAhead(destination);
    const loadingSince = performance.now();
    const CHECK_EVERY_MS = 200;
    const check = () => {
      const now = performance.now();
      const globeTurnedLongEnough = now - findingSince >= GLOBE_TURNS_AT_LEAST_MS;
      const loadedAheadLongEnough = now - loadingSince >= LOADING_AHEAD_AT_LEAST_MS;
      const mapIsUp = Boolean(window.mapRevealedAt);
      const eventsLoaded = Boolean(window.PinsExplore && window.PinsExplore.places().length > 0);
      const waitedLongEnough = now - loadingSince >= LONGEST_WAIT_TO_LOAD_MS;
      const everythingLoaded = mapIsUp && eventsLoaded;
      if (globeTurnedLongEnough && loadedAheadLongEnough && (everythingLoaded || waitedLongEnough)) {
        callback();
        return;
      }
      setTimeout(check, CHECK_EVERY_MS);
    };
    check();
  }

  // the flight down from the globe to a spot, then landed().
  // People who turned off motion skip the flight: the map just goes there.
  // landed(finishedTheFlight): finishedTheFlight is false when you touched the map and stopped it early
  function flyDownTo(destination, landed) {
    if (calm()) {
      map.setView(destination, LOOK_OUT_ZOOM, {
        animate: false
      });
      map.moveCamera({
        pitch: LOOK_OUT_TILT
      });
      landed(true);
      return;
    }
    map.flyDownFromGlobe(destination).then(finishedTheFlight => landed(finishedTheFlight));
  }

  // true when a spot ([lat, lng]) is on the screen
  function spotIsOnScreen(position) {
    const point = map.latLngToContainerPoint(position);
    const screenSize = map.getSize();
    const insideLeftAndRight = point.x >= 0 && point.x <= screenSize.x;
    const insideTopAndBottom = point.y >= 0 && point.y <= screenSize.y;
    return insideLeftAndRight && insideTopAndBottom;
  }

  /* ---------- opening where you just were ----------
     While the app is open it notes, now and then, the time and where you are. Opened again within
     RECENT_VISIT_MINUTES of that, it opens right on that spot instead of on the globe. */
  const RECENT_VISIT_MINUTES = 30;
  const NOTE_THE_TIME_EVERY_MS = 30 * 1000;
  const LAST_SEEN_KEY = 'pins.lastSeenAt';
  const LAST_SPOT_KEY = 'pins.lastSpot';

  function noteTheTime() {
    try {
      localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
    } catch (storageFull) {
      // nothing to do: next time just opens on the globe
    }
  }

  // spot: [lat, lng] or {lat, lng}
  function rememberWhereIWas(spot) {
    const lat = Array.isArray(spot) ? spot[0] : spot.lat;
    const lng = Array.isArray(spot) ? spot[1] : spot.lng;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return;
    }
    try {
      localStorage.setItem(LAST_SPOT_KEY, JSON.stringify([lat, lng]));
    } catch (storageFull) {
      // nothing to do
    }
  }

  function lastSpot() {
    try {
      const saved = JSON.parse(localStorage.getItem(LAST_SPOT_KEY));
      const looksRight = Array.isArray(saved) && Number.isFinite(saved[0]) && Number.isFinite(saved[1]);
      return looksRight ? saved : null;
    } catch (badSave) {
      return null;
    }
  }

  function usedTheAppJustNow() {
    const lastSeenAt = Number(localStorage.getItem(LAST_SEEN_KEY));
    if (!lastSeenAt) {
      return false;
    }
    const minutesAway = (Date.now() - lastSeenAt) / 60000;
    return minutesAway < RECENT_VISIT_MINUTES;
  }

  // the time is noted every so often while the app is open, and as it's left
  // (read first above, at opening, before it's noted again)
  setTimeout(noteTheTime, NOTE_THE_TIME_EVERY_MS);
  setInterval(() => {
    if (document.visibilityState === 'visible') {
      noteTheTime();
    }
  }, NOTE_THE_TIME_EVERY_MS);
  document.addEventListener('visibilitychange', noteTheTime);
  window.addEventListener('pagehide', noteTheTime);

  // opens straight on the spot you were at (or your pin), then moves over if you've moved since
  function openRightWhereIAm(myPin) {
    const startSpot = lastSpot() || myPin || CENTER;
    map.setView(startSpot, LOOK_OUT_ZOOM, {
      animate: false
    });
    map.moveCamera({
      pitch: LOOK_OUT_TILT
    });
    const NAME_AFTER_OPENING_MS = 300;
    setTimeout(updateMyName, NAME_AFTER_OPENING_MS);
    findMeForTheOpening(here => {
      if (!here) {
        return;
      }
      setYou(here);
      drawPins();
      const MOVED_SINCE_METERS = 150;
      if (metersBetween(here, startSpot) > MOVED_SINCE_METERS) {
        map.setView(here, LOOK_OUT_ZOOM, {
          animate: false
        });
      }
    });
  }

  // Opening the app, signed in: the globe turns while the app finds you, then flies down to
  // where you are (or to your pin, if you're near it or location is off). Your 📍 drops onto
  // your pin when you land near it.
  function openOnGlobeAndFlyHome() {
    const myPin = posOf('me');
    // back in the app soon after leaving it (or after it reloaded): straight to where you are,
    // no globe. The globe and the flight down are only for when you've been away a while.
    if (usedTheAppJustNow()) {
      openRightWhereIAm(myPin);
      return;
    }
    map.showSpinningGlobe(myPin || CENTER);
    showFindingYou(true);
    const findingSince = performance.now();
    findMeForTheOpening(here => {
      if (here) {
        setYou(here);
        drawPins();
      }
      const nearMyPin = here && myPin && metersBetween(here, myPin) < SAME_SPOT_AS_PIN_METERS;
      let destination = here || myPin || CENTER;
      if (nearMyPin) {
        destination = myPin;
      }
      whenReadyToFlyDown(destination, findingSince, () => {
        showFindingYou(false);
        flyDownTo(destination, () => {
          // no 📍 falling onto your spot any more (it looked like a random pin dropping and
          // disappearing): your pin is simply there. Your @name shows under it once the map lands.
          const NAME_AFTER_LANDING_MS = 300;
          setTimeout(updateMyName, NAME_AFTER_LANDING_MS);
        });
      });
    });
  }

  /* ---------- the welcome screen's buttons ----------
     Before you've signed up, the side bar's buttons, Pin in and "my location" still press down
     like always, then give a little nudge (a shake side to side), but they don't open anything.
     (This listens before the buttons' own handlers, and stops the tap from reaching them.) */
  const WELCOME_LOCKED_BUTTONS = '.dock button, #btnPin, #btnLocate';

  // a little shake side to side (the "translate" part, so it adds to any press animation)
  function nudge(element) {
    if (!element.animate || calm()) return;
    element.animate(
      [
        { translate: '0 0' },
        { translate: '-5px 0' },
        { translate: '4px 0' },
        { translate: '-3px 0' },
        { translate: '2px 0' },
        { translate: '0 0' }
      ],
      { duration: 380, easing: 'ease-out' }
    );
  }

  document.addEventListener('click', event => {
    if (S.me) return; // signed up: every button works
    const button = event.target.closest(WELCOME_LOCKED_BUTTONS);
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    nudge(button);
  }, true);

  /* ---------- start ---------- */
  pinScale(); refresh();
  if (!S.me) {
    // signing up: the sign-up window sits over the slowly turning globe. Until you've signed up,
    // zooming in stops at about a state (see setWelcomeMode in map3d.js), and the buttons only
    // nudge (see "the welcome screen's buttons").
    openSheet('onboard');
    map.showSpinningGlobe(CENTER, screenCoveredBySignUpWindow());
    map.setWelcomeMode(true);
  } else {
    // a live pin whose time ran out while the app was closed is off now
    const liveTimeRanOut = S.me.live && S.me.liveUntil && S.me.liveUntil <= Date.now();
    if (liveTimeRanOut) {
      S.me.live = false;
      S.me.liveUntil = null;
      save();
    }
    if (S.me.live) startWatch();
    openOnGlobeAndFlyHome();
  }

  /* ---------- a little tick when you press and hold ----------
     Holding a side bar button, someone's pin, a profile picture, a photo or a friend gives a tiny
     vibration tick. Android phones use the vibrate feature. iPhones don't allow web pages to vibrate,
     but newer iPhones give a tick when an on/off switch is flipped, so a hidden switch is flipped instead
     (this may not work on every iPhone). */
  const haptic = (() => {
    const TICK_MS = 8;
    const label = document.createElement('label');
    label.className = 'vh';
    label.setAttribute('aria-hidden', 'true');
    label.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    document.body.appendChild(label);
    return () => {
      if (navigator.vibrate) {
        navigator.vibrate(TICK_MS);
      } else {
        label.click();
      }
    };
  })();

  (() => {
    const HOLD_MS = 420;          // how long a press counts as "holding"
    const STILL_PIXELS = 8;       // the finger can wiggle this much and still be holding
    const HOLDABLE = '.dk, .pins-marker, .plpin, .df-friend, .friend-row, .tile, .dp-photo, .hz-bubble, ' +
      '.sb-like, .pe-frame, .who, .vp-who, .av, .post-peek';
    let hold = null;
    document.addEventListener('pointerdown', event => {
      const target = event.target.closest(HOLDABLE);
      if (!target) return;
      clearTimeout(hold && hold.timer);
      hold = {
        x: event.clientX,
        y: event.clientY,
        timer: setTimeout(haptic, HOLD_MS)
      };
    }, true);
    document.addEventListener('pointermove', event => {
      if (!hold) return;
      const moved = Math.hypot(event.clientX - hold.x, event.clientY - hold.y);
      if (moved > STILL_PIXELS) {
        clearTimeout(hold.timer);
        hold = null;
      }
    }, true);
    const letGo = () => {
      if (!hold) return;
      clearTimeout(hold.timer);
      hold = null;
    };
    document.addEventListener('pointerup', letGo, true);
    document.addEventListener('pointercancel', letGo, true);
  })();

  /* ---------- my location button ----------
     Flies the map to where you are right now. While your phone finds you, the map heads to the
     last place it knew (your live spot or your pin), then moves on to your exact spot. */
  (() => {
    const button = $('#btnLocate');
    const LOCATION_WAIT_MS = 8000;  // give up on finding you after this long
    // lands on you tilted back, looking out across the area (see LOOK_OUT_ZOOM and LOOK_OUT_TILT)
    function flyTo(position) {
      map.flyTo(position, LOOK_OUT_ZOOM, { duration: 1.4, pitch: LOOK_OUT_TILT });
    }
    button.addEventListener('click', () => {
      const lastKnown = myPositionNow();
      if (lastKnown) flyTo(lastKnown);
      if (!navigator.geolocation) {
        if (!lastKnown) toast("Location isn't available in this browser.");
        return;
      }
      button.classList.add('finding');
      navigator.geolocation.getCurrentPosition(
        found => {
          button.classList.remove('finding');
          const here = [found.coords.latitude, found.coords.longitude];
          const metersOff = lastKnown ? metersBetween(lastKnown, here) : Infinity;
          const SAME_SPOT_METERS = 30;
          if (metersOff > SAME_SPOT_METERS) flyTo(here);
        },
        problem => {
          button.classList.remove('finding');
          if (!lastKnown) toast(geoWhy(problem));
        },
        { enableHighAccuracy: true, timeout: LOCATION_WAIT_MS, maximumAge: 10000 }
      );
    });
  })();

  function dropPinEmoji(position) {
    const FALL_HEIGHT = 260;         // pixels above your spot that the 📍 falls from
    const FALL_MS = 700;
    const myMarker = markers.get('me');
    const myPin = myMarker && myMarker.getElement() && myMarker.getElement().querySelector('.cpin');
    if (calm() || !Element.prototype.animate) {
      return; // people who turned off motion just see their pin
    }

    // where your spot is on the screen
    const mapBox = map.getContainer().getBoundingClientRect();
    const spot = map.latLngToContainerPoint(position);
    const emoji = document.createElement('div');
    emoji.className = 'drop-emoji';
    emoji.textContent = '📍';
    emoji.style.left = (mapBox.left + spot.x) + 'px';
    emoji.style.top = (mapBox.top + spot.y) + 'px';
    document.body.append(emoji);

    // hide your pin while the 📍 falls
    if (myPin) {
      myPin.style.opacity = '0';
    }

    // fall, bounce once, then settle
    const fall = emoji.animate([
      { transform: `translate(-50%, -100%) translateY(-${FALL_HEIGHT}px)`, opacity: 0 },
      { transform: 'translate(-50%, -100%) translateY(0)', opacity: 1, offset: 0.7 },
      { transform: 'translate(-50%, -100%) translateY(-18px)', offset: 0.85 },
      { transform: 'translate(-50%, -100%) translateY(0)', opacity: 1 }
    ], {
      duration: FALL_MS,
      easing: 'cubic-bezier(.5, 0, .75, 1)',
      fill: 'forwards'
    });

    // once it lands: the 📍 fades away and your pin drops in on the same spot
    fall.onfinish = () => {
      emoji.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 300,
        fill: 'forwards'
      }).onfinish = () => emoji.remove();
      if (myPin) {
        myPin.style.opacity = '';
        dropIn(myPin);
        // and once the pin has landed, your @username pops in under it
        const PIN_LANDS_MS = 320;
        setTimeout(popMyName, PIN_LANDS_MS);
      }
    };
  }

  // signed in: show the full dock (just signed in: grow it in, after the page settles)
  if (S.me) {
    let grow = false;
    try {
      grow = !!sessionStorage.getItem('pins-expand');
      sessionStorage.removeItem('pins-expand');
    } catch (e) {}
    if (grow) setTimeout(() => expandDock(true), 500);
    else expandDock(false);
  }
  try {
    const m = sessionStorage.getItem('pins-flash');
    if (m) {
      sessionStorage.removeItem('pins-flash');
      toast(m);
    }
  } catch (e) {}
  S.outgoing.forEach(demoAccept);
  (function openFromLink() { // a shared profile or post link
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith('@')) {
      const u = [S.me, ...S.users].find(x => x && x.handle === h.slice(1));
      if (u) openPop(u === S.me ? 'me' : u.id, u === S.me);
    } else if (h.startsWith('p-')) {
      const p = postById(h.slice(2));
      if (p && shown(p)) openViewer(p.id, null, 'explore');
    }
  })();

  /* ---------- smooth zooming, shared by the zoom bar and trackpad pinches ---------- */
  // Keeps track of the zoom we're heading to, so quick scrolls and slider drags add up
  // into one glide instead of fighting each other. Pinches pass a duration of 0, so the
  // map follows your fingers exactly with no lag.
  const zoomGlide = (() => {
    let targetZoom = null; // where the zoom is heading, or null when nothing is going on

    function clampZoom(zoom) {
      const lowest = Math.max(2, map.getMinZoom());
      return Math.min(map.getMaxZoom(), Math.max(lowest, zoom));
    }

    // glide toward a zoom level; with a screen point given, that spot stays under your fingers
    function to(zoom, screenPoint, durationMs = 160) {
      targetZoom = clampZoom(zoom);
      const duration = calm() ? 0 : durationMs;
      map.zoomAround(targetZoom, screenPoint, duration);
    }

    // the gesture is over; optionally settle on a whole zoom level
    function end(snapToWhole) {
      if (targetZoom === null) {
        return;
      }
      const finalZoom = Math.round(targetZoom);
      targetZoom = null;
      if (snapToWhole) {
        map.setZoom(finalZoom, {
          animate: !calm()
        });
      }
    }

    return {
      to,
      end,
      get target() {
        return targetZoom === null ? map.getZoom() : targetZoom;
      },
      get active() {
        return targetZoom !== null;
      }
    };
  })();

  /* ---------- trackpad and mouse on a computer ----------
     Two-finger swipe up/down     tilts the map (more level, or straight down)
     Two-finger swipe left/right  moves the map sideways
     Click and drag               moves the map
     Pinch                   zooms (follows your fingers right away)
     Pinch and twist         turns the map (Safari on a Mac)
     Option + two-finger swipe   up and down tilts, left and right turns (any browser)
     Right-click and drag    turns and tilts (built into MapLibre)
     On phones and tablets MapLibre handles everything itself: pinch to zoom,
     twist with two fingers to turn, slide two fingers up or down to tilt. */
  const PINCH_ZOOM_SPEED = 0.025;   // zoom levels per pixel of pinch (higher = faster)
  const WHEEL_ZOOM_STEP = 0.75;     // zoom levels per click of a real mouse wheel
  const SWIPE_TURN_SPEED = 0.3;     // degrees of turn per pixel of Option + swipe
  const SWIPE_TILT_SPEED = 0.25;    // degrees of tilt per pixel of Option + swipe
  const SWIPE_UP_TILT_SPEED = 0.2;  // degrees of tilt per pixel of a plain two-finger swipe up or down
  const SWIPE_PAUSE_MS = 200;       // a pause this long between swipes starts a new swipe
  const isTouchScreen = navigator.maxTouchPoints > 0;

  map.scrollWheelZoom.disable(); // we handle the wheel ourselves, so a swipe moves instead of zooming
  (() => {
    const box = map.getContainer();
    let zoomIdleTimer = 0;

    // Each swipe either tilts (up and down) or moves sideways (left and right), never both.
    // The direction is decided by the first few pixels of the swipe.
    let swipeDirection = null;   // 'tilt', 'sideways', or null before it's decided
    let swipeDistanceX = 0;      // how far the swipe has gone so far, before it's decided
    let swipeDistanceY = 0;
    let lastSwipeTime = 0;

    // where the pointer is, measured from the map's top-left corner
    const pointInMap = event => {
      const rect = box.getBoundingClientRect();
      return [event.clientX - rect.left, event.clientY - rect.top];
    };

    // a real mouse wheel clicks in steps of 120; a trackpad sends small, smooth amounts
    const isMouseWheel = event => event.deltaMode === 1 ||
      (event.deltaX === 0 && event.wheelDeltaY && event.wheelDeltaY % 120 === 0 && Math.abs(event.deltaY) >= 50);

    const zoomBy = (zoomChange, event, durationMs) => {
      zoomGlide.to(zoomGlide.target + zoomChange, pointInMap(event), durationMs);
      clearTimeout(zoomIdleTimer);
      zoomIdleTimer = setTimeout(() => zoomGlide.end(false), 160);
    };

    box.addEventListener('wheel', event => {
      event.preventDefault();
      const pixelsPerStep = event.deltaMode === 1 ? 16 : 1;

      // pinch: spread zooms in, pinch together zooms out, right under your fingers
      if (event.ctrlKey) {
        return zoomBy(-event.deltaY * PINCH_ZOOM_SPEED, event, 0);
      }

      // Option + two-finger swipe: turn left and right, tilt up and down
      if (event.altKey) {
        map.moveCamera({
          bearing: map.getBearing() + event.deltaX * pixelsPerStep * SWIPE_TURN_SPEED,
          pitch: map.getPitch() - event.deltaY * pixelsPerStep * SWIPE_TILT_SPEED
        });
        return;
      }

      if (isMouseWheel(event)) {
        const direction = event.deltaY < 0 ? 1 : -1;
        return zoomBy(direction * WHEEL_ZOOM_STEP, event, 120);
      }

      // two-finger swipe
      const moveX = event.deltaX * pixelsPerStep;
      const moveY = event.deltaY * pixelsPerStep;

      // a pause means this is a new swipe, so decide its direction again
      const now = performance.now();
      if (now - lastSwipeTime > SWIPE_PAUSE_MS) {
        swipeDirection = null;
        swipeDistanceX = 0;
        swipeDistanceY = 0;
      }
      lastSwipeTime = now;

      if (swipeDirection === null) {
        swipeDistanceX += Math.abs(moveX);
        swipeDistanceY += Math.abs(moveY);
        const enoughToTell = swipeDistanceX + swipeDistanceY > 6;
        if (!enoughToTell) {
          return;
        }
        if (swipeDistanceY > swipeDistanceX) {
          swipeDirection = 'tilt';
        } else {
          swipeDirection = 'sideways';
        }
      }

      if (swipeDirection === 'tilt') {
        // fingers up = look out toward the horizon, fingers down = look straight down
        map.moveCamera({
          pitch: map.getPitch() + moveY * SWIPE_UP_TILT_SPEED
        });
        return;
      }

      // sideways: the map moves the same way your fingers do
      map.panInstantly(moveX, 0);
    }, {
      passive: false
    });

    // Safari on a Mac reports trackpad pinches as "gestures", with both a scale (pinch)
    // and a rotation (twist). Phones also send these, but there MapLibre's own touch
    // handling already zooms and turns, so we leave phones alone.
    if (isTouchScreen) {
      return;
    }
    let gestureStart = null; // { zoom, bearing } when the pinch began
    box.addEventListener('gesturestart', event => {
      event.preventDefault();
      gestureStart = {
        zoom: zoomGlide.target,
        bearing: map.getBearing()
      };
    });
    box.addEventListener('gesturechange', event => {
      event.preventDefault();
      if (!gestureStart) {
        return;
      }
      map.moveCamera({
        zoom: gestureStart.zoom + Math.log2(event.scale),
        bearing: gestureStart.bearing - event.rotation,
        around: pointInMap(event)
      });
    });
    box.addEventListener('gestureend', event => {
      event.preventDefault();
      gestureStart = null;
      zoomGlide.end(false);
    });
  })();

  /* ---------- people come first when tapping a crowded map ----------
     Where there are lots of store dots and hotspot circles, a tap that just misses a person's
     small picture used to open the store or hotspot behind them instead.
     Now a tap near a person opens that person. "Near" is wider when zoomed out (where it's hard
     to aim) and tight when zoomed in, so tapping right on a restaurant up close still opens it. */
  (() => {
    const container = map.getContainer();
    // how far from a person (in pixels) a tap still counts as tapping them
    const REACH_ZOOMED_OUT = 44;   // at app zoom 13 and further out
    const REACH_ZOOMED_IN = 12;    // at app zoom 17 and closer in
    const FAR_ZOOM = 13;
    const CLOSE_ZOOM = 17;

    function reachForZoom() {
      const zoom = map.getZoom();
      const howFarIn = Math.min(1, Math.max(0, (zoom - FAR_ZOOM) / (CLOSE_ZOOM - FAR_ZOOM)));
      return REACH_ZOOMED_OUT + (REACH_ZOOMED_IN - REACH_ZOOMED_OUT) * howFarIn;
    }

    // how far a point is from a box on screen (0 if it's inside)
    function distanceToBox(x, y, box) {
      const outsideX = Math.max(box.left - x, 0, x - box.right);
      const outsideY = Math.max(box.top - y, 0, y - box.bottom);
      return Math.hypot(outsideX, outsideY);
    }

    // the person shown closest to a screen point, within reach, or null
    function personNear(x, y) {
      const reach = reachForZoom();
      let closest = null;
      let closestDistance = Infinity;
      for (const person of container.querySelectorAll('.cpin')) {
        // skip people who are hidden right now (faded out because of crowding, and so on)
        if (Number(getComputedStyle(person).opacity) < 0.3) {
          continue;
        }
        // their picture, and their name tag if it's showing
        const parts = person.querySelectorAll('.cp-face, .cp-mini, .cp-nm');
        for (const part of parts) {
          const look = getComputedStyle(part);
          if (look.display === 'none' || Number(look.opacity) < 0.3) {
            continue;
          }
          const box = part.getBoundingClientRect();
          if (box.width === 0) {
            continue;
          }
          const distance = distanceToBox(x, y, box);
          if (distance <= reach && distance < closestDistance) {
            closest = person;
            closestDistance = distance;
          }
        }
      }
      return closest;
    }

    // watch every tap on the map before anything else gets it
    container.addEventListener('click', event => {
      const target = event.target;
      if (!(target instanceof Element)) {
        return;
      }
      // only taps that landed on the map itself, a store dot, or a hotspot get moved to a person.
      // A tap right on a person, their pins, or anything else keeps working as normal.
      const onMapOrHotspot = target.tagName === 'CANVAS' || target.closest('.heat, .hot');
      if (!onMapOrHotspot) {
        return;
      }
      const person = personNear(event.clientX, event.clientY);
      if (!person) {
        return;
      }
      // stop the store or hotspot from opening, and open the person instead
      event.stopPropagation();
      event.preventDefault();
      person.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: event.clientX, clientY: event.clientY }));
    }, true);
  })();

  /* ---------- people past the horizon ----------
     On a tilted map, people too far away to see would float up in the sky. Instead, everyone you
     can't see sits on the horizon line, in the direction they really are. People in about the same
     direction share one bubble: it shows one face (a friend's, if there is one) and "+N" for the rest.
     The bubbles only show when the horizon is on screen (tilt the map up to see it).
     Tap a bubble to fly to that person.
     Turned off for now: set SHOW_HORIZON_BUBBLES to true to bring the bubbles back. */
  (() => {
    const SHOW_HORIZON_BUBBLES = false;
    if (!SHOW_HORIZON_BUBBLES) {
      return;
    }
    const BUBBLE_JOIN_DISTANCE = 84;  // bubbles closer than this many pixels join into one
    const EDGE_MARGIN = 40;           // keep bubbles this far in from the sides of the screen
    const MIN_HORIZON_Y = 20;         // if the horizon is higher up than this (or off the top), there are no bubbles
    const REDRAW_EVERY_MS = 500;      // also redraw now and then, in case pins changed without the map moving

    const container = map.getContainer();
    const layer = document.createElement('div');
    layer.className = 'horizon-layer';
    container.appendChild(layer);

    // who goes first when choosing the face for a bubble: the person whose card is open,
    // then friends (nearest first), then everyone else (nearest first)
    function faceRank(person) {
      if (pop && pop.id === person.id) {
        return 0;
      }
      if (isFriend(person.id)) {
        return 1;
      }
      return 2;
    }

    // everyone past the horizon or off the sides of the screen, and where on the horizon their bubble goes.
    // No horizon on screen means no bubbles.
    function findPeopleOutOfSight() {
      const width = container.clientWidth;
      const height = container.clientHeight;
      const horizonY = map.getHorizonY();
      const horizonIsOnScreen = horizonY > MIN_HORIZON_Y;
      if (!horizonIsOnScreen) {
        return [];
      }
      // distances are measured from the middle of the map (where you're looking), so moving the map
      // toward people on the horizon counts down the miles until you reach them
      const measureFrom = map.getCenter();
      const outOfSight = [];

      for (const [id, marker] of markers) {
        const isHiddenAnyway = id === 'me' || (placeMode && id !== placeMode) || (placeHold && id !== placeHold);
        if (isHiddenAnyway) {
          continue;
        }
        const position = marker.getLatLng();
        const point = map.latLngToContainerPoint(position);
        const pastHorizon = point.y < horizonY + 4;
        const offTheSide = point.x < 0 || point.x > width || point.y > height;
        if (!pastHorizon && !offTheSide) {
          continue; // you can see them on the map
        }

        // on the horizon line, as far left or right as their direction is
        const direction = map.screenDirectionTo(position);
        const isInFront = Math.abs(direction) < 90;
        let x;
        if (isInFront) {
          x = width / 2 + map.horizonOffsetX(direction);
        } else if (direction > 0) {
          x = width; // behind you, to the right: the right end of the horizon
        } else {
          x = 0;     // behind you, to the left: the left end of the horizon
        }
        x = Math.max(EDGE_MARGIN, Math.min(width - EDGE_MARGIN, x));
        const y = horizonY - 20; // standing on the horizon line

        const distance = map.distance(measureFrom, position);
        outOfSight.push({ id, x, y, distance });
      }
      return outOfSight;
    }

    // people in about the same spot on the horizon share one bubble
    function groupIntoBubbles(people) {
      people.sort((a, b) => a.x - b.x || a.y - b.y);
      const groups = [];
      for (const person of people) {
        const nearbyGroup = groups.find(group =>
          Math.hypot(group.x - person.x, group.y - person.y) < BUBBLE_JOIN_DISTANCE);
        if (nearbyGroup) {
          nearbyGroup.people.push(person);
          // the bubble sits in the middle of everyone in it
          const count = nearbyGroup.people.length;
          nearbyGroup.x += (person.x - nearbyGroup.x) / count;
          nearbyGroup.y += (person.y - nearbyGroup.y) / count;
        } else {
          groups.push({ x: person.x, y: person.y, people: [person] });
        }
      }
      for (const group of groups) {
        group.people.sort((a, b) =>
          faceRank(a) - faceRank(b) ||
          // keep the same face as before if we can, so the bubble doesn't swap faces back and forth
          hasBubbleAlready(b) - hasBubbleAlready(a) ||
          a.distance - b.distance);
        group.face = group.people[0];
      }
      return groups;
    }

    function hasBubbleAlready(person) {
      const bubble = bubblesByPerson.get(person.id);
      return bubble && !bubble.isLeaving ? 1 : 0;
    }

    // the inside of a bubble: a plain dot, how many friends are that way (if more than one),
    // and how far the closest of them is, like "● +5 friends · 12 mi"
    function bubbleHtml(group) {
      const howMany = group.people.length;
      const distances = group.people.map(person => person.distance);
      const closestDistance = Math.min(...distances);
      const everyoneIsAFriend = group.people.every(person => isFriend(person.id));
      const word = everyoneIsAFriend ? 'friends' : 'people';
      const countText = howMany > 1 ? `<b class="hz-count">+${howMany} ${word}</b> · ` : '';
      return `<i class="hz-pin-dot"></i><span class="hz-text">${countText}${readableDistance(closestDistance)}</span>`;
    }

    /* Smooth movement.
       Each bubble belongs to the person whose face is on it, so it's the same bubble from frame to frame.
       It glides toward where it should be (instead of jumping), fades in when it appears,
       and fades out when the person comes back into view or the horizon leaves the screen. */
    const GLIDE = 0.3;               // how much of the way to its spot a bubble moves each frame (0 to 1)
    const FADE_MS = 250;             // how long fading in or out takes (matches .hz-bubble in style.css)
    const bubblesByPerson = new Map(); // person id → their bubble element

    function makeBubble(personId, x, y) {
      const bubble = document.createElement('button');
      bubble.className = 'hz-bubble';
      bubble.dataset.id = personId;
      bubble.currentX = x;           // where it is drawn now
      bubble.currentY = y;
      bubble.targetX = x;            // where it's gliding to
      bubble.targetY = y;
      bubble.isLeaving = false;
      placeBubble(bubble);
      layer.appendChild(bubble);
      // fade in on the next frame (starting see-through and small, see style.css)
      requestAnimationFrame(() => bubble.classList.add('shown'));
      bubblesByPerson.set(personId, bubble);
      return bubble;
    }

    function placeBubble(bubble) {
      // keep the whole bubble on screen, however wide its words make it
      const SIDE_GAP = 8;
      const halfWidth = bubble.offsetWidth / 2;
      const screenWidth = container.clientWidth;
      const x = Math.max(halfWidth + SIDE_GAP, Math.min(screenWidth - halfWidth - SIDE_GAP, bubble.currentX));
      bubble.style.transform = `translate(${x}px, ${bubble.currentY}px) translate(-50%, -50%)`;
    }

    // fade a bubble out, then take it off the screen
    function removeBubble(personId, bubble) {
      if (bubble.isLeaving) {
        return;
      }
      bubble.isLeaving = true;
      bubble.classList.remove('shown');
      setTimeout(() => {
        // it may have come back while fading out
        if (!bubble.isLeaving) {
          return;
        }
        bubble.remove();
        // only forget it if it still belongs to this person (it may have been handed to someone else)
        if (bubblesByPerson.get(personId) === bubble) {
          bubblesByPerson.delete(personId);
        }
      }, FADE_MS);
    }

    function updateBubbles() {
      const people = findPeopleOutOfSight();
      const groups = groupIntoBubbles(people);
      const stillShowing = new Set();

      for (const group of groups) {
        const personId = group.face.id;
        stillShowing.add(personId);
        let bubble = bubblesByPerson.get(personId);
        if (!bubble) {
          // someone else in this group may already have a bubble on screen:
          // hand it over to this group, so it glides here instead of one fading out and another fading in
          const memberWithBubble = group.people.find(person =>
            bubblesByPerson.has(person.id) && !stillShowing.has(person.id));
          if (memberWithBubble) {
            bubble = bubblesByPerson.get(memberWithBubble.id);
            bubblesByPerson.delete(memberWithBubble.id);
            bubblesByPerson.set(personId, bubble);
            bubble.dataset.id = personId;
          }
        }
        if (!bubble) {
          bubble = makeBubble(personId, group.x, group.y);
        }
        if (bubble.isLeaving) {
          // they went out of sight again before the bubble finished fading: bring it back
          bubble.isLeaving = false;
          bubble.classList.add('shown');
        }
        bubble.targetX = group.x;
        bubble.targetY = group.y;

        // only rebuild the inside when it changes, so pictures don't flicker
        const content = bubbleHtml(group);
        if (bubble.dataset.content !== content) {
          bubble.innerHTML = content;
          bubble.dataset.content = content;
        }
        // hover (or a screen reader) tells who and how far
        let label = `@${U(personId).handle}, ${readableDistance(group.face.distance)} away`;
        if (group.people.length > 1) {
          label += ` (and ${group.people.length - 1} more that way)`;
        }
        bubble.title = label;
        bubble.setAttribute('aria-label', label);
      }

      // bubbles nobody needs anymore fade away
      for (const [personId, bubble] of bubblesByPerson) {
        if (!stillShowing.has(personId)) {
          removeBubble(personId, bubble);
        }
      }
      startGliding();
    }

    // moves every bubble a little closer to its spot, once per screen refresh, until they've all arrived
    let gliding = false;
    function startGliding() {
      if (gliding) {
        return;
      }
      gliding = true;
      requestAnimationFrame(glideStep);
    }

    function glideStep() {
      let anyStillMoving = false;
      for (const bubble of bubblesByPerson.values()) {
        const gapX = bubble.targetX - bubble.currentX;
        const gapY = bubble.targetY - bubble.currentY;
        const closeEnough = Math.abs(gapX) < 0.5 && Math.abs(gapY) < 0.5;
        if (closeEnough) {
          bubble.currentX = bubble.targetX;
          bubble.currentY = bubble.targetY;
        } else {
          bubble.currentX += gapX * GLIDE;
          bubble.currentY += gapY * GLIDE;
          anyStillMoving = true;
        }
        placeBubble(bubble);
      }
      if (anyStillMoving) {
        requestAnimationFrame(glideStep);
      } else {
        gliding = false;
      }
    }

    // work out the bubbles at most once per screen refresh while the map moves
    let updateWaiting = false;
    function requestDraw() {
      if (updateWaiting) {
        return;
      }
      updateWaiting = true;
      requestAnimationFrame(() => {
        updateWaiting = false;
        updateBubbles();
      });
    }

    // tap a bubble: fly to the person on it and open their card
    layer.addEventListener('click', event => {
      const bubble = event.target.closest('.hz-bubble');
      if (!bubble) {
        return;
      }
      event.stopPropagation();
      const personId = bubble.dataset.id;
      const marker = markers.get(personId);
      if (!marker) {
        return;
      }
      glideTo(marker.getLatLng());
      map.once('moveend', () => openPop(personId));
    });

    map.on('move', requestDraw);
    map.on('moveend', requestDraw);
    setInterval(requestDraw, REDRAW_EVERY_MS);
    requestDraw();
  })();

  /* ---------- friend wheel ----------
     A curved, see-through glass band floating over the bottom of the map, shaped like a smile
     (a ")" turned on its side). Your friends' faces ride along it. The friend in the middle, at the
     lowest point, is picked: their name and how far away they are show just above. Spin it with a
     finger, the mouse, a trackpad swipe, the mouse wheel or the arrow keys. Tap a friend to fly to
     where they are. Friends sharing their live location come first. */
  (() => {
    // switched off for now: change this to true to bring the friend wheel back
    const FRIEND_WHEEL_TURNED_ON = false;
    const wheel = $('#friendWheel');
    if (!wheel || !FRIEND_WHEEL_TURNED_ON) {
      return;
    }
    const glass = wheel.querySelector('.fw-glass');
    const shadowPath = wheel.querySelector('.fw-shadow path');
    const outlinePath = wheel.querySelector('.fw-outline');
    const treadPath = wheel.querySelector('.fw-tread');
    const ring = wheel.querySelector('.fw-ring');
    const nameLine = wheel.querySelector('.fw-name');

    // the band's shape (the height in style.css follows from these)
    const BAND_THICKNESS = 56;      // how thick the glass band is, in pixels
    const BAND_CURVE = 24;          // degrees the band curves up on each side of its lowest point (a gentle smile)
    const BOTTOM_ROOM = 4;          // pixels of room under the band
    // the friends on it
    const FACE_GAP = 60;            // pixels between friends along the band
    const MIDDLE_SIZE = 1.12;       // the picked friend in the middle is a little bigger
    const END_SIZE = 0.82;          // friends near the ends of the band shrink to this size
    const FADE_START_INSIDE = 20;   // friends start fading out this many pixels before the end of the band
    const FADE_END_OUTSIDE = 12;    // and are gone this many pixels past it
    // spinning
    const SLOWDOWN = 0.95;          // a flicked wheel would keep this much of its speed each frame
    const FRAME_MS = 16.7;          // one screen refresh
    const STOPPED_SPEED = 0.0015;   // slower than this (friends per millisecond), letting go isn't a flick
    const TAP_DISTANCE = 6;         // a press that moves less than this many pixels is a tap, not a spin
    const FLICK_PAUSE_MS = 80;      // holding still this long before letting go means no flick
    const SETTLE_MS = 420;          // time to glide onto a friend
    const LONGEST_GLIDE_MS = 1400;  // even a hard flick glides at most this long
    const NAME_REFRESH_MS = 2000;   // how often the picked friend's distance is updated (people move)
    const AWAKE_MS = 2500;          // after you touch it, the wheel stays clear and bright this long

    let band = null;                // the band's measurements on screen (see measureBand)
    let friendIds = [];             // the friends on the wheel, in order
    let wheelSignature = '';        // who's on the wheel and who's live, to tell when to rebuild it
    let turn = 0;                   // how far the wheel has turned, counted in friends
    let spinSpeed = 0;              // how fast a finger was spinning it, in friends per millisecond
    let animationFrame = 0;         // the glide that's running, if any
    let settleTimer = 0;            // settles the wheel after a mouse wheel or trackpad spin
    let press = null;               // the finger or mouse press in progress
    let pickedId = null;            // the friend in the middle whose name is showing
    let sleepTimer = 0;             // lets the wheel go back to see-through after you stop touching it

    /* ----- who's on the wheel ----- */

    // your friends who are somewhere on the map: friends sharing live first, then whoever pinned most recently
    function friendsOnMap() {
      if (!S.me) {
        return [];
      }
      const friends = S.friends.filter(id => U(id) && !isBlocked(id) && posOf(id));
      const lastPinTime = id => {
        const lastPost = postsOf(id)[0];
        return lastPost ? lastPost.ts : 0;
      };
      return friends.sort((a, b) => {
        const liveFirst = Number(showsLive(b)) - Number(showsLive(a));
        if (liveFirst !== 0) {
          return liveFirst;
        }
        return lastPinTime(b) - lastPinTime(a);
      });
    }

    // a friend's face: their picture, or the plain silhouette
    function faceHtml(user) {
      const picture = facePic(user);
      if (picture) {
        return `<img src="${esc(picture)}" alt="" draggable="false">`;
      }
      return SIL;
    }

    function friendButtonHtml(id) {
      const user = U(id);
      const liveClass = showsLive(id) ? ' live' : '';
      const label = `Go to @${esc(user.handle)} on the map`;
      return `<button class="fw-friend${liveClass}" data-id="${esc(id)}" style="--c:${esc(user.color)}"`
        + ` aria-label="${label}"><span class="fw-face">${faceHtml(user)}</span></button>`;
    }

    // builds the wheel again, but only when your friends (or who's live) changed
    function updateFriendWheel() {
      const friends = friendsOnMap();
      const signature = friends.map(id => id + (showsLive(id) ? ':live' : '')).join(',');
      if (signature === wheelSignature) {
        return;
      }
      wheelSignature = signature;
      friendIds = friends;
      ring.innerHTML = friends.map(friendButtonHtml).join('');
      pickedId = null; // so the name above the middle is filled in again
      wheel.hidden = friends.length === 0;
      if (!wheel.hidden) {
        shapeBand();
      }
      placeFriends();
    }

    /* ----- the band's shape -----
       The band is a slice of a big circle whose center is up above the wheel. Its lowest point is
       in the middle, and it curves up toward each end, like a smile. */

    function measureBand() {
      const width = wheel.clientWidth;
      const height = wheel.clientHeight;
      const curve = BAND_CURVE * Math.PI / 180;
      // the big circle's radius, measured to the middle of the band, so the band just fits the width
      const radius = (width - BAND_THICKNESS) / (2 * Math.sin(curve));
      // the middle of the band at its lowest point
      const lowestY = height - BAND_THICKNESS / 2 - BOTTOM_ROOM;
      band = {
        width,
        height,
        radius,
        curve,
        centerX: width / 2,
        centerY: lowestY - radius,   // the big circle's center (above the wheel, so it's negative)
        lowestY,
        // how far from the middle (as angles, in radians) friends start to fade out, and are gone
        fadeStart: curve - FADE_START_INSIDE / radius,
        fadeEnd: curve + FADE_END_OUTSIDE / radius
      };
    }

    // a point at an angle (radians) from straight down, this far from the big circle's center
    function pointOnCircle(angle, distance) {
      return {
        x: band.centerX + Math.sin(angle) * distance,
        y: band.centerY + Math.cos(angle) * distance
      };
    }

    function asText(point) {
      return `${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    }

    // the band's outline: along the bottom edge, round the right end, back along the top edge, round the left end
    function bandOutline() {
      const outer = band.radius + BAND_THICKNESS / 2;
      const inner = band.radius - BAND_THICKNESS / 2;
      const endRadius = BAND_THICKNESS / 2;
      const outerLeft = pointOnCircle(-band.curve, outer);
      const outerRight = pointOnCircle(band.curve, outer);
      const innerRight = pointOnCircle(band.curve, inner);
      const innerLeft = pointOnCircle(-band.curve, inner);
      return [
        `M ${asText(outerLeft)}`,
        `A ${outer.toFixed(1)} ${outer.toFixed(1)} 0 0 0 ${asText(outerRight)}`,
        `A ${endRadius} ${endRadius} 0 0 0 ${asText(innerRight)}`,
        `A ${inner.toFixed(1)} ${inner.toFixed(1)} 0 0 1 ${asText(innerLeft)}`,
        `A ${endRadius} ${endRadius} 0 0 0 ${asText(outerLeft)}`,
        'Z'
      ].join(' ');
    }

    // the little dots along the bottom of the band (they roll along as the wheel spins)
    function treadDistance() {
      return band.radius + BAND_THICKNESS / 2 - 7;
    }

    function treadLine() {
      const distance = treadDistance();
      const start = pointOnCircle(-band.curve, distance);
      const end = pointOnCircle(band.curve, distance);
      return `M ${asText(start)} A ${distance.toFixed(1)} ${distance.toFixed(1)} 0 0 0 ${asText(end)}`;
    }

    // draws the band to fit the wheel's size on this screen
    function shapeBand() {
      measureBand();
      const outline = bandOutline();
      // the glass is cut to the band's shape, so only the band blurs the map behind it
      glass.style.clipPath = `path('${outline}')`;
      glass.style.webkitClipPath = `path('${outline}')`;
      // a shine that follows the curve: brightest along the top edge, fading toward the bottom edge
      const innerEdge = band.radius - BAND_THICKNESS / 2;
      const outerEdge = band.radius + BAND_THICKNESS / 2;
      glass.style.backgroundImage = `radial-gradient(circle at 50% ${band.centerY.toFixed(1)}px,`
        + ` rgba(255, 255, 255, .22) ${innerEdge.toFixed(1)}px, rgba(255, 255, 255, .05) ${outerEdge.toFixed(1)}px)`;
      outlinePath.setAttribute('d', outline);
      shadowPath.setAttribute('d', outline);
      treadPath.setAttribute('d', treadLine());
      // the picked friend's name sits in the dip above the middle of the band
      const bandTopInTheMiddle = band.lowestY - BAND_THICKNESS / 2;
      nameLine.style.bottom = (band.height - bandTopInTheMiddle + 8).toFixed(0) + 'px';
    }

    /* ----- where each friend goes ----- */

    // How far apart friends sit along the band, as an angle (radians) around the big circle.
    // With only a few friends they spread out more, so a friend coming back round never pops into view.
    function radiansBetweenFriends() {
      const usual = FACE_GAP / band.radius;
      const count = Math.max(1, friendIds.length);
      const spreadForFewFriends = (2 * band.fadeEnd) / count;
      return Math.max(usual, spreadForFewFriends);
    }

    // how far a drag turns the wheel by one friend, so the faces move right along with your finger
    function pixelsPerFriend() {
      return radiansBetweenFriends() * band.radius;
    }

    // how many friends along the band a friend is from the middle (minus = to the left).
    // The wheel goes round, so this is always within half a wheel either way.
    function stepsFromMiddle(index) {
      const count = friendIds.length;
      let steps = (index - turn) % count;
      if (steps > count / 2) {
        steps -= count;
      }
      if (steps < -count / 2) {
        steps += count;
      }
      return steps;
    }

    // the friend closest to the middle right now
    function middleIndex() {
      const count = friendIds.length;
      return ((Math.round(turn) % count) + count) % count;
    }

    /* ----- drawing the friends ----- */

    // Puts every friend at their spot along the band. The friend in the middle is biggest; friends
    // further along get smaller as the band curves up, and fade out at its ends. As the wheel spins,
    // they come back round from the other end. The dots along the bottom roll along with them.
    function placeFriends() {
      const count = friendIds.length;
      if (count === 0 || !band) {
        return;
      }
      const spacing = radiansBetweenFriends();
      const buttons = ring.children;
      for (let index = 0; index < buttons.length; index++) {
        const button = buttons[index];
        const angle = stepsFromMiddle(index) * spacing;
        const awayFromMiddle = Math.abs(angle);
        // past the ends of the band: out of sight
        if (awayFromMiddle >= band.fadeEnd) {
          button.style.opacity = '0';
          button.style.pointerEvents = 'none';
          continue;
        }
        const spot = pointOnCircle(angle, band.radius);
        const middleness = Math.max(0, 1 - awayFromMiddle / band.curve);   // 1 in the middle, 0 at the ends
        const size = END_SIZE + (MIDDLE_SIZE - END_SIZE) * middleness * middleness;
        let opacity = 1;
        if (awayFromMiddle > band.fadeStart) {
          opacity = (band.fadeEnd - awayFromMiddle) / (band.fadeEnd - band.fadeStart);
        }
        button.style.transform = `translate3d(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px, 0) scale(${size.toFixed(3)})`;
        button.style.opacity = opacity.toFixed(3);
        button.style.zIndex = String(Math.round(middleness * 100));
        // friends fading out at the ends are too faint to tap
        button.style.pointerEvents = opacity > 0.4 ? '' : 'none';
      }
      const treadMovedSoFar = turn * spacing * treadDistance();
      treadPath.style.strokeDashoffset = treadMovedSoFar.toFixed(1);
      markPickedFriend();
    }

    // the friend in the middle gets a glowing ring in their color, and their name shows above
    function markPickedFriend() {
      const middle = middleIndex();
      const buttons = [...ring.children];
      buttons.forEach((button, index) => button.classList.toggle('front', index === middle));
      if (friendIds[middle] !== pickedId) {
        showPickedName();
      }
    }

    // the picked friend's @username and how far away they are
    function showPickedName() {
      const id = friendIds[middleIndex()];
      const user = id ? U(id) : null;
      if (!user) {
        nameLine.innerHTML = '';
        pickedId = null;
        return;
      }
      const here = myPositionNow();
      const there = posOf(id);
      const distance = here && there ? readableDistance(metersBetween(here, there)) + ' away' : '';
      const liveDot = showsLive(id) ? '<span class="livetag">●</span> ' : '';
      nameLine.innerHTML = `<b>@${esc(user.handle)}</b><span>${liveDot}${esc(distance)}</span>`;
      // a new friend in the middle: their name fades in gently
      const isNewFriend = id !== pickedId;
      pickedId = id;
      if (isNewFriend && !calm() && nameLine.animate) {
        nameLine.animate([
          { opacity: 0, transform: 'translateY(5px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ], {
          duration: 240,
          easing: 'ease-out'
        });
      }
    }

    /* ----- spinning ----- */

    function stopSpinning() {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      clearTimeout(settleTimer);
    }

    // glides the wheel to a spot (a whole number puts a friend right in the middle), fast at first, gently at the end
    function spinTo(target, whenDone, durationMs = SETTLE_MS) {
      stopSpinning();
      if (calm()) {
        // people who turned off motion: no glide, it just moves
        turn = target;
        placeFriends();
        if (whenDone) {
          whenDone();
        }
        return;
      }
      const startTurn = turn;
      const startTime = performance.now();
      const step = now => {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        turn = startTurn + (target - startTurn) * eased;
        placeFriends();
        if (progress < 1) {
          animationFrame = requestAnimationFrame(step);
          return;
        }
        animationFrame = 0;
        if (whenDone) {
          whenDone();
        }
      };
      animationFrame = requestAnimationFrame(step);
    }

    function settleOnNearestFriend() {
      spinTo(Math.round(turn));
    }

    // After a flick: one smooth glide that starts at your finger's speed, slows down,
    // and comes to rest exactly on a friend (no stop-and-snap at the end).
    function glideAfterFlick() {
      // how far the wheel would roll on its own at that speed
      const rollDistance = spinSpeed * FRAME_MS / (1 - SLOWDOWN);
      let target = Math.round(turn + rollDistance);
      // never glide back against the flick: land on the next friend in the flick's direction instead
      const flickDirection = Math.sign(spinSpeed);
      if ((target - turn) * flickDirection < 0) {
        target += flickDirection;
      }
      // this kind of glide starts at 3 × distance ÷ time, so pick the time that matches the flick's speed
      const distance = Math.abs(target - turn);
      let glideMs = (3 * distance) / Math.abs(spinSpeed);
      glideMs = Math.min(LONGEST_GLIDE_MS, Math.max(SETTLE_MS, glideMs));
      spinTo(target, null, glideMs);
    }

    /* ----- going to a friend ----- */

    // their pin gives a little bounce when you arrive
    function bounceFriendPin(id) {
      const marker = markers.get(id);
      const element = marker ? marker.getElement() : null;
      const face = element ? element.querySelector('.cpin .cp-face') : null;
      if (!face) {
        return;
      }
      face.classList.add('catch');
      setTimeout(() => face.classList.remove('catch'), 500);
    }

    function goToFriend(id) {
      // while placing a new pin, the map stays where the pin is
      if (draft) {
        toast('Finish placing your pin first.');
        return;
      }
      const marker = markers.get(id);
      const position = marker ? marker.getLatLng() : posOf(id);
      if (!position) {
        return;
      }
      // close any open card first, so everyone shows on the map again
      if (pop) {
        closePop(false);
      }
      document.dispatchEvent(new CustomEvent('pins:flying-to-friend'));
      glideTo(position);
      const LONGEST_FLIGHT_MS = 1800;
      afterMove(() => bounceFriendPin(id), LONGEST_FLIGHT_MS);
    }

    // tap a friend: they glide to the middle (the short way) and the map flies to them
    function tapFriend(button) {
      const index = [...ring.children].indexOf(button);
      if (index < 0) {
        return;
      }
      const target = Math.round(turn) + Math.round(stepsFromMiddle(index));
      spinTo(target);
      goToFriend(button.dataset.id);
    }

    /* ----- see-through until you use it -----
       Resting, the wheel is faint so the map shows through. Hovering over it brings it up clear and
       bright (see style.css). Phones can't hover, so touching it does the same, for a moment after. */

    function wakeUp() {
      clearTimeout(sleepTimer);
      wheel.classList.add('awake');
    }

    function fallAsleepSoon() {
      clearTimeout(sleepTimer);
      sleepTimer = setTimeout(() => wheel.classList.remove('awake'), AWAKE_MS);
    }

    /* ----- finger, mouse, trackpad and keyboard -----
       Only the band and the faces catch the pointer; the clear space above the band lets the map through. */

    // pressing down: get ready to spin (or to tap, if the press doesn't move)
    wheel.addEventListener('pointerdown', event => {
      if (friendIds.length === 0 || !band) {
        return;
      }
      wakeUp();
      stopSpinning();
      spinSpeed = 0;
      press = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startTurn: turn,
        lastX: event.clientX,
        lastTime: performance.now(),
        moved: false,
        friendButton: event.target.closest('.fw-friend'),
        pixelsPerFriend: pixelsPerFriend()
      };
      // keep following this press even if the finger slides off the band
      try {
        event.target.setPointerCapture(event.pointerId);
      } catch (error) {
        // the press already ended, so there's nothing to follow
      }
    });

    // dragging: the wheel turns with your finger (drag right and the friends move right)
    wheel.addEventListener('pointermove', event => {
      if (!press || event.pointerId !== press.pointerId) {
        return;
      }
      const draggedSoFar = event.clientX - press.startX;
      if (Math.abs(draggedSoFar) > TAP_DISTANCE) {
        press.moved = true;
        wheel.classList.add('spinning');
      }
      if (!press.moved) {
        return;
      }
      turn = press.startTurn - draggedSoFar / press.pixelsPerFriend;
      // how fast the finger is going, for the glide when you let go
      const now = performance.now();
      const elapsed = Math.max(1, now - press.lastTime);
      spinSpeed = -(event.clientX - press.lastX) / press.pixelsPerFriend / elapsed;
      press.lastX = event.clientX;
      press.lastTime = now;
      placeFriends();
    });

    // letting go: a tap goes to that friend; a flick glides on and comes to rest on a friend
    function endPress(event) {
      if (!press || event.pointerId !== press.pointerId) {
        return;
      }
      const finishedPress = press;
      press = null;
      wheel.classList.remove('spinning');
      fallAsleepSoon();
      if (!finishedPress.moved) {
        if (finishedPress.friendButton) {
          tapFriend(finishedPress.friendButton);
        } else {
          settleOnNearestFriend();
        }
        return;
      }
      const heldStill = performance.now() - finishedPress.lastTime > FLICK_PAUSE_MS;
      const tooSlowToFlick = Math.abs(spinSpeed) < STOPPED_SPEED;
      if (heldStill || tooSlowToFlick) {
        settleOnNearestFriend();
        return;
      }
      glideAfterFlick();
    }
    wheel.addEventListener('pointerup', endPress);
    wheel.addEventListener('pointercancel', endPress);
    // (if the face being dragged gets rebuilt mid-drag, the press ends cleanly too)
    wheel.addEventListener('lostpointercapture', endPress);

    // a trackpad swipe or the mouse wheel over the band spins it too (and doesn't move the map underneath)
    wheel.addEventListener('wheel', event => {
      event.preventDefault();
      if (friendIds.length === 0 || !band) {
        return;
      }
      wakeUp();
      fallAsleepSoon();
      stopSpinning();
      const pixelsPerStep = event.deltaMode === 1 ? 16 : 1;   // some mice count in lines, not pixels
      const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const amount = (sideways ? event.deltaX : event.deltaY) * pixelsPerStep;
      turn += amount / pixelsPerFriend();
      placeFriends();
      settleTimer = setTimeout(settleOnNearestFriend, 160);
    }, {
      passive: false
    });

    // keyboard: the left and right arrows spin the wheel by one friend
    wheel.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
        return;
      }
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      spinTo(Math.round(turn) + direction, () => {
        const middleButton = ring.children[middleIndex()];
        if (middleButton) {
          middleButton.focus({ preventScroll: true });
        }
      });
    });

    // Enter or Space on a friend (a click with no pointer). Taps are handled when the press ends.
    wheel.addEventListener('click', event => {
      const fromKeyboard = event.detail === 0;
      if (!fromKeyboard) {
        return;
      }
      const button = event.target.closest('.fw-friend');
      if (button) {
        tapFriend(button);
      }
    });

    // rebuild when the people on the map change; keep the distance fresh; reshape the band to fit the screen
    document.addEventListener('pins:pins-drawn', updateFriendWheel);
    setInterval(() => {
      if (!wheel.hidden) {
        showPickedName();
      }
    }, NAME_REFRESH_MS);
    addEventListener('resize', () => {
      if (wheel.hidden) {
        return;
      }
      shapeBand();
      placeFriends();
    });
    updateFriendWheel();
  })();

  /* ---------- desktop zoom bar: a slim slider along the bottom of the screen ---------- */
  (() => {
    const bar = $('#zbar');
    if (!bar) return;
    const track = bar.querySelector('.zb-track'),
      tip = bar.querySelector('.zb-tip');
    const ZMIN = 3,
      ZMAX = 19;
    const NAMES = [
      [5, 'World'],
      [8, 'Country'],
      [11, 'Region'],
      [14, 'City'],
      [17, 'Street'],
      [99, 'Block']
    ];
    const label = z => NAMES.find(([n]) => z < n)[1];
    const clampZ = z => Math.min(ZMAX, Math.max(ZMIN, z));
    const show = z => {
      bar.style.setProperty('--zf', (clampZ(z) - ZMIN) / (ZMAX - ZMIN));
      tip.textContent = label(z);
      track.setAttribute('aria-valuenow', Math.round(z));
    };
    map.on('zoom zoomend', () => {
      if (!dragging) show(map.getZoom());
      bar.classList.toggle('live', zoomGlide.active);
    });
    const zAt = x => {
      const r = track.getBoundingClientRect();
      return ZMIN + Math.min(1, Math.max(0, (x - r.left) / r.width)) * (ZMAX - ZMIN);
    };
    let dragging = false;
    show(map.getZoom());
    const go = z => {
      show(z);
      zoomGlide.to(z);
    };
    track.addEventListener('pointerdown', e => {
      if (e.button) return;
      e.preventDefault();
      try {
        track.setPointerCapture(e.pointerId);
      } catch (_) {}
      dragging = true;
      bar.classList.add('drag', 'live');
      go(zAt(e.clientX));
    });
    addEventListener('pointermove', e => {
      if (dragging) go(zAt(e.clientX));
    });
    const up = () => {
      if (!dragging) return;
      dragging = false;
      bar.classList.remove('drag');
      zoomGlide.end(true);
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    let idle = 0;
    bar.addEventListener('wheel', e => { // scrolling over the bar zooms smoothly too
      e.preventDefault();
      const dl = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : -e.deltaY;
      bar.classList.add('live');
      go(zoomGlide.target + (e.deltaMode === 1 ? dl * 16 : dl) / 120);
      clearTimeout(idle);
      idle = setTimeout(() => zoomGlide.end(true), 180);
    }, {
      passive: false
    });
    track.addEventListener('keydown', e => {
      const d = {
        ArrowRight: 1,
        ArrowUp: 1,
        ArrowLeft: -1,
        ArrowDown: -1
      } [e.key];
      if (d) {
        e.preventDefault();
        map.setZoom(Math.round(map.getZoom()) + d);
      }
    });
    bar.querySelectorAll('.zb-btn').forEach(b => b.onclick = () => map.setZoom(Math.round(map.getZoom()) + +b.dataset
      .z));
    L.DomEvent.disableClickPropagation(bar);
  })();

  /* ---------- buttons wait for the map ----------
     While the map is still loading, the side bar, zoom slider and corner buttons stay hidden
     (index.html starts with the "map-loading" class). Once the map has drawn, they fade in. */
  (() => {
    const page = document.documentElement;
    const LONGEST_WAIT_MS = 10000; // a slow connection: show the buttons anyway after this long
    let shown = false;

    function showButtons() {
      if (shown) return;
      shown = true;
      page.classList.remove('map-loading');
      page.classList.add('buttons-arriving');
      const FADE_MS = 600;
      setTimeout(() => page.classList.remove('buttons-arriving'), FADE_MS);
    }

    const engine = map.gl;
    if (!engine) {
      // the plain backup map has nothing to wait for
      showButtons();
      return;
    }
    const alreadyDrawn = engine.loaded() && engine.areTilesLoaded();
    if (alreadyDrawn) {
      showButtons();
    } else {
      // 'idle' means the map has finished loading and drawing what's on screen
      engine.once('idle', showButtons);
      // the turning globe at the opening never sits still, so the map being up counts too
      map.once('pins-map-ready', showButtons);
    }
    setTimeout(showButtons, LONGEST_WAIT_MS);
  })();
})();
