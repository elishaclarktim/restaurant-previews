/* weather-effects.js: rain and snow on the map, when it's really raining or snowing there.

   weather.js sends a "pins:weather" event whenever the weather changes or the map moves. When
   you're zoomed in on a place where it's raining (the city you're looking at, or your home area),
   real-looking rain falls over the map: Mapbox draws it, with drops that streak past the camera
   and blur the view a little. Snow works the same way. Anywhere else, or on a clear day, nothing.

   Mapbox only lets the rain show once you're zoomed in close to the city (see DENSITY_BY_ZOOM),
   so the globe and the state view stay clear. */
(() => {
  // map-engine zooms: no rain at all out at the first, full strength from the second in
  const NO_WEATHER_ZOOM = 11;
  const FULL_WEATHER_ZOOM = 13.5;

  let pinsMap = null;
  let wanted = { rain: 0, snow: 0 };   // 0 = none, 1 = pouring (from weather.js)

  // how much falls at each zoom: none out at the state view, the full amount down in the city
  function densityByZoom(amount) {
    return ['interpolate', ['linear'], ['zoom'], NO_WEATHER_ZOOM, 0, FULL_WEATHER_ZOOM, amount];
  }

  function showRain(amount) {
    if (amount === 0) {
      pinsMap.gl.setRain(null);
      return;
    }
    pinsMap.gl.setRain({
      density: densityByZoom(amount),
      intensity: 0.5 + amount * 0.5,          // how fast and long the drops are
      'droplet-size': [2.2, 14 + amount * 8], // bigger, longer streaks in a downpour
      'distortion-strength': 0.5 + amount * 0.3,
      vignette: densityByZoom(0.3 + amount * 0.5)  // a little darker around the edges, like a gray day
    });
  }

  function showSnow(amount) {
    if (amount === 0) {
      pinsMap.gl.setSnow(null);
      return;
    }
    pinsMap.gl.setSnow({
      density: densityByZoom(amount),
      intensity: 0.4 + amount * 0.5
    });
  }

  function applyWeather() {
    const canDraw = pinsMap && typeof pinsMap.gl.setRain === 'function' && typeof pinsMap.gl.setSnow === 'function';
    if (!canDraw) {
      return; // (the free MapLibre map has no rain or snow)
    }
    try {
      showRain(wanted.rain);
      showSnow(wanted.snow);
    } catch (problem) {
      console.warn('Could not show the weather on the map', problem);
    }
  }

  document.addEventListener('pins:weather', event => {
    const rain = event.detail.rain || 0;
    const snow = event.detail.snow || 0;
    const changed = rain !== wanted.rain || snow !== wanted.snow;
    wanted = { rain, snow };
    if (changed) {
      applyWeather();
    }
  });

  // wait for the map; a newly loaded map look starts with no weather, so it's put back
  function waitForMap() {
    const mapElement = document.getElementById('map');
    pinsMap = mapElement && mapElement.pinsMap;
    if (!pinsMap || !pinsMap.gl) {
      setTimeout(waitForMap, 300);
      return;
    }
    pinsMap.gl.on('style.load', applyWeather);
    applyWeather();
  }
  waitForMap();
})();
