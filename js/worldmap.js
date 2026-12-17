(function () {
  const regions = [
    { id: 'blue', name: 'Blueberry Federation', file: 'Blueberry Federation', status: 'Neutral. Not involved yet.', fill: '#7383cf',
      pts: '98,160 110,90 150,72 200,60 260,66 320,70 370,52 420,55 480,62 530,75 570,88 600,110 620,140 560,152 500,160 450,152 400,150 350,160 300,165 250,156 200,150 150,156', lx: 360, ly: 112 },
    { id: 'grape', name: 'Grape Leagues', file: 'Grape Leagues', status: 'Neutral. Lending to both sides.', fill: '#9466b4',
      pts: '500,160 560,152 620,140 640,170 650,240 600,246 560,250 535,226 520,200', lx: 590, ly: 205 },
    { id: 'apple', name: 'Apple Dominion', file: 'Apple Dominion', status: 'Hostile. At war with Rindland.', fill: '#d4504a',
      pts: '98,160 150,156 200,150 250,156 300,165 292,210 290,250 300,292 305,330 296,372 285,415 240,409 200,405 150,403 110,400 92,365 95,330 104,295 110,260 96,225 90,190', lx: 195, ly: 330 },
    { id: 'melon', name: 'The Melonlands (apple-occupied)', file: 'Melon Union', status: 'Former Melon Union land. Settled by the apples in 1062.', fill: '#e6a64a',
      pts: '300,165 350,160 400,150 407,190 410,230 402,275 395,320 390,360 385,400 335,408 285,415 296,372 305,330 300,292 290,250 292,210', lx: 348, ly: 238, occupied: true },
    { id: 'water', name: 'Rindland', file: 'Rindland', status: 'At war. Besieged at Rindhaven.', fill: '#4fae55',
      pts: '400,150 450,152 500,160 520,200 535,226 560,250 600,246 650,240 640,272 625,300 634,330 640,360 626,392 610,420 565,417 520,415 480,418 440,420 412,410 385,400 390,360 395,320 402,275 410,230 407,190', lx: 512, ly: 372 },
    { id: 'gourd', name: 'Gourd Confederacy', file: 'Gourd Confederacy', status: 'Allied with Rindland. Guarding the coast.', fill: '#b8a84e',
      pts: '440,420 480,418 520,415 565,417 610,420 596,446 580,470 550,476 520,480 494,492 470,500 456,460', lx: 528, ly: 452 },
    { id: 'banana', name: 'Bananexico', file: 'Bananexico', status: 'Neutral and relaxed about it.', fill: '#f2d14e',
      pts: '285,415 335,408 385,400 412,410 440,420 456,460 470,500 458,530 440,560 422,584 400,600 378,594 360,580 344,550 330,520 305,506 280,490 300,470', lx: 384, ly: 470 },
    { id: 'sour', name: 'Sour States', file: 'Sour States', status: 'Neutral, barely.', fill: '#bcd24a',
      pts: '110,400 150,403 200,405 240,409 285,415 300,470 280,490 250,486 220,480 184,472 150,460 124,434', lx: 205, ly: 446 },
    { id: 'orangina', name: 'Orangina', file: 'Orangina', status: 'Emptied. Every orange on the island has been taken to the camps.', fill: '#f39a2c',
      pts: '45,255 62,246 75,248 86,262 88,275 86,294 82,310 76,326 70,340 56,342 48,335 40,318 35,300 38,276', lx: 62, ly: 238, occupied: true },
    { id: 'castaway', name: 'Honeydew Isle (the Castaway)', file: 'Melon Union', status: 'Seat of the Melon Union in exile.', fill: '#f0c27e',
      pts: '675,430 690,424 705,425 716,436 718,450 710,463 700,470 684,468 672,462 668,446', lx: 694, ly: 488 },
    { id: 'pear', name: 'Pear Imperium', file: 'Pear Imperium', status: 'Unknown. Officially at peace with everyone.', fill: '#7f8f3c',
      pts: '760,70 810,56 860,50 910,62 950,80 968,118 975,160 970,212 960,260 948,306 930,350 896,362 860,370 822,366 790,360 772,330 760,300 750,250 745,200 750,130', lx: 862, ly: 214 },
    { id: 'patch', name: 'The Pumpkin Patch (fallen)', file: 'The Pumpkin Patch', status: 'Pear colony since 1031. No survivors.', fill: '#6f5f50',
      pts: '790,360 822,366 860,370 896,362 930,350 944,384 950,420 940,462 920,500 886,520 850,530 816,518 790,500 776,466 770,430 778,394', lx: 860, ly: 448, fallen: true },
    { id: 'durian', name: 'Durian', file: 'Durian', status: 'Please leave them alone.', fill: '#a0a650',
      pts: '930,584 944,578 956,584 958,596 946,604 932,600', lx: 944, ly: 572 }
  ];

  const cities = [
    { x: 560, y: 322, name: 'Rindhaven', cap: true, file: 'The Siege of Rindhaven', dy: -12 },
    { x: 190, y: 282, name: 'Mount Pippin', cap: true, file: 'Church of the Core', dy: -12 },
    { x: 350, y: 268, name: 'Cantaloupia', file: 'Melon Union', dy: 16 },
    { x: 430, y: 206, name: 'Stripeford', file: 'The Night of Falling Leaves', dy: -9 },
    { x: 426, y: 300, name: 'Pinkwell', file: 'The Night of Falling Leaves', dy: -9 },
    { x: 420, y: 372, name: 'Seedly', file: 'The Night of Falling Leaves', dy: 16 },
    { x: 482, y: 300, name: 'Trellis Ridge', ridge: true, file: 'Battle of Trellis Ridge', dy: 18 },
    { x: 470, y: 236, name: 'Hill 40', ridge: true, file: 'The Long Push', dy: -10 },
    { x: 62, y: 298, name: 'Juiceport', cap: true, file: 'Orangina', dy: 16, anchor: 'start', dx: 8 },
    { x: 382, y: 520, name: 'Ciudad Cáscara', cap: true, file: 'Bananexico', dy: 16 },
    { x: 330, y: 110, name: 'Bilberry', cap: true, file: 'Blueberry Federation', dy: 16 },
    { x: 596, y: 186, name: 'Muscatel', cap: true, file: 'Grape Leagues', dy: -9 },
    { x: 176, y: 436, name: 'Zestria', cap: true, file: 'Sour States', dy: -9 },
    { x: 254, y: 478, name: 'Port Lime', cap: true, file: 'Sour States', dy: 15 },
    { x: 548, y: 448, name: 'Calabash', cap: true, file: 'Gourd Confederacy', dy: 15 },
    { x: 772, y: 182, name: 'Bosc', cap: true, file: 'Pear Imperium', dy: -10 },
    { x: 860, y: 470, name: 'Hollowmere (ruins)', file: 'The Pumpkin Patch', dy: 16 },
    { x: 554, y: 566, name: 'Port Nectar (destroyed)', file: 'Bahamango Islands', dy: 22 }
  ];

  const camps = [
    { x: 236, y: 172, name: 'Camp Crabapple' }, { x: 362, y: 292, name: 'Pressyard' },
    { x: 338, y: 344, name: 'Camp 4' }, { x: 236, y: 400, name: 'Camp 6' },
    { x: 72, y: 276, name: 'Camp 7' }, { x: 318, y: 214, name: 'Camp 15' },
    { x: 372, y: 196, name: 'Camp 3' }, { x: 206, y: 268, name: 'Camp 12' },
    { x: 54, y: 326, name: 'Bitterseed', retaken: true }, { x: 44, y: 304, name: 'The Gully', retaken: true },
    { x: 66, y: 334, name: 'Camp 9', retaken: true }, { x: 78, y: 318, name: 'Camp 11', retaken: true }
  ];

  const escapeText = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

  function render() {
    const regionShapes = regions.map(region => `
      <polygon class="map-region${region.fallen ? ' fallen' : ''}" points="${region.pts}" fill="${region.fill}"
        data-file="${escapeText(region.file)}" data-name="${escapeText(region.name)}" data-status="${escapeText(region.status)}" tabindex="0" role="button" aria-label="${escapeText(region.name)}"/>`).join('');

    const regionLabels = regions.filter(region => region.id !== 'durian').map(region => `
      <text class="map-label${region.id === 'castaway' ? ' small' : ''}" x="${region.lx}" y="${region.ly}">${escapeText(region.name.replace(' (apple-occupied)', '').replace(' (the Castaway)', '').replace(' (fallen)', ''))}</text>`).join('');

    const cityMarks = cities.map(city => {
      const marker = city.cap
        ? `<rect x="${city.x - 4}" y="${city.y - 4}" width="8" height="8" transform="rotate(45 ${city.x} ${city.y})" class="map-cap"/>`
        : city.ridge
          ? `<path d="M${city.x - 6} ${city.y + 4}L${city.x} ${city.y - 6}L${city.x + 6} ${city.y + 4}z" class="map-ridge"/>`
          : `<circle cx="${city.x}" cy="${city.y}" r="3.5" class="map-town"/>`;
      return `<g class="map-city" data-file="${escapeText(city.file)}" data-name="${escapeText(city.name)}" data-status="City">
        ${marker}<text x="${city.x + (city.dx || 0)}" y="${city.y + city.dy}" text-anchor="${city.anchor || 'middle'}">${escapeText(city.name)}</text></g>`;
    }).join('');

    const campMarks = camps.map(camp => `
      <g class="map-camp" data-file="${camp.retaken ? 'The Liberation of Orangina' : 'Camp Registry'}" data-name="${escapeText(camp.name)}" data-status="${camp.retaken ? 'Apple prison camp. Opened by us in Harvest 1072, retaken in Frost.' : 'Apple prison camp. Active.'}">
        <path d="M${camp.x - 4} ${camp.y - 4}L${camp.x + 4} ${camp.y + 4}M${camp.x + 4} ${camp.y - 4}L${camp.x - 4} ${camp.y + 4}"/>
        <circle cx="${camp.x}" cy="${camp.y}" r="7" fill="transparent" stroke="none"/></g>`).join('');

    const rindland = regions.find(region => region.id === 'water');
    const orangina = regions.find(region => region.id === 'orangina');

    return `
    <svg class="world-map" viewBox="0 0 1000 620" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Map of the known world">
      <defs>
        <radialGradient id="m-sea" cx=".45" cy=".45" r=".8">
          <stop offset="0" stop-color="#bfe0f2"/><stop offset="1" stop-color="#7fb4d6"/>
        </radialGradient>
        <pattern id="m-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="2.6" height="7" fill="#9e1b16" opacity=".7"/>
        </pattern>
        <pattern id="m-hatch-gray" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
          <rect width="2" height="6" fill="#2b2b2b" opacity=".45"/>
        </pattern>
        <mask id="m-rind-hole">
          <rect width="1000" height="620" fill="#fff"/>
          <circle cx="560" cy="322" r="22" fill="#000"/>
        </mask>
        <filter id="m-shadow" x="-5%" y="-5%" width="110%" height="110%">
          <feDropShadow dx="2" dy="3" stdDeviation="3" flood-color="#1d3b52" flood-opacity=".35"/>
        </filter>
        <radialGradient id="m-glass" cx=".5" cy=".5" r=".5">
          <stop offset="0" stop-color="#b6ff9a" stop-opacity=".55"/><stop offset="1" stop-color="#b6ff9a" stop-opacity="0"/>
        </radialGradient>
        <marker id="m-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0L10 5L0 10z" fill="#9e1b16"/>
        </marker>
      </defs>

      <rect width="1000" height="620" fill="url(#m-sea)"/>
      <g class="map-grid">
        ${[100, 200, 300, 400, 500].map(y => `<path d="M0 ${y}H1000"/>`).join('')}
        ${[125, 250, 375, 500, 625, 750, 875].map(x => `<path d="M${x} 0V620"/>`).join('')}
      </g>
      <g class="map-sea-labels">
        <text x="30" y="150" transform="rotate(-90 30 150)">THE WESTERN DEEP</text>
        <text x="702" y="300" transform="rotate(-80 702 300)">THE GREAT BRINE</text>
        <text x="650" y="560">SOUTHERN SHALLOWS</text>
        <text x="700" y="600" class="tiny">THE GLASS</text>
      </g>

      <circle cx="556" cy="568" r="44" fill="url(#m-glass)"/>

      <g filter="url(#m-shadow)">${regionShapes}</g>

      <g class="layer-war">
        <polygon points="${regions.find(region => region.id === 'melon').pts}" fill="url(#m-hatch)" pointer-events="none"/>
        <polygon points="${rindland.pts}" fill="url(#m-hatch)" mask="url(#m-rind-hole)" pointer-events="none"/>
        <polygon points="${orangina.pts}" fill="url(#m-hatch)" pointer-events="none"/>
        <circle cx="560" cy="322" r="22" fill="none" stroke="#1f5a2a" stroke-width="2.5" stroke-dasharray="4 3" pointer-events="none"/>
        <path d="M360 214L446 222" stroke="#9e1b16" stroke-width="3.5" fill="none" marker-end="url(#m-arrow)"/>
        <path d="M360 316L520 318" stroke="#9e1b16" stroke-width="3.5" fill="none" marker-end="url(#m-arrow)"/>
        <path d="M356 392L448 400Q520 395 540 345" stroke="#9e1b16" stroke-width="3.5" fill="none" marker-end="url(#m-arrow)"/>
        <path d="M497 165L485 230L490 300L478 360L470 418" stroke="#1f5a2a" stroke-width="2.5" stroke-dasharray="3 4" fill="none"/>
        <text x="474" y="384" class="map-note" transform="rotate(-80 474 384)">Rind Line (fallen)</text>
      </g>
      <polygon points="${regions.find(region => region.id === 'patch').pts}" fill="url(#m-hatch-gray)" pointer-events="none"/>

      <path class="map-river" d="M468 166Q500 210 522 240T556 312Q590 340 637 344"/>
      <path class="map-river" d="M404 156Q412 230 398 300T382 404"/>

      <g class="map-bahamango" data-file="Bahamango Islands" data-name="Bahamango Islands (destroyed)" data-status="Destroyed by the Pear Imperium, 12 Highsun 1052.">
        <circle cx="536" cy="548" r="8"/><circle cx="570" cy="552" r="6"/><circle cx="586" cy="575" r="4.5"/>
        <circle cx="546" cy="586" r="3.5"/><circle cx="520" cy="566" r="4"/>
      </g>

      <g class="layer-labels">${regionLabels}</g>
      <g class="layer-cities">${cityMarks}</g>
      <g class="layer-camps">${campMarks}</g>

      <text x="996" y="614" text-anchor="end" class="map-credit">Rindhaven Office of Records. Drawn from Rind Guard survey sheets.</text>
    </svg>`;
  }

  window.WorldMap = { render, regions };
})();
