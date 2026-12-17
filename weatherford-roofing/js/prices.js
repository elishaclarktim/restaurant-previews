/**
 * SAMPLE PRICES. Replace these with Van's real prices before the site goes live.
 *
 * All prices are in dollars. Anything without a price is quoted by Van himself.
 * Roofers measure in squares. One square is 100 square feet of roof.
 */

const JOBS = [
  { id: "new-roof", name: "A new roof" },
  { id: "repair", name: "A repair" },
  { id: "skylight", name: "Skylight repair or replacement", low: 900, high: 1800 },
  { id: "other", name: "Something else" },
];

const REPAIRS = [
  { id: "shingles", name: "Missing or damaged shingles", low: 350, high: 750 },
  { id: "leak", name: "A leak", low: 400, high: 950 },
  { id: "storm", name: "Storm or tree damage" },
];

const HOUSE_SIZES = [
  { id: "small", name: "Under 1,200 sq ft", squareFeet: 1000 },
  { id: "medium", name: "1,200 to 1,800 sq ft", squareFeet: 1500 },
  { id: "large", name: "1,800 to 2,500 sq ft", squareFeet: 2150 },
  { id: "extra-large", name: "Over 2,500 sq ft", squareFeet: 3000 },
];

const STORIES = [
  { id: "1", name: "One story", count: 1 },
  { id: "2", name: "Two stories", count: 2 },
];

// A steeper roof has more area, and takes longer to work on.
const PITCHES = [
  { id: "low", name: "Low, easy to walk on", areaFactor: 1.05, extraPerSquare: 0 },
  { id: "medium", name: "Medium", areaFactor: 1.12, extraPerSquare: 0 },
  { id: "steep", name: "Steep", areaFactor: 1.3, extraPerSquare: 60 },
];

const MATERIALS = [
  { id: "architectural", name: "Architectural shingles", pricePerSquare: 475 },
  { id: "three-tab", name: "Three-tab shingles", pricePerSquare: 400 },
  { id: "metal", name: "Metal", pricePerSquare: 950 },
  { id: "slate", name: "Slate" },
];

const ROOF_COLORS = [
  { id: "charcoal", name: "Charcoal", hex: "#44484c" },
  { id: "gray", name: "Gray", hex: "#7b858c" },
  { id: "brown", name: "Brown", hex: "#6b4f3d" },
  { id: "tan", name: "Tan", hex: "#9a8568" },
  { id: "green", name: "Green", hex: "#4a6652" },
  { id: "red", name: "Red", hex: "#86362f" },
];

const SECOND_LAYER_PER_SQUARE = 75;
