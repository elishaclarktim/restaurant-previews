/* map-key.js — which map Pins uses.

   With no key (the empty quotes below), Pins uses the free OpenFreeMap map.

   To use Mapbox's 3D map (3D landmarks, realistic lighting):
     1. Make a free account at mapbox.com
     2. Copy your "Default public token" (it starts with pk.)
     3. Paste it between the quotes below and save */
window.PINS_MAPBOX_KEY = 'pk.eyJ1IjoiZWxpc2hhY2xhcmt0aW0iLCJhIjoiY214czR4eGhyMDQ2NTJ5bzg5azhjd2pveiJ9.LZcDYq_wiIjCqjgiXA-c9A';

// the lighting on the Mapbox map:
//   'auto' = the real time of day wherever you're looking (sunrise in Tokyo, night in Paris...)
//   or always one look: 'day', 'dusk', 'dawn' or 'night'
window.PINS_MAPBOX_LIGHT = 'auto';

/* events from Ticketmaster (concerts, games, shows all over Virginia), on the event windows.
   It's free (up to 5,000 lookups a day). With no key, the windows still show the live event
   calendars and the hand-checked events; a key just adds Ticketmaster's events on top.
     1. Make a free account at developer.ticketmaster.com
     2. Open "My Apps" and copy the "Consumer Key"
     3. Paste it between the quotes below and save */
window.PINS_TICKETMASTER_KEY = '';
