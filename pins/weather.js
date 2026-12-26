/* weather.js: the weather where you are, small in the top right corner of the screen.
   A little filled-in white icon (sunny, cloudy, raining...) and the temperature: °F in the United States,
   °C everywhere else.

   Where: the city you're zoomed into (one with a city pin), or else your home spot
   (where you made your account, see S.me.home in app.js).
   When: every time the app opens, again whenever you come back to it after a while,
   and every half hour while it stays open.

   The weather comes from Open-Meteo (open-meteo.com), which is free, needs no key,
   and lets a web page read it. If it can't be reached, the corner just stays empty. */
(() => {
  const UPDATE_EVERY_MINUTES = 30;
  const CHECK_FOR_ACCOUNT_EVERY_MS = 60 * 1000;  // someone may sign up while the app is open
  const FIRST_LOOK_AFTER_MS = 1500;              // let the app open first
  const CITY_WEATHER_FROM_ZOOM = 8;              // app zoom: zoomed in this close to a city, it shows that city's weather
  const CITY_REACH_KM = 60;                      // ...if the middle of the map is within this many kilometers of it

  // rough boxes around the United States (the main states, Alaska and Hawaii): °F inside them
  const UNITED_STATES_BOXES = [
    { south: 24.4, north: 49.4, west: -125.0, east: -66.9 },
    { south: 51.2, north: 71.5, west: -179.9, east: -129.9 },
    { south: 18.9, north: 22.3, west: -160.3, east: -154.7 }
  ];

  /* The little white icons: filled-in shapes, in the text color (white).
     Rain, snow and lightning are lines under a filled cloud. */
  const CLOUD_UP_HIGH = '<path fill="currentColor" d="M7 15h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 6.6 4.2 4.2 0 0 0 7 15z"/>';
  const SUN = '<circle fill="currentColor" cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  const MOON = '<path fill="currentColor" d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>';
  const CLOUD = '<path fill="currentColor" d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.6 4.2 4.2 0 0 0 7 18z"/>';
  const SUN_BEHIND_CLOUD = '<circle fill="currentColor" cx="8.5" cy="8" r="3.6"/><path d="M8.5 1.8v1M2.3 8h1M4.1 3.6l.7.7M12.9 3.6l-.7.7"/>' +
    '<path fill="currentColor" stroke="none" d="M8 20h9a3.5 3.5 0 0 0 .5-7 5 5 0 0 0-9.4-1.2A4 4 0 0 0 8 20z"/>';
  const MOON_BEHIND_CLOUD = '<path fill="currentColor" d="M11 8.5A4 4 0 0 1 6.3 3 5 5 0 0 0 4.5 11"/>' +
    '<path fill="currentColor" stroke="none" d="M8 20h9a3.5 3.5 0 0 0 .5-7 5 5 0 0 0-9.4-1.2A4 4 0 0 0 8 20z"/>';
  const FOG = '<path d="M4 9h16M3 13h18M5 17h14" stroke-width="2.4"/>';
  const DRIZZLE = CLOUD_UP_HIGH + '<path d="M9 18.5v1M15 18.5v1M12 20.5v1"/>';
  const RAIN = CLOUD_UP_HIGH + '<path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/>';
  const SNOW = CLOUD_UP_HIGH + '<path d="M8 19h.01M12 21h.01M16 19h.01M10 22h.01M14 22h.01" stroke-width="2.6"/>';
  const STORM = CLOUD_UP_HIGH + '<path fill="currentColor" stroke="none" d="M13 15.5l-3.5 4.2h2.6l-1.6 3.3 4.4-5h-2.7l1.4-2.5z"/>';
  const THERMOMETER = '<path fill="currentColor" d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0z"/>';

  /* What the sky is doing, from the weather code (the World Meteorological Organization's
     numbers that Open-Meteo uses): a word, and its icon for day or night. */
  function skyFor(code, isDay) {
    if (code === 0) {
      return { words: 'Clear', icon: isDay ? SUN : MOON };
    }
    if (code === 1 || code === 2) {
      return { words: 'Partly cloudy', icon: isDay ? SUN_BEHIND_CLOUD : MOON_BEHIND_CLOUD };
    }
    if (code === 3) {
      return { words: 'Cloudy', icon: CLOUD };
    }
    if (code === 45 || code === 48) {
      return { words: 'Foggy', icon: FOG };
    }
    if (code >= 51 && code <= 57) {
      return { words: 'Drizzle', icon: DRIZZLE };
    }
    if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
      return { words: 'Rain', icon: RAIN };
    }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
      return { words: 'Snow', icon: SNOW };
    }
    if (code >= 95) {
      return { words: 'Thunderstorms', icon: STORM };
    }
    return { words: 'Weather', icon: THERMOMETER };
  }

  // an icon's drawing inside its little white svg
  function iconSvg(drawing) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
      'stroke-linecap="round" stroke-linejoin="round">' + drawing + '</svg>';
  }

  function isInTheUnitedStates(lat, lng) {
    return UNITED_STATES_BOXES.some(box =>
      lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east);
  }

  /* Where to show the weather for, as [lat, lng], or null when nobody is signed in:
     your home spot (where you made your account), or else your city (from your ZIP code,
     for accounts made before home spots were saved). */
  function homeSpot() {
    let me = null;
    try {
      const saved = JSON.parse(localStorage.getItem('pins.v1'));
      me = saved && saved.me;
    } catch (problem) {
      // nothing saved yet
    }
    if (!me) {
      return null;
    }
    if (Array.isArray(me.home) && me.home.length === 2) {
      return me.home;
    }
    const cityNews = window.PinsCityNews;
    const mine = cityNews ? cityNews.myCity(me) : null;
    if (mine) {
      return [mine.city.lat, mine.city.lng];
    }
    return null;
  }

  let corner = null;       // the little weather box
  let lastUpdated = 0;     // when the weather was last loaded

  function makeCorner() {
    corner = document.createElement('div');
    corner.className = 'weather-corner';
    corner.hidden = true;
    corner.setAttribute('role', 'status');
    corner.innerHTML = '<span class="wc-icon" aria-hidden="true"></span><span class="wc-temp"></span>';
    document.body.appendChild(corner);
  }

  /* The city you're zoomed into, as [lat, lng], or null when you're not looking at one.
     (A city pin's city: see closestCity in city-news.js.) */
  function cityYoureLookingAt() {
    const mapElement = document.getElementById('map');
    const pinsMap = mapElement && mapElement.pinsMap;
    const cityNews = window.PinsCityNews;
    if (!pinsMap || !cityNews || !cityNews.closestCity) {
      return null;
    }
    if (pinsMap.getZoom() < CITY_WEATHER_FROM_ZOOM) {
      return null;
    }
    const middle = pinsMap.gl.getCenter();
    const closest = cityNews.closestCity(middle.lat, middle.lng);
    if (!closest || closest.kilometers > CITY_REACH_KM) {
      return null;
    }
    return [closest.city.lat, closest.city.lng];
  }

  let showingFor = '';     // which spot the weather showing is for ("lat,lng")

  async function updateWeather() {
    const home = homeSpot();
    if (!home) {
      corner.hidden = true; // nobody signed up yet: nothing to show
      return;
    }
    // zoomed into a city: that city's weather. Otherwise: yours, at home.
    const [lat, lng] = cityYoureLookingAt() || home;
    const spotKey = lat.toFixed(2) + ',' + lng.toFixed(2);
    const useFahrenheit = isInTheUnitedStates(lat, lng);
    const address = 'https://api.open-meteo.com/v1/forecast' +
      '?latitude=' + lat.toFixed(3) +
      '&longitude=' + lng.toFixed(3) +
      '&current=temperature_2m,weather_code,is_day' +
      '&temperature_unit=' + (useFahrenheit ? 'fahrenheit' : 'celsius');
    try {
      const response = await fetch(address);
      if (!response.ok) {
        return;
      }
      const answer = await response.json();
      const now = answer.current;
      if (!now) {
        return;
      }
      const degrees = Math.round(now.temperature_2m);
      const unit = useFahrenheit ? '°F' : '°C';
      const sky = skyFor(now.weather_code, now.is_day === 1);
      corner.querySelector('.wc-icon').innerHTML = iconSvg(sky.icon);
      corner.querySelector('.wc-temp').textContent = degrees + unit;
      corner.setAttribute('aria-label', `Weather: ${sky.words}, ${degrees}${unit}`);
      corner.title = `${sky.words}, ${degrees}${unit}`;
      corner.hidden = false;
      lastUpdated = Date.now();
      showingFor = spotKey;
      // tell the rain, snow and clouds (weather-effects.js and sky-life.js)
      lastWeather = { code: now.weather_code, isDay: now.is_day === 1, lat, lng };
      tellTheSky();
    } catch (problem) {
      // offline, or the weather service is down: keep showing what was there
    }
  }

  /* ---------- the weather on the map ----------
     Whenever the weather changes, or the map moves, this tells the rest of the app with a
     "pins:weather" event: weather-effects.js makes it rain or snow on the map, and sky-life.js
     turns its clouds gray. It only counts when the weather is for the place you're looking at
     (the city you're zoomed into, or your home area); anywhere else the sky stays clear. */
  const HOME_AREA_KM = 60;   // looking within this far of your home spot counts as looking at home
  let lastWeather = null;    // { code, isDay, lat, lng } for the weather showing now

  // how far apart two spots are, in kilometers (on a round Earth)
  function kilometersApart(lat1, lng1, lat2, lng2) {
    const EARTH_RADIUS_KM = 6371;
    const toRadians = Math.PI / 180;
    const latChange = (lat2 - lat1) * toRadians;
    const lngChange = (lng2 - lng1) * toRadians;
    const halfChord = Math.sin(latChange / 2) ** 2 +
      Math.cos(lat1 * toRadians) * Math.cos(lat2 * toRadians) * Math.sin(lngChange / 2) ** 2;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(halfChord));
  }

  // true when the map is zoomed in on the place the weather is for
  function weatherIsWhereYouLook() {
    const mapElement = document.getElementById('map');
    const pinsMap = mapElement && mapElement.pinsMap;
    if (!lastWeather || !pinsMap || !pinsMap.gl) {
      return false;
    }
    if (pinsMap.getZoom() < CITY_WEATHER_FROM_ZOOM) {
      return false;
    }
    const middle = pinsMap.gl.getCenter();
    return kilometersApart(middle.lat, middle.lng, lastWeather.lat, lastWeather.lng) <= HOME_AREA_KM;
  }

  /* What the weather looks like, from its weather code:
       grayness: 0 (white clouds) to 1 (dark gray storm clouds)
       clouds: how many clouds float over the buildings
       rain / snow: 0 (none) to 1 (pouring) */
  function lookOfTheSky(code) {
    if (code === 0) {
      return { grayness: 0, clouds: 2, rain: 0, snow: 0 };                // clear: keep it sunny
    }
    if (code === 1 || code === 2) {
      return { grayness: 0.1, clouds: 7, rain: 0, snow: 0 };              // partly cloudy
    }
    if (code === 3) {
      return { grayness: 0.55, clouds: 13, rain: 0, snow: 0 };            // overcast
    }
    if (code === 45 || code === 48) {
      return { grayness: 0.5, clouds: 14, rain: 0, snow: 0 };             // fog
    }
    if (code >= 51 && code <= 57) {
      return { grayness: 0.6, clouds: 14, rain: 0.3, snow: 0 };           // drizzle
    }
    if (code === 61 || code === 80) {
      return { grayness: 0.65, clouds: 14, rain: 0.45, snow: 0 };         // light rain
    }
    if (code === 63 || code === 66 || code === 81) {
      return { grayness: 0.75, clouds: 15, rain: 0.7, snow: 0 };          // rain
    }
    if (code === 65 || code === 67 || code === 82) {
      return { grayness: 0.85, clouds: 16, rain: 0.95, snow: 0 };         // heavy rain
    }
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
      const heavy = code === 75 || code === 86;
      return { grayness: 0.45, clouds: 14, rain: 0, snow: heavy ? 0.9 : 0.55 };  // snow
    }
    if (code >= 95) {
      return { grayness: 0.9, clouds: 16, rain: 1, snow: 0 };             // thunderstorm
    }
    return { grayness: 0, clouds: null, rain: 0, snow: 0 };
  }

  function tellTheSky() {
    const here = weatherIsWhereYouLook();
    const look = here ? lookOfTheSky(lastWeather.code) : { grayness: 0, clouds: null, rain: 0, snow: 0 };
    document.dispatchEvent(new CustomEvent('pins:weather', { detail: look }));
  }

  function updateIfOld() {
    const minutesOld = (Date.now() - lastUpdated) / 60000;
    if (minutesOld >= UPDATE_EVERY_MINUTES || corner.hidden) {
      updateWeather();
    }
  }

  // while the map moves, the weather dims out of the way (see .weather-corner.dimmed in style.css)
  function dimWhileTheMapMoves() {
    const mapElement = document.getElementById('map');
    const pinsMap = mapElement && mapElement.pinsMap;
    if (!pinsMap || !pinsMap.gl) {
      setTimeout(dimWhileTheMapMoves, 300);
      return;
    }
    pinsMap.gl.on('movestart', () => corner.classList.add('dimmed'));
    pinsMap.gl.on('moveend', () => {
      corner.classList.remove('dimmed');
      // looking at (or away from) the place the weather is for: the rain and clouds follow
      tellTheSky();
      // the map stopped over a different city (or left one): switch to the weather there
      const home = homeSpot();
      const spot = cityYoureLookingAt() || home;
      if (spot && spot[0].toFixed(2) + ',' + spot[1].toFixed(2) !== showingFor) {
        updateWeather();
      }
    });
  }

  /* ---------- the weather when a post was made ----------
     For the map tour of someone's pins (app.js startPinTour): what the sky was doing at that spot,
     at that hour. Open-Meteo keeps the weather of the last few months in its forecast service, and
     older weather in its archive. Answers { words, icon (an svg), degrees, unit }, or null. */
  const RECENT_DAYS = 80;                 // newer than this: the forecast service has it
  const weatherOfPosts = new Map();       // "lat,lng,hour" → its answer, so it's asked once

  function dayText(time) {
    return new Date(time).toISOString().slice(0, 10);
  }

  async function weatherAt(lat, lng, time) {
    const hourKey = lat.toFixed(2) + ',' + lng.toFixed(2) + ',' + Math.floor(time / 3600000);
    if (weatherOfPosts.has(hourKey)) {
      return weatherOfPosts.get(hourKey);
    }
    const DAY_MS = 24 * 3600 * 1000;
    const isRecent = Date.now() - time < RECENT_DAYS * DAY_MS;
    const service = isRecent ? 'https://api.open-meteo.com/v1/forecast' : 'https://archive-api.open-meteo.com/v1/archive';
    const useFahrenheit = isInTheUnitedStates(lat, lng);
    // a day either side, since the day there may not be the same as the day in London
    const address = service +
      '?latitude=' + lat.toFixed(3) +
      '&longitude=' + lng.toFixed(3) +
      '&start_date=' + dayText(time - DAY_MS) +
      '&end_date=' + dayText(Math.min(time + DAY_MS, Date.now())) +
      '&hourly=temperature_2m,weather_code,is_day' +
      '&timezone=GMT' +
      '&temperature_unit=' + (useFahrenheit ? 'fahrenheit' : 'celsius');
    try {
      const response = await fetch(address);
      if (!response.ok) {
        return null;
      }
      const answer = await response.json();
      const hours = answer.hourly;
      if (!hours || !hours.time) {
        return null;
      }
      // the hour the post was made (times are in GMT, like the post's own time)
      const hourWanted = new Date(time).toISOString().slice(0, 13);
      const index = hours.time.findIndex(hour => hour.slice(0, 13) === hourWanted);
      if (index < 0 || hours.temperature_2m[index] == null) {
        return null;
      }
      const sky = skyFor(hours.weather_code[index], hours.is_day ? hours.is_day[index] === 1 : true);
      const weather = {
        words: sky.words,
        icon: iconSvg(sky.icon),
        degrees: Math.round(hours.temperature_2m[index]),
        unit: useFahrenheit ? '°F' : '°C',
      };
      weatherOfPosts.set(hourKey, weather);
      return weather;
    } catch (problem) {
      return null; // offline: no weather shown
    }
  }

  window.PinsWeather = { weatherAt };

  makeCorner();
  dimWhileTheMapMoves();
  setTimeout(updateWeather, FIRST_LOOK_AFTER_MS);
  // every half hour while the app is open
  setInterval(updateWeather, UPDATE_EVERY_MINUTES * 60 * 1000);
  // coming back to the app (switching back to it on a phone): fresh weather if it's old
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      updateIfOld();
    }
  });
  // someone signs up while the app is open: show their weather once their home spot is saved
  setInterval(() => {
    if (corner.hidden && homeSpot()) {
      updateWeather();
    }
  }, CHECK_FOR_ACCOUNT_EVERY_MS);
})();
