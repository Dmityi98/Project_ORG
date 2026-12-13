import L from 'leaflet';

const markerSize = 42;
const markerClearance = 17;
const labelGap = 18;

export function createAtlasMarker(map, station, onOpen) {
  const number = String(station.number).padStart(2, '0');
  const face = document.createElement('span');
  face.setAttribute('aria-hidden', 'true');
  const labelLine = document.createElement('span');
  labelLine.className = 'atlas-label-line';
  const badge = document.createElement('span');
  badge.className = 'atlas-pin-dot';
  badge.textContent = number;
  const label = document.createElement('span');
  label.className = 'atlas-station-label';
  label.textContent = station.city;
  face.append(labelLine, badge, label);

  const title = `Станция ${number} — ${station.city}`;
  const icon = L.divIcon({ className: 'atlas-pin', html: face, iconSize: [markerSize, markerSize] });
  const marker = L.marker(station.coordinates, { icon, title });
  const leader = L.polyline([], {
    pane: 'atlasBoundary', color: '#c9ab7c', weight: 1.5, interactive: false,
  });
  marker.on('add', () => marker.getElement()?.setAttribute('aria-label', title));
  marker.on('click', () => onOpen(station));
  marker.on('keydown', ({ originalEvent }) => {
    if (originalEvent.key !== 'Enter' && originalEvent.key !== ' ') return;
    L.DomEvent.stop(originalEvent);
    onOpen(station);
  });
  marker.addTo(map);
  return { station, number, badge, label, labelLine, marker, leader };
}

export function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

function findLabelPosition({ x, y }, { width, height }, size, occupied) {
  const left = [x - width - labelGap, y - height / 2];
  const right = [x + labelGap, y - height / 2];
  const above = [x - width / 2, y - height - labelGap];
  const below = [x - width / 2, y + labelGap];
  const sides = [right, left];
  const positions = [...sides, above, below];
  for (const distance of [16, 29, 42, 56]) {
    for (const [left, top] of sides) positions.push([left, top - distance], [left, top + distance]);
    positions.push([above[0] - distance, above[1]], [above[0] + distance, above[1]],
      [below[0] - distance, below[1]], [below[0] + distance, below[1]]);
  }
  return positions.map(([left, top]) => ({ left, top, right: left + width, bottom: top + height }))
    .find((area) => area.left >= 4 && area.top >= 4 && area.right <= size.x - 4 && area.bottom <= size.y - 4
      && occupied.every((other) => !overlaps(area, other)));
}

export function placeAtlasMarkers(map, markers, obstacles) {
  const size = map.getSize();
  const anchors = [];
  for (const entry of markers) {
    const { station, marker, leader, label, labelLine } = entry;
    const origin = map.latLngToContainerPoint(station.coordinates);
    if (origin.x < 0 || origin.x > size.x || origin.y < 0 || origin.y > size.y) {
      label.style.visibility = 'hidden';
      labelLine.style.display = 'none';
      leader.remove();
      if (!marker.getLatLng().equals(station.coordinates)) marker.setLatLng(station.coordinates);
      continue;
    }

    // Keep the station targets separately clickable at the regional scale.
    const fits = (point) => anchors.every((anchor) => point.distanceTo(anchor.point) >= 38);
    let point = origin;
    if (!fits(origin)) {
      const positions = [18, 30, 42].flatMap((step) => [
        origin.add([0, step]), origin.add([step, 0]), origin.add([-step, 0]), origin.add([0, -step]),
        origin.add([step, step]), origin.add([-step, -step]),
      ]);
      point = positions.find((candidate) => candidate.x >= markerClearance && candidate.x <= size.x - markerClearance
        && candidate.y >= markerClearance && candidate.y <= size.y - markerClearance && fits(candidate)) ?? origin;
    }
    if (!point.equals(origin)) {
      const position = map.containerPointToLatLng(point);
      marker.setLatLng(position);
      leader.setLatLngs([station.coordinates, position]).addTo(map);
    } else {
      if (!marker.getLatLng().equals(station.coordinates)) marker.setLatLng(station.coordinates);
      leader.remove();
    }
    anchors.push({ entry, point });
  }
  const occupied = [
    ...obstacles,
    ...anchors.map(({ point: { x, y } }) => ({
      left: x - markerClearance, top: y - markerClearance, right: x + markerClearance, bottom: y + markerClearance,
    })),
  ];
  for (const { entry: { label, labelLine }, point } of anchors) {
    const position = findLabelPosition(point, { width: label.offsetWidth, height: label.offsetHeight }, size, occupied);
    label.style.visibility = position ? '' : 'hidden';
    labelLine.style.display = 'none';
    if (!position) continue;
    label.style.transform = `translate(${position.left - point.x}px, ${position.top - point.y}px)`;
    const dx = Math.max(position.left, Math.min(point.x, position.right)) - point.x;
    const dy = Math.max(position.top, Math.min(point.y, position.bottom)) - point.y;
    const length = Math.hypot(dx, dy);
    if (length > labelGap + 1) {
      labelLine.style.display = '';
      labelLine.style.width = `${length + 3}px`;
      labelLine.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    }
    occupied.push(position);
  }
  return occupied;
}
