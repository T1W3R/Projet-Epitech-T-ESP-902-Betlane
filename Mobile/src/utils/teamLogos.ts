/**
 * Mapping logo_id (from teams table) to the local asset.
 * Must match the logos in CreateTeamScreen.
 */
const LOGO_SOURCES: Record<string, any> = {
  alpine: require("../../assets/logo/alpine.png"),
  aston_martin: require("../../assets/logo/aston_martin.png"),
  ferrari: require("../../assets/logo/ferrari.png"),
  haas: require("../../assets/logo/haas.png"),
  mclaren: require("../../assets/logo/mclaren.png"),
  mercedes: require("../../assets/logo/mercedes.png"),
  racing_bulls: require("../../assets/logo/racing_bulls.png"),
  redbull: require("../../assets/logo/redbull.png"),
  cadillac: require("../../assets/logo/cadillac.png"),
  audi: require("../../assets/logo/audi.png"),
  williams: require("../../assets/logo/williams.png"),
  stake: require("../../assets/logo/stake.png"),
};

export function getTeamLogoSource(logoId: string | null | undefined): any {
  if (!logoId) return null;
  const normalized = logoId.toLowerCase().replace(/\s+/g, "_");
  return LOGO_SOURCES[normalized] ?? null;
}
