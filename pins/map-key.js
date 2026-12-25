/* map-key.js — which map Pins uses.

   With no key (the empty quotes below), Pins uses the free OpenFreeMap map.

   To use Mapbox's 3D map (3D landmarks, realistic lighting):
     1. Make a free account at mapbox.com
     2. Copy your "Default public token" (it starts with pk.)
     3. Paste it between the quotes below and save */
window.PINS_MAPBOX_KEY = 'pk.eyJ1IjoiZWxpc2hhY2xhcmt0aW0iLCJhIjoiY214czR4eGhyMDQ2NTJ5bzg5azhjd2pveiJ9.LZcDYq_wiIjCqjgiXA-c9A';

// (the map's lighting moved to map-settings.js: see lightPreset there)

/* events from Ticketmaster (concerts, games, shows all over Virginia), on the event windows.
   It's free (up to 5,000 lookups a day). With no key, the windows still show the live event
   calendars and the hand-checked events; a key just adds Ticketmaster's events on top.
     1. Make a free account at developer.ticketmaster.com
     2. Open "My Apps" and copy the "Consumer Key"
     3. Paste it between the quotes below and save */
window.PINS_TICKETMASTER_KEY = '';

/* events from SeatGeek (concerts, sports, comedy, theater all over Virginia), on the event windows.
   Free. This is the "Client ID" from seatgeek.com/account/develop (never the Client Secret). */
window.PINS_SEATGEEK_CLIENT_ID = 'NjQ0MTUwNjh8MTc5ODIyMTgwMS45ODAxNzMz';
