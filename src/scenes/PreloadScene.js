export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload() {
    this.load.image('maluch', 'Fiat 126.png');
    // Locked roster previews — not drivable yet.
    this.load.image('syrena-sport', 'SFO Syrena Sport.png');
    this.load.image('syrena-100', 'FSO Syrena 100.png');
    this.load.image('cappuccino', 'Suzuki Cappuccino.png');
    this.load.image('trabant', 'Trabant 601.png');
    this.load.image('polonez', 'FSO Polonez.png');
    this.load.image('ogar', 'FSO Ogar.png');
    this.load.image('fso-1300', 'FSO 1300 Coupe.png');
    this.load.image('fso-125p-coupe', 'Polski Fiat 125 Coupe.png'); // 1971 2+2 study
    this.load.image('mini-cooper', 'Morris Mini Cooper.png');
    this.load.image('fiat-500', 'Fiat Nuova 500.png');
    this.load.image('ferrari-f40', 'Ferrari F40.png');
    this.load.image('prius', 'Toyota Prius XW10.png');
    this.load.image('ev1', 'GM EV1.png');
    this.load.image('land-cruiser', 'Toyota Land Cruiser J40.png');
    this.load.image('c2p', 'C2P.png'); // first tracked vehicle
    // FSC Star 25/27 share one cab-and-chassis sprite; the flatbed is a
    // selectable 640x480 overlay that lands on the same canvas.
    this.load.image('star-25', 'FSC Star 25.png');
    // Żuk bodies: the early A-05, the A-07 towos and the late A-13.
    this.load.image('zuk-a05', 'FSC Zuk A-05.png');
    this.load.image('zuk-a07', 'FSC Zuk A-07.png');
    this.load.image('zuk-a13', 'FSC Zuk A-13.png');
    this.load.image('star-flatbed', 'Assets/FSC Star 25 flatbed.png');
    // VW Golf Mk I family: hatchback, GTI and the Karmann Cabriolet.
    this.load.image('golf-mk1', 'VW Golf Mk I.png');
    this.load.image('golf-gti', 'VW Golf Mk I GTi.png');
    this.load.image('golf-cabrio', 'VW Golf Mk I Cabrio.png');
    // VW Type 1 Beetle family: plain shell (1200/1600/1600i), 1300 saloon,
    // wide Super Beetle shell (1302/1302 S/1303 S) and two Karmann cabriolets.
    this.load.image('beetle', 'VW Type 1 Beetle.png');
    this.load.image('beetle-1300', 'VW Type 1 Beetle 1300.png');
    this.load.image('beetle-1303', 'VW Type 1 Beetle 1303.png');
    this.load.image('beetle-1303-cabrio', 'VW Type 1 Beetle 1303 Cabriolet.png');
    this.load.image('beetle-1500-cabrio', 'VW Type 1 Beetle 1500 Cabriolet.png');
    // Half-track sprite supplied separately — drop the PNG in as C4P.png.
    this.load.image('c4p-halftrack', 'C4P.png');
    // Peel P50: world's smallest production car; both variants share art.
    this.load.image('peel-p50', 'Peel P50.png');
    // 1968 Oldsmobile Delta 88: one 4-door sedan sprite for all three variants.
    this.load.image('oldsmobile-delta-88', '1968 Oldsmobile Delta 88.png');
    // Optional paint trim overlay; transparent background = no ink (see paint.js).
    this.load.image('paint-trim', 'texture trim.png');
    // Rust/dust layer for as-found barn finds (see paint.js).
    this.load.image('rust-overlay', 'Assets/rust-dirt-dust.png');
    // On-foot mode: a still body plus two alternating leg frames, all drawn
    // on the same 640x480 canvas so they layer exactly over each other.
    this.load.image('humie-still', 'Assets/humie/human still.png');
    this.load.image('humie-left', 'Assets/humie/legs left.png');
    this.load.image('humie-right', 'Assets/humie/legs right.png');
    // Visual tuning bolt-ons for the 126 (same 640x480 canvas as the sprite).
    // Source filenames are kept verbatim, including the original typos.
    this.load.image('tune-back-spoiler', 'Assets/tuning/Fiat 126 back spioler.png');
    this.load.image('tune-mini-wing', 'Assets/tuning/Fiat 126 Mini Integrale spoiler.png');
    this.load.image('tune-rear-louver', 'Assets/tuning/Fiat 126 rear window louver.png');
    this.load.image('tune-roof-spoiler', 'Assets/tuning/Fiat 126 roof spoiler.png');
    this.load.image('tune-roof-spoiler-ii', 'Assets/tuning/Fiat 126 roof spoiler2.png');
    this.load.image('tune-front-grille', 'Assets/tuning/Fiat 126 trunk grils.png');
    // Żuk A-13 camping annex, same 640x480 overlay canvas as the van.
    this.load.image('zuk-tent', 'Assets/tuning/FSC Zuk tent.png');
    // Roof cargo: every manifest in Assets/delivery, from a single small crate
    // to the nine-crate stack. Delivery events fit one of these to the roof;
    // jobs draw any of them as the paid load.
    this.load.image('cargo-small', 'Assets/delivery/3 Small wooden crate.png');
    this.load.image('cargo-small-1', 'Assets/delivery/Small wooden crate.png');
    this.load.image('cargo-small-2', 'Assets/delivery/2 Small wooden crate.png');
    this.load.image('cargo-small-6', 'Assets/delivery/6 Small wooden crate.png');
    this.load.image('cargo-small-9', 'Assets/delivery/9 Small wooden crate.png');
    this.load.image('cargo-big', 'Assets/delivery/Big wooden crate.png');
    this.load.image('cargo-medium', 'Assets/delivery/2 Medium wooden crate.png');
    this.load.image('cargo-medium-1', 'Assets/delivery/Medium wooden crate.png');
    this.load.image('cargo-medium-3', 'Assets/delivery/3 Medium wooden crate.png');
    // Fitted to the roof for a taxi shift (collected at the home garage).
    this.load.image('taxi-sign', 'Assets/Taxi sign.png');
    // Towable utility trailer (same 640x480 canvas convention as the cars).
    this.load.image('utility-trailer', 'Assets/Small utility trailer.png');
    // Muchowiec: park aircraft. Source filenames are kept verbatim.
    this.load.image('cesssna-172', 'Assets/Cesssna 172.png');
    this.load.image('l-39c-albatros', 'Assets/L-39C Albatros.png');
    this.add
      .text(640, 360, 'loading the roster...', {
        fontFamily: '"Courier New", monospace',
        fontSize: '16px',
        color: '#9a8f7c',
      })
      .setOrigin(0.5);
  }

  create() {
    this.scene.start('Menu');
  }
}
