/**
 * SAMPLE PRICES. Replace these with Larry's real prices before the site goes live.
 *
 * All prices are in dollars. Anything without a price is quoted by Larry himself.
 */

const PRICE_PER_MILE = 4;
const MILES_INCLUDED = 5;

const SERVICES = [
  { id: "tow", name: "Tow my vehicle" },
  { id: "winch", name: "Pull me out of a ditch, mud or sand", price: 125 },
  { id: "tire", name: "Change a flat tire", price: 75 },
  { id: "jump", name: "Jump start", price: 65 },
  { id: "lockout", name: "Locked out of my vehicle", price: 65 },
  { id: "fuel", name: "Out of gas", price: 70 },
  { id: "other", name: "Something else" },
];

// The price is the hook-up fee for a tow.
const VEHICLES = [
  { id: "car", name: "Car", price: 85 },
  { id: "suv", name: "SUV or minivan", price: 95 },
  { id: "pickup", name: "Pickup or work van", price: 110 },
  { id: "motorcycle", name: "Motorcycle", price: 95 },
  { id: "big", name: "Box truck, RV or bigger" },
];

const TOW_EXTRAS = [
  { id: "stuck", name: "It's stuck off the road", price: 75 },
  { id: "locked-wheels", name: "The wheels won't roll", price: 40 },
  { id: "no-key", name: "There's no key", price: 25 },
];

// The map position of each area is used to estimate the miles for a tow.
const AREAS = [
  { id: "western-branch", name: "Chesapeake, Western Branch", latitude: 36.826, longitude: -76.412 },
  { id: "deep-creek", name: "Chesapeake, Deep Creek", latitude: 36.747, longitude: -76.346 },
  { id: "greenbrier", name: "Chesapeake, Greenbrier", latitude: 36.777, longitude: -76.232 },
  { id: "great-bridge", name: "Chesapeake, Great Bridge", latitude: 36.719, longitude: -76.246 },
  { id: "portsmouth", name: "Portsmouth", latitude: 36.83, longitude: -76.345 },
  { id: "north-suffolk", name: "Suffolk, north", latitude: 36.872, longitude: -76.438 },
  { id: "downtown-suffolk", name: "Suffolk, downtown", latitude: 36.728, longitude: -76.584 },
  { id: "downtown-norfolk", name: "Norfolk, downtown", latitude: 36.851, longitude: -76.286 },
  { id: "ocean-view", name: "Norfolk, Ocean View", latitude: 36.943, longitude: -76.253 },
  { id: "town-center", name: "Virginia Beach, Town Center", latitude: 36.842, longitude: -76.134 },
  { id: "oceanfront", name: "Virginia Beach, Oceanfront", latitude: 36.851, longitude: -75.978 },
  { id: "hampton", name: "Hampton", latitude: 37.03, longitude: -76.345 },
  { id: "newport-news", name: "Newport News", latitude: 37.087, longitude: -76.473 },
  { id: "smithfield", name: "Smithfield", latitude: 36.982, longitude: -76.631 },
  { id: "elsewhere", name: "Somewhere else" },
];
