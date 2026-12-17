/**
 * SAMPLE PRICES. Replace these with Nick's real prices before the site goes live.
 *
 * Each size is [label, price in dollars]. Services without sizes have no set price,
 * so Nick quotes those himself.
 */

const MINIMUM_JOB_PRICE = 150;

const SERVICE_GROUPS = [
  {
    group: "House",
    services: [
      {
        id: "house1",
        name: "House, one story",
        sizes: [
          ["Under 1,500 sq ft", 225],
          ["1,500 to 2,500 sq ft", 300],
          ["Over 2,500 sq ft", 400],
        ],
      },
      {
        id: "house2",
        name: "House, two stories",
        sizes: [
          ["Under 2,000 sq ft", 325],
          ["2,000 to 3,000 sq ft", 425],
          ["Over 3,000 sq ft", 550],
        ],
      },
      {
        id: "roof",
        name: "Roof",
        sizes: [
          ["Small", 350],
          ["Medium", 475],
          ["Large", 650],
        ],
      },
      {
        id: "gutters-in",
        name: "Gutters, cleaned out",
        sizes: [
          ["One story", 125],
          ["Two stories", 200],
        ],
      },
      {
        id: "gutters-out",
        name: "Gutters, stains on the outside",
        sizes: [
          ["One story", 100],
          ["Two stories", 160],
        ],
      },
      {
        id: "garage-door",
        name: "Garage door",
        sizes: [
          ["One-car", 40],
          ["Two-car", 60],
        ],
      },
      {
        id: "brick",
        name: "Brick wall or chimney",
        sizes: [
          ["Small area", 100],
          ["Large area", 200],
        ],
      },
    ],
  },
  {
    group: "Concrete and ground",
    services: [
      {
        id: "driveway",
        name: "Driveway",
        sizes: [
          ["Fits 1 to 2 cars", 125],
          ["Fits 3 to 4 cars", 175],
          ["Fits 5 or more", 275],
        ],
      },
      {
        id: "walkway",
        name: "Sidewalk or walkway",
        sizes: [
          ["Up to 50 ft", 60],
          ["Over 50 ft", 110],
        ],
      },
      {
        id: "patio",
        name: "Patio",
        sizes: [
          ["Small", 90],
          ["Medium", 140],
          ["Large", 200],
        ],
      },
      {
        id: "pool-deck",
        name: "Pool deck",
        sizes: [
          ["Small", 175],
          ["Large", 300],
        ],
      },
      {
        id: "garage-floor",
        name: "Garage floor",
        sizes: [
          ["One-car", 90],
          ["Two-car", 140],
        ],
      },
      {
        id: "ac-pad",
        name: "AC pad",
        sizes: [
          ["One pad", 35],
        ],
      },
    ],
  },
  {
    group: "Porch, deck and yard",
    services: [
      {
        id: "porch",
        name: "Porch",
        sizes: [
          ["Small", 85],
          ["Large", 150],
        ],
      },
      {
        id: "steps",
        name: "Steps",
        sizes: [
          ["One set", 50],
          ["Two sets", 90],
        ],
      },
      {
        id: "deck",
        name: "Deck",
        sizes: [
          ["Up to 200 sq ft", 150],
          ["200 to 400 sq ft", 225],
          ["Over 400 sq ft", 325],
        ],
      },
      {
        id: "fence",
        name: "Fence",
        sizes: [
          ["Up to 100 ft", 150],
          ["100 to 200 ft", 250],
          ["Over 200 ft", 375],
        ],
      },
      {
        id: "pergola",
        name: "Pergola or gazebo",
        sizes: [
          ["Small", 125],
          ["Large", 200],
        ],
      },
      {
        id: "shed",
        name: "Shed",
        sizes: [
          ["Small", 75],
          ["Large", 125],
        ],
      },
      {
        id: "playset",
        name: "Playset",
        sizes: [
          ["One playset", 85],
        ],
      },
      {
        id: "furniture",
        name: "Outdoor furniture",
        sizes: [
          ["A few pieces", 50],
          ["Full set", 85],
        ],
      },
      {
        id: "retaining-wall",
        name: "Retaining wall",
        sizes: [
          ["Up to 50 ft", 100],
          ["Over 50 ft", 175],
        ],
      },
      {
        id: "trash-cans",
        name: "Trash cans",
        sizes: [
          ["Up to 2 cans", 25],
          ["3 or 4 cans", 40],
        ],
      },
      { id: "dock", name: "Dock or bulkhead" },
    ],
  },
  {
    group: "Stains",
    services: [
      { id: "rust", name: "Rust stains" },
      { id: "oil", name: "Oil stains" },
      { id: "oxidation", name: "Chalky siding (oxidation)" },
    ],
  },
  {
    group: "Vehicles and boats",
    services: [
      { id: "boat", name: "Boat" },
      { id: "rv", name: "RV or camper" },
      { id: "trailer", name: "Trailer" },
      { id: "equipment", name: "Truck or heavy equipment" },
    ],
  },
  {
    group: "Businesses",
    services: [
      { id: "storefront", name: "Storefront" },
      { id: "building", name: "Commercial building" },
      { id: "parking", name: "Parking lot or garage" },
      { id: "drive-thru", name: "Drive-thru" },
      { id: "dumpster", name: "Dumpster pad" },
    ],
  },
  {
    group: "Other",
    services: [
      { id: "other", name: "Something else" },
    ],
  },
];
