// Free keys for the satellite map screen (map.html). Every one is optional: with none, the
// screen still works on Esri's public imagery tiles and OpenStreetMap.
// These keys are visible to visitors by design: lock each one to https://htu-campus-map.vercel.app
// in the provider's dashboard.
export const KEYS = {
  esri: '',      // ArcGIS Location Platform (free tier, no card): basemap tiles
  maptiler: '',  // MapTiler Cloud free plan: backup satellite imagery
  ors: '',       // openrouteservice free plan: walking directions drawn on the map
};
