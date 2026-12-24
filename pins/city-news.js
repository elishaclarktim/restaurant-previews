/* city-news.js: big news pins standing in the middle of cities.
   Each city gets a large, shiny pin with a newspaper on its head.
   - Over a city, it stands up straight and gently bobs above its shadow.
   - On the round globe (zoomed far out), it's stuck into the Earth like a pin in a ball: its needle
     points straight out of the ground, so as the globe turns, you see it from the side, leaning out
     past the edge of the Earth. From straight above you look down onto its head.
   - It's biggest on the globe and shrinks as you zoom in, down to a normal size over the city.
   Tap a pin and a window comes out of it with that city's latest headlines. Tap a headline to
   open a short summary of the story (and a link to read all of it). While the window is open,
   it checks for new stories by itself every few minutes; new ones show up with a "NEW" tag.

   Headlines come from the local TV stations' own news feeds (see "feeds" below), read through
   rss2json.com, which lets a web page read a news feed. If none of them load (offline, or the
   service is down), the window shows links to the city's local news sites instead.

   To add a city, add it to NEWS_CITIES below. */
(() => {
  const NEWS_CITIES = [
    {
      name: 'Norfolk',
      state: 'VA',
      lat: 36.8508,
      lng: -76.2859,
      // the stations' news feeds. A feed that covers the whole area only adds stories that mention the city.
      feeds: [
        { name: 'WAVY 10', url: 'https://www.wavy.com/news/local-news/norfolk/feed/' },
        { name: 'WTKR 3', url: 'https://www.wtkr.com/news/local-news.rss', onlyStoriesAbout: 'Norfolk' },
        { name: '13News Now', url: 'https://www.13newsnow.com/feeds/syndication/rss/news/local', onlyStoriesAbout: 'Norfolk' }
      ],
      localSites: [
        { name: 'WAVY 10', url: 'https://www.wavy.com/news/local-news/norfolk/' },
        { name: '13News Now', url: 'https://www.13newsnow.com/' },
        { name: 'WTKR 3', url: 'https://www.wtkr.com/' },
        { name: 'The Virginian-Pilot', url: 'https://www.pilotonline.com/' }
      ]
    },
    {
      name: 'Richmond',
      state: 'VA',
      lat: 37.5407,
      lng: -77.4360,
      feeds: [
        { name: '8News', url: 'https://www.wric.com/news/local-news/richmond/feed/' },
        { name: 'CBS 6', url: 'https://www.wtvr.com/news/local-news.rss' }
      ],
      localSites: [
        { name: 'CBS 6', url: 'https://www.wtvr.com/' },
        { name: 'NBC12', url: 'https://www.nbc12.com/' },
        { name: '8News', url: 'https://www.wric.com/' },
        { name: 'Richmond Times-Dispatch', url: 'https://richmond.com/' }
      ]
    }
  ];

  const HOW_MANY_HEADLINES = 15;
  const NEWS_FROM_LAST_DAYS = 7;
  const UPDATE_EVERY_MINUTES = 5;     // while a window is open, it checks for new stories this often
  const UPDATED_TIME_EVERY_MS = 30 * 1000; // "updated 3 min ago" is kept up to date this often
  const LONGEST_SUMMARY = 320;        // characters: longer summaries are cut short at a word
  const PIN_ON_TOP_OF_PEOPLE = 5000;  // news pins are drawn over people's pins

  // the pin's size, in pixels, at normal size
  const HEAD_SIZE = 58;                 // the round head
  const NEEDLE_LENGTH = 30;             // the needle under it
  const HEAD_OVER_NEEDLE = 3;           // the head covers the top of the needle by this much
  const LABEL_GAP = 8;                  // between the head and the name above it

  // on the round globe, the pin is small and pin-shaped: a little ball on a long, thin needle
  const GLOBE_HEAD_SIZE = 14;
  const GLOBE_NEEDLE_LENGTH = 24;
  const GLOBE_NEEDLE_WIDTH = 2;

  // over a city it's the big pin; it grows from this share of normal size to the next as you zoom in
  // (map-engine zoom: about 1 = the whole globe, 15 = a neighborhood)
  const SMALL_CITY_ZOOM = 6.5;
  const SIZE_FAR_FROM_THE_CITY = 0.6;
  const CITY_ZOOM = 12;
  const SIZE_IN_THE_CITY = 0.9;
  const NEEDLE_WIDTH = 5;

  // heads closer than this many pixels apart are pushed apart, so the pins splay out instead of overlapping
  const HEAD_GAP = 3;

  // between these zooms the pin turns from "stuck into the globe" to "standing up over the city"
  // (the globe flattens into a flat map at about map-engine zoom 6)
  const STUCK_IN_GLOBE_UNTIL_ZOOM = 4.5;
  const STANDING_UP_FROM_ZOOM = 6.5;

  // Going around the back of the globe, the Earth covers the pin: first its dent and needle, while its
  // head still sticks out past the edge, then all of it. A pin this far behind the edge (in "facing you",
  // see directionOutOfTheGlobe) is left out altogether.
  const FAR_AROUND_THE_BACK = -0.35;
  const COVER_REACH = 200;              // pixels: how far around the pin the Earth's cover reaches (matches .np-cover)
  const SIDE_BAR_ROOM = 84;           // pixels on the right taken up by the side bar

  const NEWSPAPER_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/>' +
    '<path d="M18 14h-8M15 18h-5M10 6h8v4h-8z"/></svg>';
  const CLOSE_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M6 6l12 12M18 6L6 18"/></svg>';

  let pinsMap = null;
  let newsWindow = null;
  let openCityName = null;
  const savedNews = new Map(); // city name → { headlines, savedAt }

  // the map is made by app.js; wait until it's there
  function waitForMap() {
    const box = document.getElementById('map');
    if (box && box.pinsMap) {
      pinsMap = box.pinsMap;
      start();
      return;
    }
    setTimeout(waitForMap, 100);
  }

  function start() {
    makeNewsWindow();
    for (const city of NEWS_CITIES) {
      addNewsPin(city);
    }
    // The pins turn and grow with the map: redraw them right as it moves, in the same step that moves
    // the pins themselves. (Waiting for the next screen refresh made them lag a frame behind and shake.)
    pinsMap.gl.on('move', () => {
      redrawPins();
      keepWindowOnPin();
    });
    redrawPins();
    // only one window at a time: opening someone's profile closes the news
    document.addEventListener('pins:profile-opened', () => closeNews());
  }

  /* ---------- the pins ---------- */

  const newsPins = []; // { city, parts } for each pin on the map

  function addNewsPin(city) {
    // Everything is drawn from the spot where the needle goes into the ground (the marker's corner),
    // so the pin can lean any way. The pieces are moved into place by drawPin below.
    const pinHtml =
      `<div class="news-pin" role="button" tabindex="0" aria-label="${city.name} news">` +
        '<span class="np-cover">' +
          '<span class="np-shadow"></span>' +
          '<span class="np-dent"></span>' +
          '<span class="np-floater">' +
            '<span class="np-needle"></span>' +
            `<span class="np-head">${NEWSPAPER_ICON}</span>` +
            `<span class="np-label">${city.name} News</span>` +
          '</span>' +
        '</span>' +
      '</div>';
    const icon = L.divIcon({
      className: 'news-pin-marker',
      html: pinHtml,
      iconSize: [0, 0],
      iconAnchor: [0, 0]
    });
    const marker = L.marker([city.lat, city.lng], {
      icon,
      zIndexOffset: PIN_ON_TOP_OF_PEOPLE,
      title: `${city.name} News`
    });
    marker.addTo(pinsMap);
    const head = marker.element.querySelector('.np-head');
    marker.on('click', () => openNews(city, head));

    // the Enter key opens it too
    const pinElement = marker.element.querySelector('.news-pin');
    pinElement.addEventListener('keydown', event => {
      if (event.key === 'Enter') {
        openNews(city, head);
      }
    });

    newsPins.push({
      city,
      parts: {
        pin: pinElement,
        cover: pinElement.querySelector('.np-cover'),
        shadow: pinElement.querySelector('.np-shadow'),
        dent: pinElement.querySelector('.np-dent'),
        icon: pinElement.querySelector('.np-head svg'),
        floater: pinElement.querySelector('.np-floater'),
        needle: pinElement.querySelector('.np-needle'),
        head: pinElement.querySelector('.np-head'),
        label: pinElement.querySelector('.np-label')
      }
    });
  }

  /* ---------- drawing the pins ---------- */

  function redrawPins() {
    // the globe's outline on the screen, for pins going around the back of it
    const globe = pinsMap.gl.getZoom() < STANDING_UP_FROM_ZOOM ? globeOutline() : null;
    // first work out where every pin would be, then splay out any that overlap, then draw them
    const shapes = newsPins.map(newsPin => pinShape(newsPin, globe));
    splayOverlappingPins(shapes);
    newsPins.forEach((newsPin, index) => drawPin(newsPin, shapes[index], globe));
  }

  /* The round globe's outline on the screen: its middle, and its radius in pixels.
     Going out from the middle of the screen across the ground, each step lands farther out on the
     screen, until the ground starts curving away around the back and the steps come back in.
     The farthest out they get is the edge of the globe. "edgeFacing" is how much the ground at the
     edge faces you (see directionOutOfTheGlobe): ground facing you less than that is around the back. */
  function globeOutline() {
    const map = pinsMap.gl;
    const center = map.getCenter();
    const middle = map.project(center);
    const towardScreenRight = map.getBearing() + 90;

    const pixelsOut = degreesAway => {
      const spot = pointAround(center.lat, center.lng, towardScreenRight, degreesAway);
      const onScreen = map.project(spot);
      return Math.hypot(onScreen.x - middle.x, onScreen.y - middle.y);
    };

    // narrow down where the steps are farthest out (it's between 1 and 100 degrees around)
    let near = 1;
    let far = 100;
    const ROUNDS = 28;
    for (let round = 0; round < ROUNDS; round++) {
      const firstThird = near + (far - near) / 3;
      const secondThird = far - (far - near) / 3;
      if (pixelsOut(firstThird) < pixelsOut(secondThird)) {
        near = firstThird;
      } else {
        far = secondThird;
      }
    }
    const edgeDegrees = (near + far) / 2;
    return {
      x: middle.x,
      y: middle.y,
      radius: pixelsOut(edgeDegrees),
      edgeFacing: Math.cos(edgeDegrees * Math.PI / 180)
    };
  }

  // the place you reach going this many degrees around the Earth from a place, in a compass direction
  function pointAround(lat, lng, compassDegrees, degreesAway) {
    const toRadians = Math.PI / 180;
    const startLat = lat * toRadians;
    const startLng = lng * toRadians;
    const direction = compassDegrees * toRadians;
    const distance = degreesAway * toRadians;
    const endLat = Math.asin(Math.sin(startLat) * Math.cos(distance) +
      Math.cos(startLat) * Math.sin(distance) * Math.cos(direction));
    const endLng = startLng + Math.atan2(Math.sin(direction) * Math.sin(distance) * Math.cos(startLat),
      Math.cos(distance) - Math.sin(startLat) * Math.sin(endLat));
    return [endLng / toRadians, endLat / toRadians];
  }

  // a number that goes smoothly from 0 (at "from" and below) to 1 (at "to" and above)
  function smoothStep(value, from, to) {
    const share = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return share * share * (3 - 2 * share);
  }

  // part of the way from one number to another (share: 0 = from, 1 = to)
  function blend(from, to, share) {
    return from + (to - from) * share;
  }

  // how big the standing pin is at a zoom: smaller farther out, normal size in the city
  function citySizeAt(zoom) {
    const share = Math.max(0, Math.min(1, (zoom - SMALL_CITY_ZOOM) / (CITY_ZOOM - SMALL_CITY_ZOOM)));
    return blend(SIZE_FAR_FROM_THE_CITY, SIZE_IN_THE_CITY, share);
  }

  /* Where one pin goes on the screen: the spot where it goes into the ground, and where its head is
     from there (in pixels), plus its sizes. */
  function pinShape(newsPin, globe) {
    const map = pinsMap.gl;
    const zoom = map.getZoom();

    // 0 = stuck into the globe, 1 = standing up over the city, in between while zooming
    const standingUp = smoothStep(zoom, STUCK_IN_GLOBE_UNTIL_ZOOM, STANDING_UP_FROM_ZOOM);
    const stuckIn = 1 - standingUp;

    // Which way the pin points on the screen, and how much of its length shows (1 = all of it).
    // Standing up, it points straight up the screen. Stuck into the globe, it points straight out of
    // the ground there, which can be any direction on the screen, and looks shorter the more it points at you.
    // While zooming between the two, it turns smoothly from one to the other.
    let pointsX = 0;
    let pointsY = -1;
    let visible = 1;
    let behindTheGlobe = false;  // the spot it's stuck into is around the back (the Earth covers part of it)
    if (stuckIn > 0) {
      const outOfTheGround = directionOutOfTheGlobe(newsPin.city);
      pointsX = stuckIn * outOfTheGround.x * outOfTheGround.showing;
      pointsY = stuckIn * outOfTheGround.y * outOfTheGround.showing - standingUp;
      if (globe) {
        behindTheGlobe = outOfTheGround.facingYou < globe.edgeFacing;
      }
      if (outOfTheGround.facingYou < FAR_AROUND_THE_BACK) {
        visible = 0;
      }
    }

    // sizes: small and thin on the globe, the big pin over the city
    const citySize = citySizeAt(zoom);
    const headSize = blend(GLOBE_HEAD_SIZE, HEAD_SIZE * citySize, standingUp);
    const needleLength = blend(GLOBE_NEEDLE_LENGTH, NEEDLE_LENGTH * citySize, standingUp);
    const needleWidth = blend(GLOBE_NEEDLE_WIDTH, NEEDLE_WIDTH * citySize, standingUp);

    // from the ground to the middle of the head, when the pin is seen from the side
    const reach = needleLength + headSize / 2 - HEAD_OVER_NEEDLE * (headSize / HEAD_SIZE);
    const ground = map.project([newsPin.city.lng, newsPin.city.lat]);
    return {
      groundX: ground.x,
      groundY: ground.y,
      headX: pointsX * reach,
      headY: pointsY * reach,
      headSize,
      needleWidth,
      standingUp,
      stuckIn,
      visible,
      behindTheGlobe
    };
  }

  /* Pins whose heads would overlap lean away from each other, like two pins pushed into a ball
     close together: the heads move apart and the needles tilt, but each needle stays in its city. */
  function splayOverlappingPins(shapes) {
    const ROUNDS = 4; // pushing two apart can bump into a third, so go over them a few times
    for (let round = 0; round < ROUNDS; round++) {
      for (let first = 0; first < shapes.length; first++) {
        for (let second = first + 1; second < shapes.length; second++) {
          pushHeadsApart(shapes[first], shapes[second]);
        }
      }
    }
  }

  function pushHeadsApart(pinA, pinB) {
    if (pinA.visible === 0 || pinB.visible === 0) {
      return;
    }
    // where the two heads are on the screen
    const headAX = pinA.groundX + pinA.headX;
    const headAY = pinA.groundY + pinA.headY;
    const headBX = pinB.groundX + pinB.headX;
    const headBY = pinB.groundY + pinB.headY;
    let apartX = headAX - headBX;
    let apartY = headAY - headBY;
    let distance = Math.hypot(apartX, apartY);
    const closestAllowed = (pinA.headSize + pinB.headSize) / 2 + HEAD_GAP;
    if (distance >= closestAllowed) {
      return;
    }
    // heads right on top of each other: push them apart the way their cities are apart (or sideways)
    if (distance < 0.5) {
      apartX = pinA.groundX - pinB.groundX;
      apartY = pinA.groundY - pinB.groundY;
      distance = Math.hypot(apartX, apartY);
      if (distance < 0.5) {
        apartX = 1;
        apartY = 0;
        distance = 1;
      }
    }
    // each head moves half the overlap, straight away from the other
    const halfOverlap = (closestAllowed - distance) / 2;
    const pushX = apartX / distance * halfOverlap;
    const pushY = apartY / distance * halfOverlap;
    pinA.headX += pushX;
    pinA.headY += pushY;
    pinB.headX -= pushX;
    pinB.headY -= pushY;
  }

  function drawPin(newsPin, shape, globe) {
    const parts = newsPin.parts;
    const { headX, headY, headSize, standingUp, stuckIn, visible } = shape;

    // the needle: from the ground to the middle of the head, turned to point the right way
    const needleLength = Math.hypot(headX, headY);
    const needleTurn = Math.atan2(headX, -headY) * 180 / Math.PI; // degrees clockwise from straight up
    parts.needle.style.height = needleLength + 'px';
    parts.needle.style.width = shape.needleWidth + 'px';
    parts.needle.style.transform = `translateX(-50%) rotate(${needleTurn}deg)`;

    // the head: centered on the end of the needle. Its shading is measured in "em",
    // so setting the font size to the head's size scales the shading with it.
    parts.head.style.width = headSize + 'px';
    parts.head.style.height = headSize + 'px';
    parts.head.style.fontSize = headSize + 'px';
    parts.head.style.transform = `translate(${headX - headSize / 2}px, ${headY - headSize / 2}px)`;
    // the newspaper only shows on the big pin (on the little globe pin it would be a smudge)
    parts.icon.style.opacity = String(standingUp);

    // the name: just above the head, only once it stands up
    parts.label.style.transform =
      `translate(${headX}px, ${headY - headSize / 2 - LABEL_GAP}px) translate(-50%, -100%)`;
    parts.label.style.opacity = String(standingUp);

    // standing up, it bobs above a shadow; stuck into the globe it holds still,
    // with a small dark dent where the needle goes into the ground
    parts.shadow.style.opacity = String(standingUp);
    parts.dent.style.opacity = String(stuckIn);
    parts.floater.classList.toggle('floating', standingUp > 0.5);

    // far around the back of the globe: out of sight
    parts.pin.style.visibility = visible > 0 ? '' : 'hidden';

    // Around the back of the globe, the Earth is in front of the pin: whatever part of it is over
    // the globe is covered, and only what sticks out past its edge shows. (The cover is a "mask": a
    // picture over the pin's cover box that's see-through inside the globe's circle and solid outside it.
    // The cover box reaches COVER_REACH pixels around the spot where the needle goes in.)
    if (shape.behindTheGlobe && globe) {
      const circleX = globe.x - shape.groundX + COVER_REACH;
      const circleY = globe.y - shape.groundY + COVER_REACH;
      const radius = globe.radius;
      const cover = `radial-gradient(circle ${radius}px at ${circleX}px ${circleY}px, ` +
        `transparent ${radius - 0.5}px, black ${radius + 0.5}px)`;
      setMask(parts.cover, cover);
    } else {
      setMask(parts.cover, '');
    }
  }

  // put a mask on an element, or take it off ('')
  function setMask(element, picture) {
    element.style.webkitMaskImage = picture;
    element.style.maskImage = picture;
  }

  /* Which way "straight out of the ground" points on the screen at a city on the round globe,
     worked out exactly from the shape of the Earth and where the camera looks from.
     (Measuring it off the screen instead shook: tiny rounding errors moved it every frame.)

     Everything is arrows from the middle of the Earth, 1 long:
       - "out of the ground" at the city,
       - toward the camera, and the screen's "right" and "up", worked out from the middle of the
         screen and how the map is turned (bearing) and tilted (pitch).
     How much the city's arrow goes along the screen's right and up is the direction the pin leans
     on the screen, and how long it looks. How much it goes toward the camera says whether the city
     is on the side of the Earth you can see. */
  function directionOutOfTheGlobe(city) {
    const map = pinsMap.gl;
    const center = map.getCenter();
    const toRadians = Math.PI / 180;
    const bearing = map.getBearing() * toRadians;
    const pitch = map.getPitch() * toRadians;

    const outAtCity = arrowOutOfTheGround(city.lat, city.lng);
    const outAtCenter = arrowOutOfTheGround(center.lat, center.lng);

    // east and north along the ground at the middle of the screen
    const centerLat = center.lat * toRadians;
    const centerLng = center.lng * toRadians;
    const east = [-Math.sin(centerLng), Math.cos(centerLng), 0];
    const north = [
      -Math.sin(centerLat) * Math.cos(centerLng),
      -Math.sin(centerLat) * Math.sin(centerLng),
      Math.cos(centerLat)
    ];

    // the map turned by its bearing: which way the screen's up and right point along the ground
    const groundUp = addArrows(scaleArrow(north, Math.cos(bearing)), scaleArrow(east, Math.sin(bearing)));
    const screenRight = addArrows(scaleArrow(east, Math.cos(bearing)), scaleArrow(north, -Math.sin(bearing)));

    // tilted back by the pitch: the camera moves toward the bottom of the screen and looks ahead
    const screenUp = addArrows(scaleArrow(groundUp, Math.cos(pitch)), scaleArrow(outAtCenter, Math.sin(pitch)));
    const towardCamera = addArrows(scaleArrow(outAtCenter, Math.cos(pitch)), scaleArrow(groundUp, -Math.sin(pitch)));

    // on the screen, "down" is positive y
    const x = dot(outAtCity, screenRight);
    const y = -dot(outAtCity, screenUp);
    const showing = Math.hypot(x, y);
    const facingYou = dot(outAtCity, towardCamera);

    if (showing < 1e-6) {
      return { x: 0, y: -1, showing: 0, facingYou };
    }
    return { x: x / showing, y: y / showing, showing, facingYou };
  }

  // the arrow from the middle of the Earth straight out through a place on the ground
  function arrowOutOfTheGround(lat, lng) {
    const toRadians = Math.PI / 180;
    const latRadians = lat * toRadians;
    const lngRadians = lng * toRadians;
    return [
      Math.cos(latRadians) * Math.cos(lngRadians),
      Math.cos(latRadians) * Math.sin(lngRadians),
      Math.sin(latRadians)
    ];
  }

  function addArrows(first, second) {
    return [first[0] + second[0], first[1] + second[1], first[2] + second[2]];
  }

  function scaleArrow(arrow, amount) {
    return [arrow[0] * amount, arrow[1] * amount, arrow[2] * amount];
  }

  function dot(first, second) {
    return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
  }

  /* ---------- the news window ---------- */

  function makeNewsWindow() {
    newsWindow = document.createElement('section');
    newsWindow.className = 'city-news';
    newsWindow.hidden = true;
    newsWindow.setAttribute('aria-live', 'polite');
    newsWindow.innerHTML =
      '<header class="cn-top">' +
        `<span class="cn-icon">${NEWSPAPER_ICON}</span>` +
        '<div class="cn-titles"><h2 class="cn-title"></h2><p class="cn-sub"></p></div>' +
        `<button class="cn-close" aria-label="Close the news">${CLOSE_ICON}</button>` +
      '</header>' +
      '<div class="cn-body"></div>';
    document.body.appendChild(newsWindow);

    newsWindow.querySelector('.cn-close').addEventListener('click', () => closeNews());

    // A tap anywhere outside the window sends it back into its pin. Dragging the map doesn't count,
    // and neither does tapping a news pin (that opens that pin's news instead).
    const MOST_TAP_MOVEMENT = 6; // pixels: a finger or mouse that moved more than this was dragging
    let pressedAt = null;
    document.addEventListener('pointerdown', event => {
      pressedAt = { x: event.clientX, y: event.clientY };
    }, true);
    document.addEventListener('pointerup', event => {
      if (!pressedAt || newsWindow.hidden) {
        return;
      }
      const moved = Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y);
      pressedAt = null;
      const wasATap = moved <= MOST_TAP_MOVEMENT;
      const insideTheWindow = newsWindow.contains(event.target);
      const onANewsPin = Boolean(event.target.closest && event.target.closest('.news-pin'));
      if (wasATap && !insideTheWindow && !onANewsPin) {
        closeNews();
      }
    }, true);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        closeNews();
      }
    });
  }

  const GROW_MS = 420;                 // how long the window takes to grow out of the pin
  const SHRINK_MS = 300;               // ...and to shrink back into it
  const GROW_EASING = 'cubic-bezier(.2, .85, .25, 1)';
  const SHRINK_EASING = 'cubic-bezier(.4, 0, .9, .4)';
  let openPinHead = null;              // the head of the pin the open window came out of
  let shrinking = null;                // the animation while the window shrinks back into its pin

  // the window grows out of the pin, from the tip of its sharp point
  function openNews(city, pinHead) {
    // a window still shrinking into another pin: finish that first
    if (shrinking) {
      shrinking.cancel();
      shrinking = null;
    }
    openCityName = city.name;
    openPinHead = pinHead;

    // the globe holds still while you read (it turns again when the window closes)
    pinsMap.holdSpin('news');
    // the header says where the news is from: the city and its state, like "Norfolk, VA"
    newsWindow.querySelector('.cn-title').textContent = `${city.name}, ${city.state}`;
    newsWindow.querySelector('.cn-sub').textContent = 'Latest local headlines';
    newsWindow.hidden = false;
    showHeadlinesFor(city);
    placeNewsWindow();
    slidePinIntoPlace();

    newsWindow.animate(
      [
        { transform: 'scale(0.04)', opacity: 0, borderRadius: '50%' },
        { transform: 'scale(1)', opacity: 1, borderRadius: '22px' }
      ],
      { duration: GROW_MS, easing: GROW_EASING }
    );
  }

  function closeNews() {
    if (!newsWindow || newsWindow.hidden || shrinking) {
      return;
    }
    openCityName = null;
    stopUpdatingBySelf();

    // the globe carries on turning (if you're looking at the whole world)
    pinsMap.releaseSpin('news');

    // the pin has gone (off the map): just close
    const pinIsThere = openPinHead && openPinHead.isConnected && openPinHead.getClientRects().length > 0;
    if (!pinIsThere) {
      newsWindow.hidden = true;
      return;
    }

    // shrink back into the pin (wherever it is now, if the map moved)
    placeNewsWindow();
    shrinking = newsWindow.animate(
      [
        { transform: 'scale(1)', opacity: 1, borderRadius: '22px' },
        { transform: 'scale(0.04)', opacity: 0, borderRadius: '50%' }
      ],
      { duration: SHRINK_MS, easing: SHRINK_EASING }
    );
    shrinking.onfinish = () => {
      shrinking = null;
      newsWindow.hidden = true;
    };
  }

  /* The window comes straight out of the pin, like a speech bubble: beside the pin's head,
     on its right (or its left, when there's no room on the right), with a sharp point aimed at the pin.
     On a screen too narrow for that (a phone), it goes above or under the pin instead.
     It moves with the pin when the map moves. */
  const POINTER_SIZE = 10;             // how far the sharp point sticks out of the window
  const MOST_WINDOW_HEIGHT = 560;
  const SMALLEST_POINTER_INSET = 22;   // the point stays this far in from the window's corners

  function placeNewsWindow() {
    const onAPhone = innerWidth < 600;
    const margin = onAPhone ? 8 : 16;
    const screenRight = innerWidth - SIDE_BAR_ROOM;
    const windowWidth = Math.min(380, screenRight - margin);
    newsWindow.style.width = windowWidth + 'px';

    const pinIsThere = openPinHead && openPinHead.isConnected && openPinHead.getClientRects().length > 0;
    if (!pinIsThere) {
      // no pin to come out of: the top middle of the screen
      newsWindow.dataset.side = '';
      newsWindow.style.left = Math.max(margin, screenRight / 2 - windowWidth / 2) + 'px';
      newsWindow.style.top = margin + 'px';
      newsWindow.style.maxHeight = Math.min(MOST_WINDOW_HEIGHT, innerHeight - 2 * margin) + 'px';
      return;
    }

    // the pin's head, and the spot where its needle goes into the ground
    const headBox = openPinHead.getBoundingClientRect();
    const groundBox = openPinHead.closest('.news-pin').getBoundingClientRect();
    const head = {
      left: headBox.left,
      right: headBox.right,
      top: topOfThePin(headBox),
      middleX: headBox.left + headBox.width / 2,
      middleY: headBox.top + headBox.height / 2
    };

    // which side of the pin: right, left, or (when neither fits) above or under it
    const roomOnTheRight = screenRight - head.right - POINTER_SIZE - margin;
    const roomOnTheLeft = head.left - POINTER_SIZE - margin;
    let side;
    if (roomOnTheRight >= windowWidth) {
      side = 'right';
    } else if (roomOnTheLeft >= windowWidth) {
      side = 'left';
    } else {
      const roomAbove = head.top - POINTER_SIZE - margin;
      const roomBelow = innerHeight - groundBox.top - POINTER_SIZE - margin;
      side = roomAbove >= roomBelow ? 'above' : 'below';
    }

    if (side === 'right' || side === 'left') {
      placeBesideThePin(side, head, windowWidth, margin);
    } else {
      placeAboveOrUnderThePin(side, head, groundBox.top, windowWidth, margin, screenRight);
    }
  }

  // to the right or left of the pin's head, the point aimed at the middle of the head
  function placeBesideThePin(side, head, windowWidth, margin) {
    newsWindow.style.maxHeight = Math.min(MOST_WINDOW_HEIGHT, innerHeight - 2 * margin) + 'px';
    const windowHeight = newsWindow.offsetHeight;

    let left;
    if (side === 'right') {
      left = head.right + POINTER_SIZE;
    } else {
      left = head.left - POINTER_SIZE - windowWidth;
    }

    // level with the head, but kept on the screen
    const centeredTop = head.middleY - windowHeight / 2;
    const top = Math.max(margin, Math.min(innerHeight - margin - windowHeight, centeredTop));
    const pointerY = Math.max(SMALLEST_POINTER_INSET,
      Math.min(windowHeight - SMALLEST_POINTER_INSET, head.middleY - top));

    newsWindow.dataset.side = side;
    newsWindow.style.left = left + 'px';
    newsWindow.style.top = top + 'px';
    newsWindow.style.setProperty('--pointer-y', pointerY + 'px');

    // it grows out of (and shrinks into) the tip of its point
    const tipX = side === 'right' ? -POINTER_SIZE : windowWidth + POINTER_SIZE;
    newsWindow.style.transformOrigin = `${tipX}px ${pointerY}px`;
  }

  // above the pin's head or under the pin (narrow screens), the point aimed at the pin
  function placeAboveOrUnderThePin(side, head, groundY, windowWidth, margin, screenRight) {
    const roomAbove = head.top - POINTER_SIZE - margin;
    const roomBelow = innerHeight - groundY - POINTER_SIZE - margin;
    const room = Math.max(120, side === 'above' ? roomAbove : roomBelow);
    newsWindow.style.maxHeight = Math.min(MOST_WINDOW_HEIGHT, room) + 'px';
    const windowHeight = newsWindow.offsetHeight;

    let top;
    if (side === 'above') {
      top = head.top - POINTER_SIZE - windowHeight;
    } else {
      top = groundY + POINTER_SIZE;
    }

    // centered over the pin, but kept on the screen
    const centeredLeft = head.middleX - windowWidth / 2;
    const left = Math.max(margin, Math.min(screenRight - windowWidth, centeredLeft));
    const pointerX = Math.max(SMALLEST_POINTER_INSET,
      Math.min(windowWidth - SMALLEST_POINTER_INSET, head.middleX - left));

    newsWindow.dataset.side = side;
    newsWindow.style.left = left + 'px';
    newsWindow.style.top = top + 'px';
    newsWindow.style.setProperty('--pointer-x', pointerX + 'px');

    const tipY = side === 'above' ? windowHeight + POINTER_SIZE : -POINTER_SIZE;
    newsWindow.style.transformOrigin = `${pointerX}px ${tipY}px`;
  }

  // the top of the open pin: its name tag over the head when that's showing, or else its head
  function topOfThePin(headBox) {
    const label = openPinHead.parentElement.querySelector('.np-label');
    const labelIsShowing = label && Number(label.style.opacity || 1) > 0.5;
    if (!labelIsShowing) {
      return headBox.top;
    }
    return Math.min(headBox.top, label.getBoundingClientRect().top);
  }

  /* On a phone, when the news opens, the map slides so the pin sits low in the middle of the screen,
     with the window filling the space above it. (On a computer the map stays where it is.) */
  const PIN_HEIGHT_ON_A_PHONE = 0.78;  // the pin's head sits this far down a phone's screen (0 = top, 1 = bottom)
  const SLIDE_SECONDS = 0.65;

  function slidePinIntoPlace() {
    const pinIsThere = openPinHead && openPinHead.isConnected && openPinHead.getClientRects().length > 0;
    if (!pinIsThere) {
      return;
    }
    const onAPhone = innerWidth < 600;
    if (!onAPhone) {
      return;
    }
    const screenRight = innerWidth - SIDE_BAR_ROOM;
    const headBox = openPinHead.getBoundingClientRect();
    const headX = headBox.left + headBox.width / 2;
    const headY = headBox.top + headBox.height / 2;
    const targetX = screenRight / 2;
    const targetY = innerHeight * PIN_HEIGHT_ON_A_PHONE;

    const slideX = headX - targetX;
    const slideY = headY - targetY;
    const TOO_SMALL_TO_BOTHER = 4; // pixels
    if (Math.hypot(slideX, slideY) < TOO_SMALL_TO_BOTHER) {
      return;
    }
    // the window rides along on its pin (see keepWindowOnPin)
    pinsMap.gl.panBy([slideX, slideY], { duration: SLIDE_SECONDS * 1000 });
  }

  // keep the window on its pin while the map moves
  function keepWindowOnPin() {
    if (newsWindow && !newsWindow.hidden) {
      placeNewsWindow();
    }
  }
  addEventListener('resize', keepWindowOnPin);

  /* ---------- loading the headlines ----------
     Opening a city shows the stories loaded before straight away (if there are some),
     then loads the newest ones. While the window stays open, it does that again by itself
     every few minutes. */

  let updateTimer = null;       // checks for new stories while a window is open
  let updatedTimeTimer = null;  // keeps "updated 3 min ago" up to date
  let openStoryLink = null;     // the story whose summary is open, so it stays open when the list updates

  async function showHeadlinesFor(city) {
    const body = newsWindow.querySelector('.cn-body');
    body.scrollTop = 0;
    openStoryLink = null;

    const saved = savedNews.get(city.name);
    if (saved) {
      drawHeadlines(body, saved.headlines, city, new Set());
      showUpdatedTime(city);
    } else {
      body.innerHTML = '<p class="cn-note">Loading the news…</p>';
    }

    const savedIsFresh = saved && Date.now() - saved.savedAt < UPDATE_EVERY_MINUTES * 60 * 1000;
    if (!savedIsFresh) {
      await updateHeadlines(city);
    }
    startUpdatingBySelf(city);
  }

  // load the newest stories and redraw the list, marking the ones that weren't there before
  async function updateHeadlines(city) {
    const body = newsWindow.querySelector('.cn-body');
    const saved = savedNews.get(city.name);
    try {
      const headlines = await loadHeadlines(city);
      const newLinks = new Set();
      if (saved) {
        const linksBefore = new Set(saved.headlines.map(headline => headline.link));
        for (const headline of headlines) {
          if (!linksBefore.has(headline.link)) {
            newLinks.add(headline.link);
          }
        }
      }
      savedNews.set(city.name, { headlines, savedAt: Date.now() });
      // you may have closed it, or opened another city, while it loaded
      if (openCityName !== city.name) {
        return;
      }
      drawHeadlines(body, headlines, city, newLinks);
      showUpdatedTime(city);
    } catch (error) {
      if (openCityName !== city.name) {
        return;
      }
      // keep showing the stories from before, if there are some
      if (!saved) {
        drawLocalSites(body, city, "Couldn't load the headlines right now. Try these local news sites:");
      }
    }
  }

  function startUpdatingBySelf(city) {
    stopUpdatingBySelf();
    if (openCityName !== city.name) {
      return;
    }
    updateTimer = setInterval(() => updateHeadlines(city), UPDATE_EVERY_MINUTES * 60 * 1000);
    updatedTimeTimer = setInterval(() => showUpdatedTime(city), UPDATED_TIME_EVERY_MS);
  }

  function stopUpdatingBySelf() {
    clearInterval(updateTimer);
    clearInterval(updatedTimeTimer);
    updateTimer = null;
    updatedTimeTimer = null;
  }

  // under the city's name: when the stories were last checked
  function showUpdatedTime(city) {
    const saved = savedNews.get(city.name);
    if (!saved || openCityName !== city.name) {
      return;
    }
    const updated = howLongAgo(new Date(saved.savedAt));
    newsWindow.querySelector('.cn-sub').textContent = `Local news · updated ${updated}`;
  }

  // every station's stories for a city, newest first, each story once
  async function loadHeadlines(city) {
    const answers = await Promise.allSettled(city.feeds.map(loadFeed));
    const allStories = [];
    let anyFeedLoaded = false;
    for (const answer of answers) {
      if (answer.status === 'fulfilled') {
        anyFeedLoaded = true;
        allStories.push(...answer.value);
      }
    }
    if (!anyFeedLoaded) {
      throw new Error('None of the news feeds loaded');
    }

    allStories.sort((first, second) => timeOf(second) - timeOf(first));

    const oldest = Date.now() - NEWS_FROM_LAST_DAYS * 24 * 60 * 60 * 1000;
    const seenLinks = new Set();
    const seenTitles = new Set();
    const headlines = [];
    for (const story of allStories) {
      const titleKey = story.title.toLowerCase();
      const alreadyHaveIt = seenLinks.has(story.link) || seenTitles.has(titleKey);
      const tooOld = story.publishedAt && story.publishedAt.getTime() < oldest;
      if (alreadyHaveIt || tooOld) {
        continue;
      }
      seenLinks.add(story.link);
      seenTitles.add(titleKey);
      headlines.push(story);
      if (headlines.length === HOW_MANY_HEADLINES) {
        break;
      }
    }
    return headlines;
  }

  function timeOf(story) {
    return story.publishedAt ? story.publishedAt.getTime() : 0;
  }

  // one station's stories
  async function loadFeed(feed) {
    const readerAddress = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(feed.url);
    const response = await fetch(readerAddress);
    if (!response.ok) {
      throw new Error(`${feed.name} answered with ${response.status}`);
    }
    const answer = await response.json();
    if (answer.status !== 'ok' || !Array.isArray(answer.items)) {
      throw new Error(`${feed.name} sent back no stories`);
    }

    const stories = answer.items.map(item => readStory(item, feed));
    if (!feed.onlyStoriesAbout) {
      return stories;
    }
    // a station covering the whole area: only stories that mention the city
    const cityName = feed.onlyStoriesAbout.toLowerCase();
    return stories.filter(story => (story.title + ' ' + story.summary).toLowerCase().includes(cityName));
  }

  function readStory(item, feed) {
    // rss2json gives times like "2026-12-24 19:36:01" in UTC
    const publishedAt = item.pubDate ? new Date(item.pubDate.replace(' ', 'T') + 'Z') : null;
    return {
      title: plainText(item.title),
      summary: shortSummary(plainText(item.description)),
      source: feed.name,
      link: item.link,
      picture: pictureOf(item),
      publishedAt: publishedAt && !isNaN(publishedAt) ? publishedAt : null
    };
  }

  // the words of a bit of web page, without its tags (a parsed page like this never runs or loads anything)
  function plainText(html) {
    const page = new DOMParser().parseFromString(html || '', 'text/html');
    let words = (page.body.textContent || '').replace(/\s+/g, ' ').trim();
    // WordPress feeds end with "The post ... appeared first on WAVY.com."
    words = words.replace(/\s*The post .* appeared first on .*$/i, '');
    return words;
  }

  // a summary short enough to read at a glance: cut at a word, with "…"
  function shortSummary(words) {
    if (words.length <= LONGEST_SUMMARY) {
      return words;
    }
    const cut = words.slice(0, LONGEST_SUMMARY);
    const lastSpace = cut.lastIndexOf(' ');
    return cut.slice(0, lastSpace > 0 ? lastSpace : LONGEST_SUMMARY).replace(/[\s,.;:-]+$/, '') + '…';
  }

  // the story's picture, if its feed has one
  function pictureOf(item) {
    const enclosure = item.enclosure || {};
    const looksLikeAPicture = /\.(jpe?g|png|webp|gif)(\?|$)/i.test(enclosure.link || '');
    const isAPicture = (enclosure.type || '').startsWith('image') || looksLikeAPicture;
    if (enclosure.link && isAPicture) {
      return enclosure.link;
    }
    return item.thumbnail || '';
  }

  /* ---------- drawing the window's contents ---------- */

  function drawHeadlines(body, headlines, city, newLinks) {
    if (headlines.length === 0) {
      drawLocalSites(body, city, 'No headlines from the last week. Try these local news sites:');
      return;
    }
    // redrawing after an update: stay where you had scrolled to
    const scrolledTo = body.scrollTop;
    body.innerHTML = '';
    const list = document.createElement('ol');
    list.className = 'cn-list';
    for (const headline of headlines) {
      const isNew = newLinks.has(headline.link);
      list.appendChild(makeHeadlineRow(headline, isNew));
    }
    body.appendChild(list);
    body.appendChild(makeLocalSiteLinks(city, 'More local news'));
    body.scrollTop = scrolledTo;
    keepWindowOnPin();
  }

  // one story: its headline, and under it a summary that opens when you tap the headline
  function makeHeadlineRow(headline, isNew) {
    const row = document.createElement('li');
    row.className = 'cn-row';

    const button = document.createElement('button');
    button.className = 'cn-story';
    button.type = 'button';

    const title = document.createElement('b');
    title.textContent = headline.title;
    button.appendChild(title);

    const details = document.createElement('span');
    details.className = 'cn-details';
    if (isNew) {
      const newTag = document.createElement('i');
      newTag.className = 'cn-new';
      newTag.textContent = 'NEW';
      details.appendChild(newTag);
    }
    const timeAgo = headline.publishedAt ? howLongAgo(headline.publishedAt) : '';
    details.appendChild(document.createTextNode([headline.source, timeAgo].filter(Boolean).join(' · ')));
    button.appendChild(details);
    row.appendChild(button);

    // the summary, hidden until the headline is tapped
    const summary = document.createElement('div');
    summary.className = 'cn-summary';
    if (headline.picture) {
      const picture = document.createElement('img');
      picture.className = 'cn-picture';
      picture.src = headline.picture;
      picture.alt = '';
      picture.loading = 'lazy';
      picture.referrerPolicy = 'no-referrer';
      // a picture that won't load just goes away
      picture.addEventListener('error', () => picture.remove());
      summary.appendChild(picture);
    }
    const words = document.createElement('p');
    words.textContent = headline.summary || 'No summary for this story yet.';
    summary.appendChild(words);
    const readMore = document.createElement('a');
    readMore.className = 'cn-read';
    readMore.href = headline.link;
    readMore.target = '_blank';
    readMore.rel = 'noopener';
    readMore.textContent = `Read the full story on ${headline.source} →`;
    summary.appendChild(readMore);
    row.appendChild(summary);

    // tap the headline: open its summary (and close any other one), or close it again
    const isOpen = openStoryLink === headline.link;
    row.classList.toggle('open', isOpen);
    button.setAttribute('aria-expanded', String(isOpen));
    button.addEventListener('click', () => toggleStory(row, button, headline.link));
    return row;
  }

  function toggleStory(row, button, link) {
    const wasOpen = row.classList.contains('open');
    for (const otherRow of newsWindow.querySelectorAll('.cn-row.open')) {
      otherRow.classList.remove('open');
      otherRow.querySelector('.cn-story').setAttribute('aria-expanded', 'false');
    }
    if (wasOpen) {
      openStoryLink = null;
    } else {
      row.classList.add('open');
      button.setAttribute('aria-expanded', 'true');
      openStoryLink = link;
    }
    // the window got taller or shorter: keep it beside its pin
    keepWindowOnPin();
  }

  function drawLocalSites(body, city, message) {
    body.innerHTML = '';
    const note = document.createElement('p');
    note.className = 'cn-note';
    note.textContent = message;
    body.appendChild(note);
    body.appendChild(makeLocalSiteLinks(city, ''));
    keepWindowOnPin();
  }

  function makeLocalSiteLinks(city, heading) {
    const box = document.createElement('div');
    box.className = 'cn-sites';
    if (heading) {
      const headingElement = document.createElement('h3');
      headingElement.textContent = heading;
      box.appendChild(headingElement);
    }
    for (const site of city.localSites) {
      const link = document.createElement('a');
      link.href = site.url;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = site.name;
      box.appendChild(link);
    }
    return box;
  }

  function howLongAgo(time) {
    const minutes = Math.round((Date.now() - time.getTime()) / 60000);
    if (minutes < 1) {
      return 'just now';
    }
    if (minutes < 60) {
      return `${minutes} min ago`;
    }
    const hours = Math.round(minutes / 60);
    if (hours < 24) {
      return `${hours} hr ago`;
    }
    const days = Math.round(hours / 24);
    if (days === 1) {
      return 'yesterday';
    }
    return `${days} days ago`;
  }

  waitForMap();
})();
