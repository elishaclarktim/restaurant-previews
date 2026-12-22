# Pins

A map-first social app. Every pin on the map is a person. Tap a pin to request them as a friend; once they accept, you can see their profile: every place they've pinned in, with photos and captions. Busy places light up as trending, and people can turn on a live pin so friends see them move.

## Run it

Double-click `start.cmd`, or from this folder:

```
py -m http.server 5173
```

Then open http://localhost:5173. Location (the "go to me" button, live pin, and pinning in where you stand) needs it to run from `localhost` or an `https://` address, not by opening the file directly.

## What works in this prototype

- Full-screen map with a 📍 pin per person, placed at their latest pin-in (or their live position)
- Request to add, accept or decline requests; profiles stay locked until you're friends
- Pin in: drag the pin or tap the map, name the place (nearby places are suggested), add a caption and up to 4 photos
- Profile feed of everywhere someone has pinned in, with photos
- Trending: places glow by how many people pinned in this week; 🔥 marks the hottest, plus a ranked list
- Live pin toggle: your pin follows your real location; friends' live pins move on the map and you can follow one
- Live locations are only shown to friends

## What's simulated

Everything is saved in this browser only (localStorage), so other people can't see your pins yet. The Miami people, posts and photos are samples, and they accept friend requests automatically after a few seconds.

## Making it real (next step)

Needs a backend for accounts, shared data and real-time updates. One straightforward route is Supabase:

- Auth: sign up / log in
- Tables: `profiles`, `pins` (posts: user, place, lat/lng, caption, created_at), `pin_photos`, `friendships` (requester, addressee, status)
- Storage bucket for photos
- Row-level security so only accepted friends can read someone's pins and live location
- Realtime channel for live pin positions
- A places search (e.g. Mapbox or Google Places) so pin-ins attach to real venues
