// Where the 3D campus sits on the Earth. The scene is in metres with the main gate at (0, 0)
// and the road running towards -z. First fix from the GPS in DNY's walk videos (4 decimals):
// outside the gate 6.5923, 0.4702 and at the auditorium / zebra crossing 6.5915, 0.4696, which
// is 96 m down the road in the scene. Checked against Esri imagery (2026-12-14): the road
// direction matched; the GPS "gate" point was ~50 m outside the real gate arch (the white
// bar across both lanes in the imagery), so the origin is moved onto the arch.
export const GEO = {
  lat: 6.59194, lon: 0.46993, // the gate arch, scene (0, 0)
  bearing: 216.9,             // compass direction of the scene's -z axis (down the road), degrees
  scale: 1,
};
