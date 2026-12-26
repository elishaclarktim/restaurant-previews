/* ---------- life in the sky over the 3D buildings ----------
   Zoom in close and tilt the map way back (two fingers pushed up) so you're looking across the
   buildings, and the sky comes alive:
     - seagulls in small flocks, circling around their own patch of the city. Each bird flaps on
       its own: a strong downstroke, the wing tips folding on the way up, then a glide.
     - soft, foggy clouds drifting with the wind. Fly the camera into one and it thins out around you.
       How cloudy it is changes from day to day.
     - airliners crossing high over the city (always far above the buildings), with blinking lights.
       Zoom right up to one and it fades away; zoom back out and it's there again.
     - thin smoke rising from the roofs of a few tall buildings.

   Everything is a real 3D object at a real place and height. It stays where it is when you move
   the map (go look somewhere else and come back, and the same birds are still circling there),
   gets smaller with distance, and goes behind buildings.

   How it works: Mapbox lets a page draw its own 3D things into the map ("custom layer").
   The shapes are made with three.js, a common 3D drawing library. It's only downloaded the first
   time the sky is needed, so normal map use stays quick.
   Everything here is measured in meters: x points east, y points north, z points up. */
(() => {
  // ---------- when the sky shows ----------
  const ZOOM_NEEDED = 15.5;    // app zoom: close enough to see the buildings stand up
  const PITCH_NEEDED = 58;     // degrees of tilt: looking across the buildings, not down on them
  const THREE_URL = 'https://unpkg.com/three@0.160.0/build/three.module.min.js';
  const LAYER_ID = 'pins-sky-life';

  /* ---------- how often the sky moves ----------
     The birds, clouds, planes and smoke need the 3D map to draw again for every step they take.
     Asking for that every frame (60 times a second) kept the whole map drawing nonstop, which
     heats the phone and uses so much of it that the phone may close the app. So the sky moves
     SKY_FRAMES_PER_SECOND times a second (plenty for slow birds and drifting clouds), and stops
     completely while the app is in the background or a page covers the map. */
  const SKY_FRAMES_PER_SECOND = 24;
  const PAGES_OVER_THE_MAP = ['explore-page-open', 'city-page-open', 'event-feed-open', 'profile-open', 'picture-open'];
  let nextSkyFrameTimer = null;
  let skyEngine = null;
  let skyWaitingToGoOn = false;

  function somethingCoversTheMap() {
    const pageClasses = document.documentElement.classList;
    return PAGES_OVER_THE_MAP.some(name => pageClasses.contains(name));
  }

  function askForNextSkyFrame(engine) {
    skyEngine = engine;
    if (nextSkyFrameTimer) return;
    if (document.hidden || somethingCoversTheMap()) {
      skyWaitingToGoOn = true; // it goes on again when the map can be seen (below)
      return;
    }
    nextSkyFrameTimer = setTimeout(() => {
      nextSkyFrameTimer = null;
      engine.triggerRepaint();
    }, 1000 / SKY_FRAMES_PER_SECOND);
  }

  // the map can be seen again: the sky goes on moving
  function skyMayGoOn() {
    if (!skyWaitingToGoOn || !skyEngine || document.hidden || somethingCoversTheMap()) return;
    skyWaitingToGoOn = false;
    askForNextSkyFrame(skyEngine);
  }
  document.addEventListener('visibilitychange', skyMayGoOn);
  new MutationObserver(skyMayGoOn).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  const FADE_SECONDS = 1.2;    // the sky fades in and out instead of popping

  // ---------- birds ----------
  const BIRD_WINGSPAN = 8;               // meters (bigger than a real gull, so they can be seen)
  const BIRDS_PER_FLOCK = [3, 7];
  const BIRD_HEIGHT = [95, 190];         // meters above the ground: over the rooftops of downtown
  const BIRD_SPEED = [10, 15];           // meters per second
  const FLOCK_CIRCLE = [180, 360];       // meters: how far a flock wanders from its home spot
  const FLOCK_NEEDED_WITHIN = 550;       // meters: if no flock is this close to where you look, one arrives
  const FLOCK_FORGOTTEN_AFTER = 3500;    // meters: flocks this far from where you look are let go
  const MOST_FLOCKS = 8;
  const FLAPS_PER_SECOND = [2.6, 3.4];   // each bird has its own pace
  const FLAPPING_SECONDS = [1.2, 3.2];   // how long a bird flaps before it glides...
  const GLIDING_SECONDS = [1.5, 5];      // ...and how long it glides

  // ---------- clouds ----------
  const CLOUDS_ON_A_CLEAR_DAY = 2;
  const CLOUDS_ON_A_CLOUDY_DAY = 16;
  const CLOUD_SIZE = [300, 700];          // meters across
  const CLOUD_BOTTOM = [170, 330];        // meters above the ground (low, foggy clouds)
  const CLOUD_FIELD = 3500;               // meters around where you look that clouds spread over
  const PUFFS_PER_CLOUD = 22;
  const WIND_SPEED = 4;                   // meters per second, the same breeze for every cloud and all the smoke
  const WIND_DIRECTION = 0.6;             // radians from east (a little north of east)

  // ---------- airplanes ----------
  const PLANE_HEIGHT = [650, 1000];       // meters: far above any building
  const PLANE_SPEED = 75;                 // meters per second
  const PLANE_LENGTH = 38;                // meters nose to tail
  const PLANE_PASSES_WITHIN = [900, 3500];// meters from where you look
  const PLANE_ROUTE_LENGTH = 14000;       // meters it flies before it's gone
  const SECONDS_BETWEEN_PLANES = [20, 50];
  const PLANE_FADES_WITHIN = 900;         // meters: zoom closer than this and it fades away
  const PLANE_GONE_WITHIN = 300;          // ...and is completely gone this close

  // ---------- rooftop smoke ----------
  const SMOKE_BUILDING_HEIGHT = 28;       // meters: only buildings at least this tall can have smoke
  const ONE_IN_HOW_MANY_SMOKE = 7;        // about one tall building in seven
  const MOST_CHIMNEYS = 6;
  const SMOKE_PUFF_EVERY = 0.45;          // seconds
  const SMOKE_PUFF_LIFE = 9;              // seconds a puff lasts
  const SMOKE_RISE_SPEED = 2.2;           // meters per second
  const SMOKE_SIZE = [3, 24];             // meters: a puff grows from this to this as it rises
  const LOOK_FOR_CHIMNEYS_EVERY = 4;      // seconds

  const MOVE_ANCHOR_AFTER = 1500;         // meters: if you drag the map this far, the sky's "0, 0" moves too

  let THREE = null;            // the 3D library, once downloaded
  let loading = null;          // the download in progress
  let layerAdded = false;
  let wanted = false;          // whether the map is zoomed and tilted enough right now
  let fade = 0;                // 0 = invisible, 1 = fully showing

  // The sky lives here, outside the map layer, so the same birds, clouds and smoke are still
  // there after zooming out and back in.
  const sky = {
    scene: null,
    world: null,               // everything in the sky hangs off this
    anchor: null,              // the map spot (in Mapbox's own units) that is "0, 0, 0" for the sky
    metersToMap: 1,            // how big one meter is in Mapbox's units at the anchor
    flocks: [],
    clouds: [],
    planes: [],
    nextPlaneIn: 6,
    chimneys: new Map(),       // rooftop smoke, by building
    smoke: [],                 // the smoke puffs in the air
    lookForChimneysIn: 0,
    lights: null,
    look: null                 // the colours for the time of day (see matchTheLight)
  };

  // a random number between two values: between([2, 5]) or between(2, 5)
  function between(low, high) {
    if (Array.isArray(low)) {
      [low, high] = low;
    }
    return low + Math.random() * (high - low);
  }

  // a number from 0 to 1 for any text: the same text always gives the same number
  function numberFor(text) {
    let mixed = 2166136261;
    for (let letter = 0; letter < text.length; letter += 1) {
      mixed = Math.imul(mixed ^ text.charCodeAt(letter), 16777619);
    }
    return (mixed >>> 0) / 4294967295;
  }

  /* The real weather where you're looking (sent by weather.js as a "pins:weather" event):
       grayness: 0 = white clouds, 1 = dark gray storm clouds
       clouds: how many clouds there should be (null = not known: each day picks its own amount)
     On a sunny day only a couple of white clouds float by; on a rainy one there are more, and gray. */
  let skyWeather = { grayness: 0, clouds: null };
  document.addEventListener('pins:weather', event => {
    skyWeather = { grayness: event.detail.grayness || 0, clouds: event.detail.clouds };
  });
  const GRAY_CLOUD_DAY = 0x7d838c;    // the gray a rain cloud turns in daylight
  const GRAY_CLOUD_NIGHT = 0x2a2f38;  // ...and at night
  const GRAY_CLOUD_THICKER = 0.4;     // gray clouds are up to this much thicker (still soft and see-through)

  // the same "random" number all day, different tomorrow (so each day has its own amount of cloud)
  function todaysNumber() {
    return numberFor(new Date().toDateString());
  }

  // goes smoothly from 0 to 1 as a value goes from start to end
  function smoothStep(start, end, value) {
    const amount = Math.min(1, Math.max(0, (value - start) / (end - start)));
    return amount * amount * (3 - 2 * amount);
  }

  // wait for the app's map to exist, then watch it
  function waitForMap() {
    const box = document.getElementById('map');
    const pinsMap = box && box.pinsMap;
    if (!pinsMap || !pinsMap.gl || !window.mapboxgl) {
      setTimeout(waitForMap, 500);
      return;
    }
    watch(pinsMap);
  }

  const MOVING_COUNTS_AFTER_MS = 300;
  let mapIsMoving = false;
  function isRealisticLook() {
    return Boolean(window.PinsMapLook && window.PinsMapLook.isRealistic());
  }

  function watch(pinsMap) {
    const engine = pinsMap.gl;

    function check() {
      const appZoom = pinsMap.getZoom();
      const pitch = engine.getPitch();
      const prefersStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // the realistic map look: the sky rests (fades away) while the map moves, so the phone
      // only draws the map then, and fades back in once it stops
      const restingWhileMoving = isRealisticLook() && mapIsMoving;
      wanted = appZoom >= ZOOM_NEEDED && pitch >= PITCH_NEEDED && !prefersStill && !restingWhileMoving;
      if (wanted && !layerAdded) {
        start(engine, pinsMap);
      }
    }
    // (a quick nudge doesn't count as moving: only moving for longer than MOVING_COUNTS_AFTER_MS)
    let movingTimer = null;
    engine.on('movestart', () => {
      clearTimeout(movingTimer);
      movingTimer = setTimeout(() => {
        mapIsMoving = engine.isMoving();
        check();
      }, MOVING_COUNTS_AFTER_MS);
    });
    engine.on('moveend', () => {
      clearTimeout(movingTimer);
      mapIsMoving = false;
    });
    engine.on('moveend', check);
    engine.on('pitch', check);
    engine.on('zoom', check);
    // a new map style (like switching map looks) removes the layer, so add it again if needed
    engine.on('style.load', () => {
      layerAdded = false;
      check();
    });
    check();
  }

  function loadThree() {
    if (!loading) {
      loading = import(THREE_URL).then(library => {
        THREE = library;
        makeSharedShapes();
      });
    }
    return loading;
  }

  async function start(engine, pinsMap) {
    layerAdded = true; // set now, so checks while downloading don't start it twice
    try {
      await loadThree();
    } catch (err) {
      console.warn('Sky life could not load the 3D library', err);
      return;
    }
    // the map may still be switching its look while the library downloaded:
    // wait until it's ready, then add the sky (instead of failing and leaving the sky empty)
    const addTheSky = () => {
      if (engine.getLayer(LAYER_ID)) {
        return;
      }
      try {
        engine.addLayer(makeSkyLayer(engine, pinsMap));
      } catch (err) {
        layerAdded = false; // the next look change tries again
      }
    };
    if (engine.isStyleLoaded()) {
      addTheSky();
    } else {
      engine.once('idle', addTheSky);
    }
  }

  // ---------- the custom map layer that draws the sky ----------
  function makeSkyLayer(engine, pinsMap) {
    let renderer = null;
    let camera = null;
    let lastTime = 0;
    const slowComputer = document.documentElement.classList.contains('light-map');

    // a spot in Mapbox's units, as meters east and north of the anchor
    function toMeters(mapPoint) {
      return {
        east: (mapPoint.x - sky.anchor.x) / sky.metersToMap,
        north: -(mapPoint.y - sky.anchor.y) / sky.metersToMap
      };
    }

    // the anchor is the middle of the map. If you drag far away, it moves and the sky follows.
    function setAnchor() {
      const middle = engine.getCenter();
      const newAnchor = mapboxgl.MercatorCoordinate.fromLngLat(middle, 0);
      const newScale = newAnchor.meterInMercatorCoordinateUnits();
      if (sky.anchor) {
        // shift everything so it stays at the same real place
        const eastShift = (newAnchor.x - sky.anchor.x) / newScale;
        const northShift = -(newAnchor.y - sky.anchor.y) / newScale;
        for (const thing of sky.world.children) {
          thing.position.x -= eastShift;
          thing.position.y -= northShift;
        }
        for (const flock of sky.flocks) {
          flock.east -= eastShift;
          flock.north -= northShift;
          flock.homeEast -= eastShift;
          flock.homeNorth -= northShift;
        }
        for (const plane of sky.planes) {
          plane.east -= eastShift;
          plane.north -= northShift;
        }
      }
      sky.anchor = newAnchor;
      sky.metersToMap = newScale;
    }

    /* where you're looking from, the middle of the map, and the spot the birds should be near.
       Tilted way back, the middle of the map is far off, so birds gather part of the way there. */
    const BIRDS_PART_OF_THE_WAY = 0.3;
    function view() {
      const eye = engine.getFreeCameraOptions().position;
      const eyeSpot = toMeters(eye);
      const middle = toMeters(mapboxgl.MercatorCoordinate.fromLngLat(engine.getCenter(), 0));
      return {
        east: eyeSpot.east,
        north: eyeSpot.north,
        height: eye.z / sky.metersToMap,
        middle,
        birdSpot: {
          east: eyeSpot.east + (middle.east - eyeSpot.east) * BIRDS_PART_OF_THE_WAY,
          north: eyeSpot.north + (middle.north - eyeSpot.north) * BIRDS_PART_OF_THE_WAY
        }
      };
    }

    return {
      id: LAYER_ID,
      type: 'custom',
      renderingMode: '3d', // shares the map's depth, so buildings hide things behind them

      onAdd(map, gl) {
        renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: !slowComputer });
        renderer.autoClear = false;
        camera = new THREE.Camera();
        if (!sky.scene) {
          makeTheSky();
        }
        lastTime = performance.now();
      },

      onRemove() {
        if (renderer) {
          renderer.dispose();
        }
      },

      render(gl, matrix) {
        const now = performance.now();
        const seconds = Math.min(0.1, (now - lastTime) / 1000); // never jump more than a tenth of a second
        lastTime = now;
        const time = now / 1000;

        // fade in when wanted, fade out when not, and take the layer away once it's gone
        const fadeStep = seconds / FADE_SECONDS;
        fade = wanted ? Math.min(1, fade + fadeStep) : Math.max(0, fade - fadeStep);
        if (fade === 0 && !wanted) {
          setTimeout(() => {
            if (!wanted && engine.getLayer(LAYER_ID)) {
              engine.removeLayer(LAYER_ID);
              layerAdded = false;
            }
          }, 0);
          return;
        }

        // dragged far from the anchor: move it, so the numbers stay small and exact
        const middleNow = toMeters(mapboxgl.MercatorCoordinate.fromLngLat(engine.getCenter(), 0));
        if (Math.hypot(middleNow.east, middleNow.north) > MOVE_ANCHOR_AFTER) {
          setAnchor();
        }
        const looking = view();
        const eye = new THREE.Vector3(looking.east, looking.north, looking.height);

        matchTheLight();
        keepCloudsToTheWeather(looking);
        keepFlocksAround(looking);
        for (const flock of sky.flocks) {
          moveFlock(flock, seconds, time);
        }
        for (const cloud of sky.clouds) {
          driftCloud(cloud, seconds, looking, eye);
        }
        movePlanes(seconds, time, looking, eye);
        lookForChimneys(seconds, looking);
        moveSmoke(seconds, eye);

        // Mapbox's camera, moved to the anchor and turned into meters (y flipped so north is up)
        const mapCamera = new THREE.Matrix4().fromArray(matrix);
        const anchorInMeters = new THREE.Matrix4()
          .makeTranslation(sky.anchor.x, sky.anchor.y, sky.anchor.z)
          .scale(new THREE.Vector3(sky.metersToMap, -sky.metersToMap, sky.metersToMap));
        camera.projectionMatrix = mapCamera.multiply(anchorInMeters);
        renderer.resetState();
        renderer.render(sky.scene, camera);
        askForNextSkyFrame(engine); // keep drawing, so things keep moving (but not too often)
      }
    };

    // the first time: the scene, its lights, and today's clouds
    function makeTheSky() {
      sky.scene = new THREE.Scene();
      sky.world = new THREE.Group();
      sky.scene.add(sky.world);
      // soft light from the sky, plus sunlight from one side so the shapes look round
      const skyLight = new THREE.HemisphereLight(0xffffff, 0x445066, 1.6);
      const sun = new THREE.DirectionalLight(0xffffff, 1.4);
      sun.position.set(0.5, -0.6, 1);
      sky.scene.add(skyLight, sun);
      sky.lights = { skyLight, sun };
      matchTheLight();

      setAnchor();
      const looking = view();
      // how cloudy today is: anywhere from a couple of clouds to a lot
      const cloudRange = CLOUDS_ON_A_CLOUDY_DAY - CLOUDS_ON_A_CLEAR_DAY;
      let cloudCount = Math.round(CLOUDS_ON_A_CLEAR_DAY + todaysNumber() * cloudRange);
      if (slowComputer) {
        cloudCount = Math.min(cloudCount, 6);
      }
      for (let number = 0; number < cloudCount; number += 1) {
        sky.clouds.push(makeCloud(looking, true));
      }
    }

    // takes something out of the sky (the materials only it used are thrown away too)
    function removeThing(thing) {
      sky.world.remove(thing);
      thing.traverse(part => {
        const sharedMaterial = part.material === sharedLook.birdBody || part.material === sharedLook.birdWing ||
          part.material === sharedLook.birdBeak;
        if (part.material && !sharedMaterial) {
          part.material.dispose();
        }
      });
    }

    // night makes everything dimmer and bluer, the sunset look makes it warmer
    function matchTheLight() {
      const light = pinsMap.currentLight || 'dusk';
      const looks = {
        day: { sky: 1.6, sun: 1.4, sunColor: 0xffffff, cloud: 0xf4f6f9, cloudThickness: 1, smoke: 0xd5d9df },
        dawn: { sky: 1.3, sun: 1.2, sunColor: 0xffd6e0, cloud: 0xf3e2ea, cloudThickness: 0.95, smoke: 0xcfc6cc },
        dusk: { sky: 1.2, sun: 1.3, sunColor: 0xffc58f, cloud: 0xf2ddd0, cloudThickness: 0.95, smoke: 0xc9c2bd },
        night: { sky: 0.45, sun: 0.2, sunColor: 0x9fb4ff, cloud: 0x4b5368, cloudThickness: 0.6, smoke: 0x6b7180 }
      };
      const look = looks[light] || looks.dusk;
      sky.looks = looks;
      sky.lights.skyLight.intensity = look.sky;
      sky.lights.sun.intensity = look.sun;
      sky.lights.sun.color.setHex(look.sunColor);
      sky.look = look;
    }

    // ---------- birds ----------

    // there should always be a flock or two near where you're looking; far-away ones are let go
    function keepFlocksAround(looking) {
      sky.flocks = sky.flocks.filter(flock => {
        const away = Math.hypot(flock.homeEast - looking.middle.east, flock.homeNorth - looking.middle.north);
        if (away > FLOCK_FORGOTTEN_AFTER) {
          removeThing(flock.group);
          return false;
        }
        return true;
      });
      const spot = looking.birdSpot;
      const flockNearby = sky.flocks.some(flock =>
        Math.hypot(flock.homeEast - spot.east, flock.homeNorth - spot.north) < FLOCK_NEEDED_WITHIN);
      if (!flockNearby && sky.flocks.length < MOST_FLOCKS) {
        const howMany = 2;
        for (let number = 0; number < howMany; number += 1) {
          sky.flocks.push(makeFlock(spot.east + between(-250, 250), spot.north + between(-250, 250)));
        }
      }
    }

    // a flock: a few gulls flying together loosely, circling around their own home spot
    function makeFlock(homeEast, homeNorth) {
      const group = new THREE.Group();
      const birds = [];
      const howMany = Math.round(between(BIRDS_PER_FLOCK));
      for (let number = 0; number < howMany; number += 1) {
        const bird = makeBird();
        // loosely spread out behind and beside the leader
        const side = number % 2 === 0 ? 1 : -1;
        const row = Math.ceil(number / 2);
        bird.restingSpot = new THREE.Vector3(
          side * row * BIRD_WINGSPAN * between(1.2, 2) + between(-2, 2),
          -row * BIRD_WINGSPAN * between(1, 1.8) + between(-2, 2),
          between(-4, 4));
        bird.body.position.copy(bird.restingSpot);
        group.add(bird.body);
        birds.push(bird);
      }
      sky.world.add(group);
      return {
        group,
        birds,
        homeEast,
        homeNorth,
        circle: between(FLOCK_CIRCLE),
        east: homeEast + between(-100, 100),
        north: homeNorth + between(-100, 100),
        height: between(BIRD_HEIGHT),
        heading: between(0, Math.PI * 2),
        speed: between(BIRD_SPEED),
        turning: between(-0.12, 0.12),     // radians per second
        changeTurnIn: between(3, 8)
      };
    }

    /* one gull: a rounded body, a head with a yellow beak, a fanned tail, and two wings.
       Each wing has two parts that bend at the "wrist" (like a real wing), so the tips can fold
       on the way up. The bird is built one meter wide and then made bigger. */
    function makeBird() {
      const body = new THREE.Group();
      const torso = new THREE.Mesh(sharedLook.birdTorsoShape, sharedLook.birdBody);
      const head = new THREE.Mesh(sharedLook.birdHeadShape, sharedLook.birdBody);
      head.position.set(0, 0.19, 0.025);
      const beak = new THREE.Mesh(sharedLook.birdBeakShape, sharedLook.birdBeak);
      beak.position.set(0, 0.235, 0.022);
      const tail = new THREE.Mesh(sharedLook.birdTailShape, sharedLook.birdWing);
      body.add(torso, head, beak, tail);

      const wings = [];
      for (const side of [1, -1]) {
        // the right wing is a mirror copy of the left
        const sideHolder = new THREE.Group();
        sideHolder.scale.x = side;
        const shoulder = new THREE.Group();
        shoulder.position.set(-0.035, 0.03, 0.01);
        const innerWing = new THREE.Mesh(sharedLook.innerWingShape, sharedLook.birdWing);
        const wrist = new THREE.Group();
        wrist.position.set(-0.2, 0, 0);
        const outerWing = new THREE.Mesh(sharedLook.outerWingShape, sharedLook.birdWing);
        wrist.add(outerWing);
        shoulder.add(innerWing, wrist);
        sideHolder.add(shoulder);
        body.add(sideHolder);
        wings.push({ shoulder, wrist });
      }
      body.scale.setScalar(BIRD_WINGSPAN);
      return {
        body,
        wings,
        restingSpot: null,
        flapsPerSecond: between(FLAPS_PER_SECOND),
        flapPosition: Math.random(),        // where in the wingbeat it is (0 to 1)
        flapping: Math.random() < 0.5,
        switchIn: between(0.2, 3),          // seconds until it switches between flapping and gliding
        wobble: Math.random() * 10          // so each bird drifts around in the flock differently
      };
    }

    function moveFlock(flock, seconds, time) {
      // now and then the flock picks a new gentle curve
      flock.changeTurnIn -= seconds;
      if (flock.changeTurnIn <= 0) {
        flock.turning = between(-0.15, 0.15);
        flock.changeTurnIn = between(3, 8);
      }
      // too far from home: turn back toward it
      const towardHomeEast = flock.homeEast - flock.east;
      const towardHomeNorth = flock.homeNorth - flock.north;
      let turn = flock.turning;
      if (Math.hypot(towardHomeEast, towardHomeNorth) > flock.circle) {
        const towardHome = Math.atan2(towardHomeNorth, towardHomeEast);
        let difference = towardHome - flock.heading;
        difference = Math.atan2(Math.sin(difference), Math.cos(difference)); // the short way round
        const TURN_HOME_SPEED = 0.3; // radians per second
        turn = Math.sign(difference) * TURN_HOME_SPEED;
      }
      flock.heading += turn * seconds;
      flock.east += Math.cos(flock.heading) * flock.speed * seconds;
      flock.north += Math.sin(flock.heading) * flock.speed * seconds;
      const rise = Math.sin(time * 0.3 + flock.circle) * 6;
      flock.group.position.set(flock.east, flock.north, flock.height + rise);
      // birds face where they're going (they're built facing north) and lean into turns
      flock.group.rotation.set(0, -turn * 1.6, flock.heading - Math.PI / 2, 'ZXY');

      for (const bird of flock.birds) {
        moveBird(bird, seconds, time);
      }
    }

    /* a real wingbeat: a quick, strong downstroke, then a slower upstroke where the outer
       part of the wing folds in at the wrist. Gliding, the wings stay out with a slight lift. */
    function moveBird(bird, seconds, time) {
      bird.switchIn -= seconds;
      if (bird.switchIn <= 0) {
        bird.flapping = !bird.flapping;
        bird.switchIn = between(bird.flapping ? FLAPPING_SECONDS : GLIDING_SECONDS);
      }
      const DOWNSTROKE_PART = 0.42;   // the downstroke takes less of the wingbeat than the upstroke
      const WINGS_UP = 0.85;          // radians above level at the top of a wingbeat
      const WINGS_DOWN = -0.6;        // ...and below level at the bottom
      let shoulderAngle;
      let wristAngle;
      if (bird.flapping) {
        bird.flapPosition = (bird.flapPosition + seconds * bird.flapsPerSecond) % 1;
        if (bird.flapPosition < DOWNSTROKE_PART) {
          const along = bird.flapPosition / DOWNSTROKE_PART;
          const eased = (1 - Math.cos(along * Math.PI)) / 2;
          shoulderAngle = WINGS_UP + (WINGS_DOWN - WINGS_UP) * eased;
          wristAngle = 0.15 * Math.sin(along * Math.PI);           // tips stay out, trailing a little
        } else {
          const along = (bird.flapPosition - DOWNSTROKE_PART) / (1 - DOWNSTROKE_PART);
          const eased = (1 - Math.cos(along * Math.PI)) / 2;
          shoulderAngle = WINGS_DOWN + (WINGS_UP - WINGS_DOWN) * eased;
          wristAngle = -0.95 * Math.sin(along * Math.PI);          // tips fold down on the way up
        }
      } else {
        // gliding: wings held out, a slight upward bend, rocking gently
        shoulderAngle = 0.1 + Math.sin(time * 1.3 + bird.wobble) * 0.04;
        wristAngle = -0.06;
        bird.flapPosition = 0; // the next wingbeat starts with a downstroke from the top
      }
      for (const wing of bird.wings) {
        wing.shoulder.rotation.y = shoulderAngle;
        wing.wrist.rotation.y = wristAngle;
      }
      // each bird drifts a little around its place in the flock, and lifts a bit with each downstroke
      const lift = bird.flapping ? -shoulderAngle * 0.3 : 0;
      bird.body.position.set(
        bird.restingSpot.x + Math.sin(time * 0.4 + bird.wobble) * 1.5,
        bird.restingSpot.y + Math.sin(time * 0.3 + bird.wobble * 2) * 1.5,
        bird.restingSpot.z + Math.sin(time * 0.5 + bird.wobble * 3) * 1.2 + lift);
    }

    // ---------- clouds ----------

    /* a cloud: lots of faint, soft wisps layered together, so it looks like fog rather than a
       cartoon. Each wisp turns to face you. */
    function makeCloud(looking, anywhere) {
      const size = between(CLOUD_SIZE);
      const group = new THREE.Group();
      const puffs = slowComputer ? Math.round(PUFFS_PER_CLOUD / 2) : PUFFS_PER_CLOUD;
      const wisps = [];
      for (let number = 0; number < puffs; number += 1) {
        // a few different wisp pictures, so the cloud isn't made of copies
        const picture = sharedLook.wispPictures[number % sharedLook.wispPictures.length];
        const wispMaterial = new THREE.MeshBasicMaterial({
          map: picture,
          transparent: true,
          premultipliedAlpha: true,  // matches the wisp pictures (see paintWisp)
          depthWrite: false,
          side: THREE.DoubleSide,
          opacity: 0
        });
        const wisp = new THREE.Mesh(sharedLook.flatSquare, wispMaterial);
        const wispSize = size * between(0.5, 0.85);
        wisp.scale.set(wispSize, wispSize * between(0.4, 0.6), 1);
        // spread out wide, thicker in the middle, flatter at the bottom
        const along = between(-0.4, 0.4);
        const across = between(-0.3, 0.3);
        const thickness = (0.55 - Math.abs(along)) * 0.3 * size;
        wisp.position.set(along * size, across * size, between(0, thickness));
        wisp.userData.strength = between(0.35, 0.75); // some wisps thinner than others
        group.add(wisp);
        wisps.push(wisp);
      }
      sky.world.add(group);
      const cloud = { group, wisps, size };
      placeCloud(cloud, looking, anywhere);
      return cloud;
    }

    // somewhere around where you're looking, or (coming back after drifting away) in from upwind
    function placeCloud(cloud, looking, anywhere) {
      let east;
      let north;
      if (anywhere) {
        const direction = between(0, Math.PI * 2);
        const distance = Math.sqrt(Math.random()) * CLOUD_FIELD;
        east = looking.middle.east + Math.cos(direction) * distance;
        north = looking.middle.north + Math.sin(direction) * distance;
      } else {
        const upwind = WIND_DIRECTION + Math.PI + between(-0.9, 0.9);
        east = looking.middle.east + Math.cos(upwind) * CLOUD_FIELD;
        north = looking.middle.north + Math.sin(upwind) * CLOUD_FIELD;
      }
      cloud.group.position.set(east, north, between(CLOUD_BOTTOM));
    }

    function driftCloud(cloud, seconds, looking, eye) {
      const position = cloud.group.position;
      position.x += Math.cos(WIND_DIRECTION) * WIND_SPEED * seconds;
      position.y += Math.sin(WIND_DIRECTION) * WIND_SPEED * seconds;
      // far from where you look (it drifted away, or you moved the map): it comes back in upwind
      const away = Math.hypot(position.x - looking.middle.east, position.y - looking.middle.north);
      if (away > CLOUD_FIELD * 1.3) {
        placeCloud(cloud, looking, false);
      }
      // going into a cloud: it thins out around you, like flying through fog
      const distanceFromEye = position.distanceTo(eye);
      const thinning = smoothStep(cloud.size * 0.15, cloud.size * 0.9, distanceFromEye);
      for (const wisp of cloud.wisps) {
        wisp.lookAt(eye);
        // white on a nice day, turning gray (and a little thicker) when it's overcast or raining
        const gray = sky.look === sky.looks.night ? GRAY_CLOUD_NIGHT : GRAY_CLOUD_DAY;
        wisp.material.color.setHex(sky.look.cloud).lerp(new THREE.Color(gray), skyWeather.grayness);
        const thicker = 1 + skyWeather.grayness * GRAY_CLOUD_THICKER;
        wisp.material.opacity = wisp.userData.strength * sky.look.cloudThickness * thicker * thinning * fade * 0.38;
      }
    }

    // the real weather says how many clouds there should be: add some, or let some go
    function keepCloudsToTheWeather(looking) {
      if (skyWeather.clouds === null) {
        return; // weather not known here: today's own amount stays
      }
      let wantedCount = skyWeather.clouds;
      if (slowComputer) {
        wantedCount = Math.min(wantedCount, 6);
      }
      while (sky.clouds.length < wantedCount) {
        sky.clouds.push(makeCloud(looking, false)); // new ones drift in from upwind
      }
      while (sky.clouds.length > wantedCount) {
        removeThing(sky.clouds.pop().group);
      }
    }

    // ---------- airplanes ----------

    function movePlanes(seconds, time, looking, eye) {
      sky.nextPlaneIn -= seconds;
      const MOST_PLANES = 2;
      if (sky.nextPlaneIn <= 0 && sky.planes.length < MOST_PLANES) {
        sky.planes.push(makePlane(looking));
        sky.nextPlaneIn = between(SECONDS_BETWEEN_PLANES);
      }
      sky.planes = sky.planes.filter(plane => {
        plane.east += Math.cos(plane.heading) * PLANE_SPEED * seconds;
        plane.north += Math.sin(plane.heading) * PLANE_SPEED * seconds;
        plane.traveled += PLANE_SPEED * seconds;
        plane.group.position.set(plane.east, plane.north, plane.height);
        if (plane.traveled > PLANE_ROUTE_LENGTH) {
          removeThing(plane.group);
          return false;
        }
        // zoomed right up to it: it fades away, and comes back as you zoom out
        const distanceFromEye = plane.group.position.distanceTo(eye);
        const showing = smoothStep(PLANE_GONE_WITHIN, PLANE_FADES_WITHIN, distanceFromEye) * fade;
        plane.group.visible = showing > 0.02;
        for (const material of plane.materials) {
          material.opacity = showing;
        }
        // red on the left wing tip, green on the right and white at the tail flash together;
        // the red beacon on top blinks on its own
        const flashTime = (time + plane.blinkOffset) % 1.2;
        for (const light of plane.strobes) {
          light.visible = flashTime < 0.08 && showing > 0.5;
        }
        plane.beacon.visible = (time + plane.blinkOffset) % 1 < 0.5 && showing > 0.5;
        return true;
      });
    }

    // a plane's route: a straight line far above the city that passes near where you're looking
    function makePlane(looking) {
      const heading = between(0, Math.PI * 2);
      const passBy = between(PLANE_PASSES_WITHIN) * (Math.random() < 0.5 ? 1 : -1);
      // the closest point of the route, off to one side of where you're looking
      const closestEast = looking.middle.east + Math.cos(heading + Math.PI / 2) * passBy;
      const closestNorth = looking.middle.north + Math.sin(heading + Math.PI / 2) * passBy;
      const halfRoute = PLANE_ROUTE_LENGTH / 2;
      const plane = makePlaneShape();
      plane.heading = heading;
      plane.height = between(PLANE_HEIGHT);
      plane.east = closestEast - Math.cos(heading) * halfRoute;
      plane.north = closestNorth - Math.sin(heading) * halfRoute;
      plane.traveled = 0;
      plane.blinkOffset = Math.random();
      plane.group.rotation.z = heading - Math.PI / 2; // built facing north
      sky.world.add(plane.group);
      return plane;
    }

    /* an airliner: a rounded body with a pointed nose and tapered tail, swept-back wings,
       two engines under the wings, a tail fin and small tail wings, plus its lights */
    function makePlaneShape() {
      const length = PLANE_LENGTH;
      const group = new THREE.Group();
      const paint = new THREE.MeshLambertMaterial({ color: 0xf3f5f8, transparent: true, opacity: 0, side: THREE.DoubleSide });
      const grey = new THREE.MeshLambertMaterial({ color: 0xaeb5bf, transparent: true, opacity: 0 });
      const materials = [paint, grey];

      const body = new THREE.Mesh(sharedLook.planeBodyShape, paint);
      body.scale.setScalar(length);
      const wings = new THREE.Mesh(sharedLook.planeWingShape, paint);
      wings.scale.setScalar(length);
      const tailWings = new THREE.Mesh(sharedLook.planeWingShape, paint);
      tailWings.scale.set(length * 0.36, length * 0.36, length);
      tailWings.position.set(0, -length * 0.42, length * 0.01);
      const fin = new THREE.Mesh(sharedLook.planeFinShape, paint);
      fin.scale.setScalar(length);
      group.add(body, wings, tailWings, fin);

      for (const side of [-1, 1]) {
        const engine = new THREE.Mesh(sharedLook.planeEngineShape, grey);
        engine.scale.setScalar(length);
        engine.position.set(side * length * 0.17, length * 0.07, -length * 0.045);
        group.add(engine);
      }

      function light(color, east, north, up) {
        const ball = new THREE.Mesh(sharedLook.lightBall, new THREE.MeshBasicMaterial({ color }));
        ball.scale.setScalar(length);
        ball.position.set(east * length, north * length, up * length);
        group.add(ball);
        return ball;
      }
      const leftLight = light(0xff3347, -0.47, -0.08, 0);
      const rightLight = light(0x33ff88, 0.47, -0.08, 0);
      const tailStrobe = light(0xffffff, 0, -0.5, 0.02);
      const beacon = light(0xff2020, 0, 0, 0.055);

      return { group, materials, strobes: [leftLight, rightLight, tailStrobe], beacon };
    }

    // ---------- rooftop smoke ----------

    /* every few seconds, look at the buildings on screen. About one tall building in seven
       (always the same ones, so a building that smokes keeps smoking) gets a thin trail of smoke. */
    function lookForChimneys(seconds, looking) {
      sky.lookForChimneysIn -= seconds;
      if (sky.lookForChimneysIn > 0) return;
      sky.lookForChimneysIn = LOOK_FOR_CHIMNEYS_EVERY;

      // let go of smoking buildings that are far away now
      const FORGET_CHIMNEYS_AFTER = 2500; // meters
      for (const [key, chimney] of sky.chimneys) {
        const spot = toMeters(chimney.mapPoint);
        const away = Math.hypot(spot.east - looking.middle.east, spot.north - looking.middle.north);
        if (away > FORGET_CHIMNEYS_AFTER) {
          sky.chimneys.delete(key);
        }
      }
      let buildings = [];
      try {
        buildings = engine.queryRenderedFeatures({ target: { featuresetId: 'buildings', importId: 'basemap' } });
      } catch (err) {
        return; // this map style doesn't list its buildings
      }
      for (const building of buildings) {
        if (sky.chimneys.size >= MOST_CHIMNEYS) break;
        const height = building.properties && building.properties.height;
        if (!height || height < SMOKE_BUILDING_HEIGHT) continue;
        const middle = middleOfShape(building.geometry);
        if (!middle) continue;
        const key = `${middle[0].toFixed(4)},${middle[1].toFixed(4)}`;
        if (sky.chimneys.has(key)) continue;
        const smokes = Math.floor(numberFor(key) * ONE_IN_HOW_MANY_SMOKE) === 0;
        if (!smokes) continue;
        sky.chimneys.set(key, {
          mapPoint: mapboxgl.MercatorCoordinate.fromLngLat({ lng: middle[0], lat: middle[1] }, 0),
          height: height + 1,
          puffIn: 0
        });
      }
    }

    // the middle of a building's outline, as [lng, lat]
    function middleOfShape(geometry) {
      if (!geometry) return null;
      let outline = null;
      if (geometry.type === 'Polygon') {
        outline = geometry.coordinates[0];
      } else if (geometry.type === 'MultiPolygon') {
        outline = geometry.coordinates[0][0];
      }
      if (!outline || !outline.length) return null;
      let lng = 0;
      let lat = 0;
      for (const corner of outline) {
        lng += corner[0];
        lat += corner[1];
      }
      return [lng / outline.length, lat / outline.length];
    }

    // new puffs come out of each chimney; the puffs in the air rise, grow, drift and fade
    function moveSmoke(seconds, eye) {
      for (const chimney of sky.chimneys.values()) {
        chimney.puffIn -= seconds;
        if (chimney.puffIn > 0) continue;
        chimney.puffIn = SMOKE_PUFF_EVERY * between(0.7, 1.3);
        const spot = toMeters(chimney.mapPoint);
        const pictureNumber = Math.floor(Math.random() * sharedLook.wispPictures.length);
        const puff = new THREE.Mesh(sharedLook.flatSquare, new THREE.MeshBasicMaterial({
          map: sharedLook.wispPictures[pictureNumber],
          transparent: true,
          premultipliedAlpha: true,  // matches the wisp pictures (see paintWisp)
          depthWrite: false,
          side: THREE.DoubleSide,
          opacity: 0
        }));
        puff.position.set(spot.east + between(-1, 1), spot.north + between(-1, 1), chimney.height);
        puff.userData.age = 0;
        puff.userData.spin = between(-0.3, 0.3);
        sky.world.add(puff);
        sky.smoke.push(puff);
      }
      sky.smoke = sky.smoke.filter(puff => {
        puff.userData.age += seconds;
        const age = puff.userData.age;
        if (age > SMOKE_PUFF_LIFE) {
          removeThing(puff);
          return false;
        }
        const lifePart = age / SMOKE_PUFF_LIFE;
        // rises quickly at first and slows down, while the breeze carries it off more and more
        puff.position.z += SMOKE_RISE_SPEED * (1 - lifePart * 0.7) * seconds;
        puff.position.x += Math.cos(WIND_DIRECTION) * WIND_SPEED * lifePart * seconds;
        puff.position.y += Math.sin(WIND_DIRECTION) * WIND_SPEED * lifePart * seconds;
        const size = SMOKE_SIZE[0] + (SMOKE_SIZE[1] - SMOKE_SIZE[0]) * Math.sqrt(lifePart);
        puff.scale.set(size, size, 1);
        puff.lookAt(eye);
        puff.rotateZ(puff.userData.spin * age);
        // fades in quickly, then thins out as it spreads
        const strength = smoothStep(0, 0.12, lifePart) * (1 - smoothStep(0.3, 1, lifePart));
        puff.material.color.setHex(sky.look.smoke);
        puff.material.opacity = strength * 0.35 * fade;
        return true;
      });
    }
  }

  // ---------- shapes, colors and pictures every bird, cloud, plane and puff shares ----------
  const sharedLook = {};

  // called once three.js has downloaded
  function makeSharedShapes() {
    // in this sky, "up" is z (the map's own up), not y like three.js usually assumes
    THREE.Object3D.DEFAULT_UP.set(0, 0, 1);

    // ----- a gull, one meter wide, facing north (+y) -----
    sharedLook.birdBody = new THREE.MeshLambertMaterial({ color: 0xf5f6f8 });
    sharedLook.birdBeak = new THREE.MeshLambertMaterial({ color: 0xf2c14e });
    // the wings: light grey on top with black tips (each corner has its own colour)
    sharedLook.birdWing = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

    // the body: a rounded shape, fuller at the chest and tapering to the tail.
    // (A lathe spins an outline around the y line, which is the way the bird faces.)
    const bodyOutline = [
      [0, -0.2], [0.022, -0.16], [0.045, -0.07], [0.055, 0.02], [0.048, 0.1], [0.03, 0.16], [0, 0.19]
    ].map(([width, along]) => new THREE.Vector2(width, along));
    sharedLook.birdTorsoShape = new THREE.LatheGeometry(bodyOutline, 10);
    sharedLook.birdHeadShape = new THREE.SphereGeometry(0.036, 10, 8);
    sharedLook.birdBeakShape = new THREE.ConeGeometry(0.01, 0.05, 6); // a cone points along y: forward

    const WING_GREY = [0.74, 0.77, 0.81];
    const WING_LIGHT = [0.86, 0.88, 0.9];
    const TIP_BLACK = [0.13, 0.14, 0.16];
    // makes a flat shape from triangle corners, with a colour for each corner
    function flatShape(corners, colors) {
      const shape = new THREE.BufferGeometry();
      shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners.flat()), 3));
      shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors.flat()), 3));
      shape.computeVertexNormals();
      return shape;
    }
    // the tail: a short fan behind the body
    sharedLook.birdTailShape = flatShape(
      [[0, -0.15, 0], [-0.05, -0.27, 0], [0.05, -0.27, 0]],
      [WING_LIGHT, WING_LIGHT, WING_LIGHT]);
    // the inner wing, from the shoulder out to the wrist (pointing left, -x)
    sharedLook.innerWingShape = flatShape(
      [
        [0, 0.05, 0], [-0.2, 0.035, 0], [-0.2, -0.075, 0],
        [0, 0.05, 0], [-0.2, -0.075, 0], [0, -0.1, 0]
      ],
      [WING_LIGHT, WING_GREY, WING_GREY, WING_LIGHT, WING_GREY, WING_GREY]);
    // the outer wing, from the wrist out to a pointed, swept-back black tip
    sharedLook.outerWingShape = flatShape(
      [
        [0, 0.035, 0], [-0.21, -0.02, 0], [-0.3, -0.075, 0],
        [0, 0.035, 0], [-0.3, -0.075, 0], [-0.12, -0.095, 0],
        [0, 0.035, 0], [-0.12, -0.095, 0], [0, -0.075, 0]
      ],
      [WING_GREY, TIP_BLACK, TIP_BLACK, WING_GREY, TIP_BLACK, WING_GREY, WING_GREY, WING_GREY, WING_GREY]);

    // ----- an airliner, one meter long, facing north (+y) -----
    const fuselageOutline = [
      [0, -0.5], [0.018, -0.47], [0.04, -0.36], [0.05, -0.2], [0.05, 0.3], [0.045, 0.4], [0.03, 0.46], [0, 0.5]
    ].map(([width, along]) => new THREE.Vector2(width, along));
    sharedLook.planeBodyShape = new THREE.LatheGeometry(fuselageOutline, 14);
    // swept-back wings: wide where they meet the body, narrow at the tips (drawn flat, seen from above)
    const wingOutline = new THREE.Shape();
    wingOutline.moveTo(0, 0.12);
    wingOutline.lineTo(0.47, -0.08);
    wingOutline.lineTo(0.47, -0.12);
    wingOutline.lineTo(0, -0.06);
    wingOutline.lineTo(-0.47, -0.12);
    wingOutline.lineTo(-0.47, -0.08);
    wingOutline.closePath();
    sharedLook.planeWingShape = new THREE.ShapeGeometry(wingOutline);
    // the tail fin standing up at the back: drawn flat (back-to-front along x, up along y),
    // then turned so it stands upright along the plane's body
    const finOutline = new THREE.Shape();
    finOutline.moveTo(-0.32, 0);
    finOutline.lineTo(-0.5, 0.17);
    finOutline.lineTo(-0.44, 0.17);
    finOutline.lineTo(-0.48, 0);
    finOutline.closePath();
    const fin = new THREE.ShapeGeometry(finOutline);
    fin.rotateX(Math.PI / 2);   // stand it up: its "up" now points up (z)
    fin.rotateZ(Math.PI / 2);   // turn it to run along the body (y)
    sharedLook.planeFinShape = fin;
    sharedLook.planeEngineShape = new THREE.CylinderGeometry(0.025, 0.022, 0.12, 10); // lies along y already
    sharedLook.lightBall = new THREE.SphereGeometry(0.012, 6, 6);

    // ----- soft wisps for clouds and smoke -----
    sharedLook.flatSquare = new THREE.PlaneGeometry(1, 1);
    sharedLook.wispPictures = [];
    const WISP_PICTURES = 4;
    for (let picture = 0; picture < WISP_PICTURES; picture += 1) {
      sharedLook.wispPictures.push(paintWisp());
    }
  }

  /* paints one soft, uneven wisp: lots of faint round blobs piled up, brighter in the middle
     and fading to nothing at the edges, so clouds look like fog and not like cotton balls */
  function paintWisp() {
    const PIXELS = 128;
    const canvas = document.createElement('canvas');
    canvas.width = PIXELS;
    canvas.height = PIXELS;
    const pen = canvas.getContext('2d');
    const middle = PIXELS / 2;
    const BLOBS = 26;
    for (let blob = 0; blob < BLOBS; blob += 1) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.random() * middle * 0.5;
      const x = middle + Math.cos(angle) * distance;
      const y = middle + Math.sin(angle) * distance * 0.7;
      const radius = middle * (0.2 + Math.random() * 0.35);
      const glow = pen.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pen.fillStyle = glow;
      pen.fillRect(0, 0, PIXELS, PIXELS);
    }
    // fade the whole thing out toward the edges, so no wisp has a hard outline
    pen.globalCompositeOperation = 'destination-in';
    const edge = pen.createRadialGradient(middle, middle, middle * 0.3, middle, middle, middle);
    edge.addColorStop(0, 'rgba(0, 0, 0, 1)');
    edge.addColorStop(1, 'rgba(0, 0, 0, 0)');
    pen.fillStyle = edge;
    pen.fillRect(0, 0, PIXELS, PIXELS);
    const picture = new THREE.CanvasTexture(canvas);
    // blend the soft see-through edges smoothly (without this, faint edges show up as grainy specks)
    picture.premultiplyAlpha = true;
    return picture;
  }

  // the sky can be switched off in map-settings.js (skyLife: false), for a lighter map
  const settings = window.PINS_SETTINGS || {};
  if (settings.skyLife !== false) {
    waitForMap();
  }
})();
