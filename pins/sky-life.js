/* ---------- life in the sky over the 3D buildings ----------
   Zoom in close and tilt the map way back (two fingers pushed up) so you're looking across the
   buildings, and the sky comes alive: little flocks of birds glide and flap between the buildings,
   soft clouds drift over the rooftops, and now and then an airplane crosses high up.

   They're real 3D objects placed on the map (not stickers on the screen): they sit at real places
   and heights, move when the map moves, get smaller with distance, and go behind buildings.

   How it works: Mapbox lets a page draw its own 3D things into the map ("custom layer").
   The 3D shapes are made with three.js, a common 3D drawing library. It's only downloaded the
   first time the sky is needed, so normal map use stays quick.
   Everything here is measured in meters: x points east, y points north, z points up. */
(() => {
  // ---------- when the sky shows ----------
  const ZOOM_NEEDED = 15.5;    // app zoom: close enough to see the buildings stand up
  const PITCH_NEEDED = 58;     // degrees of tilt: looking across the buildings, not down on them
  const THREE_URL = 'https://unpkg.com/three@0.160.0/build/three.module.min.js';
  const LAYER_ID = 'pins-sky-life';

  // ---------- birds ----------
  const FLOCKS = 3;
  const BIRDS_PER_FLOCK = [4, 7];          // smallest and largest flock
  const BIRD_WINGSPAN = 8;                 // meters (bigger than a real bird, so they can be seen)
  const BIRD_DISTANCE = [200, 480];        // meters in front of you that a flock crosses
  const BIRD_LOWEST = 45;                  // meters above the ground: just over most rooftops
  const BIRD_HIGHEST = 200;
  const BIRD_SPEED = [11, 16];             // meters per second
  const FLAP_SECONDS = [1.2, 2.4];         // how long a flock flaps before it glides
  const GLIDE_SECONDS = [1.5, 3.5];        // how long it glides before flapping again

  // ---------- clouds ----------
  const CLOUDS = 9;
  const CLOUD_SIZE = [140, 280];           // meters across
  const CLOUD_DISTANCE = [900, 2300];      // meters in front of you: over the skyline
  const CLOUD_LOWEST = 180;                // meters above the ground: never down among the buildings
  const WIND_SPEED = 5;                    // meters per second, all clouds drift the same way
  const WIND_DIRECTION = 0.6;              // radians from east (a little north of east)

  // ---------- airplanes ----------
  const PLANE_DISTANCE = 2200;             // meters in front of you that a plane crosses
  const PLANE_SPEED = 70;                  // meters per second
  const PLANE_LENGTH = 38;                 // meters nose to tail
  const SECONDS_BETWEEN_PLANES = [25, 60];

  // everything is placed where you're looking, so it's actually seen
  const MOVE_ANCHOR_AFTER = 1200;          // meters: if you drag the map this far, everything follows

  const FADE_SECONDS = 1.2;                // the sky fades in and out instead of popping

  let THREE = null;            // the 3D library, once downloaded
  let loading = null;          // the download in progress
  let layerAdded = false;
  let wanted = false;          // whether the map is zoomed and tilted enough right now
  let fade = 0;                // 0 = invisible, 1 = fully showing

  // a random number between two values: between([2, 5]) or between(2, 5)
  function between(low, high) {
    if (Array.isArray(low)) {
      [low, high] = low;
    }
    return low + Math.random() * (high - low);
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

  function watch(pinsMap) {
    const engine = pinsMap.gl;

    function check() {
      const appZoom = pinsMap.getZoom();
      const pitch = engine.getPitch();
      const prefersStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      wanted = appZoom >= ZOOM_NEEDED && pitch >= PITCH_NEEDED && !prefersStill;
      if (wanted && !layerAdded) {
        start(engine);
      }
    }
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
        makeSharedShapes(); // the bird, cloud and plane shapes everything shares
      });
    }
    return loading;
  }

  async function start(engine) {
    layerAdded = true; // set now, so checks while downloading don't start it twice
    try {
      await loadThree();
    } catch (err) {
      console.warn('Sky life could not load the 3D library', err);
      return;
    }
    if (!engine.getLayer(LAYER_ID)) {
      engine.addLayer(makeSkyLayer(engine));
    }
  }

  // ---------- the custom map layer that draws the sky ----------
  function makeSkyLayer(engine) {
    let renderer = null;
    let scene = null;
    let camera = null;
    let world = null;          // everything in the sky hangs off this, placed at the anchor
    let anchor = null;         // the map spot (in Mapbox's own units) that is "0, 0, 0" for the sky
    let metersToMap = 1;       // how big one meter is in Mapbox's units at the anchor
    let lastTime = 0;
    let flocks = [];
    let clouds = [];
    let plane = null;
    let nextPlaneIn = between(SECONDS_BETWEEN_PLANES) / 3;
    let lights = null;

    // the anchor is the middle of the map. If you drag far away, it moves and the sky follows.
    function setAnchor() {
      const middle = engine.getCenter();
      const newAnchor = mapboxgl.MercatorCoordinate.fromLngLat(middle, 0);
      const newScale = newAnchor.meterInMercatorCoordinateUnits();
      if (anchor) {
        // shift everything so it stays at the same real place
        const eastShift = (newAnchor.x - anchor.x) / newScale;
        const northShift = -(newAnchor.y - anchor.y) / newScale;
        for (const thing of world.children) {
          thing.position.x -= eastShift;
          thing.position.y -= northShift;
        }
      }
      anchor = newAnchor;
      metersToMap = newScale;
    }

    // how far (in meters) the middle of the map is from the anchor right now
    function middleFromAnchor() {
      const middle = mapboxgl.MercatorCoordinate.fromLngLat(engine.getCenter(), 0);
      return {
        east: (middle.x - anchor.x) / metersToMap,
        north: -(middle.y - anchor.y) / metersToMap
      };
    }

    /* where you're looking from and which way, in meters from the anchor.
       Everything is placed in front of you: tilted way back, you look across the city from
       a few hundred meters up and back, so things placed around the middle of the map
       would mostly be off to the sides or far away. */
    function view() {
      const eye = engine.getFreeCameraOptions().position;
      const bearing = engine.getBearing() * Math.PI / 180;
      return {
        east: (eye.x - anchor.x) / metersToMap,
        north: -(eye.y - anchor.y) / metersToMap,
        height: eye.z / metersToMap,
        // straight ahead (along the ground), and to your right
        aheadEast: Math.sin(bearing),
        aheadNorth: Math.cos(bearing),
        rightEast: Math.cos(bearing),
        rightNorth: -Math.sin(bearing)
      };
    }

    // a spot so far ahead of you and so far to the right (negative: to the left)
    function spotInView(looking, ahead, right) {
      return {
        east: looking.east + looking.aheadEast * ahead + looking.rightEast * right,
        north: looking.north + looking.aheadNorth * ahead + looking.rightNorth * right
      };
    }

    // how far ahead of you and to the right a spot is
    function whereInView(looking, east, north) {
      const fromEyeEast = east - looking.east;
      const fromEyeNorth = north - looking.north;
      return {
        ahead: fromEyeEast * looking.aheadEast + fromEyeNorth * looking.aheadNorth,
        right: fromEyeEast * looking.rightEast + fromEyeNorth * looking.rightNorth
      };
    }

    return {
      id: LAYER_ID,
      type: 'custom',
      renderingMode: '3d', // shares the map's depth, so buildings hide birds flying behind them

      onAdd(map, gl) {
        renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
        renderer.autoClear = false;
        scene = new THREE.Scene();
        camera = new THREE.Camera();
        world = new THREE.Group();
        scene.add(world);

        // soft light from the sky, plus sunlight from one side so the shapes look round
        const skyLight = new THREE.HemisphereLight(0xffffff, 0x445066, 1.6);
        skyLight.position.set(0, 0, 1);
        const sun = new THREE.DirectionalLight(0xffffff, 1.4);
        sun.position.set(0.5, -0.6, 1);
        scene.add(skyLight, sun);
        lights = { skyLight, sun };

        setAnchor();
        // slower computers (the app's light mode) get fewer birds and clouds, so the map stays smooth
        const slowComputer = document.documentElement.classList.contains('light-map');
        const howManyFlocks = slowComputer ? 2 : FLOCKS;
        const howManyClouds = slowComputer ? 5 : CLOUDS;
        for (let number = 0; number < howManyFlocks; number += 1) {
          flocks.push(makeFlock(true, view()));
        }
        for (let number = 0; number < howManyClouds; number += 1) {
          clouds.push(makeCloud(view(), true));
        }
        lastTime = performance.now();
      },

      onRemove() {
        flocks = [];
        clouds = [];
        plane = null;
        if (renderer) {
          renderer.dispose();
        }
      },

      render(gl, matrix) {
        const now = performance.now();
        const seconds = Math.min(0.1, (now - lastTime) / 1000); // never jump more than a tenth of a second
        lastTime = now;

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

        // dragged far from the anchor: move it, so everything stays near you
        const middle = middleFromAnchor();
        if (Math.hypot(middle.east, middle.north) > MOVE_ANCHOR_AFTER) {
          setAnchor();
        }
        const looking = view();

        matchTheLight();
        flocks.forEach((flock, index) => {
          moveFlock(flock, seconds, now / 1000);
          // a flock that flew out of sight is replaced by a new one coming in from the side
          const spot = whereInView(looking, flock.east, flock.north);
          const outOfSight = spot.ahead < 60 || spot.ahead > 1000 || Math.abs(spot.right) > spot.ahead * 0.85;
          if (outOfSight) {
            removeThing(flock.group);
            flocks[index] = makeFlock(false, looking);
          }
        });
        // clouds stand up and turn to face you as the map turns
        const facingYou = -engine.getBearing() * Math.PI / 180;
        for (const cloud of clouds) {
          cloud.group.rotation.z = facingYou;
        }
        for (const cloud of clouds) {
          driftCloud(cloud, seconds, looking);
        }
        movePlane(seconds, looking, now / 1000);

        // Mapbox's camera, moved to the anchor and turned into meters (y flipped so north is up)
        const mapCamera = new THREE.Matrix4().fromArray(matrix);
        const toMeters = new THREE.Matrix4()
          .makeTranslation(anchor.x, anchor.y, anchor.z)
          .scale(new THREE.Vector3(metersToMap, -metersToMap, metersToMap));
        camera.projectionMatrix = mapCamera.multiply(toMeters);
        renderer.resetState();
        renderer.render(scene, camera);
        engine.triggerRepaint(); // keep drawing, so things keep moving
      }
    };

    function removeThing(thing) {
      world.remove(thing);
      thing.traverse(part => {
        if (part.geometry) {
          part.geometry.dispose();
        }
      });
    }

    // night makes everything dimmer and bluer, the sunset look makes it warmer
    function matchTheLight() {
      const light = window.document.getElementById('map').pinsMap.currentLight || 'dusk';
      const looks = {
        day: { sky: 1.6, sun: 1.4, sunColor: 0xffffff, cloud: 0xffffff, cloudSeeThrough: 0.6 },
        dawn: { sky: 1.3, sun: 1.2, sunColor: 0xffd6e0, cloud: 0xffe4ec, cloudSeeThrough: 0.55 },
        dusk: { sky: 1.2, sun: 1.3, sunColor: 0xffc58f, cloud: 0xffe6d2, cloudSeeThrough: 0.55 },
        night: { sky: 0.5, sun: 0.25, sunColor: 0x9fb4ff, cloud: 0x5d6680, cloudSeeThrough: 0.35 }
      };
      const look = looks[light] || looks.dusk;
      lights.skyLight.intensity = look.sky;
      lights.sun.intensity = look.sun;
      lights.sun.color.setHex(look.sunColor);
      for (const cloud of clouds) {
        cloud.material.color.setHex(look.cloud);
        cloud.material.opacity = look.cloudSeeThrough * fade;
      }
      birdMaterial.opacity = fade;
      planeBodyMaterial.opacity = fade;
    }

    // ---------- birds ----------

    // a flock: a few birds flying together in a loose V
    // a flock: a few birds flying together in a loose V, crossing in front of you.
    // The first flocks start anywhere along their way; later ones fly in from the side.
    function makeFlock(anywhere, looking) {
      const ahead = between(BIRD_DISTANCE);
      const goingRight = Math.random() < 0.5 ? 1 : -1;
      const sideways = anywhere ? between(-0.45, 0.45) * ahead : -goingRight * 0.65 * ahead;
      const start = spotInView(looking, ahead, sideways);
      const east = start.east;
      const north = start.north;
      // fly across the view, angled a little toward you or away from you
      const crossEast = looking.rightEast * goingRight;
      const crossNorth = looking.rightNorth * goingRight;
      const heading = Math.atan2(crossNorth, crossEast) + between(-0.4, 0.4);
      // a bit below where you're looking from, above the rooftops
      const height = Math.min(BIRD_HIGHEST, Math.max(BIRD_LOWEST, looking.height * between(0.4, 0.75)));
      const group = new THREE.Group();
      const birds = [];
      const howMany = Math.round(between(BIRDS_PER_FLOCK));
      for (let number = 0; number < howMany; number += 1) {
        const bird = makeBird();
        // the V: each bird a little behind and to one side of the one before
        const side = number % 2 === 0 ? 1 : -1;
        const row = Math.ceil(number / 2);
        bird.body.position.set(side * row * BIRD_WINGSPAN * 1.3 + between(-1, 1),
          -row * BIRD_WINGSPAN * 1.2 + between(-1, 1),
          between(-2, 2));
        bird.flapOffset = between(0, 0.5);
        group.add(bird.body);
        birds.push(bird);
      }
      world.add(group);
      return {
        group,
        birds,
        east,
        north,
        height,
        heading,
        speed: between(BIRD_SPEED),
        turnSpeed: between(-0.08, 0.08),       // radians per second: a gentle curve
        flapping: true,
        changeAt: between(FLAP_SECONDS)        // seconds until it switches between flapping and gliding
      };
    }

    // one bird: a small body and two wings that flap
    function makeBird() {
      const body = new THREE.Group();
      const torso = new THREE.Mesh(birdBodyShape, birdMaterial);
      torso.scale.set(0.22, 0.8, 0.2);
      body.add(torso);
      const leftWing = new THREE.Mesh(wingShape, birdMaterial);
      const rightWing = new THREE.Mesh(wingShape, birdMaterial);
      rightWing.scale.x = -1; // a mirror copy of the left wing
      body.add(leftWing, rightWing);
      return { body, leftWing, rightWing, flapOffset: 0 };
    }

    function moveFlock(flock, seconds, time) {
      flock.heading += flock.turnSpeed * seconds;
      flock.east += Math.cos(flock.heading) * flock.speed * seconds;
      flock.north += Math.sin(flock.heading) * flock.speed * seconds;
      // a slow rise and fall as it flies
      const bob = Math.sin(time * 0.5 + flock.speed) * 3;
      flock.group.position.set(flock.east, flock.north, flock.height + bob);
      // birds face where they're going (they're built facing north)
      flock.group.rotation.z = flock.heading - Math.PI / 2;
      // tilt into the curve a little, like real birds
      flock.group.rotation.y = -flock.turnSpeed * 3;

      flock.changeAt -= seconds;
      if (flock.changeAt <= 0) {
        flock.flapping = !flock.flapping;
        flock.changeAt = between(flock.flapping ? FLAP_SECONDS : GLIDE_SECONDS);
      }
      for (const bird of flock.birds) {
        let wingAngle;
        if (flock.flapping) {
          const FLAPS_PER_SECOND = 3.2;
          wingAngle = Math.sin((time + bird.flapOffset) * FLAPS_PER_SECOND * Math.PI * 2) * 0.75;
        } else {
          wingAngle = 0.12; // gliding: wings held out, just a little raised
        }
        bird.leftWing.rotation.y = -wingAngle;
        bird.rightWing.rotation.y = wingAngle;
      }
    }

    // ---------- clouds ----------

    // a cloud: a cluster of soft, round puffs that always face you, out over the skyline
    function makeCloud(looking, anywhere) {
      const size = between(CLOUD_SIZE);
      const group = new THREE.Group();
      const material = new THREE.MeshBasicMaterial({
        map: puffPicture,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        opacity: 0
      });
      // each puff is a soft round picture, stood up on its end (the whole cloud turns to face you)
      const PUFFS = 14;
      for (let number = 0; number < PUFFS; number += 1) {
        const puffSize = size * between(0.25, 0.5);
        const puff = new THREE.Mesh(puffShape, material);
        puff.rotation.x = Math.PI / 2;  // stand it up
        puff.scale.set(puffSize, puffSize * 0.6, 1);
        // the middle of the cloud is taller, the ends are lower and thinner
        const along = between(-0.5, 0.5);
        const puffHeight = (0.5 - Math.abs(along)) * 0.25 * size;
        puff.position.set(along * size, between(-0.05, 0.05) * size, between(0, puffHeight));
        group.add(puff);
      }
      world.add(group);
      const cloud = { group, material };
      placeCloud(cloud, looking, anywhere);
      return cloud;
    }

    // puts a cloud somewhere ahead of you: anywhere across the view, or (when it's coming back
    // after drifting away) in from the side the wind blows from
    function placeCloud(cloud, looking, anywhere) {
      const ahead = between(CLOUD_DISTANCE);
      const windGoesRight = Math.cos(WIND_DIRECTION) * looking.rightEast + Math.sin(WIND_DIRECTION) * looking.rightNorth > 0;
      const comingFrom = windGoesRight ? -1 : 1;
      const sideways = anywhere ? between(-0.7, 0.7) * ahead : comingFrom * 0.75 * ahead;
      const spot = spotInView(looking, ahead, sideways);
      // about level with where you're looking from, so it floats across the tops of the buildings
      const height = Math.max(CLOUD_LOWEST, looking.height + between(-60, 80));
      cloud.group.position.set(spot.east, spot.north, height);
    }

    function driftCloud(cloud, seconds, looking) {
      const position = cloud.group.position;
      position.x += Math.cos(WIND_DIRECTION) * WIND_SPEED * seconds;
      position.y += Math.sin(WIND_DIRECTION) * WIND_SPEED * seconds;
      // a cloud that drifted (or was dragged) out of view comes back in from the side
      const spot = whereInView(looking, position.x, position.y);
      const outOfView = spot.ahead < CLOUD_DISTANCE[0] * 0.5 || spot.ahead > CLOUD_DISTANCE[1] * 1.3 ||
        Math.abs(spot.right) > spot.ahead * 0.9;
      if (outOfView) {
        placeCloud(cloud, looking, false);
      }
    }

    // ---------- airplanes ----------

    function movePlane(seconds, looking, time) {
      if (!plane) {
        nextPlaneIn -= seconds;
        if (nextPlaneIn <= 0) {
          plane = makePlane(looking);
        }
        return;
      }
      plane.east += Math.cos(plane.heading) * PLANE_SPEED * seconds;
      plane.north += Math.sin(plane.heading) * PLANE_SPEED * seconds;
      plane.group.position.set(plane.east, plane.north, plane.height);
      // the red light on the left wing tip and green on the right blink once a second
      const blinkOn = (time % 1) < 0.12;
      plane.blinkers.forEach(light => {
        light.visible = blinkOn && fade > 0.5;
      });
      const traveled = Math.hypot(plane.east - plane.startEast, plane.north - plane.startNorth);
      if (traveled > PLANE_DISTANCE * 2.4) {
        removeThing(plane.group);
        plane = null;
        nextPlaneIn = between(SECONDS_BETWEEN_PLANES);
      }
    }

    // a simple airliner: a body, wings, a tail, and blinking lights on the wing tips
    // crosses far ahead of you, a little above where you're looking from, so it's in the sky over the city
    function makePlane(looking) {
      const goingRight = Math.random() < 0.5 ? 1 : -1;
      const ahead = PLANE_DISTANCE * between(0.85, 1.15);
      const start = spotInView(looking, ahead, -goingRight * ahead * 1.1);
      const startEast = start.east;
      const startNorth = start.north;
      const heading = Math.atan2(looking.rightNorth * goingRight, looking.rightEast * goingRight) + between(-0.3, 0.3);
      const height = looking.height + between(40, 120);
      const group = new THREE.Group();
      const length = PLANE_LENGTH;

      const body = new THREE.Mesh(new THREE.CylinderGeometry(length * 0.06, length * 0.05, length, 10), planeBodyMaterial);
      group.add(body); // a cylinder lies along y, which is the way the plane faces
      const wings = new THREE.Mesh(new THREE.BoxGeometry(length * 0.95, length * 0.14, length * 0.02), planeBodyMaterial);
      wings.position.y = length * 0.05;
      group.add(wings);
      const tailWings = new THREE.Mesh(new THREE.BoxGeometry(length * 0.35, length * 0.08, length * 0.02), planeBodyMaterial);
      tailWings.position.y = -length * 0.44;
      group.add(tailWings);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(length * 0.02, length * 0.12, length * 0.16), planeBodyMaterial);
      fin.position.set(0, -length * 0.44, length * 0.09);
      group.add(fin);

      const lightBall = new THREE.SphereGeometry(length * 0.035, 8, 8);
      const redLight = new THREE.Mesh(lightBall, new THREE.MeshBasicMaterial({ color: 0xff3347 }));
      redLight.position.set(-length * 0.48, length * 0.05, 0);
      const greenLight = new THREE.Mesh(lightBall, new THREE.MeshBasicMaterial({ color: 0x33ff88 }));
      greenLight.position.set(length * 0.48, length * 0.05, 0);
      group.add(redLight, greenLight);

      group.rotation.z = heading - Math.PI / 2;
      world.add(group);
      return { group, heading, height, east: startEast, north: startNorth, startEast, startNorth, blinkers: [redLight, greenLight] };
    }
  }

  // ---------- shapes and colors shared by every bird, cloud and plane (made once the library loads) ----------
  let birdMaterial = null;
  let birdBodyShape = null;
  let wingShape = null;
  let puffPicture = null;
  let puffShape = null;
  let planeBodyMaterial = null;

  // called once three.js has downloaded
  function makeSharedShapes() {
    // light grey and white, like the seagulls around Norfolk, so they show up against dark buildings
    birdMaterial = new THREE.MeshLambertMaterial({ color: 0xe9ecf1, emissive: 0x3a3f48, side: THREE.DoubleSide, transparent: true, opacity: 0 });
    birdBodyShape = new THREE.SphereGeometry(1, 8, 6);

    // a wing: a swept-back triangle from the body out to the tip (the left one; the right is a mirror copy)
    const halfSpan = BIRD_WINGSPAN / 2;
    const wingCorners = new Float32Array([
      0, 0.45, 0,                 // front, at the body
      0, -0.35, 0,                // back, at the body
      -halfSpan, -0.55, 0         // the tip, swept back a little
    ]);
    wingShape = new THREE.BufferGeometry();
    wingShape.setAttribute('position', new THREE.BufferAttribute(wingCorners, 3));
    wingShape.computeVertexNormals();

    planeBodyMaterial = new THREE.MeshLambertMaterial({ color: 0xf2f4f7, transparent: true, opacity: 0 });

    // a cloud puff: a soft white circle that fades out to clear at its edge, drawn once on a small canvas
    const PUFF_PIXELS = 128;
    const canvas = document.createElement('canvas');
    canvas.width = PUFF_PIXELS;
    canvas.height = PUFF_PIXELS;
    const pen = canvas.getContext('2d');
    const middle = PUFF_PIXELS / 2;
    const glow = pen.createRadialGradient(middle, middle, 0, middle, middle, middle);
    glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
    glow.addColorStop(0.3, 'rgba(255, 255, 255, 0.75)');
    glow.addColorStop(0.65, 'rgba(255, 255, 255, 0.25)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, PUFF_PIXELS, PUFF_PIXELS);
    puffPicture = new THREE.CanvasTexture(canvas);
    puffShape = new THREE.PlaneGeometry(1, 1);
  }

  waitForMap();
})();
