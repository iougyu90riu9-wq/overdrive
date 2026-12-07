// Point-to-point delivery routes. Waypoints follow the existing road grid —
// they are guidance, not rails: the player can cut across the fields if they
// are willing to risk the cargo. Pure data and queries for headless tests.

export const ROUTES = {
  'village-lake': {
    id: 'village-lake', name: 'Stara Wieś → The Lake',
    from: { x: 720, y: 305, label: 'STARA WIES' },
    to: { x: 1350, y: -150, label: 'THE LAKE' },
    // Down Źródłana, out along the Rabsztyn approach, then the grid to the shore.
    waypoints: [[890, 325], [1100, 353], [1190, 357], [1370, 402], [1370, 300], [1500, 300], [1500, 0], [1350, 0], [1350, -150]],
    note: 'The last stretch is a track to the water. Slow down before the bend.',
  },
  'ring-fields': {
    id: 'ring-fields', name: 'Ring Road → The Fields',
    from: { x: 300, y: 300, label: 'RING ROAD' },
    to: { x: 1050, y: 750, label: 'THE FIELDS' },
    // Starts on the grid road beside the ring, then the rutted farm track.
    waypoints: [[600, 300], [600, 600], [900, 600], [1050, 600], [1050, 750]],
    note: 'The dirt tracks shake the load about. The Land Cruiser earns its keep here.',
  },
  'dealer-airfield': {
    id: 'dealer-airfield', name: 'Dealership → Muchowiec Airfield',
    from: { x: 850, y: 532, label: 'DEALERSHIP' },
    to: { x: 250, y: -980, label: 'INPOST LOCKER' },
    // Down to the y=600 grid arm, west to x=-300, then the access road that
    // skirts the west side of the runway into the apron.
    waypoints: [
      [900, 532], [900, 600], [-300, 600], [-300, -300], [-400, -300],
      [-420, -500], [-380, -700], [-250, -880], [-100, -1030], [80, -1100],
      [180, -1100], [250, -980],
    ],
    note: 'A long run north. The apron approach is narrow — mind the hangars.',
  },
  // Point-to-point sprint, 05L threshold to 23R: guidance for the timed
  // runway event, not a cargo route. Five waypoints keep it on the concrete.
  'runway-sprint': {
    id: 'runway-sprint', name: 'Runway 05L → 23R',
    from: { x: -250, y: -340, label: '05L THRESHOLD' },
    to: { x: 438, y: -1160, label: '23R THRESHOLD' },
    waypoints: [[-112, -504], [25, -668], [163, -832], [300, -996], [438, -1160]],
    note: 'One runway, one direction. There is no runoff to speak of at 100 km/h.',
  },
  // Long haul east to the new district. The last leg climbs the vehicle
  // gangway onto the carrier's deck, so ease off before the quay turn.
  'dealer-port': {
    id: 'dealer-port', name: 'Dealership → Bulk Carrier',
    from: { x: 850, y: 532, label: 'DEALERSHIP' },
    to: { x: 2278, y: -300, label: 'CARRIER DECK' },
    waypoints: [
      [900, 532], [900, 600], [1500, 600], [1500, 300], [1650, 300],
      [1930, 300], [2120, 300], [2145, 260], [2145, 120], [2145, -120],
      [2145, -300], [2278, -300],
    ],
    note: 'Gate, yard, quay, then the gangway. The harbour water is no place to be quick.',
  },
  // Point-to-point sprint along the port apron, south to north. The apron is a
  // wide paved strip beside the quay; keep it straight and stay off the edge.
  'port-apron-sprint': {
    id: 'port-apron-sprint', name: 'Port Apron Sprint',
    from: { x: 2177, y: 430, label: 'SOUTH APRON' },
    to: { x: 2177, y: -400, label: 'NORTH APRON' },
    waypoints: [[2177, 264], [2177, 98], [2177, -68], [2177, -234], [2177, -400]],
    note: 'Full length of the port apron. Straight line, heavy right foot, no swimming.',
  },
  // Street sprint through Stara Wieś: from the south approach past the village
  // main street to the north road junction.
  'village-dash': {
    id: 'village-dash', name: 'Stara Wieś Dash',
    from: { x: 750, y: 590, label: 'SOUTH APPROACH' },
    to: { x: 750, y: 120, label: 'NORTH JUNCTION' },
    waypoints: [[750, 500], [750, 430], [750, 360], [750, 300], [750, 210], [750, 120]],
    note: 'A straight blast through the village. The houses are closer than they look.',
  },
  // Parts runs for barn-find restorations: a crate from each trade desk back
  // to the home garage. Guidance only, same as every other delivery.
  'dealer-garage': {
    id: 'dealer-garage', name: 'Dealership → Home Garage',
    from: { x: 850, y: 532, label: 'DEALERSHIP' },
    to: { x: 680, y: 423, label: 'HOME GARAGE' },
    waypoints: [[900, 532], [900, 600], [600, 600], [600, 430], [680, 423]],
    note: 'A short hop across the village with a crate of parts on the roof.',
  },
  'port-garage': {
    id: 'port-garage', name: 'Port Office → Home Garage',
    from: { x: 1753, y: 320, label: 'PORT OFFICE' },
    to: { x: 680, y: 423, label: 'HOME GARAGE' },
    waypoints: [
      [1753, 300], [1500, 300], [1500, 600], [900, 600], [600, 600], [600, 430], [680, 423],
    ],
    note: 'Out of the harbour, then the long grid road west. Keep the crate intact.',
  },
  'airfield-garage': {
    id: 'airfield-garage', name: 'Airfield Desk → Home Garage',
    from: { x: 143, y: -1020, label: 'AIRFIELD DESK' },
    to: { x: 680, y: 423, label: 'HOME GARAGE' },
    waypoints: [
      [180, -1100], [80, -1100], [-100, -1030], [-250, -880], [-380, -700],
      [-420, -500], [-400, -300], [-300, -300], [-300, 600], [600, 600],
      [600, 430], [680, 423],
    ],
    note: 'The longest parts run: off the apron, round the west side and home.',
  },
};

export const routeById = (id) => ROUTES[id] ?? null;
export const REACH = 18; // metres before a waypoint counts as reached

// Returns the new index. Safe to call every frame; waypoints advance one at a
// time so a fast car cannot skip a turn by passing near a later waypoint.
export function advanceWaypoint(route, index, x, y, reach = REACH) {
  if (!route || index >= route.waypoints.length) return index;
  const [wx, wy] = route.waypoints[index];
  return Math.hypot(x - wx, y - wy) <= reach ? index + 1 : index;
}

export function routeLength(route) {
  if (!route) return 0;
  let total = 0, px = route.from.x, py = route.from.y;
  for (const [wx, wy] of route.waypoints) {
    total += Math.hypot(wx - px, wy - py);
    px = wx; py = wy;
  }
  return total;
}

export function distanceTo(route, index, x, y) {
  const wp = route?.waypoints?.[index] ?? route?.to;
  return wp ? Math.hypot((wp[0] ?? wp.x) - x, (wp[1] ?? wp.y) - y) : 0;
}
