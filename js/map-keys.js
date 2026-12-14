// Free keys for the satellite map screen (map.html). Every one is optional: with none, the
// screen still works on Esri's public imagery tiles and OpenStreetMap.
// These keys are visible to visitors by design: lock each one to https://htu-campus-map.vercel.app
// in the provider's dashboard.
export const KEYS = {
  esri: '',      // ArcGIS Location Platform (free tier, no card): basemap tiles
  maptiler: '07aFvixqUiZ05t8oCIvX',  // MapTiler Cloud free plan: first choice for imagery (locked to htu-campus-map.vercel.app)
  ors: '',       // openrouteservice free plan: walking directions drawn on the map
};
