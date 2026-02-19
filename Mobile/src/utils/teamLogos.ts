/**
 * Mapping logo_id / teamId (API f1api.dev) to the local asset.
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
  rb: require("../../assets/logo/racing_bulls.png"),
  redbull: require("../../assets/logo/redbull.png"),
  red_bull: require("../../assets/logo/redbull.png"),
  cadillac: require("../../assets/logo/cadillac.png"),
  audi: require("../../assets/logo/audi.png"),
  williams: require("../../assets/logo/williams.png"),
  stake: require("../../assets/logo/stake.png"),
  sauber: require("../../assets/logo/cadillac.png"),
};

export function getTeamLogoSource(logoId: string | null | undefined): any {
  if (!logoId) return null;
  const normalized = logoId.toLowerCase().replace(/\s+/g, "_");
  return LOGO_SOURCES[normalized] ?? null;
}

/** Maps teamId (from f1api.dev) to logo asset. */
export function getTeamLogoByTeamId(teamId: string | null | undefined): any {
  return getTeamLogoSource(teamId);
}

/** Maps team name to logo asset (for drivers/qualifying when logo_id is not available). */
export function getTeamLogoByTeamName(teamName: string | null | undefined): any {
  if (!teamName) return null;
  const teamLower = teamName.toLowerCase();
  if (teamLower.includes("red bull")) return LOGO_SOURCES.redbull;
  if (teamLower.includes("mercedes")) return LOGO_SOURCES.mercedes;
  if (teamLower.includes("ferrari")) return LOGO_SOURCES.ferrari;
  if (teamLower.includes("mclaren")) return LOGO_SOURCES.mclaren;
  if (teamLower.includes("aston martin")) return LOGO_SOURCES.aston_martin;
  if (teamLower.includes("alpine")) return LOGO_SOURCES.alpine;
  if (teamLower.includes("alpha tauri") || teamLower.includes("rb") || teamLower.includes("racing bulls"))
    return LOGO_SOURCES.racing_bulls;
  if (teamLower.includes("haas")) return LOGO_SOURCES.haas;
  if (teamLower.includes("williams")) return LOGO_SOURCES.williams;
  if (teamLower.includes("sauber") || teamLower.includes("kick") || teamLower.includes("cadillac"))
    return LOGO_SOURCES.cadillac;
  if (teamLower.includes("audi")) return LOGO_SOURCES.audi;
  if (teamLower.includes("stake")) return LOGO_SOURCES.stake;
  return null;
}
