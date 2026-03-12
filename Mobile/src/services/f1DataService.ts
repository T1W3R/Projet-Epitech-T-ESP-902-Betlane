import { Driver, Race } from "../data/mockData";

export interface LiveTiming {
  session_key: number;
  meeting_key: number;
  driver_number: number;
  date: string;
  lap_number: number;
  position: number;
  gap_to_leader?: number;
  interval_to_position_ahead?: number;
}

export interface LiveRaceData {
  race: Race;
  leaderboard: Driver[];
  status: "green" | "yellow" | "red" | "vsc" | "sc" | "checkered";
  currentLap: number;
  totalLaps: number;
  sessionTime: string;
  flagReason?: string;
  circuitInfo?: {
    circuitName: string;
    circuitKey: number;
    location: string;
    countryCode: string;
    meetingName?: string;
  };
}

class F1DataService {
  private baseUrl = "https://api.openf1.org/v1";
  private isConnected = false;
  private updateInterval: NodeJS.Timeout | null = null;
  private subscribers: ((data: LiveRaceData) => void)[] = [];
  private lastRequestTime: number = 0;
  private minRequestInterval: number = 1000;
  private cache: Map<string, { data: any; timestamp: number }> = new Map();
  /** Cache court pour les données live (position, race_control) - mises à jour ~4s par OpenF1 */
  private cacheTimeout: number = 3000;

  private getSimulatedDate(): Date {
    // Utilise la date actuelle en temps réel
    return new Date();
  }

  private getSimulatedDateEnd(): Date {
    // Utilise la date actuelle + 2 heures pour couvrir une fenêtre large
    const now = new Date();
    now.setHours(now.getHours() + 2);
    return now;
  }

  /**
   * Récupère les données de la session en cours ou la dernière session
   */
  async getCurrentSession() {
    try {
      const now = new Date();
      const nowISO = now.toISOString();
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date(now);
      todayEnd.setHours(23, 59, 59, 999);

      console.log("[F1DataService] Récupération données en temps réel");

      // 1. Cherche une session en cours aujourd'hui
      const activeSessionUrl = `${this.baseUrl}/sessions?date_start<=${nowISO}&date_end>=${nowISO}&session_type=Race`;
      console.log(
        "[F1DataService] Recherche session en cours:",
        activeSessionUrl
      );

      const activeResponse = await this.fetchWithRateLimit(
        activeSessionUrl,
        "active-session"
      );

      if (activeResponse.ok) {
        const activeSessions = await activeResponse.json();
        if (activeSessions.length > 0) {
          const session = activeSessions[0];
          console.log(
            "[F1DataService] Session en cours trouvée:",
            session.session_key,
            `(${session.date_start} - ${session.date_end})`
          );
          return session;
        }
      }

      // 2. Si pas de session en cours, cherche les sessions d'aujourd'hui
      const todayUrl = `${
        this.baseUrl
      }/sessions?date_start>=${todayStart.toISOString()}&date_start<=${todayEnd.toISOString()}&session_type=Race`;
      console.log(
        "[F1DataService] Recherche sessions d'aujourd'hui:",
        todayUrl
      );

      const todayResponse = await this.fetchWithRateLimit(
        todayUrl,
        "today-sessions"
      );

      if (todayResponse.ok) {
        const todaySessions = await todayResponse.json();
        if (todaySessions.length > 0) {
          // Trie par date et prend la plus récente
          todaySessions.sort(
            (a: any, b: any) =>
              new Date(b.date_start).getTime() -
              new Date(a.date_start).getTime()
          );
          const session = todaySessions[0];
          console.log(
            "[F1DataService] Session d'aujourd'hui trouvée:",
            session.session_key
          );
          return session;
        }
      }

      // 3. Si aucune session aujourd'hui, cherche la dernière session Race terminée
      console.log(
        "[F1DataService] Aucune session aujourd'hui, recherche de la dernière course"
      );
      const lastSessionUrl = `${this.baseUrl}/sessions?date_end<=${nowISO}&session_type=Race`;

      const lastResponse = await this.fetchWithRateLimit(
        lastSessionUrl,
        "last-session"
      );

      if (lastResponse.ok) {
        const lastSessions = await lastResponse.json();
        if (lastSessions.length > 0) {
          // Trie par date_end décroissante et prend la plus récente
          lastSessions.sort(
            (a: any, b: any) =>
              new Date(b.date_end).getTime() - new Date(a.date_end).getTime()
          );
          const session = lastSessions[0];
          console.log(
            "[F1DataService] Dernière session trouvée:",
            session.session_key,
            `(terminée le ${session.date_end})`
          );
          return session;
        }
      }

      console.log("[F1DataService] Aucune session Race trouvée");
      return null;
    } catch (error) {
      console.error(
        "[F1DataService] Erreur lors de la récupération de la session:",
        error
      );
      return null;
    }
  }

