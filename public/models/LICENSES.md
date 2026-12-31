# Model licences

| File | Source | Licence |
|---|---|---|
| airliner.glb | Built for Wait Wut?! in Blender (retired first airliner; current model is airplane.glb from blender/Airplane.blend) | Own work |
| airplane.glb | Built for Wait Wut?! in Blender (blender/Airplane.blend), A320-class, traced to the owner's A320 side drawing | Own work |
| cabin-window.glb | Built for Wait Wut?! in Blender (blender/Cabin Window.blend) | Own work |
| hatchback-car.glb | Built for Wait Wut?! in Blender (blender/Hatchback Car.blend, builder blender/hatchback_v5.py + hatchback_interior.py). Proportions of a compact premium hatchback from published dimensions; our own design details and colour, no badges, grille or lamp graphics of a real maker | Own work |

Stylised, no real airline livery, no scanned or photographic textures.
airliner-meta.json: window and door positions in metres (Blender Z-up, nose +X, right side = -Y).
hatchback-car-meta.json / hatchback-car-parts.json: dimensions, fuel door + gauge positions, layers and hinges (Blender Z-up metres, nose +X, right side -Y).
| horse.glb, carriage.glb, coach-carriage.glb, person.glb, motor-car-1886.glb | Built for Wait Wut?! in Blender (blender/Horse.blend, Carriage.blend, Coach Carriage.blend, Person.blend, Motor Car 1886.blend; builders are text blocks inside each file). Period vehicles sized from museum/published dimensions; generic design, no maker badges | Own work |
| characters/character-remy.glb, -pete, -megan, -kate, -louise; characters/mixamo-animations.glb | Adobe Mixamo characters and animations, downloaded by the owner's Mixamo account on 13 Dec 2026 (FBX), converted in Blender (textures 1024 px JPEG; actions on one rig as NLA clips). Originals: ~/WaitWut-3D/characters/ on the owner's Mac | Mixamo terms: free to use in personal and commercial projects (videos included); not to be redistributed as standalone assets, so keep this repo private |

Mixamo people are an owner-approved exception (13 Dec) to "stylised only": semi-realistic, painted textures, no scans of real people.
| airliner-a320neo.glb | FlightGear A320-family (github.com/legoboyvdlp/A320-family), exported 17 Dec 2026 from Airliner A320neo.blend; our white paint, no livery | GPL-2.0 · Josh Davidson, Jonathan Redpath, merspieler, Matthew Maring, Thorsten Herrmann, Semir Gebran (credit in the post) |
| airliner-777.glb | FlightGear 777-300ER (github.com/FGMEMBERS/777), converted 31 Dec 2026 with scripts/ac2glb.py; its blank 777-300 paint kit, no livery; engine covers slide | GPL-2.0 · Syd Adams, Karla and team (credit in the post) |

## Sky HDRIs (public/env/), added 17 Dec 2026
- `kloofendal_43d_clear_puresky_2k.hdr`: "Kloofendal 43d Clear (Pure Sky)" by Greg Zaal, Poly Haven, CC0. https://polyhaven.com/a/kloofendal_43d_clear_puresky
- `kloofendal_48d_partly_cloudy_puresky_4k.hdr`: "Kloofendal 48d Partly Cloudy (Pure Sky)" by Greg Zaal (sky edits: Jarod Guest), Poly Haven, CC0. https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky
CC0 needs no credit; kept in the repo (not fetched at render time) so renders never depend on the network.
- `qwantani_dusk_2_puresky_4k.hdr`: "Qwantani Dusk 2 (Pure Sky)" by Greg Zaal and Jarod Guest, Poly Haven, CC0. https://polyhaven.com/a/qwantani_dusk_2_puresky
- `belfast_sunset_puresky_4k.hdr`: "Belfast Sunset (Pure Sky)" by Greg Zaal, Dimitrios Savva and Jarod Guest, Poly Haven, CC0. https://polyhaven.com/a/belfast_sunset_puresky

## Sedan (tyre birthday, 19 Dec 2026)
- `sedan-car.glb`: exported from `Sedan Car.blend` on the owner's Mac (wheels and tyres removed; ours go on in code), textures resized to 2048 px WebP. Original: "Generic Sedan Car" by MMCWorks, CC BY 4.0 (Fab). Credit in the post description: "Generic Sedan Car by MMCWorks (CC BY 4.0)".
- `public/textures/concrete_floor_03_*_2k.jpg`: "Concrete Floor 03" by Poly Haven, CC0. https://polyhaven.com/a/concrete_floor_03
- `public/textures/grass_ground_*_2k.jpg`: "Grass Ground" by Poly Haven, CC0. https://polyhaven.com/a/grass_ground

## Seatbelt lock (23 Dec 2026)
- `sedan-interior.glb`: seats, wheel, door cards and pillars of "Generic Sedan Car" by MMCWorks (CC BY 4.0), smoothed in Blender. Same credit line as the sedan.
- `characters/kate-jacket.glb`: own work (blender/kate_jacket.py), fitted to the Mixamo character Kate; keep the repo private.
- The belt reel (`src/belt/reel.tsx`): own work in code, layout from makers' patents.

## ABS brakes (25 Dec 2026)
- `abs/sofa_02`, `Sofa_01`, `modern_arm_chair_01`, `throw_pillows_01`, `cardboard_box_01`, `street_lamp_01`, `planter_box_01`, `CoffeeCart_01`, `facade` (from "Modular Urban Apartments Facade", thinned): Poly Haven, CC0. No credit needed.
- Textures `asphalt_04`, `concrete_pavers`, `denim_fabric`: Poly Haven, CC0. Sky/light `env/city_bluehour_2k.hdr`, `env/city_sky_2k.hdr`: made from "Neuer Zollhof", Poly Haven, CC0.
- `abs/corner.glb` (wheel, brake, sensor), `abs/unit.glb` (ABS unit), `abs/shoe.glb`: own work, `physics/brake_model.py`. Sofa movement: own simulation, `physics/sofa.py`.
- Hero car: Generic Sedan Car by MMCWorks, CC BY 4.0 (credit in the post).

## Headrest (31 Dec 2026)
- `headrest/glass.glb` (glass figure: skin, spine, neck discs, ribs, skull; built by `blender/headrest_glass_body.py`): adapted from Ecorche (github.com/Charleeh/ecorche),
  CC BY-SA 4.0, which builds on BodyParts3D (c) The Database Center for Life Science and Z-Anatomy by Gauthier Kervyn, CC BY-SA 4.0. Our adapted file stays CC BY-SA 4.0.
  **Credit in the post:** "Anatomy: Ecorche / BodyParts3D (c) DBCLS / Z-Anatomy, CC BY-SA 4.0, modified".
- `headrest/seat.glb` (seat, headrest, bars): own work, `blender/headrest_seat.py`.
