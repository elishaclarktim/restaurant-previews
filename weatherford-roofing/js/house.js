/** Draws the house in the estimate box, so people can see the roof they picked. */

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

const CENTER = 260;
const GROUND = 340;
const STORY_HEIGHT = 78;
const EAVE = 16; // How far the roof sticks out past the walls
const RIDGE_INSET = 34; // How far the top of the roof slopes in on each side
const ROOF_HEIGHTS = { low: 48, medium: 80, steep: 122 };

function createShape(tag, attributes) {
  const shape = document.createElementNS(SVG_NAMESPACE, tag);
  for (const [name, value] of Object.entries(attributes)) {
    shape.setAttribute(name, value);
  }
  return shape;
}

function drawHouse(svg, choices) {
  const footprint = getFootprint(choices);
  const stories = findById(STORIES, choices.stories).count;
  const width = Math.min(430, 215 + footprint * 0.075);
  const wall = {
    left: CENTER - width / 2,
    right: CENTER + width / 2,
    top: GROUND - stories * STORY_HEIGHT,
  };

  svg.replaceChildren(
    ...drawWalls(wall, stories),
    ...drawRoof(wall, choices),
    createShape("path", { class: "ground", d: `M0 ${GROUND}h520` })
  );
}

function drawWalls(wall, stories) {
  const width = wall.right - wall.left;
  const size = { x: wall.left, y: wall.top, width, height: GROUND - wall.top };
  const shapes = [
    createShape("rect", { ...size, class: "wall" }),
    createShape("rect", { ...size, fill: "url(#brick)" }),
  ];

  // An odd number of openings leaves the middle one for the front door.
  const openings = width > 330 ? 5 : 3;
  const spacing = width / openings;

  for (let story = 0; story < stories; story++) {
    const floor = GROUND - story * STORY_HEIGHT;
    for (let i = 0; i < openings; i++) {
      const center = wall.left + spacing * (i + 0.5);
      const isDoor = story === 0 && i === (openings - 1) / 2;
      shapes.push(...(isDoor ? drawDoor(center) : drawWindow(center, floor)));
    }
  }
  return shapes;
}

function drawDoor(center) {
  return [
    createShape("rect", { class: "trim", x: center - 18, y: GROUND - 60, width: 36, height: 60 }),
    createShape("rect", { class: "door", x: center - 13, y: GROUND - 55, width: 26, height: 55 }),
  ];
}

function drawWindow(center, floor) {
  const top = floor - 58;
  return [
    createShape("rect", { class: "trim", x: center - 17, y: top, width: 34, height: 38 }),
    createShape("rect", { class: "glass", x: center - 13, y: top + 4, width: 26, height: 30 }),
    createShape("path", { class: "bars", d: `M${center} ${top + 4}v30M${center - 13} ${top + 19}h26` }),
  ];
}

function drawRoof(wall, choices) {
  const ridge = wall.top - ROOF_HEIGHTS[choices.pitch];
  const left = wall.left - EAVE;
  const right = wall.right + EAVE;
  const outline = [
    `${left},${wall.top}`,
    `${left + RIDGE_INSET},${ridge}`,
    `${right - RIDGE_INSET},${ridge}`,
    `${right},${wall.top}`,
  ].join(" ");

  const shapes = [
    createShape("polygon", { points: outline, fill: findById(ROOF_COLORS, choices.color).hex }),
    createShape("polygon", { points: outline, fill: `url(#${choices.material})` }),
    createShape("rect", { class: "trim", x: left, y: wall.top - 2, width: right - left, height: 8 }),
  ];

  const middle = (ridge + wall.top) / 2;
  if (choices.job === "repair") {
    shapes.push(createShape("path", {
      class: "damage",
      d: `M${CENTER + 34} ${middle - 14}h44v10h14v14h-28v8h-40v-18h10z`,
    }));
  }
  if (choices.job === "skylight") {
    shapes.push(createShape("path", {
      class: "skylight",
      d: `M${CENTER + 36} ${middle - 15}h40l5 30h-50z`,
    }));
  }
  return shapes;
}