  /**
   * Récupère les données de tours depuis l'endpoint /laps
   */
  async getLapsData(sessionKey: number): Promise<any[]> {
    try {
      const url = `${this.baseUrl}/laps?session_key=${sessionKey}`;
      console.log("[F1DataService] Récupération données de tours:", url);

      const response = await this.fetchWithRateLimit(url, `laps-${sessionKey}`);

      if (!response.ok) {
        console.error("[F1DataService] Erreur HTTP laps:", response.status);
        return [];
      }

      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        console.log(
          "[F1DataService] Données de tours récupérées:",
          data.length,
          "tours"
        );
        return data;
      }
      return [];
    } catch (error) {
      console.error("[F1DataService] Erreur récupération laps:", error);
      return [];
    }
  }

  /**
   * Récupère les écarts au leader depuis /intervals (disponible pendant les courses)
   * L'endpoint /position n'a pas gap_to_leader, donc on utilise /intervals
   */
  private async getLiveIntervals(
    sessionKey: number,
    useLatest?: boolean
  ): Promise<Map<number, number | string>> {
    try {
      const key = useLatest ? "latest" : sessionKey;
      const url = `${this.baseUrl}/intervals?session_key=${key}`;
      const response = await this.fetchWithRateLimit(
        url,
        `intervals-${sessionKey}`
      );
      if (!response.ok) return new Map();
      const data = await response.json();
      if (!Array.isArray(data) || data.length === 0) return new Map();
      const latestByDriver = new Map<
        number,
        { gap: number | string; date: number }
      >();
      data.forEach((item: any) => {
        const driverNum = item.driver_number;
        if (driverNum == null || item.gap_to_leader == null) return;
        const itemDate = new Date(item.date || 0).getTime();
        const gap =
          typeof item.gap_to_leader === "string"
            ? item.gap_to_leader
            : item.gap_to_leader;
        const existing = latestByDriver.get(driverNum);
        if (!existing || itemDate > existing.date) {
          latestByDriver.set(driverNum, { gap, date: itemDate });
        }
      });
      const result = new Map<number, number | string>();
      latestByDriver.forEach((v, k) => result.set(k, v.gap));
      return result;
    } catch {
      return new Map();
    }
  }

  /**
   * Récupère les données de timing en direct
   * L'API OpenF1 retourne les dernières positions pour chaque session
   * Utilise session_key=latest pour les sessions en cours (données mises à jour ~4s)
   */
  async getLiveTiming(
    sessionKey: number,
    useLatest?: boolean
  ): Promise<LiveTiming[]> {
    try {
      const key = useLatest ? "latest" : sessionKey;
      const url = `${this.baseUrl}/position?session_key=${key}`;
      console.log(
        "[F1DataService] Récupération timing pour session:",
        sessionKey
      );

      const response = await this.fetchWithRateLimit(
        url,
        `timing-${sessionKey}-recent`
      );

      if (!response.ok) {
        console.error(
          "[F1DataService] Erreur HTTP timing:",
          response.status,
          response.statusText
        );
        return [];
      }

      const data = await response.json();

      if (!Array.isArray(data) || data.length === 0) {
        // Fallback: récupère toutes les positions de la session
        const allPositionsUrl = `${this.baseUrl}/position?session_key=${key}`;
        const allResponse = await this.fetchWithRateLimit(
          allPositionsUrl,
          `timing-${sessionKey}-all`
        );
        if (allResponse.ok) {
          const allData = await allResponse.json();

          if (Array.isArray(allData) && allData.length > 0) {
            console.log(
              "[F1DataService] Données complètes de la session récupérées:",
              allData.length,
              "enregistrements"
            );

            // Utilise toutes les données disponibles (pas de filtre temporel strict)
            // Les données réelles de la course sont toutes utilisées

            // Prend les dernières positions de chaque pilote
            const latestByDriver = new Map<number, any>();
            allData.forEach((item: any) => {
              const driverNum = item.driver_number;
              if (
                !latestByDriver.has(driverNum) ||
                new Date(item.date) >
                  new Date(latestByDriver.get(driverNum)?.date || 0)
              ) {
                latestByDriver.set(driverNum, item);
              }
            });

            const positions = Array.from(latestByDriver.values()).map(
              (item: any) => ({
                session_key: item.session_key || sessionKey,
                meeting_key: item.meeting_key || 0,
                driver_number: item.driver_number,
                date: item.date,
                lap_number: item.lap_number || 0,
                position: item.position || 0,
                gap_to_leader: item.gap_to_leader,
                interval_to_position_ahead: item.interval_to_position_ahead,
              })
            );
            console.log(
              "[F1DataService] Positions récupérées depuis données complètes:",
              positions.length,
              "pilotes"
            );
            return positions;
          }
        }
        return [];
      }

      // Si on a des données, on groupe par driver_number et prend la dernière position
      const latestPositions = new Map<number, LiveTiming>();

      data.forEach((item: any) => {
        const driverNum = item.driver_number;
        if (driverNum) {
          if (
            !latestPositions.has(driverNum) ||
            new Date(item.date || 0) >
              new Date(latestPositions.get(driverNum)!.date)
          ) {
            latestPositions.set(driverNum, {
              session_key: item.session_key || sessionKey,
              meeting_key: item.meeting_key || 0,
              driver_number: driverNum,
              date: item.date,
              lap_number: item.lap_number || 0,
              position: item.position || 0,
              gap_to_leader: item.gap_to_leader,
              interval_to_position_ahead: item.interval_to_position_ahead,
            });
          }
        }
      });

      const positions = Array.from(latestPositions.values());
      const lapsInData = positions
        .map((p) => p.lap_number)
        .filter((l) => l > 0);
      const maxLapInPositions =
        lapsInData.length > 0 ? Math.max(...lapsInData) : 0;
      console.log(
        "[F1DataService] Données timing traitées pour période 21h20-22h:",
        positions.length,
        "pilotes",
        maxLapInPositions > 0
          ? `(Max lap: ${maxLapInPositions})`
          : "(Pas de lap_number dans les données)"
      );
      return positions;
    } catch (error) {
      console.error("Erreur lors de la récupération du timing:", error);
      return [];
    }
  }

  /**
   * Teste la connectivité de l'API
   */
  async testConnection(): Promise<{
    success: boolean;
    message: string;
    data?: any;
  }> {
    try {
      console.log("[F1DataService] Test de connexion à l'API...");
      const testUrl = `${this.baseUrl}/sessions?limit=1`;

      const response = await this.fetchWithRateLimit(
        testUrl,
        "test-connection"
      );

      if (!response.ok) {
        return {
          success: false,
          message: `Erreur HTTP ${response.status}: ${response.statusText}`,
        };
      }

      const data = await response.json();
      console.log("[F1DataService] Test réussi:", data);

      return {
        success: true,
        message: "Connexion réussie à l'API OpenF1",
        data,
      };
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Erreur inconnue";
      console.error("[F1DataService] Erreur de connexion:", errorMessage);

      return {
        success: false,
        message: `Erreur de connexion: ${errorMessage}`,
      };
    }
  }

  /**
   * Récupère les informations des pilotes depuis l'API OpenF1
   * Basé sur la doc: GET /drivers avec session_key
   */
  async getDriversInfo(
    sessionKey: number
  ): Promise<
    Record<number, { name: string; team: string; id: string; acronym: string }>
  > {
    try {
      const url = `${this.baseUrl}/drivers?session_key=${sessionKey}`;
      console.log("[F1DataService] Récupération infos pilotes:", url);

      const response = await this.fetchWithRateLimit(
        url,
        `drivers-${sessionKey}`
      );

      if (!response.ok) {
        console.error("[F1DataService] Erreur HTTP drivers:", response.status);
        return this.getDriverNumberMap();
      }

      const drivers = await response.json();
      console.log("[F1DataService] Pilotes récupérés:", drivers.length);

      const driverMap: Record<
        number,
        { name: string; team: string; id: string; acronym: string }
      > = {};

      drivers.forEach((driver: any) => {
        if (driver.driver_number) {
          driverMap[driver.driver_number] = {
            name:
              driver.name_acronym ||
              driver.full_name?.split(" ").pop() ||
              `DRV${driver.driver_number}`,
            team: driver.team_name || "Unknown",
            id:
              driver.name_acronym?.toLowerCase() ||
              `driver-${driver.driver_number}`,
            acronym: driver.name_acronym || driver.driver_number.toString(),
          };
        }
      });

      return driverMap;
    } catch (error) {
      console.error("[F1DataService] Erreur récupération drivers:", error);
      return this.getDriverNumberMap(); // Fallback
    }
  }

  /**
   * Convertit les données OpenF1 en format Driver
   * @param intervalsMap écarts au leader depuis /intervals (l'endpoint /position n'en a pas)
   */
  private async convertToDriverFormat(
    timingData: LiveTiming[],
    sessionKey: number,
    intervalsMap?: Map<number, number | string>
  ): Promise<Driver[]> {
    const drivers: Driver[] = [];

    // Récupère les infos des pilotes depuis l'API
    const driverInfoMap = await this.getDriversInfo(sessionKey);

    timingData.forEach((timing) => {
      const driverInfo = driverInfoMap[timing.driver_number] || {
        name: `DRV${timing.driver_number}`,
        team: "Unknown",
        id: `driver-${timing.driver_number}`,
        acronym: timing.driver_number.toString(),
      };

      const gapFromTiming = timing.gap_to_leader;
      const gapFromIntervals = intervalsMap?.get(timing.driver_number);
      let points = 0;
      let gapDisplay: string | undefined;
      if (gapFromTiming != null && typeof gapFromTiming === "number") {
        points = gapFromTiming;
      } else if (typeof gapFromIntervals === "number") {
        points = gapFromIntervals;
      } else if (typeof gapFromIntervals === "string") {
        gapDisplay = gapFromIntervals;
      }

      drivers.push({
        id: driverInfo.id,
        name: driverInfo.acronym || driverInfo.name,
        team: driverInfo.team,
        position: timing.position,
        points,
        gapDisplay,
        status: "racing",
      });
    });

    return drivers.sort((a, b) => a.position - b.position);
  }

  /**
   * Récupère les données complètes de la course en direct
   */
  async getLiveRaceData(): Promise<LiveRaceData | null> {
    try {
      console.log("[F1DataService] Récupération des données live...");
      const session = await this.getCurrentSession();

      if (!session) {
        console.log("[F1DataService] Aucune session trouvée");
        return null;
      }

      // Vérifie si la session est terminée
      const now = new Date();
      const sessionEnd = new Date(session.date_end);
      const isFinished = now > sessionEnd;

      console.log(
        "[F1DataService] Session trouvée:",
        session.session_key,
        isFinished ? "(TERMINÉE)" : "(EN COURS)"
      );

      const useLatest = !isFinished;
      const timingPromise = this.getLiveTiming(
        session.session_key,
        useLatest
      );
      const intervalsPromise = this.getLiveIntervals(
        session.session_key,
        useLatest
      );
      const raceStatusPromise = this.determineRaceStatus(
        session.session_key,
        useLatest
      );
      const circuitPromise = this.getCircuitInfo(session.meeting_key);
      const lapsPromise = this.getLapsData(session.session_key);

      const [timingData, intervalsMap] = await Promise.all([
        timingPromise,
        intervalsPromise,
      ]);

      if (timingData.length === 0) {
        console.log("[F1DataService] Aucune donnée de timing disponible");
        return null;
      }

      const leaderboard = await this.convertToDriverFormat(
        timingData,
        session.session_key,
        intervalsMap
      );
      let [raceStatus, circuitInfo, lapsData] = await Promise.all([
        raceStatusPromise,
        circuitPromise,
        lapsPromise,
      ]);

      // Si la session est terminée, force le statut à "checkered"
      if (isFinished && raceStatus.status !== "checkered") {
        raceStatus = {
          status: "checkered",
          reason: "Course terminée",
        };
        console.log(
          "[F1DataService] Session terminée, statut forcé à checkered"
        );
      }

      // Calcule le tour actuel depuis les données de timing ou de tours
      let maxLap = Math.max(...timingData.map((t) => t.lap_number || 0), 0);

      // Si pas de lap_number dans les données de position, utilise les données de tours
      if (maxLap === 0 && lapsData.length > 0) {
        maxLap = Math.max(...lapsData.map((l) => l.lap_number || 0), 0);
        console.log(
          "[F1DataService] Tour actuel depuis données /laps:",
          maxLap
        );
      }

      // Si toujours pas de données, calcule depuis la date réelle des données
      let currentLap = maxLap;
      if (currentLap === 0) {
        // Utilise la date la plus récente des données de timing pour calculer le temps écoulé
        const latestTimingDate =
          timingData.length > 0
            ? Math.max(...timingData.map((t) => new Date(t.date).getTime()))
            : null;

        if (latestTimingDate) {
          const sessionStart = new Date(session.date_start);
          const timeElapsed = latestTimingDate - sessionStart.getTime();

          if (timeElapsed > 0) {
            // Estimation basée sur le circuit de Mexico City (environ 4.3km, vitesse moyenne ~200 km/h)
            // Temps moyen par tour: environ 77 secondes
            const estimatedLapTime = 77 * 1000;
            const estimatedLaps = Math.floor(timeElapsed / estimatedLapTime);
            currentLap = Math.max(1, estimatedLaps);
            console.log(
              "[F1DataService] Calcul estimé du tour actuel depuis dates réelles:",
              {
                sessionStart: sessionStart.toISOString(),
                latestTimingDate: new Date(latestTimingDate).toISOString(),
                timeElapsedMinutes: (timeElapsed / 60000).toFixed(2),
                estimatedLaps,
                currentLap,
              }
            );
          } else {
            currentLap = 1;
          }
        } else {
          currentLap = 1;
        }
      }

      console.log("[F1DataService] Données live récupérées avec succès:", {
        raceName,
        leaderboardCount: leaderboard.length,
        status: raceStatus.status,
        currentLap: currentLap,
        maxLapFromData: maxLap,
      });

      const defaultDistance = 305.879;
      const defaultLaps = 71;
      const distance = defaultDistance;
      const totalLaps =
        currentLap > 0 ? Math.max(currentLap + 10, defaultLaps) : defaultLaps;

      const raceName =
        circuitInfo?.meetingName ||
        (session.country_name ? `GP ${session.country_name}` : null) ||
        (session.location ? `GP ${session.location}` : null) ||
        circuitInfo?.circuitName ||
        session.circuit_short_name ||
        session.session_name ||
        "Course en direct";

      return {
        race: {
          id: `race-${session.meeting_key}`,
          name: raceName.trim() || "Course en direct",
          circuit:
            circuitInfo?.circuitName ||
            session.circuit_short_name ||
            session.location ||
            "Circuit",
          country: session.country_name || "",
          date: session.date_start || new Date().toISOString(),
          distance: distance,
          laps: totalLaps,
          status: isFinished ? "finished" : "live",
        },
        leaderboard,
        status: raceStatus.status,
        currentLap: currentLap,
        totalLaps: totalLaps,
        sessionTime: new Date().toISOString(),
        flagReason: raceStatus.reason,
        circuitInfo,
      };
    } catch (error) {
      console.error("Erreur lors de la récupération des données live:", error);
      return null;
    }
  }

  /**
   * Récupère les informations de contrôle de course (flags, safety car, etc.)
   * Basé sur la doc OpenF1: GET /race_control
   * Utilise session_key=latest pour les sessions en cours
   */
  async getRaceControl(
    sessionKey: number,
    useLatest?: boolean
  ): Promise<{
    status: LiveRaceData["status"];
    reason?: string;
  }> {
    try {
      // Récupère les derniers événements de race control (dernière minute)
      if (typeof sessionKey !== "number") {
        console.error("[F1DataService] sessionKey invalide:", sessionKey);
        return { status: "green" };
      }

      const key = useLatest ? "latest" : sessionKey;
      const url = `${this.baseUrl}/race_control?session_key=${key}`;
      console.log(
        "[F1DataService] Récupération race control pour session:",
        sessionKey
      );

      const response = await this.fetchWithRateLimit(
        url,
        `race-control-${sessionKey}-recent`
      );

      if (!response.ok) {
        console.error(
          "[F1DataService] Erreur HTTP race_control:",
          response.status
        );
        return { status: "green" };
      }

      const raceControl = await response.json();
      console.log(
        "[F1DataService] Race control data:",
        raceControl.length,
        "événements",
        raceControl.length > 0
          ? `(Dernier: ${raceControl[raceControl.length - 1]?.flag || "N/A"})`
          : ""
      );

      if (!Array.isArray(raceControl) || raceControl.length === 0) {
        console.log("[F1DataService] Aucun événement race control trouvé");
        return { status: "green" };
      }

      // Trie par date et prend le dernier événement (le plus récent)
      raceControl.sort(
        (a: any, b: any) =>
          new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      const latestEvent = raceControl[0];
      console.log(
        "[F1DataService] Dernier événement race control:",
        latestEvent.flag,
        latestEvent.date
      );
      return this.parseRaceControlFlag(latestEvent);
    } catch (error) {
      console.error("[F1DataService] Erreur récupération race control:", error);
      return { status: "green" };
    }
  }

  /**
   * Parse le flag depuis les données de race control de l'API OpenF1
   * L'API retourne un champ "flag" avec des valeurs comme "GREEN", "YELLOW", "RED", etc.
   * et un champ "message" avec le message détaillé
   */
  private parseRaceControlFlag(event: any): {
    status: LiveRaceData["status"];
    reason?: string;
  } {
    const flag = (event.flag || "").toUpperCase().trim();
    const message = (event.message || "").trim();
    const category = (event.category || "").toUpperCase().trim();

    console.log("[F1DataService] Parsing race control event:", {
      flag,
      category,
      message: message.substring(0, 50),
    });

    const irrelevantMessages = [
      "all pass holders",
      "pit lane",
      "access",
      "reminder",
      "notice",
      "information",
      "track limits",
    ];

    const shouldIgnoreMessage =
      message &&
      irrelevantMessages.some((irrelevant) =>
        message.toLowerCase().includes(irrelevant)
      );

    const defaultReason = shouldIgnoreMessage
      ? undefined
      : message || undefined;

    if (flag === "GREEN" || category === "GREEN" || flag.includes("GREEN")) {
      return { status: "green", reason: defaultReason || "Track Clear" };
    } else if (
      flag === "YELLOW" ||
      category === "YELLOW" ||
      flag.includes("YELLOW")
    ) {
      return { status: "yellow", reason: defaultReason || "Course ralentie" };
    } else if (flag === "RED" || category === "RED" || flag.includes("RED")) {
      return { status: "red", reason: defaultReason || "Course arrêtée" };
    } else if (
      flag === "SAFETY_CAR" ||
      flag === "SC" ||
      category === "SAFETY_CAR" ||
      category === "SC" ||
      flag.includes("SAFETY") ||
      message.toLowerCase().includes("safety car")
    ) {
      return { status: "sc", reason: defaultReason || "Safety Car déployé" };
    } else if (
      flag === "VSC" ||
      flag === "VIRTUAL_SAFETY_CAR" ||
      category === "VSC" ||
      flag.includes("VIRTUAL") ||
      message.toLowerCase().includes("virtual safety car")
    ) {
      return {
        status: "vsc",
        reason: defaultReason || "Virtual Safety Car activé",
      };
    } else if (
      flag === "CHECKERED" ||
      flag === "FINISH" ||
      category === "CHECKERED" ||
      flag.includes("CHECKERED") ||
      flag.includes("FINISH") ||
      message.toLowerCase().includes("finish") ||
      message.toLowerCase().includes("checkered")
    ) {
      return {
        status: "checkered",
        reason: defaultReason || "Course terminée",
      };
    }

    const messageLower = message.toLowerCase();
    if (messageLower.includes("yellow")) {
      return { status: "yellow", reason: message };
    } else if (messageLower.includes("red flag")) {
      return { status: "red", reason: message };
    } else if (messageLower.includes("safety car")) {
      return { status: "sc", reason: message };
    } else if (messageLower.includes("virtual safety car")) {
      return { status: "vsc", reason: message };
    }

    console.log(
      "[F1DataService] Flag non reconnu, utilisation de GREEN par défaut:",
      { flag, category, message }
    );
    return { status: "green", reason: defaultReason };
  }

  /**
   * Récupère les informations sur le circuit/meeting
   */
  async getCircuitInfo(
    meetingKey: number
  ): Promise<LiveRaceData["circuitInfo"] | undefined> {
    try {
      const url = `${this.baseUrl}/meetings?meeting_key=${meetingKey}`;
      console.log("[F1DataService] Récupération infos circuit:", url);

      const response = await this.fetchWithRateLimit(
        url,
        `meetings-${meetingKey}`
      );

      if (!response.ok) {
        console.error("[F1DataService] Erreur HTTP meetings:", response.status);
        return undefined;
      }

      const meetings = await response.json();
      if (Array.isArray(meetings) && meetings.length > 0) {
        const meeting = meetings[0];
        return {
          circuitName: meeting.circuit_name || meeting.location || "",
          circuitKey: meeting.circuit_key || 0,
          location: meeting.location || "",
          countryCode: meeting.country_code || "",
          meetingName: meeting.meeting_name,
        };
      }

      return undefined;
    } catch (error) {
      console.error("[F1DataService] Erreur récupération circuit:", error);
      return undefined;
    }
  }

  /**
   * Détermine le statut de la course (green flag, yellow flag, etc.)
   */
  private async determineRaceStatus(
    sessionKey: number,
    useLatest?: boolean
  ): Promise<{ status: LiveRaceData["status"]; reason?: string }> {
    return await this.getRaceControl(sessionKey, useLatest);
  }

  private async fetchWithRateLimit(
    url: string,
    cacheKey?: string
  ): Promise<Response> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;

    if (timeSinceLastRequest < this.minRequestInterval) {
      await new Promise((resolve) =>
        setTimeout(resolve, this.minRequestInterval - timeSinceLastRequest)
      );
    }

    if (cacheKey) {
      const cached = this.cache.get(cacheKey);
      if (cached && now - cached.timestamp < this.cacheTimeout) {
        return new Response(JSON.stringify(cached.data), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    this.lastRequestTime = Date.now();

    let retries = 3;
    while (retries > 0) {
      try {
        const response = await fetch(url);

        if (response.status === 429) {
          const retryAfter =
            parseInt(response.headers.get("Retry-After") || "5") * 1000;
          console.warn(
            `[F1DataService] Rate limit atteint, attente ${retryAfter}ms`
          );
          await new Promise((resolve) => setTimeout(resolve, retryAfter));
          retries--;
          continue;
        }

        if (response.ok && cacheKey) {
          const clone = response.clone();
          const data = await clone.json();
          this.cache.set(cacheKey, { data, timestamp: Date.now() });
        }

        return response;
      } catch (error) {
        retries--;
        if (retries === 0) throw error;
        await new Promise((resolve) =>
          setTimeout(resolve, 1000 * (4 - retries))
        );
      }
    }

    throw new Error("Échec après plusieurs tentatives");
  }

  private getDriverNumberMap(): Record<
    number,
    { name: string; team: string; id: string; acronym: string }
  > {
    return {
      1: { name: "VER", team: "Red Bull", id: "ver", acronym: "VER" },
      11: { name: "PER", team: "Red Bull", id: "per", acronym: "PER" },
      44: { name: "HAM", team: "Mercedes", id: "ham", acronym: "HAM" },
      63: { name: "RUS", team: "Mercedes", id: "rus", acronym: "RUS" },
      16: { name: "LEC", team: "Ferrari", id: "lec", acronym: "LEC" },
      55: { name: "SAI", team: "Ferrari", id: "sai", acronym: "SAI" },
      4: { name: "NOR", team: "McLaren", id: "nor", acronym: "NOR" },
      81: { name: "PIA", team: "McLaren", id: "pia", acronym: "PIA" },
    };
  }

  /**
   * Simule une course en cours avec des données qui évoluent
   */
  private simulateRace(sessionKey?: number): LiveRaceData {
    const baseDrivers = [
      { id: "ver", name: "VER", team: "Red Bull", basePosition: 1 },
      { id: "per", name: "PER", team: "Red Bull", basePosition: 2 },
      { id: "ham", name: "HAM", team: "Mercedes", basePosition: 3 },
      { id: "rus", name: "RUS", team: "Mercedes", basePosition: 4 },
      { id: "lec", name: "LEC", team: "Ferrari", basePosition: 5 },
      { id: "sai", name: "SAI", team: "Ferrari", basePosition: 6 },
      { id: "nor", name: "NOR", team: "McLaren", basePosition: 7 },
      { id: "pia", name: "PIA", team: "McLaren", basePosition: 8 },
      { id: "alo", name: "ALO", team: "Aston Martin", basePosition: 9 },
      { id: "str", name: "STR", team: "Aston Martin", basePosition: 10 },
    ];

    // Simule une évolution de positions avec des variations réalistes
    const currentTime = Date.now();
    const cycleTime = Math.floor(currentTime / 3000); // Change toutes les 3 secondes

    // Utilise un seed basé sur le temps pour créer des variations prévisibles mais variées
    const seed = cycleTime % 100;

    // Simule des dépassements et échanges de positions
    const driversWithVariations = baseDrivers.map((driver, index) => {
      let position = driver.basePosition;

      // Probabilité de changement de position basée sur le seed
      const variation = (seed + index * 7) % 13; // 13 variations différentes

      // Top 3 peut échanger (dépassements fréquents)
      if (index < 3 && variation > 8) {
        const swapPositions = [1, 2, 3];
        position = swapPositions[(variation + index) % 3];
      }
      // Positions 4-6 peuvent échanger occasionnellement
      else if (index >= 3 && index < 6 && variation > 10) {
        const middlePositions = [4, 5, 6];
        const middleIndex = index - 3;
        position = middlePositions[(variation + middleIndex) % 3];
      }
      // Positions 7-10 peuvent avoir quelques changements
      else if (index >= 6 && variation > 11) {
        const backPositions = [7, 8, 9, 10];
        const backIndex = index - 6;
        position = backPositions[(variation + backIndex) % 4];
      }

      // Calcul des points basés sur la position finale
      const pointsMap: Record<number, number> = {
        1: 25,
        2: 18,
        3: 15,
        4: 12,
        5: 10,
        6: 8,
        7: 6,
        8: 4,
        9: 2,
        10: 1,
      };

      // Simule le statut (rarement DNF pour rendre la simulation intéressante)
      const dnfProbability = (seed + index * 11) % 100;
      let status: "racing" | "dnf" | "finished" = "racing";
      if (dnfProbability > 98 && position > 8) {
        status = "dnf";
      }

      return {
        id: driver.id,
        name: driver.name,
        team: driver.team,
        position,
        points: pointsMap[position] || 0,
        status,
      };
    });

    // Assure que les positions sont uniques (gère les collisions)
    const positionMap = new Map<number, number>();
    const finalDrivers = driversWithVariations
      .sort((a, b) => {
        // Tri par position, avec gestion des doublons
        if (a.position === b.position) {
          return a.id.localeCompare(b.id); // Tri alphabétique en cas d'égalité
        }
        return a.position - b.position;
      })
      .map((driver, index) => {
        // Réattribue les positions pour éviter les doublons
        let finalPosition = index + 1;
        if (positionMap.has(driver.position) && driver.position <= 10) {
          // Si la position est déjà prise, trouve la prochaine disponible
          for (let i = driver.position; i <= 10; i++) {
            if (!positionMap.has(i)) {
              finalPosition = i;
              break;
            }
          }
        } else {
          finalPosition = driver.position;
        }
        positionMap.set(finalPosition, driver.position);

        return {
          ...driver,
          position: finalPosition,
        };
      });

    // Calcule le tour actuel (simule un GP de 71 tours, boucle toutes les 5 min)
    const raceProgress = (currentTime % 300000) / 300000;
    const currentLap = Math.min(Math.floor(raceProgress * 71), 71);

    // Détermine le statut de la course (varie plus fréquemment pour la simulation)
    const statusCycle = Math.floor(currentTime / 8000) % 15;
    let raceStatus: LiveRaceData["status"] = "green";
    if (statusCycle === 14) {
      raceStatus = "sc"; // Safety Car environ 1 fois sur 15
    } else if (statusCycle === 13 || statusCycle === 12) {
      raceStatus = "yellow"; // Yellow flag plus souvent
    }

    return {
      race: {
        id: "simulation-2024",
        name: "Simulation de course",
        circuit: "Circuit virtuel",
        country: "Monde",
        date: new Date().toISOString(),
        distance: 305.879,
        laps: 71,
        status: "live",
      },
      leaderboard: finalDrivers,
      status: raceStatus,
      currentLap: currentLap || 1,
      totalLaps: 71,
      sessionTime: new Date().toISOString(),
    };
  }

  /**
   * Retourne des données mockées si l'API n'est pas disponible
   */
  private getMockLiveData(): LiveRaceData {
    return {
      race: {
        id: "mexico-2024",
        name: "GP du Mexique",
        circuit: "Autódromo Hermanos Rodríguez",
        country: "Mexique",
        date: new Date().toISOString(),
        distance: 305.879,
        laps: 71,
        status: "live",
      },
      leaderboard: [
        {
          id: "ver",
          name: "VER",
          team: "Red Bull",
          position: 1,
          points: 25,
          status: "racing",
        },
        {
          id: "per",
          name: "PER",
          team: "Red Bull",
          position: 2,
          points: 18,
          status: "racing",
        },
        {
          id: "ham",
          name: "HAM",
          team: "Mercedes",
          position: 3,
          points: 15,
          status: "racing",
        },
      ],
      status: "green",
      currentLap: 15,
      totalLaps: 71,
      sessionTime: new Date().toISOString(),
    };
  }

  /**
   * Démarre l'écoute des mises à jour en temps réel
   */
  startLiveUpdates(
    callback: (data: LiveRaceData) => void,
    interval: number = 5000
  ) {
    if (this.isConnected) {
      return;
    }

    this.subscribers.push(callback);
    this.isConnected = true;

    // Premier appel immédiat
    this.getLiveRaceData().then((data) => {
      if (data) {
        this.notifySubscribers(data);
      }
    });

    // Mises à jour périodiques
    this.updateInterval = setInterval(async () => {
      const data = await this.getLiveRaceData();
      if (data) {
        this.notifySubscribers(data);
      }
    }, interval);
  }

  /**
   * Arrête l'écoute des mises à jour
   */
  stopLiveUpdates() {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
    this.subscribers = [];
    this.isConnected = false;
  }

  /**
   * Notifie tous les abonnés
   */
  private notifySubscribers(data: LiveRaceData) {
    this.subscribers.forEach((callback) => callback(data));
  }

  private testStatusIndex: number = 0;
  private readonly testStatuses: Array<{
    status: LiveRaceData["status"];
    reason?: string;
  }> = [
    { status: "green", reason: "Track Clear" },
    { status: "yellow", reason: "Accident au virage 3" },
    { status: "red", reason: "Débris sur la piste" },
    { status: "vsc", reason: "Virtual Safety Car activé" },
    { status: "checkered", reason: "Course terminée" },
  ];

  /**
   * Méthode de test pour vérifier l'affichage des différents flags
   */
  testFlags(): LiveRaceData["status"] {
    const testStatus = this.testStatuses[this.testStatusIndex];
    this.testStatusIndex =
      (this.testStatusIndex + 1) % this.testStatuses.length;

    console.log(
      "[F1DataService] Test flag:",
      testStatus.status,
      testStatus.reason
    );
    return testStatus.status;
  }

  /**
   * Crée des données de test avec un flag spécifique
   */
  getTestRaceData(
    status: LiveRaceData["status"],
    reason?: string
  ): LiveRaceData {
    const testReason =
      reason ||
      this.testStatuses.find((s) => s.status === status)?.reason ||
      "Test";

    return {
      race: {
        id: "test-race",
        name: "Test Flags",
        circuit: "Circuit de Test",
        country: "Test",
        date: new Date().toISOString(),
        distance: 305.879,
        laps: 71,
        status: "live",
      },
      leaderboard: [
        {
          id: "ver",
          name: "VER",
          team: "Red Bull",
          position: 1,
          points: 0,
          status: "racing",
        },
        {
          id: "per",
          name: "PER",
          team: "Red Bull",
          position: 2,
          points: 2.345,
          status: "racing",
        },
        {
          id: "ham",
          name: "HAM",
          team: "Mercedes",
          position: 3,
          points: 5.678,
          status: "racing",
        },
        {
          id: "lec",
          name: "LEC",
          team: "Ferrari",
          position: 4,
          points: 8.901,
          status: "racing",
        },
        {
          id: "sai",
          name: "SAI",
          team: "Ferrari",
          position: 5,
          points: 12.456,
          status: "racing",
        },
      ],
      status,
      currentLap: 25,
      totalLaps: 71,
      sessionTime: new Date().toISOString(),
      flagReason: testReason,
      circuitInfo: {
        circuitName: "Circuit de Test",
        circuitKey: 1,
        location: "Test Location",
        countryCode: "TEST",
      },
    };
  }
}

export const f1DataService = new F1DataService();
